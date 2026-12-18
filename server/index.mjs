/* server/index.mjs — лёгкий HTTP-сервер для Cloud Run:
   раздаёт статику из ../site/ и обслуживает POST /api/ask-grey через Gemini Interactions API.
   Ключ GEMINI_API_KEY хранится только на сервере (process.env). */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { loadStaticCharacterData, buildKabanSystemInstruction, buildDivinationUserPrompt } from './kaban-prompt.mjs';
import { VALID_STYLES, VALID_MODES, getDefaultAspectRatio, getReferenceFiles, buildDrawPrompt } from './art-prompt.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, '..', 'site');
const PORT = Number(process.env.PORT || 8080);
const HOST = '0.0.0.0';
const MODEL_ID = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const IMAGE_MODEL_ID = process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-3';
const MAX_BODY_BYTES = 1_500_000; // ~1.5 МБ (с запасом под 15с аудио в base64)
const GEMINI_TIMEOUT_MS = 14_000;
const IMAGE_TIMEOUT_MS = 110_000;

const STATIC_DATA = loadStaticCharacterData();
const SYSTEM_INSTRUCTION = buildKabanSystemInstruction(STATIC_DATA);
const OMENS_BY_ID = new Map(STATIC_DATA.STONE_OMENS.map((o) => [o.id, o]));

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/m4a',
  'audio/wav',
  'audio/mp3',
  'audio/aac',
  'audio/mpeg',
  'audio/opus',
  'audio/flac',
]);

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.jsx': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

const COMPRESSIBLE_EXT = new Set(['.html', '.css', '.js', '.jsx', '.json', '.webmanifest', '.svg', '.ttf']);
const IMMUTABLE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ttf', '.woff2']);

// Простое ограничение частоты запросов в памяти (защита ключа от ботов/спама)
const ipHits = new Map();
const globalHits = [];
const RATE_WINDOW_MS = 10 * 60 * 1000;
const IP_LIMIT = 30;
const GLOBAL_LIMIT = 120;

function checkRateLimit(ip) {
  const now = Date.now();
  while (globalHits.length && now - globalHits[0] > RATE_WINDOW_MS) {
    globalHits.shift();
  }
  if (globalHits.length >= GLOBAL_LIMIT) {
    return { allowed: false, retryAfterSec: 60 };
  }

  const list = ipHits.get(ip) || [];
  const fresh = list.filter((ts) => now - ts <= RATE_WINDOW_MS);
  if (fresh.length >= IP_LIMIT) {
    ipHits.set(ip, fresh);
    return { allowed: false, retryAfterSec: Math.ceil((RATE_WINDOW_MS - (now - fresh[0])) / 1000) };
  }
  fresh.push(now);
  ipHits.set(ip, fresh);
  globalHits.push(now);

  // Периодическая уборка старых IP
  if (ipHits.size > 500) {
    for (const [k, v] of ipHits.entries()) {
      if (!v.length || now - v[v.length - 1] > RATE_WINDOW_MS) ipHits.delete(k);
    }
  }
  return { allowed: true };
}

// Отдельный более строгий лимит для генерации картинок
const imgIpHits = new Map();
const imgGlobalHits = [];
const IMG_IP_WINDOW_MS = 10 * 60 * 1000;
const IMG_IP_LIMIT = 12;
const IMG_GLOBAL_WINDOW_MS = 24 * 60 * 60 * 1000;
const IMG_GLOBAL_LIMIT = 40;

