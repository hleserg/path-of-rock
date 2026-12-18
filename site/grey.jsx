/* grey.jsx — вкладка «Серый»: гадание на камне («Тяжесть тишины»),
   согласованные ракурсы Серого, однопоточная машина состояний анимации,
   голосовой/текстовый вопрос через Gemini (когда доступен сервер),
   быстрые проверки Воли/Бесстрашия и бросок 3d6. */

const STONE_IMAGES = {
  idle: 'assets/stone-flat.png',
  flat: 'assets/stone-flat.png',
  edge: 'assets/stone-edge.png',
  mute: 'assets/stone-mute.png',
  roll: 'assets/stone-roll.png',
};

const OMEN_TONE = {
  ok:   { color: 'var(--ok)',        dot: '#89A682' },
  warn: { color: 'var(--warn)',      dot: '#C79F65' },
  mute: { color: 'var(--fg-muted)',  dot: '#ADB5B4' },
  fail: { color: 'var(--danger-hi)', dot: '#CE7B6B' },
};

const MAX_REC_SECONDS = 15;
const ORACLE_PIN_STORAGE_KEY = 'kaban_oracle_pin';

function readStoredOraclePin() {
  if (typeof window !== 'undefined' && window.ArtStore && typeof window.ArtStore.readOraclePin === 'function') {
    return window.ArtStore.readOraclePin();
  }
  try { return (localStorage.getItem(ORACLE_PIN_STORAGE_KEY) || '').trim(); } catch (e) { return ''; }
}
function saveStoredOraclePin(pin) {
  if (typeof window !== 'undefined' && window.ArtStore && typeof window.ArtStore.saveOraclePin === 'function') {
    window.ArtStore.saveOraclePin(pin);
    return;
  }
  try {
    if (pin) localStorage.setItem(ORACLE_PIN_STORAGE_KEY, pin);
    else localStorage.removeItem(ORACLE_PIN_STORAGE_KEY);
  } catch (e) {}
}

function prefersReducedMotionNow() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function pickRecorderMimeType() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') return '';
  if (typeof window.MediaRecorder.isTypeSupported !== 'function') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const t of candidates) {
    if (window.MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(reader.error || new Error('Не удалось прочитать запись.'));
    reader.readAsDataURL(blob);
  });
}

function buildLiveContextForOracle(state) {
  const char = window.CHAR;
  const condLabels = { reel: 'Шатается', stun: 'Оглушён', prone: 'Лежит', lost: 'Серый потерян' };
  const activeConds = [];
  if (state && state.conds) {
    Object.keys(condLabels).forEach((k) => {
      if (state.conds[k]) activeConds.push(condLabels[k]);
    });
  }
  if (state && state.thrown) activeConds.push('Серый брошен во врага');

  const ch = (state && state.chronicle) || { entries: [], promises: [] };
  const openPromises = (ch.promises || [])
    .filter((p) => p.status === 'open')
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const activePromise = openPromises[0]
    ? { text: openPromises[0].text, to: openPromises[0].to || '' }
    : null;

  const recentEntries = [...(ch.entries || [])]
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, 3)
    .map((e) => ({ fact: e.fact, takeaway: e.takeaway || '' }));

  return {
    hp: state ? state.hp : char.hp,
    hpMax: char.hpMax,
    fp: state ? state.fp : char.fp,
    fpMax: char.fpMax,
    offerings: state ? state.offerings : 0,
    holderAssembled: !(state && (state.thrown || (state.conds && state.conds.lost))) && (!state || state.holderAssembled !== false),
    activeConds,
    invNames: Array.isArray(state && state.inv) ? state.inv.map((it) => it.name).filter(Boolean) : [],
    activePromise,
    recentEntries,
  };
}

