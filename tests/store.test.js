const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Загружаем site/data.js в глобальный контекст, как в браузере
globalThis.window = globalThis;
const dataCode = fs.readFileSync(path.join(__dirname, '..', 'site', 'data.js'), 'utf8');
vm.runInThisContext(dataCode, { filename: 'data.js' });
const StoreCore = require(path.join(__dirname, '..', 'site', 'store.js'));

function makeMemoryStorage(initial = {}, opts = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) {
      if (opts.failOnSet && opts.failOnSet(k, v)) {
        throw new Error('QuotaExceededError');
      }
      map.set(k, String(v));
    },
    removeItem(k) { map.delete(k); },
    dump() { return Object.fromEntries(map.entries()); },
  };
}

test('first launch without data creates empty chronicle section', () => {
  const storage = makeMemoryStorage();
  const loaded = StoreCore.loadFromStorage(storage, globalThis.CHAR);
  assert.equal(loaded.needsMigration, false);
  assert.equal(loaded.loadError, null);
  assert.deepEqual(loaded.state.chronicle, { entries: [], promises: [], pin: null });
  assert.equal(loaded.state.hp, 20);
  assert.equal(loaded.state.fp, 13);
});

test('existing v1 storage loads without immediate overwrite and saves pre-migration backup on first commit', () => {
  const v1Raw = JSON.stringify({
    hp: 14,
    fp: 9,
    conds: { reel: true, stun: false, prone: false, lost: false },
    enemies: [{ name: 'Гоблин', hp: 5 }],
    inv: [{ name: 'Серый (священный булыжник)', note: 'бог', icon: 'rock', cat: 'Святыни', sacred: true }],
    offerings: 7,
    thrown: false,
  });
  const storage = makeMemoryStorage({ [StoreCore.KEY]: v1Raw });

  const loaded = StoreCore.loadFromStorage(storage, globalThis.CHAR);
  assert.equal(loaded.needsMigration, true);
  assert.equal(loaded.rawBeforeMigration, v1Raw);
  // Хранилище ещё не изменено до первого действия
  assert.equal(storage.getItem(StoreCore.KEY), v1Raw);
  assert.equal(storage.getItem(StoreCore.BACKUP_KEY), null);
  assert.equal(loaded.state.hp, 14);
  assert.equal(loaded.state.offerings, 7);
  assert.deepEqual(loaded.state.chronicle, { entries: [], promises: [], pin: null });

  // Первая запись сохраняет резервную копию исходного v1 и атомарно записывает v2
  const next = { ...loaded.state, hp: 13 };
  StoreCore.commitToStorage(storage, next, { saveBackupBeforeWrite: true, onlyIfNoBackup: true, char: globalThis.CHAR });
  assert.equal(storage.getItem(StoreCore.BACKUP_KEY), v1Raw);
  const persisted = JSON.parse(storage.getItem(StoreCore.KEY));
  assert.equal(persisted.hp, 13);
  assert.equal(persisted._schema, 2);
  assert.deepEqual(persisted.chronicle, { entries: [], promises: [], pin: null });
});

test('storage write failure keeps previous storage state intact', () => {
  const v1Raw = JSON.stringify({ hp: 18, fp: 11, offerings: 4 });
  const storage = makeMemoryStorage(
    { [StoreCore.KEY]: v1Raw },
    { failOnSet: (k) => k === StoreCore.KEY }
  );
  const loaded = StoreCore.loadFromStorage(storage, globalThis.CHAR);
  assert.throws(() => {
    StoreCore.commitToStorage(storage, { ...loaded.state, hp: 10 }, { saveBackupBeforeWrite: true, char: globalThis.CHAR });
  }, /QuotaExceededError/);
  // Исходное хранилище осталось нетронутым
  assert.equal(storage.getItem(StoreCore.KEY), v1Raw);
});

test('v2 export always includes explicit empty arrays and null pin when empty', () => {
  const base = StoreCore.defaults(globalThis.CHAR);
  const exported = StoreCore.buildExportPayload(base);
  assert.equal(exported._app, 'kaban-sheet');
  assert.equal(exported._v, 2);
  assert.deepEqual(exported.chronicle, { entries: [], promises: [], pin: null });
  assert.equal(exported.state.hp, 20);
});