function checkImageRateLimit(ip) {
  const now = Date.now();
  while (imgGlobalHits.length && now - imgGlobalHits[0] > IMG_GLOBAL_WINDOW_MS) {
    imgGlobalHits.shift();
  }
  if (imgGlobalHits.length >= IMG_GLOBAL_LIMIT) {
    return { allowed: false, retryAfterSec: 3600 };
  }

  const list = imgIpHits.get(ip) || [];
  const fresh = list.filter((ts) => now - ts <= IMG_IP_WINDOW_MS);
  if (fresh.length >= IMG_IP_LIMIT) {
    imgIpHits.set(ip, fresh);
    return { allowed: false, retryAfterSec: Math.ceil((IMG_IP_WINDOW_MS - (now - fresh[0])) / 1000) };
  }
  fresh.push(now);
  imgIpHits.set(ip, fresh);
  imgGlobalHits.push(now);

  if (imgIpHits.size > 500) {
    for (const [k, v] of imgIpHits.entries()) {
      if (!v.length || now - v[v.length - 1] > IMG_IP_WINDOW_MS) imgIpHits.delete(k);
    }
  }
  return { allowed: true };
}

export function normalizeAudioMime(rawMime) {
  if (typeof rawMime !== 'string') return null;
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/mp4' || base === 'video/mp4' || base === 'audio/x-m4a') return 'audio/m4a';
  if (base === 'video/webm') return 'audio/webm';
  if (base === 'audio/x-wav') return 'audio/wav';
  return ALLOWED_AUDIO_MIMES.has(base) ? base : null;
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > maxBytes) {
        aborted = true;
        reject(Object.assign(new Error('Слишком большой запрос (аудио должно быть короче 15 сек).'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(Object.assign(new Error('Некорректный JSON в запросе.'), { status: 400 }));
      }
    });
    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

function sanitizeLiveState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const str = (v, max = 140) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  return {
    hp: typeof raw.hp === 'number' && Number.isFinite(raw.hp) ? raw.hp : undefined,
    hpMax: typeof raw.hpMax === 'number' && Number.isFinite(raw.hpMax) ? raw.hpMax : undefined,
    fp: typeof raw.fp === 'number' && Number.isFinite(raw.fp) ? raw.fp : undefined,
    fpMax: typeof raw.fpMax === 'number' && Number.isFinite(raw.fpMax) ? raw.fpMax : undefined,
    offerings: typeof raw.offerings === 'number' && Number.isFinite(raw.offerings) ? raw.offerings : undefined,
    activeConds: Array.isArray(raw.activeConds)
      ? raw.activeConds.filter((c) => typeof c === 'string').slice(0, 6).map((c) => c.slice(0, 40))
      : [],
    invNames: Array.isArray(raw.invNames)
      ? raw.invNames.filter((n) => typeof n === 'string').slice(0, 16).map((n) => n.slice(0, 60))
      : [],
    activePromise: raw.activePromise && typeof raw.activePromise === 'object' && str(raw.activePromise.text)
      ? { text: str(raw.activePromise.text, 180), to: str(raw.activePromise.to, 60) }
      : null,
    recentEntries: Array.isArray(raw.recentEntries)
      ? raw.recentEntries
          .filter((e) => e && typeof e === 'object' && str(e.fact))
          .slice(0, 3)
          .map((e) => ({ fact: str(e.fact, 180), takeaway: str(e.takeaway, 120) }))
      : [],
  };
}

let cachedClient = null;
function getGenAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

let cachedImageClient = null;
function getImageGenAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedImageClient) {
    cachedImageClient = new GoogleGenAI({ apiKey, httpOptions: { timeout: 120_000 } });
  }
  return cachedImageClient;
}

function getRefImageMime(filename) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
}

const refImageCache = new Map();
function loadRefImageBase64(filename) {
  if (refImageCache.has(filename)) return refImageCache.get(filename);
  const fullPath = path.join(SITE_DIR, 'assets', filename);
  if (!fs.existsSync(fullPath)) return null;
  const b64 = fs.readFileSync(fullPath).toString('base64');
  refImageCache.set(filename, b64);
  return b64;
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    transcript: {
      type: 'string',
      description: 'Краткая расшифровка вопроса игрока на русском языке (или пустая строка, если в аудио тишина).',
    },
    interpretation: {
      type: 'string',
      description: 'Живое толкование Кабана от первого лица в 2-3 коротких предложения для чтения вслух за столом.',
    },
  },
  required: ['transcript', 'interpretation'],
};