const GreyPage = ({
  roll,
  state,
  patch,
  omenSession,
  setOmenSession,
  omenControllerRef,
  voiceOracleEnabled = false,
  oraclePinRequired = false,
  imageGenEnabled = false,
  openArtStudio,
}) => {
  const omens = window.STONE_OMENS;
  const [target, setTarget] = React.useState('');
  const [stagePhase, setStagePhase] = React.useState(() =>
    omenSession.status === 'result' ? 'result' : 'idle'
  ); // idle | picking | falling | settling | result
  const [displayPose, setDisplayPose] = React.useState(() =>
    omenSession.omen ? omenSession.omen.id : 'idle'
  );
  const [brokenImgs, setBrokenImgs] = React.useState({});

  // Состояние голосового и текстового вопроса Серому + одноразовый пин-код
  const [recording, setRecording] = React.useState(false);
  const [recSec, setRecSec] = React.useState(0);
  const [recError, setRecError] = React.useState('');
  const [textMode, setTextMode] = React.useState(false);
  const [textQuestion, setTextQuestion] = React.useState('');
  const [oraclePin, setOraclePin] = React.useState(() => readStoredOraclePin());
  const [pinDraft, setPinDraft] = React.useState('');
  const [pinPromptOpen, setPinPromptOpen] = React.useState(false);
  const [pendingActionAfterPin, setPendingActionAfterPin] = React.useState(null); // 'voice' | 'text' | null

  const stoneRef = React.useRef(null);
  const shadowRef = React.useRef(null);
  const rafRef = React.useRef(null);
  const watchdogRef = React.useRef(null);
  const activeRunRef = React.useRef(null); // { runId, omen, fallbackLine, aiResultRef }

  const recorderRef = React.useRef(null);
  const streamRef = React.useRef(null);
  const chunksRef = React.useRef([]);
  const recTimerRef = React.useRef(null);
  const recCancelRef = React.useRef(false);

  const away = Boolean(state.thrown || (state.conds && state.conds.lost));
  const holderAssembled = !away && state.holderAssembled !== false;

  // Предзагрузка ракурсов для мгновенной смены в полёте
  React.useEffect(() => {
    const urls = ['assets/ground-bg.png', ...Object.values(STONE_IMAGES)];
    Array.from(new Set(urls)).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const stopMediaTracks = React.useCallback(() => {
    clearInterval(recTimerRef.current);
    recTimerRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try { t.stop(); } catch (e) {}
      });
      streamRef.current = null;
    }
    recorderRef.current = null;
    setRecording(false);
    setRecSec(0);
  }, []);

  const resetVisuals = React.useCallback((poseId) => {
    const el = stoneRef.current;
    const sh = shadowRef.current;
    if (el) {
      if (poseId === 'roll') {
        el.style.transform = 'translateX(128px) translateY(8px) rotate(32deg)';
        el.style.opacity = '0.28';
        el.style.filter = 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.45))';
      } else {
        el.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
        el.style.opacity = '1';
        el.style.filter = 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.55))';
      }
    }
    if (sh) {
      if (poseId === 'roll') {
        sh.style.transform = 'translateX(calc(-50% + 112px)) scaleX(0.55)';
        sh.style.opacity = '0.25';
      } else if (poseId === 'edge') {
        sh.style.transform = 'translateX(-50%) scaleX(0.82)';
        sh.style.opacity = '0.86';
      } else {
        sh.style.transform = 'translateX(-50%) scaleX(1)';
        sh.style.opacity = '0.88';
      }
    }
  }, []);

  // Идемпотентное завершение анимации конкретного запуска
  const finishRun = React.useCallback((runId, pickedOmen, fallbackLine, aiState) => {
    const ctrl = omenControllerRef.current;
    if (ctrl.runId !== runId) return;
    if (ctrl.settledRunId === runId) return;

    ctrl.settledRunId = runId;
    ctrl.inFlight = false;
    activeRunRef.current = null;

    cancelAnimationFrame(rafRef.current);
    clearTimeout(watchdogRef.current);

    setDisplayPose(pickedOmen.id);
    setStagePhase('result');
    resetVisuals(pickedOmen.id);

    const ai = aiState || null;
    if (ai && ai.pending) {
      setOmenSession({
        status: 'result',
        omen: pickedOmen,
        line: '',
        question: ai.question || '',
        aiPending: true,
        aiNotice: '',
        runId,
        announcement: `Как лёг: Камень ${pickedOmen.land}. Кабан толкует: ${pickedOmen.verdict}.`,
      });
      return;
    }

    const finalLine = (ai && ai.interpretation) ? ai.interpretation : fallbackLine;
    const finalQuestion = (ai && ai.transcript) ? ai.transcript : ((ai && ai.question) || '');
    const finalNotice = (ai && ai.notice) || '';
    const announcement = `Как лёг: Камень ${pickedOmen.land}. Кабан толкует: ${pickedOmen.verdict}. ${finalLine}`;

    setOmenSession({
      status: 'result',
      omen: pickedOmen,
      line: finalLine,
      question: finalQuestion,
      aiPending: false,
      aiNotice: finalNotice,
      runId,
      announcement,
    });
  }, [omenControllerRef, resetVisuals, setOmenSession]);

  // Синхронизация визуального вида при монтировании / возврате на вкладку
  React.useEffect(() => {
    const ctrl = omenControllerRef.current;
    if (omenSession.status === 'rolling' && omenSession.omen) {
      const isLocallyRunning = Boolean(activeRunRef.current && activeRunRef.current.runId === omenSession.runId);
      if (!isLocallyRunning) {
        finishRun(omenSession.runId, omenSession.omen, omenSession.line);
      }
      return;
    }
    if (omenSession.status === 'result' && omenSession.omen) {
      setDisplayPose(omenSession.omen.id);
      setStagePhase('result');
      resetVisuals(omenSession.omen.id);
    } else if (omenSession.status === 'idle' && !ctrl.inFlight) {
      setDisplayPose('idle');
      setStagePhase('idle');
      resetVisuals('idle');
    }
  }, [omenSession.status, omenSession.runId, omenSession.omen, omenSession.line, omenControllerRef, finishRun, resetVisuals]);

  // При скрытии вкладки браузера, смене prefers-reduced-motion или размонтировании
  React.useEffect(() => {
    const settleIfActive = () => {
      const act = activeRunRef.current;
      if (act) finishRun(act.runId, act.omen, act.fallbackLine, act.aiState);
    };

    const onVisibility = () => {
      if (document.hidden) settleIfActive();
    };
    document.addEventListener('visibilitychange', onVisibility);

    let mq = null;
    const onMotionChange = (e) => {
      if (e.matches) settleIfActive();
    };
    if (typeof window.matchMedia === 'function') {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMotionChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onMotionChange);
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', onMotionChange);
        else if (typeof mq.removeListener === 'function') mq.removeListener(onMotionChange);
      }
      recCancelRef.current = true;
      stopMediaTracks();
      settleIfActive();
      cancelAnimationFrame(rafRef.current);
      clearTimeout(watchdogRef.current);
    };
  }, [finishRun, stopMediaTracks]);

  const animateStone = (runId, pickedOmen, fallbackLine, aiState) => {
    const t0 = performance.now();
    const LIFT_END = 110;
    const DROP_END = 300;
    const SETTLE_END = 540;
    let swappedPose = false;

    const frame = (now) => {
      if (omenControllerRef.current.runId !== runId || omenControllerRef.current.settledRunId === runId) {
        return;
      }
      if (prefersReducedMotionNow() || document.hidden) {
        finishRun(runId, pickedOmen, fallbackLine, aiState);
        return;
      }

      const elapsed = now - t0;
      const el = stoneRef.current;
      const sh = shadowRef.current;

      if (elapsed < LIFT_END) {
        const p = elapsed / LIFT_END;
        const ease = 1 - Math.pow(1 - p, 2);
        const y = -48 * ease;
        const rot = -13 * ease;
        if (el) {
          el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
          el.style.opacity = '1';
          el.style.filter = 'drop-shadow(0 18px 22px rgba(0, 0, 0, 0.42))';
        }
        if (sh) {
          sh.style.transform = `translateX(-50%) scaleX(${(1 - 0.34 * ease).toFixed(3)})`;
          sh.style.opacity = (0.88 - 0.56 * ease).toFixed(2);
        }
      } else if (elapsed < DROP_END) {
        const p = (elapsed - LIFT_END) / (DROP_END - LIFT_END);
        const grav = p * p;
        if (!swappedPose && p >= 0.42) {
          swappedPose = true;
          setDisplayPose(pickedOmen.id);
        }
        const y = -48 * (1 - grav) + 4 * grav;
        const rot = -13 * (1 - grav) + 4.2 * grav;
        if (el) {
          el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
          el.style.opacity = '1';
          el.style.filter = 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.58))';
        }
        if (sh) {
          const sx = 0.66 + 0.38 * grav;
          sh.style.transform = `translateX(-50%) scaleX(${sx.toFixed(3)})`;
          sh.style.opacity = (0.32 + 0.60 * grav).toFixed(2);
        }
      } else if (elapsed < SETTLE_END) {
        if (!swappedPose) {
          swappedPose = true;
          setDisplayPose(pickedOmen.id);
        }
        setStagePhase((cur) => (cur === 'settling' ? cur : 'settling'));
        const p = (elapsed - DROP_END) / (SETTLE_END - DROP_END);
        const damp = Math.exp(-3.8 * p);

        if (pickedOmen.id === 'roll') {
          const prog = Math.pow(p, 1.15);
          const tx = prog * 136;
          const ty = prog * 8;
          const rot = prog * 38;
          const op = p > 0.55 ? 1 - ((p - 0.55) / 0.45) * 0.72 : 1;
          if (el) {
            el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
            el.style.opacity = op.toFixed(2);
          }
          if (sh) {
            sh.style.transform = `translateX(calc(-50% + ${(prog * 116).toFixed(1)}px)) scaleX(${(1 - prog * 0.45).toFixed(2)})`;
            sh.style.opacity = Math.max(0.25, 0.9 - prog * 0.65).toFixed(2);
          }
        } else if (pickedOmen.id === 'edge') {
          const rock = Math.sin(p * Math.PI * 1.65) * 7.5 * damp;
          const tx = Math.sin(p * Math.PI) * 3.5 * damp;
          const ty = (1 - p) * 3.5 * damp;
          if (el) {
            el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rock.toFixed(2)}deg)`;
            el.style.opacity = '1';
          }
          if (sh) {
            sh.style.transform = `translateX(-50%) scaleX(${(1.04 - 0.22 * p).toFixed(3)})`;
            sh.style.opacity = '0.86';
          }
        } else if (pickedOmen.id === 'mute') {
          const ty = (1 - p) * 3.5 * damp;
          const dim = Math.sin(p * Math.PI);
          if (el) {
            el.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) rotate(0deg)`;
            el.style.opacity = '1';
            el.style.filter = `drop-shadow(0 8px 14px rgba(0, 0, 0, 0.55)) saturate(${(1 - 0.45 * dim).toFixed(2)}) brightness(${(1 - 0.16 * dim).toFixed(2)})`;
          }
          if (sh) {
            sh.style.transform = 'translateX(-50%) scaleX(1)';
            sh.style.opacity = '0.88';
          }
        } else {
          const rock = Math.sin(p * Math.PI * 1.45) * 4.8 * damp;
          const ty = (1 - p) * 3.5 * damp;
          if (el) {
            el.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) rotate(${rock.toFixed(2)}deg)`;
            el.style.opacity = '1';
          }
          if (sh) {
            sh.style.transform = `translateX(-50%) scaleX(${(1.06 - 0.06 * p).toFixed(3)})`;
            sh.style.opacity = '0.88';
          }
        }
      } else {
        finishRun(runId, pickedOmen, fallbackLine, aiState);
        return;
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  };

  // Единый обработчик запуска броска (обычного или с голосовым/текстовым вопросом для Gemini)
  const startOmenRun = (oraclePayload) => {
    const ctrl = omenControllerRef.current;
    if (ctrl.inFlight || away) return;
    ctrl.inFlight = true;
    setRecError('');
    if (state.holderAssembled !== false) {
      patch({ holderAssembled: false });
    }

    const prevSession = omenSession;
    const prevPose = displayPose;
    const prevStage = stagePhase;

    setStagePhase('picking');

    let pickedOmen;
    let fallbackLine;
    try {
      pickedOmen = window.pickOmen
        ? window.pickOmen(omens)
        : omens[Math.floor(Math.random() * omens.length)];
      if (!pickedOmen || !pickedOmen.id || !Array.isArray(pickedOmen.lines) || pickedOmen.lines.length === 0) {
        throw new Error('Некорректный исход гадания');
      }
      fallbackLine = pickedOmen.lines[Math.floor(Math.random() * pickedOmen.lines.length)];
    } catch (err) {
      ctrl.inFlight = false;
      setStagePhase(prevStage);
      setDisplayPose(prevPose);
      setOmenSession(prevSession);
      return;
    }

    const nextRunId = ctrl.runId + 1;
    ctrl.runId = nextRunId;

    const useAi = Boolean(oraclePayload && (oraclePayload.audioBase64 || oraclePayload.questionText));
    const aiState = useAi
      ? { pending: true, question: oraclePayload.questionText || '', transcript: '', interpretation: '', notice: '' }
      : null;

    activeRunRef.current = { runId: nextRunId, omen: pickedOmen, fallbackLine, aiState };

    if (useAi) {
      const liveState = buildLiveContextForOracle(state);
      const headers = { 'Content-Type': 'application/json' };
      const activePin = (oraclePayload && oraclePayload.pinOverride) || readStoredOraclePin() || oraclePin;
      if (activePin) headers['X-Oracle-Pin'] = activePin;

      fetch('api/ask-grey', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          omenId: pickedOmen.id,
          audioBase64: oraclePayload.audioBase64 || '',
          audioMimeType: oraclePayload.audioMimeType || '',
          questionText: oraclePayload.questionText || '',
          liveState,
        }),
      })
        .then(async (resp) => {
          const data = await resp.json().catch(() => ({}));
          if (resp.status === 401 || (data && data.authRequired)) {
            saveStoredOraclePin('');
            setOraclePin('');
            setPinPromptOpen(true);
            throw new Error('Нужен верный пин-код для голосового гадания.');
          }
          if (!resp.ok || !data || !data.ok || !data.interpretation) {
            throw new Error((data && data.error) || 'Не удалось получить толкование.');
          }
          return data;
        })
        .then((data) => {
          aiState.pending = false;
          aiState.transcript = data.transcript || aiState.question;
          aiState.interpretation = data.interpretation;
          if (omenControllerRef.current.runId !== nextRunId) return;
          if (omenControllerRef.current.settledRunId === nextRunId) {
            const ann = `Как лёг: Камень ${pickedOmen.land}. Кабан толкует: ${pickedOmen.verdict}. ${data.interpretation}`;
            setOmenSession({
              status: 'result',
              omen: pickedOmen,
              line: data.interpretation,
              question: aiState.transcript,
              aiPending: false,
              aiNotice: '',
              runId: nextRunId,
              announcement: ann,
            });
          }
        })
        .catch((err) => {
          aiState.pending = false;
          aiState.notice = (err && err.message) || 'Связь моргнула — обычный ответ.';
          if (omenControllerRef.current.runId !== nextRunId) return;
          if (omenControllerRef.current.settledRunId === nextRunId) {
            const ann = `Как лёг: Камень ${pickedOmen.land}. Кабан толкует: ${pickedOmen.verdict}. ${fallbackLine}`;
            setOmenSession({
              status: 'result',
              omen: pickedOmen,
              line: fallbackLine,
              question: aiState.question,
              aiPending: false,
              aiNotice: aiState.notice,
              runId: nextRunId,
              announcement: ann,
            });
          }
        });
    }

    if (prefersReducedMotionNow() || document.hidden) {
      finishRun(nextRunId, pickedOmen, fallbackLine, aiState);
      return;
    }

    setStagePhase('falling');
    setOmenSession({
      status: 'rolling',
      omen: pickedOmen,
      line: fallbackLine,
      question: useAi ? (oraclePayload.questionText || '') : '',
      aiPending: useAi,
      aiNotice: '',
      runId: nextRunId,
      announcement: omenSession.announcement,
    });

    clearTimeout(watchdogRef.current);
    watchdogRef.current = setTimeout(() => {
      finishRun(nextRunId, pickedOmen, fallbackLine, aiState);
    }, 950);

    try {
      animateStone(nextRunId, pickedOmen, fallbackLine, aiState);
    } catch (err) {
      finishRun(nextRunId, pickedOmen, fallbackLine, aiState);
    }
  };

  const ask = () => startOmenRun(null);

  // Голосовая запись вопроса
  const startVoiceRecording = async (skipPinCheck) => {
    if (away || omenControllerRef.current.inFlight || recording) return;
    setRecError('');

    const storedPin = readStoredOraclePin();
    if (storedPin && storedPin !== oraclePin) setOraclePin(storedPin);
    if (!skipPinCheck && oraclePinRequired && !storedPin) {
      setPendingActionAfterPin('voice');
      setPinPromptOpen(true);
      return;
    }

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof window.MediaRecorder === 'undefined') {
      setRecError('Браузер не даёт записать голос — задай вопрос текстом ниже.');
      setTextMode(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickRecorderMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      recCancelRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const wasCancelled = recCancelRef.current;
        const rawMime = recorder.mimeType || mimeType || 'audio/webm';
        const parts = chunksRef.current.slice();
        chunksRef.current = [];
        stopMediaTracks();

        if (wasCancelled) return;
        if (!parts.length) {
          setRecError('Запись вышла пустой — попробуй ещё раз или напиши вопрос.');
          return;
        }
        try {
          const blob = new Blob(parts, { type: rawMime });
          if (blob.size < 250) {
            setRecError('Слишком короткая запись — скажи пару слов и нажми «Бросить Серого».');
            return;
          }
          const audioBase64 = await blobToBase64(blob);
          startOmenRun({ audioBase64, audioMimeType: rawMime });
        } catch (err) {
          setRecError('Не удалось обработать запись — попробуй текстом.');
        }
      };

      recorder.start();
      setRecording(true);
      setRecSec(0);
      setTextMode(false);

      const startedAt = Date.now();
      clearInterval(recTimerRef.current);
      recTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setRecSec(elapsed);
        if (elapsed >= MAX_REC_SECONDS && recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
      }, 250);
    } catch (err) {
      stopMediaTracks();
      setRecError('Нет доступа к микрофону. Разреши его в браузере или напиши вопрос текстом.');
      setTextMode(true);
    }
  };

  const finishVoiceAndRoll = () => {
    recCancelRef.current = false;
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    } else {
      stopMediaTracks();
    }
  };

  const cancelVoiceRecording = () => {
    recCancelRef.current = true;
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    } else {
      stopMediaTracks();
    }
  };

  const submitTextQuestion = (e) => {
    if (e) e.preventDefault();
    const q = textQuestion.trim();
    if (!q || away || omenControllerRef.current.inFlight) return;
    const storedPin = readStoredOraclePin();
    if (storedPin && storedPin !== oraclePin) setOraclePin(storedPin);
    if (oraclePinRequired && !storedPin) {
      setPendingActionAfterPin('text');
      setPinPromptOpen(true);
      return;
    }
    setTextQuestion('');
    setTextMode(false);
    startOmenRun({ questionText: q });
  };

  const confirmOraclePin = (e) => {
    if (e) e.preventDefault();
    const cleaned = pinDraft.trim();
    if (!cleaned) return;
    saveStoredOraclePin(cleaned);
    setOraclePin(cleaned);
    setPinDraft('');
    setPinPromptOpen(false);
    setRecError('');
    const nextAction = pendingActionAfterPin;
    setPendingActionAfterPin(null);
    if (nextAction === 'voice') {
      startVoiceRecording(true);
    } else if (nextAction === 'text' && textQuestion.trim()) {
      const q = textQuestion.trim();
      setTextQuestion('');
      setTextMode(false);
      startOmenRun({ questionText: q, pinOverride: cleaned });
    }
  };

  const fetchLocal = () => {
    const ctrl = omenControllerRef.current;
    ctrl.runId += 1;
    ctrl.settledRunId = ctrl.runId;
    ctrl.inFlight = false;
    activeRunRef.current = null;
    cancelAnimationFrame(rafRef.current);
    clearTimeout(watchdogRef.current);
    setDisplayPose('idle');
    setStagePhase('idle');
    resetVisuals('idle');
    setOmenSession({
      status: 'idle',
      omen: null,
      line: '',
      question: '',
      aiPending: false,
      aiNotice: '',
      runId: ctrl.runId,
      announcement: '',
    });
  };

  const fetchGrey = () => {
    fetchLocal();
    patch((s) => ({ thrown: false, conds: { ...s.conds, lost: false } }));
  };

  const isRolling = omenSession.status === 'rolling' || stagePhase === 'picking' || stagePhase === 'falling' || stagePhase === 'settling';
  const showResult = !away && omenSession.status === 'result' && Boolean(omenSession.omen);
  const rolledAway = showResult && omenSession.omen.id === 'roll';
  const currentOmen = omenSession.omen;
  const tone = currentOmen ? (OMEN_TONE[currentOmen.tone] || OMEN_TONE.mute) : null;

  const activeStoneSrc = STONE_IMAGES[displayPose] || STONE_IMAGES.idle;
  const stoneImgBroken = Boolean(brokenImgs[activeStoneSrc]);
  const bgImgBroken = Boolean(brokenImgs['assets/ground-bg.png']);

  const markImgBroken = (src) => {
    setBrokenImgs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const handleStageTap = () => {
    if (recording) {
      finishVoiceAndRoll();
    } else if (away) {
      fetchGrey();
    } else if (rolledAway) {
      fetchLocal();
    } else {
      ask();
    }
  };

  const formatTimer = (sec) => `0:${String(Math.min(sec, MAX_REC_SECONDS)).padStart(2, '0')}`;

  return (
    <React.Fragment>
      {/* Заголовок вкладки — как в выбранном макете */}
      <div style={{ marginBottom: 4 }}>
        <h1 className="grey-hero-title">Серый</h1>
        <p className="grey-hero-sub">Спросить и выслушать тишину</p>
      </div>

      {/* Живая сцена камня на тёмной земле */}
      <div className="stone-stage">
        {!bgImgBroken && (
          <img
            src="assets/ground-bg.png"
            alt=""
            aria-hidden="true"
            className="stone-stage-bg"
            onError={() => markImgBroken('assets/ground-bg.png')}
          />
        )}

        {away ? (
          <div style={{
            position: 'relative', zIndex: 4, height: '100%',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            padding: '20px 24px', textAlign: 'center',
            background: 'rgba(21, 27, 28, 0.72)',
          }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--danger-hi)', marginBottom: 6 }}>
              Серого нет
            </div>
            <div style={{ fontSize: 15, color: 'var(--fg-muted)', maxWidth: 300, lineHeight: 1.45 }}>
              {state.thrown
                ? 'Ты метнул бога во врага. Без камня воли не спросишь — сперва догони.'
                : 'Серый потерян. Кабан стоит столбом и не свой, пока бог не вернётся.'}
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="stone-hit-btn"
            onClick={handleStageTap}
            disabled={isRolling}
            aria-label={recording ? 'Остановить запись и бросить Серого' : rolledAway ? 'Догнать Серого' : 'Спросить Серого — уронить камень'}
          >
            {!stoneImgBroken ? (
              <React.Fragment>
                <div ref={shadowRef} className="stone-shadow" aria-hidden="true" />
                <img
                  ref={stoneRef}
                  src={activeStoneSrc}
                  alt={showResult ? `Серый: камень ${currentOmen.land}` : 'Серый лежит на земле'}
                  className="stone-figure"
                  draggable="false"
                  onError={() => markImgBroken(activeStoneSrc)}
                />
              </React.Fragment>
            ) : (
              <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
                padding: '16px 22px', borderRadius: 'var(--r-2)',
                background: 'rgba(21, 27, 28, 0.84)', border: '1px solid var(--rule)',
                textAlign: 'center',
              }}>
                <Icon name="nav-grey" size={38} color="var(--fg-muted)" />
                <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--fg)' }}>
                  {showResult ? `Камень ${currentOmen.land}` : isRolling ? 'Камень падает…' : 'Серый лежит на земле'}
                </span>
              </div>
            )}
          </button>
        )}
      </div>

      {/* Однократное объявление результата для скринридера */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {omenSession.announcement}
      </div>

      {/* Блок наблюдения и толкования */}
      <div className="omen-readout">
        {away && (
          <div style={{ paddingTop: 6 }}>
            <div style={{ fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--danger-hi)', fontWeight: 600 }}>
              Бог не в руках
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--fg)', marginTop: 4 }}>
              Верни Серого, чтобы спросить
            </div>
          </div>
        )}

        {!away && !isRolling && !showResult && (
          <div style={{ paddingTop: 6 }}>
            <div style={{ fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--fg-muted)', fontWeight: 500 }}>
              Как лёг
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--fg)', marginTop: 3, lineHeight: 1.18 }}>
              Серый ждёт в ладони
            </div>
            <div style={{ fontSize: 15, color: 'var(--fg-muted)', marginTop: 10, lineHeight: 1.45 }}>
              Серый отвечает молчанием. Ты — толкуешь. Урони камень и смотри, как лёг.
            </div>
          </div>
        )}

        {!away && isRolling && (
          <div style={{ paddingTop: 6 }}>
            <div style={{ fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--fg-muted)', fontWeight: 500 }}>
              Как лёг
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--fg-muted)', marginTop: 3, lineHeight: 1.18 }}>
              Камень падает…
            </div>
            <div style={{ fontSize: 15, color: 'var(--fg-faint)', marginTop: 10, lineHeight: 1.45 }}>
              Слушаем тишину.
            </div>
          </div>
        )}

        {showResult && currentOmen && (
          <div key={omenSession.runId} className="omen-fade-in">
            <div style={{ fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--fg-muted)', fontWeight: 500 }}>
              Как лёг
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--fg)', marginTop: 3, lineHeight: 1.16 }}>
              Камень {currentOmen.land}
            </div>

            {omenSession.question && (
              <div style={{ marginTop: 8, fontSize: 13.5, color: 'var(--fg-faint)', lineHeight: 1.4, overflowWrap: 'anywhere' }}>
                Вопрос: «{omenSession.question}»
              </div>
            )}

            <div style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 8px' }}>
                <span style={{ fontSize: 14, color: 'var(--fg-muted)' }}>Кабан толкует</span>
                <span style={{ fontSize: 14, fontWeight: 600, color: tone.color }}>
                  · {currentOmen.verdict}
                </span>
              </div>
              {omenSession.aiPending ? (
                <p style={{ margin: '5px 0 0', fontSize: 15.5, color: 'var(--fg-muted)', lineHeight: 1.5 }}>
                  Кабан чешет затылок и прикидывает, что бы это значило…
                </p>
              ) : (
                <p style={{ margin: '5px 0 0', fontSize: 16, color: 'var(--fg)', lineHeight: 1.5, overflowWrap: 'anywhere' }}>
                  {omenSession.line}
                </p>
              )}
              {omenSession.aiNotice && (
                <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--fg-faint)' }}>
                  {omenSession.aiNotice}
                </div>
              )}
              {!omenSession.aiPending && imageGenEnabled && typeof openArtStudio === 'function' && (
                <div style={{ marginTop: 10 }}>
                  <Btn
                    variant="ghost"
                    size="sm"
                    onClick={() => openArtStudio({
                      mode: 'vision',
                      style: 'grim',
                      allowStyleChoice: true,
                      editableSubject: true,
                      title: 'Сцена гадания',
                      subject: omenSession.question
                        ? `Вопрос: ${omenSession.question}. Ответ Кабана: ${omenSession.line}`
                        : omenSession.line,
                      extra: `Исход гадания: камень ${currentOmen.land} (${currentOmen.verdict.toLowerCase()}).`,
                      artKey: 'vision:' + omenSession.runId,
                    })}
                  >
                    <Icon name="image" size={15} /> Что привиделось Кабану
                  </Btn>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Основные действия гадания */}
      <div style={{ marginTop: 18 }}>
        {!away && !recording && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 10,
            padding: '7px 10px',
            borderRadius: 'var(--r-1)',
            background: 'var(--surface)',
            border: '1px solid var(--hairline)',
          }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, color: 'var(--fg-muted)', minWidth: 0 }}>
              <Icon name="mace" size={15} color={holderAssembled ? 'var(--fg)' : 'var(--fg-faint)'} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {holderAssembled ? 'Серый застёгнут в держале (3d+3)' : 'Держало расстёгнуто · Серый на руках'}
              </span>
            </span>
            <Btn
              variant="ghost"
              size="sm"
              onClick={() => patch({ holderAssembled: !holderAssembled })}
              style={{ flex: 'none' }}
            >
              {holderAssembled ? 'Расстегнуть' : 'Застегнуть'}
            </Btn>
          </div>
        )}
        {away ? (
          <Btn variant="prim" size="lg" onClick={fetchGrey} style={{ width: '100%' }}>
            Догнать и вернуть Серого
          </Btn>
        ) : recording ? (
          <div style={{
            padding: '12px 14px',
            borderRadius: 'var(--r-2)',
            background: 'var(--surface)',
            border: '1px solid var(--danger-ring)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14.5, fontWeight: 600, color: 'var(--fg)' }}>
                <span className="rec-dot" aria-hidden="true" />
                <span>Говори вопрос Серому…</span>
              </span>
              <span className="t-num" style={{ fontSize: 13.5, color: 'var(--fg-muted)' }}>
                {formatTimer(recSec)} / 0:{MAX_REC_SECONDS}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn variant="prim" onClick={finishVoiceAndRoll} style={{ flex: 1 }}>
                <Icon name="stop" size={16} /> Бросить Серого
              </Btn>
              <Btn variant="ghost" onClick={cancelVoiceRecording}>
                Отмена
              </Btn>
            </div>
          </div>
        ) : (
          <React.Fragment>
            {rolledAway ? (
              <Btn variant="prim" size="lg" onClick={fetchLocal} style={{ width: '100%' }}>
                Догнать Серого
              </Btn>
            ) : (
              <Btn
                variant="prim"
                size="lg"
                onClick={ask}
                disabled={isRolling}
                style={{ width: '100%' }}
              >
                {isRolling
                  ? 'Камень падает…'
                  : holderAssembled
                    ? 'Расстегнуть держало и спросить'
                    : showResult
                      ? 'Спросить снова'
                      : 'Спросить Серого'}
              </Btn>
            )}

            {voiceOracleEnabled && !rolledAway && (
              <div style={{ marginTop: 10 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Btn
                    variant="sec"
                    onClick={() => startVoiceRecording(false)}
                    disabled={isRolling || Boolean(omenSession.aiPending)}
                    style={{ flex: 1 }}
                  >
                    <Icon name="mic" size={17} />
                    <span>Спросить вслух</span>
                  </Btn>
                  <Btn
                    variant="ghost"
                    onClick={() => { setTextMode((v) => !v); setRecError(''); }}
                    disabled={isRolling || Boolean(omenSession.aiPending)}
                    ariaLabel="Задать вопрос текстом"
                    style={{ padding: '0 13px' }}
                  >
                    <Icon name="edit" size={17} />
                  </Btn>
                </div>

                {pinPromptOpen && (
                  <form
                    onSubmit={confirmOraclePin}
                    style={{
                      marginTop: 8,
                      padding: '10px 12px',
                      borderRadius: 'var(--r-2)',
                      background: 'var(--surface)',
                      border: '1px solid var(--rule)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div style={{ fontSize: 13.5, color: 'var(--fg-muted)' }}>
                      Введи пин-код один раз — запомнится на этом устройстве.
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="password"
                        inputMode="numeric"
                        placeholder="Пин-код…"
                        aria-label="Пин-код для голосового гадания"
                        value={pinDraft}
                        onChange={(e) => setPinDraft(e.target.value)}
                        className="ui-input t-num"
                        style={{ flex: 1 }}
                      />
                      <Btn variant="prim" type="submit" disabled={!pinDraft.trim()}>
                        Открыть
                      </Btn>
                      <Btn variant="ghost" onClick={() => { setPinPromptOpen(false); setPendingActionAfterPin(null); }}>
                        <Icon name="x" size={16} />
                      </Btn>
                    </div>
                  </form>
                )}

                {textMode && (
                  <form onSubmit={submitTextQuestion} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <input
                      type="text"
                      className="ui-input"
                      placeholder="Спросить словами, например: лезть в склеп?"
                      aria-label="Вопрос для Кабана и Серого"
                      value={textQuestion}
                      onChange={(e) => setTextQuestion(e.target.value)}
                      maxLength={300}
                      style={{ flex: 1 }}
                    />
                    <Btn variant="prim" type="submit" disabled={!textQuestion.trim() || isRolling}>
                      Бросить
                    </Btn>
                  </form>
                )}

                {recError && (
                  <div role="alert" style={{ marginTop: 8, fontSize: 13.5, color: 'var(--danger-hi)', lineHeight: 1.4 }}>
                    {recError}
                  </div>
                )}
              </div>
            )}
          </React.Fragment>
        )}
      </div>

      {/* Быстрые проверки Воля 13 | Бесстрашие 17 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1px 1fr',
        alignItems: 'stretch',
        marginTop: 22,
        paddingTop: 6,
        paddingBottom: 6,
      }}>
        <button
          type="button"
          onClick={() => roll('Проверка Воли', 13)}
          style={quickCheckBtn}
        >
          <span style={quickCheckLabel}>Воля</span>
          <span className="t-num" style={quickCheckVal}>13</span>
        </button>

        <div style={{ background: 'var(--hairline)', margin: '6px 0' }} aria-hidden="true" />

        <button
          type="button"
          onClick={() => roll('Проверка страха (Бесстрашие +4)', 17)}
          style={{ ...quickCheckBtn, paddingLeft: 20 }}
        >
          <span style={quickCheckLabel}>Бесстрашие</span>
          <span className="t-num" style={quickCheckVal}>17</span>
        </button>
      </div>
      <p style={{ margin: '6px 0 22px', fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
        Страх бросаем от Воли с бонусом Бесстрашия (13 + 4). Серый своих в панику не пускает.
      </p>

      {/* Остальные существующие броски 3d6 */}
      <Section
        title="Бросок 3d6"
        subtitle="Нажми навык или характеристику — в GURPS успех при сумме меньше или равной цели."
        right={<span style={{ fontSize: 13, color: 'var(--fg-muted)' }}>меньше — лучше</span>}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {window.CHAR.attrs.map((a) => (
            <button
              type="button"
              key={a.k}
              onClick={() => roll('Проверка · ' + a.k, a.roll)}
              style={rollChip}
            >
              <span>{a.k}</span>
              <span className="t-num" style={rollChipNum}>{a.roll}</span>
            </button>
          ))}
          {window.CHAR.derived.filter((d) => d.roll).map((d) => (
            <button
              type="button"
              key={d.k}
              onClick={() => roll('Проверка · ' + d.k, d.roll)}
              style={rollChip}
            >
              <span>{d.k}</span>
              <span className="t-num" style={rollChipNum}>{d.roll}</span>
            </button>
          ))}
          {window.CHAR.skills.map((s) => (
            <button
              type="button"
              key={s.name}
              onClick={() => roll('Навык · ' + s.name, s.lvl)}
              style={rollChip}
            >
              <span>{s.name}</span>
              <span className="t-num" style={rollChipNum}>{s.lvl}</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <input
            type="number"
            inputMode="numeric"
            placeholder="Своя цель…"
            aria-label="Своя цель для броска 3d6"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && target) roll('Цель ' + target, +target); }}
            className="ui-input"
            style={{ flex: 1 }}
          />
          <Btn
            variant="sec"
            onClick={() => { if (target) roll('Цель ' + target, +target); }}
            disabled={!target}
          >
            Бросить
          </Btn>
        </div>
      </Section>
    </React.Fragment>
  );
};

const quickCheckBtn = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  justifyContent: 'center',
  gap: 2,
  padding: '8px 12px 8px 2px',
  border: 0,
  background: 'transparent',
  cursor: 'pointer',
  textAlign: 'left',
  borderRadius: 'var(--r-1)',
};

const quickCheckLabel = {
  fontSize: 16,
  fontWeight: 400,
  color: 'var(--fg-muted)',
  lineHeight: 1.3,
};

const quickCheckVal = {
  fontSize: 38,
  fontWeight: 700,
  color: 'var(--fg)',
  lineHeight: 1.08,
  letterSpacing: '-0.02em',
};

const rollChip = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 7,
  minHeight: 38,
  padding: '7px 12px',
  borderRadius: 'var(--r-1)',
  border: '1px solid var(--rule)',
  background: 'var(--surface)',
  color: 'var(--fg)',
  fontSize: 14,
  lineHeight: 1.2,
  cursor: 'pointer',
};

const rollChipNum = {
  fontWeight: 700,
  color: 'var(--fg-strong)',
};

Object.assign(window, { GreyPage });