test('old v1 export file preserves existing local chronicle data on device', () => {
  const current = {
    ...StoreCore.defaults(globalThis.CHAR),
    hp: 20,
    chronicle: {
      entries: [{ id: 'e1', fact: 'Встретили путника', interpretation: '', takeaway: '', isLesson: false, session: '', createdAt: 100, updatedAt: 100 }],
      promises: [{ id: 'p1', text: 'Вернуть нож', to: 'Товарищу', status: 'open', outcomeNote: '', sourceEntryId: 'e1', createdAt: 101, updatedAt: 101 }],
      pin: { type: 'entry', id: 'e1' },
    },
  };
  const oldV1Export = {
    _app: 'kaban-sheet',
    _v: 1,
    savedAt: 1782555850368,
    state: {
      hp: 12,
      fp: 13,
      conds: { reel: false, stun: false, prone: false, lost: false },
      enemies: [],
      inv: globalThis.CHAR.inventory,
      offerings: 9,
      thrown: false,
    },
  };

  const candidate = StoreCore.buildImportCandidate(oldV1Export, current, globalThis.CHAR);
  assert.equal(candidate.hp, 12);
  assert.equal(candidate.offerings, 9);
  assert.equal(candidate.chronicle.entries.length, 1);
  assert.equal(candidate.chronicle.entries[0].id, 'e1');
  assert.equal(candidate.chronicle.promises.length, 1);
  assert.deepEqual(candidate.chronicle.pin, { type: 'entry', id: 'e1' });
});

test('new v2 export restores full state and chronicle into a clean profile', () => {
  const populated = {
    ...StoreCore.defaults(globalThis.CHAR),
    hp: 16,
    fp: 10,
    offerings: 5,
    chronicle: {
      entries: [
        { id: 'shared-id', fact: 'Случай у моста', interpretation: 'Серый молчал', takeaway: 'Сначала смотреть под ноги', isLesson: true, session: 'Сессия 2', createdAt: 200, updatedAt: 200 },
      ],
      promises: [
        // Совпадающий ID у записи жития и обещания допустим
        { id: 'shared-id', text: 'Проверить верёвку', to: 'Спутнице', status: 'open', outcomeNote: '', sourceEntryId: 'shared-id', createdAt: 205, updatedAt: 205 },
      ],
      pin: { type: 'promise', id: 'shared-id' },
    },
  };
  const exported = StoreCore.buildExportPayload(populated);
  const clean = StoreCore.defaults(globalThis.CHAR);
  const restored = StoreCore.buildImportCandidate(exported, clean, globalThis.CHAR);

  assert.equal(restored.hp, 16);
  assert.equal(restored.fp, 10);
  assert.equal(restored.offerings, 5);
  assert.equal(restored.chronicle.entries[0].fact, 'Случай у моста');
  assert.equal(restored.chronicle.entries[0].isLesson, true);
  assert.equal(restored.chronicle.promises[0].id, 'shared-id');
  assert.equal(restored.chronicle.promises[0].sourceEntryId, 'shared-id');
  assert.deepEqual(restored.chronicle.pin, { type: 'promise', id: 'shared-id' });
  const resolved = StoreCore.resolvePinTarget(restored.chronicle.pin, globalThis.CHAR, restored.chronicle);
  assert.equal(resolved.type, 'promise');
  assert.equal(resolved.title, 'Спутнице: Проверить верёвку');
});

test('dangling promise sourceEntryId and dangling pin target are cleaned on import', () => {
  const payload = {
    _app: 'kaban-sheet',
    _v: 2,
    state: { hp: 20, fp: 13 },
    chronicle: {
      entries: [],
      promises: [
        { id: 'p1', text: 'Помочь', to: '', status: 'open', outcomeNote: '', sourceEntryId: 'missing-entry', createdAt: 1, updatedAt: 1 },
      ],
      pin: { type: 'entry', id: 'missing-entry' },
    },
  };
  const candidate = StoreCore.buildImportCandidate(payload, StoreCore.defaults(globalThis.CHAR), globalThis.CHAR);
  assert.equal(candidate.chronicle.promises[0].sourceEntryId, null);
  assert.equal(candidate.chronicle.pin, null);
});