function verifyOraclePin(req) {
  const expected = (process.env.ORACLE_PIN || '').trim();
  if (!expected) return true;
  const provided = String(req.headers['x-oracle-pin'] || '').trim();
  if (!provided) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function handleAskGrey(req, res) {
  const client = getGenAiClient();
  if (!client) {
    return sendJson(res, 503, { ok: false, error: 'Сервер гадания не настроен (нет ключа Gemini).' });
  }

  const rl = checkRateLimit(getClientIp(req));
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec || 60));
    return sendJson(res, 429, { ok: false, error: 'Слишком много вопросов подряд. Дай Серому минутку помолчать.' });
  }

  if (!verifyOraclePin(req)) {
    return sendJson(res, 401, { ok: false, authRequired: true, error: 'Неверный или пустой пин-код.' });
  }

  let body;
  try {
    body = await readJsonBody(req, MAX_BODY_BYTES);
  } catch (err) {
    return sendJson(res, err.status || 400, { ok: false, error: err.message || 'Ошибка чтения запроса.' });
  }

  const omenId = typeof body.omenId === 'string' ? body.omenId : '';
  const omen = OMENS_BY_ID.get(omenId);
  if (!omen) {
    return sendJson(res, 400, { ok: false, error: 'Неизвестный исход падения камня.' });
  }

  const questionText = typeof body.questionText === 'string' ? body.questionText.trim().slice(0, 400) : '';
  const hasAudio = typeof body.audioBase64 === 'string' && body.audioBase64.length > 0;
  let audioMime = null;

  if (hasAudio) {
    audioMime = normalizeAudioMime(body.audioMimeType);
    if (!audioMime) {
      return sendJson(res, 400, { ok: false, error: 'Неподдерживаемый формат аудио.' });
    }
  }

  if (!hasAudio && !questionText) {
    return sendJson(res, 400, { ok: false, error: 'Нужен либо голосовой вопрос, либо текст вопроса.' });
  }

  const liveState = sanitizeLiveState(body.liveState);
  const promptText = buildDivinationUserPrompt({ omen, liveState, questionText, hasAudio });

  const inputBlocks = [{ type: 'text', text: promptText }];
  if (hasAudio) {
    inputBlocks.push({
      type: 'audio',
      data: body.audioBase64,
      mime_type: audioMime,
    });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const interaction = await client.interactions.create(
      {
        model: MODEL_ID,
        store: false,
        system_instruction: SYSTEM_INSTRUCTION,
        input: inputBlocks,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RESPONSE_SCHEMA,
        },
        generation_config: {
          thinking_level: 'low',
          max_output_tokens: 1024,
        },
      },
      { signal: controller.signal }
    );

    let rawOut = (interaction && interaction.output_text) ? String(interaction.output_text).trim() : '';
    if (!rawOut && interaction && Array.isArray(interaction.steps)) {
      const texts = [];
      for (const step of interaction.steps) {
        if (step && step.type === 'model_output' && Array.isArray(step.content)) {
          for (const item of step.content) {
            if (item && item.type === 'text' && item.text) texts.push(item.text);
          }
        }
      }
      rawOut = texts.join('').trim();
    }
    if (!rawOut) {
      console.error('[ask-grey] Empty model response:', JSON.stringify({
        status: interaction?.status,
        usage: interaction?.usage,
        stepTypes: Array.isArray(interaction?.steps) ? interaction.steps.map((s) => s?.type) : null,
      }));
      throw new Error('Пустой ответ модели.');
    }

    let parsed;
    try {
      parsed = JSON.parse(rawOut);
    } catch {
      // На случай, если модель обернула JSON в блок кода
      const match = rawOut.match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]);
      else parsed = { transcript: questionText, interpretation: rawOut };
    }

    const interpretation = typeof parsed.interpretation === 'string' ? parsed.interpretation.trim() : '';
    const transcript = typeof parsed.transcript === 'string' ? parsed.transcript.trim() : questionText;

    if (!interpretation) {
      throw new Error('Модель не вернула текст толкования.');
    }

    return sendJson(res, 200, {
      ok: true,
      transcript: transcript || questionText,
      interpretation,
      model: MODEL_ID,
    });
  } catch (err) {
    const isAbort = err && (err.name === 'AbortError' || String(err.message || '').includes('abort'));
    console.error('[ask-grey] Gemini error:', err?.status || err?.name || 'Error', err?.message || '');
    return sendJson(res, isAbort ? 504 : 502, {
      ok: false,
      error: isAbort
        ? 'Серый слишком долго молчал — сработал обычный ответ.'
        : 'Не удалось связаться с Gemini — сработал обычный ответ.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

const SAY_MODES = {
  pep: {
    label: 'Подбодрить',
    instruction: 'Скажи 2–3 коротких спокойных предложения, чтобы поддержать отряд перед боем или на тяжёлом привале. Никакого пафоса, без криков «Вперёд!» и без шаблонов. Просто тёплая, чуть нелепая, но искренняя уверенность простого большого человека, которому не всё равно на своих.',
  },
  intimidate: {
    label: 'Припугнуть',
    instruction: 'У Кабана Запугивание 13. Припугни собеседника (врага, бандита, хама) в 2–3 коротких предложениях — предельно спокойно, почти вежливо, с каменным лицом и без театрального рычания. Угроза страшна именно потому, что Кабан говорит так, будто объясняет, как забить гвоздь.',
  },
  excuse: {
    label: 'Отмазаться',
    instruction: 'У Кабана недостаток Правдивость — он физически НЕ умеет врать. Попытайся объяснить/замять неловкую ситуацию в 2–3 коротких предложениях: говори чистую правду максимально прямо и наивно, отчего «оправдание» звучит только смешнее и честнее.',
  },
  explain: {
    label: 'Объяснить чужое',
    instruction: 'Объясни заданное понятие, предмет или событие в 2–3 коротких предложениях через простую, буквальную, «каменную» логику человека из Серых земель, который не умеет читать и писать. Не изображай глупого клоуна — рассуждай абсолютно серьёзно и чуть-чуть неожиданно.',
  },
  nickname: {
    label: 'Придумать прозвище',
    instruction: 'Кабан не запоминает чужие имена, поэтому даёт простые прозвища вроде «Воин», «Жрица», «Колдунья». Придумай короткое, меткое, смешное прозвище (1–2 слова) для описанного человека, твари или места и в 1–2 предложениях серьёзно объясни, почему теперь будешь звать его именно так.',
  },
};

async function handleKabanSay(req, res) {
  const client = getGenAiClient();
  if (!client) {
    return sendJson(res, 503, { ok: false, error: 'Генерация реплик не настроена (нет ключа Gemini).' });
  }

  const rl = checkRateLimit(getClientIp(req));
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec || 60));
    return sendJson(res, 429, { ok: false, error: 'Слишком много запросов подряд. Подожди немного.' });
  }

  if (!verifyOraclePin(req)) {
    return sendJson(res, 401, { ok: false, authRequired: true, error: 'Неверный или пустой пин-код.' });
  }

  let body;
  try {
    body = await readJsonBody(req, 64_000);
  } catch (err) {
    return sendJson(res, err.status || 400, { ok: false, error: err.message || 'Ошибка чтения запроса.' });
  }

  const modeKey = typeof body.mode === 'string' && SAY_MODES[body.mode] ? body.mode : 'pep';
  const modeCfg = SAY_MODES[modeKey];
  const topic = typeof body.topic === 'string' ? body.topic.trim().slice(0, 260) : '';
  const avoid = Array.isArray(body.avoid) ? body.avoid.filter((x) => typeof x === 'string' && x.trim()).slice(-3) : [];

  const parts = [
    `=== ЗАДАЧА: ${modeCfg.label.toUpperCase()} ===`,
    modeCfg.instruction,
    '',
    'ПРАВИЛА СТИЛЯ (СТРОГО):',
    '- Сухой, мёртво-серьёзный юмор: Кабан НЕ кривляется, НЕ строит из себя шута, НЕ повторяет клише вроде «Серый сказал», «Вперёд за камнем!», «гы-гы».',
    '- Обычная живая русская речь, 2–3 коротких предложения (до 280 символов), чтобы приятно было прочитать вслух за столом.',
    '- Без звёздочек, без ремарок в скобках, без кавычек вокруг всего ответа, без длинного тире и без точки с запятой.',
    '- Не начинай с «Слушайте» или «Ну вот» и не ставь восклицательный знак в каждом предложении.',
    '- Если упоминаешь спутников, зови их по-кабаньи: Воин, Жрица, Колдунья.',
  ];
  if (topic) {
    parts.push('', `Ситуация / про кого: «${topic}»`);
  } else {
    parts.push('', 'Конкретная ситуация не задана — опирайся на текущее состояние отряда, дорогу по Серым землям и характер Кабана.');
  }
  if (avoid.length > 0) {
    parts.push('', 'НЕ повторяй эти недавние варианты и их шутки:');
    avoid.forEach((a) => parts.push(`- ${a.slice(0, 200)}`));
  }

  if (body.liveState && typeof body.liveState === 'object') {
    const ls = body.liveState;
    const ctxBits = [];
    if (typeof ls.hp === 'number' && typeof ls.hpMax === 'number' && ls.hp < ls.hpMax) {
      ctxBits.push(`Кабан ранен: ОЖ ${ls.hp}/${ls.hpMax}`);
    }
    if (typeof ls.holderAssembled === 'boolean') {
      ctxBits.push(`Держало Серого: ${ls.holderAssembled ? 'в сборе (Серый застёгнут внутри)' : 'расстёгнуто (Серый на руках)'}`);
    }
    if (Array.isArray(ls.activeConds) && ls.activeConds.length > 0) {
      ctxBits.push(`Состояния: ${ls.activeConds.join(', ')}`);
    }
    if (ls.activePromise && ls.activePromise.text) {
      ctxBits.push(`Активное обещание: «${ls.activePromise.text}»`);
    }
    if (ctxBits.length > 0) {
      parts.push('', `Контекст сейчас: ${ctxBits.join('. ')}.`);
    }
  }

  parts.push('', 'Верни только саму реплику Кабана от первого лица, без пояснений и вступлений.');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const interaction = await client.interactions.create(
      {
        model: MODEL_ID,
        store: false,
        system_instruction: SYSTEM_INSTRUCTION,
        input: parts.join('\n'),
        generation_config: {
          thinking_level: 'low',
          max_output_tokens: 1024,
          temperature: 1.0,
        },
      },
      { signal: controller.signal }
    );
    const raw = (interaction && interaction.output_text) ? String(interaction.output_text).trim() : '';
    const line = raw.replace(/^["«]+|["»]+$/g, '').trim();
    if (!line) {
      return sendJson(res, 502, { ok: false, error: 'Кабан промолчал. Попробуй ещё раз.' });
    }
    return sendJson(res, 200, { ok: true, mode: modeKey, line, model: MODEL_ID });
  } catch (err) {
    const isAbort = err && (err.name === 'AbortError' || String(err.message || '').includes('abort'));
    console.error('[kaban-say] Gemini error:', err?.status || err?.name || 'Error', err?.message || '');
    return sendJson(res, isAbort ? 504 : 502, {
      ok: false,
      error: isAbort ? 'Слишком долгий ответ. Попробуй ещё раз.' : 'Не удалось придумать реплику.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

const ALLOWED_ASPECT_RATIOS = new Set(['1:1', '4:3', '3:4', '16:9']);

async function handleDraw(req, res) {
  const imageClient = getImageGenAiClient();
  if (!imageClient) {
    return sendJson(res, 503, { ok: false, error: 'Генерация картинок не настроена (нет ключа Gemini).' });
  }

  const rl = checkImageRateLimit(getClientIp(req));
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec || 60));
    return sendJson(res, 429, { ok: false, error: 'Слишком много картинок подряд. Дай углю остыть.' });
  }

  if (!verifyOraclePin(req)) {
    return sendJson(res, 401, { ok: false, authRequired: true, error: 'Неверный или пустой пин-код.' });
  }

  let body;
  try {
    body = await readJsonBody(req, MAX_BODY_BYTES);
  } catch (err) {
    return sendJson(res, err.status || 400, { ok: false, error: err.message || 'Ошибка чтения запроса.' });
  }

  const style = typeof body.style === 'string' && VALID_STYLES.has(body.style) ? body.style : '';
  const mode = typeof body.mode === 'string' && VALID_MODES.has(body.mode) ? body.mode : '';
  if (!style || !mode) {
    return sendJson(res, 400, { ok: false, error: 'Неизвестный режим или стиль рисунка.' });
  }

  const aspectRatio = (typeof body.aspectRatio === 'string' && ALLOWED_ASPECT_RATIOS.has(body.aspectRatio))
    ? body.aspectRatio
    : getDefaultAspectRatio(style);

  let subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 500) : '';
  const extra = typeof body.extra === 'string' ? body.extra.trim().slice(0, 500) : '';
  let transcript = '';

  const hasAudio = typeof body.audioBase64 === 'string' && body.audioBase64.length > 0;
  if (hasAudio && !subject) {
    const audioMime = normalizeAudioMime(body.audioMimeType);
    if (!audioMime) {
      return sendJson(res, 400, { ok: false, error: 'Неподдерживаемый формат аудио.' });
    }
    const textClient = getGenAiClient();
    const trCtrl = new AbortController();
    const trTimer = setTimeout(() => trCtrl.abort(), GEMINI_TIMEOUT_MS);
    try {
      const trRes = await textClient.interactions.create(
        {
          model: MODEL_ID,
          store: false,
          input: [
            { type: 'text', text: 'Коротко и точно расшифруй голосовой запрос на русском языке в одно предложение для иллюстрации сцены. Верни только текст без кавычек.' },
            { type: 'audio', data: body.audioBase64, mime_type: audioMime },
          ],
          generation_config: { thinking_level: 'low', max_output_tokens: 1024 },
        },
        { signal: trCtrl.signal }
      );
      transcript = (trRes && trRes.output_text) ? String(trRes.output_text).trim().slice(0, 500) : '';
      subject = transcript;
    } catch (err) {
      console.error('[draw] Transcribe error:', err?.status || err?.name || 'Error', err?.message || '');
      return sendJson(res, 502, { ok: false, error: 'Не удалось разобрать голос — напиши пару слов текстом.' });
    } finally {
      clearTimeout(trTimer);
    }
  }

  if (!subject) {
    return sendJson(res, 400, { ok: false, error: 'Опиши сцену или продиктуй пару слов.' });
  }

  const holderAssembled = typeof body.holderAssembled === 'boolean' ? body.holderAssembled : undefined;
  const prompt = buildDrawPrompt({ mode, style, subject, extra, holderAssembled });
  const inputBlocks = [];
  for (const refFile of getReferenceFiles(style, `${subject} ${extra}`.trim())) {
    const b64 = loadRefImageBase64(refFile);
    if (b64) {
      inputBlocks.push({ type: 'image', data: b64, mime_type: getRefImageMime(refFile) });
    }
  }
  inputBlocks.push({ type: 'text', text: prompt });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), IMAGE_TIMEOUT_MS);

  try {
    const interaction = await imageClient.interactions.create(
      {
        model: IMAGE_MODEL_ID,
        store: false,
        input: inputBlocks,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          image_size: '1K',
        },
        generation_config: {
          thinking_level: 'medium',
        },
      },
      { signal: controller.signal }
    );

    let imgData = interaction?.output_image?.data || '';
    let imgMime = interaction?.output_image?.mime_type || 'image/jpeg';

    if (!imgData && Array.isArray(interaction?.steps)) {
      for (const step of interaction.steps) {
        if (step && step.type === 'model_output' && Array.isArray(step.content)) {
          for (const item of step.content) {
            if (item && item.type === 'image' && item.data) {
              imgData = item.data;
              imgMime = item.mime_type || 'image/jpeg';
            }
          }
        }
      }
    }

    if (!imgData) {
      console.error('[draw] Empty image response:', JSON.stringify({
        status: interaction?.status,
        usage: interaction?.usage,
        stepTypes: Array.isArray(interaction?.steps) ? interaction.steps.map((s) => s?.type) : null,
        outputText: interaction?.output_text ? String(interaction.output_text).slice(0, 200) : null,
      }));
      return sendJson(res, 502, { ok: false, error: 'Модель не вернула картинку. Попробуй перефразировать.' });
    }

    return sendJson(res, 200, {
      ok: true,
      imageBase64: imgData,
      mimeType: imgMime,
      transcript: transcript || subject,
      model: IMAGE_MODEL_ID,
    });
  } catch (err) {
    const isAbort = err && (err.name === 'AbortError' || String(err.message || '').includes('abort'));
    console.error('[draw] Gemini image error:', err?.status || err?.name || 'Error', err?.message || '');
    return sendJson(res, isAbort ? 504 : 502, {
      ok: false,
      error: isAbort
        ? 'Рисунок делался слишком долго. Попробуй ещё раз.'
        : 'Не удалось нарисовать картинку. Попробуй ещё раз.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  try {
    rel = decodeURIComponent(rel);
  } catch {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }

  const filePath = path.resolve(SITE_DIR, '.' + rel);
  if (!filePath.startsWith(SITE_DIR + path.sep) && filePath !== SITE_DIR) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    const isSw = path.basename(filePath) === 'sw.js';
    const cacheControl = isSw
      ? 'no-cache, no-store, must-revalidate'
      : IMMUTABLE_EXT.has(ext)
        ? 'public, max-age=604800'
        : 'no-cache';

    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const useGzip = COMPRESSIBLE_EXT.has(ext) && stat.size >= 1024 && acceptEncoding.includes('gzip');

    const headers = {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'Vary': 'Accept-Encoding',
    };
    if (useGzip) {
      headers['Content-Encoding'] = 'gzip';
    } else {
      headers['Content-Length'] = stat.size;
    }

    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    if (useGzip) {
      stream.pipe(zlib.createGzip()).pipe(res);
    } else {
      stream.pipe(res);
    }
  });
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname;

    if (pathname === '/api/health' && (req.method === 'GET' || req.method === 'HEAD')) {
      return sendJson(res, 200, { ok: true, voiceOracle: Boolean(process.env.GEMINI_API_KEY) });
    }

    if (pathname === '/api/capabilities' && req.method === 'GET') {
      return sendJson(res, 200, {
        voiceOracle: Boolean(process.env.GEMINI_API_KEY),
        imageGen: Boolean(process.env.GEMINI_API_KEY),
        kabanSay: Boolean(process.env.GEMINI_API_KEY),
        pinRequired: Boolean((process.env.ORACLE_PIN || '').trim()),
        model: MODEL_ID,
        imageModel: IMAGE_MODEL_ID,
      });
    }

    if (pathname === '/api/ask-grey' && req.method === 'POST') {
      return handleAskGrey(req, res);
    }

    if (pathname === '/api/kaban-say' && req.method === 'POST') {
      return handleKabanSay(req, res);
    }

    if (pathname === '/api/draw' && req.method === 'POST') {
      return handleDraw(req, res);
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      res.end('Method Not Allowed');
      return;
    }

    serveStatic(req, res, pathname);
  });
}

// Запуск при прямом вызове `node server/index.mjs`
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const server = createAppServer();
  server.listen(PORT, HOST, () => {
    console.log(`Path of Rock server listening on http://${HOST}:${PORT} (voiceOracle=${Boolean(process.env.GEMINI_API_KEY)}, model=${MODEL_ID})`);
  });
}
