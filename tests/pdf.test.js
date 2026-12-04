'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SITE_DIR = path.join(__dirname, '..', 'site');

function loadSiteGlobals() {
  globalThis.window = globalThis;
  const dataCode = fs.readFileSync(path.join(SITE_DIR, 'data.js'), 'utf8');
  vm.runInThisContext(dataCode, { filename: 'data.js' });
  const PDFLib = require(path.join(SITE_DIR, 'vendor', 'pdf-lib.min.js'));
  const fontkit = require(path.join(SITE_DIR, 'vendor', 'fontkit.umd.min.js'));
  const StoreCore = require(path.join(SITE_DIR, 'store.js'));
  const PdfExportCore = require(path.join(SITE_DIR, 'pdf-export.js'));
  return { CHAR: globalThis.CHAR, GM_PROPOSALS: globalThis.GM_PROPOSALS, PDFLib, fontkit, StoreCore, PdfExportCore };
}

const { CHAR, GM_PROPOSALS, PDFLib, fontkit, StoreCore, PdfExportCore } = loadSiteGlobals();

function fsLoadAsset(relPath) {
  const abs = path.join(SITE_DIR, relPath);
  return Promise.resolve(new Uint8Array(fs.readFileSync(abs)));
}

test('1. PDF builds valid A4 document with embedded fonts, live state, and zero mutation', async () => {
  const state = StoreCore.defaults(CHAR);
  state.hp = 14;
  state.fp = 11;
  state.offerings = 7;
  state.conds.reel = true;
  state.inv.push({ name: 'Крепкая верёвка', note: '10 ярдов\nс узлами', cat: 'Прочее' });

  const beforeStateJson = JSON.stringify(state);
  const beforeCharJson = JSON.stringify(CHAR);

  const res = await PdfExportCore.buildKabanPdfBytes({
    char: CHAR,
    state,
    proposals: GM_PROPOSALS,
    PDFLib,
    fontkit,
    loadAsset: fsLoadAsset,
    now: new Date('2026-12-04T12:00:00Z'),
  });

  // Состояние не изменилось
  assert.equal(JSON.stringify(state), beforeStateJson);
  assert.equal(JSON.stringify(CHAR), beforeCharJson);

  // Корректный заголовок PDF, имя файла по Europe/Moscow, без потерянных иллюстраций
  assert.equal(res.filename, 'kaban-character-sheet-2026-12-04.pdf');
  assert.equal(res.moscowDate.ru, '04.12.2026');
  assert.equal(res.missingImages.length, 0);
  assert.ok(res.pageCount >= 3, `Expected at least 3 pages, got ${res.pageCount}`);
  assert.equal(Buffer.from(res.bytes.slice(0, 5)).toString('ascii'), '%PDF-');

  // Проверка перезагрузкой через pdf-lib: все страницы формата A4
  const loaded = await PDFLib.PDFDocument.load(res.bytes);
  assert.equal(loaded.getPageCount(), res.pageCount);
  const firstPage = loaded.getPage(0);
  assert.ok(Math.abs(firstPage.getWidth() - 595.28) < 1);
  assert.ok(Math.abs(firstPage.getHeight() - 841.89) < 1);
});

test('2. PDF gracefully degrades to text-only when decorative images fail to load', async () => {
  const state = StoreCore.defaults(CHAR);
  const res = await PdfExportCore.buildKabanPdfBytes({
    char: CHAR,
    state,
    proposals: GM_PROPOSALS,
    PDFLib,
    fontkit,
    loadAsset: async (relPath) => {
      if (relPath.endsWith('.png')) {
        throw new Error('Simulated 404 for image');
      }
      return fsLoadAsset(relPath);
    },
  });

  assert.equal(res.missingImages.length, 2);
  assert.ok(res.pageCount >= 3);
  assert.equal(Buffer.from(res.bytes.slice(0, 5)).toString('ascii'), '%PDF-');
});

test('3. PDF paginates long inventory without crashing or dropping pages', async () => {
  const state = StoreCore.defaults(CHAR);
  for (let i = 1; i <= 35; i++) {
    state.inv.push({
      name: `Каменный трофей #${i} с очень длинным названием для проверки переноса строк в таблице`,
      note: `Подробность строки ${i}\nВторая строка заметки`,
      cat: 'Прочее',
    });
  }

  const res = await PdfExportCore.buildKabanPdfBytes({
    char: CHAR,
    state,
    proposals: GM_PROPOSALS,
    PDFLib,
    fontkit,
    loadAsset: fsLoadAsset,
  });

  assert.ok(res.pageCount >= 4, `Expected pagination to 4+ pages, got ${res.pageCount}`);
});