test('partial chronicle section or duplicate IDs within same type reject entire import', () => {
  const current = StoreCore.defaults(globalThis.CHAR);

  // Частичная секция (нет pin)
  assert.throws(() => {
    StoreCore.buildImportCandidate({
      _app: 'kaban-sheet',
      _v: 2,
      state: { hp: 10 },
      chronicle: { entries: [], promises: [] },
    }, current, globalThis.CHAR);
  }, /частично/);

  // Версия 2 без секции chronicle
  assert.throws(() => {
    StoreCore.buildImportCandidate({
      _app: 'kaban-sheet',
      _v: 2,
      state: { hp: 10 },
    }, current, globalThis.CHAR);
  }, /отсутствует секция/);

  // Дубликат ID внутри entries
  assert.throws(() => {
    StoreCore.buildImportCandidate({
      _app: 'kaban-sheet',
      _v: 2,
      state: { hp: 10 },
      chronicle: {
        entries: [
          { id: 'dup', fact: 'Один', createdAt: 1, updatedAt: 1 },
          { id: 'dup', fact: 'Два', createdAt: 2, updatedAt: 2 },
        ],
        promises: [],
        pin: null,
      },
    }, current, globalThis.CHAR);
  }, /Повторяющийся идентификатор/);

  // Дубликат ID внутри promises
  assert.throws(() => {
    StoreCore.buildImportCandidate({
      _app: 'kaban-sheet',
      _v: 2,
      state: { hp: 10 },
      chronicle: {
        entries: [],
        promises: [
          { id: 'pdup', text: 'Раз', status: 'open', createdAt: 1, updatedAt: 1 },
          { id: 'pdup', text: 'Два', status: 'kept', createdAt: 2, updatedAt: 2 },
        ],
        pin: null,
      },
    }, current, globalThis.CHAR);
  }, /Повторяющийся идентификатор/);

  // Неверный тип в pin
  assert.throws(() => {
    StoreCore.buildImportCandidate({
      _app: 'kaban-sheet',
      _v: 2,
      state: { hp: 10 },
      chronicle: {
        entries: [],
        promises: [],
        pin: { type: 'skill', id: 'Драка' },
      },
    }, current, globalThis.CHAR);
  }, /Недопустимый тип цели/);
});

test('holderAssembled defaults to true, persists across storage, and stays backwards-compatible on import', () => {
  const storage = makeMemoryStorage();
  const initial = StoreCore.loadFromStorage(storage, globalThis.CHAR);
  assert.equal(initial.state.holderAssembled, true);

  StoreCore.commitToStorage(storage, { ...initial.state, holderAssembled: false }, { char: globalThis.CHAR });
  const reloaded = StoreCore.loadFromStorage(storage, globalThis.CHAR);
  assert.equal(reloaded.state.holderAssembled, false);

  const exported = StoreCore.buildExportPayload(reloaded.state);
  assert.equal(exported.state.holderAssembled, false);
  const restored = StoreCore.buildImportCandidate(exported, initial.state, globalThis.CHAR);
  assert.equal(restored.holderAssembled, false);

  // Old v2 export without holderAssembled still imports with default true
  const legacyV2 = { _app: 'kaban-sheet', _v: 2, state: { hp: 18, fp: 12 }, chronicle: { entries: [], promises: [], pin: null } };
  const fromLegacy = StoreCore.buildImportCandidate(legacyV2, initial.state, globalThis.CHAR);
  assert.equal(fromLegacy.holderAssembled, true);

  // Invalid type rejected
  assert.throws(() => {
    StoreCore.buildImportCandidate({ _app: 'kaban-sheet', _v: 2, state: { hp: 18, holderAssembled: 'yes' }, chronicle: { entries: [], promises: [], pin: null } }, initial.state, globalThis.CHAR);
  }, /holderAssembled/);
});
