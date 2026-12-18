/* store.js — персистентное состояние Кабана в localStorage.
   Ключ хранения сохраняется: kaban_sheet_v1 (единый атомарный объект).
   Поддерживает v1-совместимость, безопасную миграцию с резервной копией,
   секцию chronicle (житие, обещания, закладка), строгую валидацию импорта. */

(function (globalScope) {
  const KEY = 'kaban_sheet_v1';
  const BACKUP_KEY = 'kaban_sheet_v1_backup_pre_v2';
  const DEFENSE_PIN_ID = 'defense-ref';
  const VALID_PROMISE_STATUS = new Set(['open', 'kept', 'failed']);
  const VALID_PIN_TYPES = new Set(['attack', 'defense', 'entry', 'promise']);

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function createId(prefix) {
    const p = prefix ? String(prefix) + '_' : '';
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return p + crypto.randomUUID();
    }
    const rnd = Math.random().toString(36).slice(2, 10);
    return p + Date.now().toString(36) + '_' + rnd;
  }

  function emptyChronicle() {
    return { entries: [], promises: [], pin: null };
  }

  function defaults(char) {
    const c = char || globalScope.CHAR;
    return {
      hp: c.hp,
      fp: c.fp,
      conds: { reel: false, stun: false, prone: false, lost: false },
      enemies: [],
      inv: c.inventory.map((it) => ({ ...it })),
      offerings: 3,
      thrown: false,
      holderAssembled: true,
      chronicle: emptyChronicle(),
    };
  }

  function getCoreState(state) {
    return {
      hp: state.hp,
      fp: state.fp,
      conds: {
        reel: !!(state.conds && state.conds.reel),
        stun: !!(state.conds && state.conds.stun),
        prone: !!(state.conds && state.conds.prone),
        lost: !!(state.conds && state.conds.lost),
      },
      enemies: Array.isArray(state.enemies) ? state.enemies.map((e) => ({ ...e })) : [],
      inv: Array.isArray(state.inv) ? state.inv.map((it) => ({ ...it })) : [],
      offerings: typeof state.offerings === 'number' && Number.isFinite(state.offerings) ? state.offerings : 3,
      thrown: !!state.thrown,
      holderAssembled: state.holderAssembled !== undefined ? !!state.holderAssembled : true,
    };
  }

  function isPinTargetValid(pin, char, chronicle) {
    if (!pin || !isPlainObject(pin)) return false;
    if (!VALID_PIN_TYPES.has(pin.type) || typeof pin.id !== 'string' || !pin.id.trim()) return false;
    const c = char || globalScope.CHAR;
    const ch = chronicle || emptyChronicle();
    if (pin.type === 'attack') {
      return !!(c && Array.isArray(c.attacks) && c.attacks.some((a) => a.id === pin.id));
    }
    if (pin.type === 'defense') {
      return pin.id === DEFENSE_PIN_ID;
    }
    if (pin.type === 'entry') {
      return Array.isArray(ch.entries) && ch.entries.some((e) => e.id === pin.id);
    }
    if (pin.type === 'promise') {
      return Array.isArray(ch.promises) && ch.promises.some((p) => p.id === pin.id);
    }
    return false;
  }

  function resolvePinTarget(pin, char, chronicle) {
    if (!isPinTargetValid(pin, char, chronicle)) return null;
    const c = char || globalScope.CHAR;
    const ch = chronicle || emptyChronicle();
    if (pin.type === 'attack') {
      const atk = c.attacks.find((a) => a.id === pin.id);
      return {
        type: 'attack',
        id: atk.id,
        tab: 'fight',
        domId: 'pin-attack-' + atk.id,
        title: atk.name,
        subtitle: atk.skill + ' ' + atk.target + ' · ' + atk.dmg,
      };
    }
    if (pin.type === 'defense') {
      return {
        type: 'defense',
        id: DEFENSE_PIN_ID,
        tab: 'fight',
        domId: 'pin-defense-ref',
        title: 'Защита · справка',
        subtitle: 'Уворот 9 · Парир. 9 · СУ ' + c.dr,
      };
    }
    if (pin.type === 'entry') {
      const entry = ch.entries.find((e) => e.id === pin.id);
      return {
        type: 'entry',
        id: entry.id,
        tab: 'path',
        domId: 'pin-entry-' + entry.id,
        title: entry.fact,
        subtitle: entry.session ? 'Житие · ' + entry.session : 'Житие Кабана',
      };
    }
    if (pin.type === 'promise') {
      const pr = ch.promises.find((p) => p.id === pin.id);
      return {
        type: 'promise',
        id: pr.id,
        tab: 'path',
        domId: 'pin-promise-' + pr.id,
        title: pr.to ? pr.to + ': ' + pr.text : pr.text,
        subtitle: 'Держу слово',
        status: pr.status,
      };
    }
    return null;
  }

  function sanitizeChronicle(chronicle, char) {
    const ch = isPlainObject(chronicle) ? chronicle : emptyChronicle();
    const entries = Array.isArray(ch.entries) ? ch.entries.map((e) => ({ ...e })) : [];
    const entryIds = new Set(entries.map((e) => e.id));
    const promises = Array.isArray(ch.promises)
      ? ch.promises.map((p) => ({
          ...p,
          sourceEntryId: p.sourceEntryId && entryIds.has(p.sourceEntryId) ? p.sourceEntryId : null,
        }))
      : [];
    const nextCh = { entries, promises, pin: ch.pin || null };
    if (!isPinTargetValid(nextCh.pin, char, nextCh)) {
      nextCh.pin = null;
    } else {
      nextCh.pin = { type: nextCh.pin.type, id: nextCh.pin.id };
    }
    return nextCh;
  }

  // Строгая валидация новой секции chronicle (для импорта).
  // Частично заполненная секция, неверные типы или дубликаты ID внутри одного типа -> ошибка.
  function validateChronicleStrict(raw, char) {
    if (!isPlainObject(raw)) {
      throw new Error('Секция дополнительных данных имеет неверный формат.');
    }
    const hasEntries = Object.prototype.hasOwnProperty.call(raw, 'entries');
    const hasPromises = Object.prototype.hasOwnProperty.call(raw, 'promises');
    const hasPin = Object.prototype.hasOwnProperty.call(raw, 'pin');
    if (!hasEntries || !hasPromises || !hasPin) {
      throw new Error('Секция дополнительных данных заполнена частично.');
    }
    if (!Array.isArray(raw.entries) || !Array.isArray(raw.promises)) {
      throw new Error('Списки жития и обещаний должны быть массивами.');
    }

    const entryIds = new Set();
    const entries = raw.entries.map((item, idx) => {
      if (!isPlainObject(item)) {
        throw new Error('Запись жития #' + (idx + 1) + ' повреждена.');
      }
      if (typeof item.id !== 'string' || !item.id.trim()) {
        throw new Error('У записи жития #' + (idx + 1) + ' отсутствует идентификатор.');
      }
      if (entryIds.has(item.id)) {
        throw new Error('Повторяющийся идентификатор записи жития: ' + item.id);
      }
      entryIds.add(item.id);

      if (typeof item.fact !== 'string' || !item.fact.trim()) {
        throw new Error('У записи жития отсутствует текст «Как было».');
      }
      if (item.interpretation !== undefined && typeof item.interpretation !== 'string') {
        throw new Error('Неверный тип поля «Как понял Кабан».');
      }
      if (item.takeaway !== undefined && typeof item.takeaway !== 'string') {
        throw new Error('Неверный тип поля вывода.');
      }
      if (item.session !== undefined && typeof item.session !== 'string') {
        throw new Error('Неверный тип поля сессии.');
      }
      if (item.isLesson !== undefined && typeof item.isLesson !== 'boolean') {
        throw new Error('Неверный тип флага урока.');
      }
      if (item.createdAt !== undefined && (typeof item.createdAt !== 'number' || !Number.isFinite(item.createdAt))) {
        throw new Error('Неверная метка времени создания записи.');
      }
      if (item.updatedAt !== undefined && (typeof item.updatedAt !== 'number' || !Number.isFinite(item.updatedAt))) {
        throw new Error('Неверная метка времени обновления записи.');
      }

      const takeaway = (item.takeaway || '').trim();
      const createdAt = item.createdAt !== undefined ? item.createdAt : Date.now() - idx;
      const updatedAt = item.updatedAt !== undefined ? item.updatedAt : createdAt;

      return {
        id: item.id,
        fact: item.fact.trim(),
        interpretation: (item.interpretation || '').trim(),
        takeaway,
        isLesson: Boolean(item.isLesson) && Boolean(takeaway),
        session: (item.session || '').trim(),
        createdAt,
        updatedAt,
      };
    });

    const promiseIds = new Set();
    const promises = raw.promises.map((item, idx) => {
      if (!isPlainObject(item)) {
        throw new Error('Обещание #' + (idx + 1) + ' повреждено.');
      }
      if (typeof item.id !== 'string' || !item.id.trim()) {
        throw new Error('У обещания #' + (idx + 1) + ' отсутствует идентификатор.');
      }
      if (promiseIds.has(item.id)) {
        throw new Error('Повторяющийся идентификатор обещания: ' + item.id);
      }
      promiseIds.add(item.id);

      if (typeof item.text !== 'string' || !item.text.trim()) {
        throw new Error('У обещания отсутствует текст.');
      }
      if (item.to !== undefined && typeof item.to !== 'string') {
        throw new Error('Неверный тип поля «Кому».');
      }
      if (typeof item.status !== 'string' || !VALID_PROMISE_STATUS.has(item.status)) {
        throw new Error('Недопустимое состояние обещания.');
      }
      if (item.outcomeNote !== undefined && typeof item.outcomeNote !== 'string') {
        throw new Error('Неверный тип заметки об исходе.');
      }
      if (item.sourceEntryId !== undefined && item.sourceEntryId !== null && typeof item.sourceEntryId !== 'string') {
        throw new Error('Неверный тип ссылки на запись жития.');
      }
      if (item.createdAt !== undefined && (typeof item.createdAt !== 'number' || !Number.isFinite(item.createdAt))) {
        throw new Error('Неверная метка времени создания обещания.');
      }
      if (item.updatedAt !== undefined && (typeof item.updatedAt !== 'number' || !Number.isFinite(item.updatedAt))) {
        throw new Error('Неверная метка времени обновления обещания.');
      }

      const createdAt = item.createdAt !== undefined ? item.createdAt : Date.now() + idx;
      const updatedAt = item.updatedAt !== undefined ? item.updatedAt : createdAt;
      // Допустимая оборванная ссылка на удалённое событие очищается
      const sourceEntryId =
        typeof item.sourceEntryId === 'string' && entryIds.has(item.sourceEntryId)
          ? item.sourceEntryId
          : null;

      return {
        id: item.id,
        text: item.text.trim(),
        to: (item.to || '').trim(),
        status: item.status,
        outcomeNote: (item.outcomeNote || '').trim(),
        sourceEntryId,
        createdAt,
        updatedAt,
      };
    });

    let pin = null;
    if (raw.pin !== null) {
      if (!isPlainObject(raw.pin)) {
        throw new Error('Закладка должна быть объектом или null.');
      }
      if (typeof raw.pin.type !== 'string' || !VALID_PIN_TYPES.has(raw.pin.type)) {
        throw new Error('Недопустимый тип цели закладки.');
      }
      if (typeof raw.pin.id !== 'string' || !raw.pin.id.trim()) {
        throw new Error('У закладки отсутствует идентификатор цели.');
      }
      const candidatePin = { type: raw.pin.type, id: raw.pin.id };
      const tempCh = { entries, promises, pin: candidatePin };
      // Несуществующая цель закладки корректно снимается
      pin = isPinTargetValid(candidatePin, char, tempCh) ? candidatePin : null;
    }

    return { entries, promises, pin };
  }

  // Строит полный кандидат состояния при импорте в памяти. Не мутирует текущее состояние.
  function buildImportCandidate(parsedObj, currentState, char) {
    if (!isPlainObject(parsedObj)) {
      throw new Error('Файл не содержит JSON-объект.');
    }
    if (parsedObj._app !== undefined && parsedObj._app !== 'kaban-sheet') {
      throw new Error('Файл не относится к листу Кабана.');
    }

    const hasWrapper = Object.prototype.hasOwnProperty.call(parsedObj, 'state');
    if (hasWrapper && !isPlainObject(parsedObj.state)) {
      throw new Error('Поле state повреждено.');
    }
    const rawCore = hasWrapper ? parsedObj.state : parsedObj;

    // Старую часть проверяем по существующим мягким правилам без добавления новых обязательных полей
    if (rawCore.conds !== undefined && !isPlainObject(rawCore.conds)) {
      throw new Error('Поле conds повреждено.');
    }
    if (rawCore.enemies !== undefined && !Array.isArray(rawCore.enemies)) {
      throw new Error('Поле enemies должно быть массивом.');
    }
    if (rawCore.inv !== undefined && !Array.isArray(rawCore.inv)) {
      throw new Error('Поле inv должно быть массивом.');
    }
    if (rawCore.hp !== undefined && (typeof rawCore.hp !== 'number' || !Number.isFinite(rawCore.hp))) {
      throw new Error('Поле hp должно быть числом.');
    }
    if (rawCore.fp !== undefined && (typeof rawCore.fp !== 'number' || !Number.isFinite(rawCore.fp))) {
      throw new Error('Поле fp должно быть числом.');
    }
    if (rawCore.offerings !== undefined && (typeof rawCore.offerings !== 'number' || !Number.isFinite(rawCore.offerings))) {
      throw new Error('Поле offerings должно быть числом.');
    }
    if (rawCore.thrown !== undefined && typeof rawCore.thrown !== 'boolean') {
      throw new Error('Поле thrown должно быть логическим значением.');
    }
    if (rawCore.holderAssembled !== undefined && typeof rawCore.holderAssembled !== 'boolean') {
      throw new Error('Поле holderAssembled должно быть логическим значением.');
    }

    const d = defaults(char);
    const mergedCore = {
      hp: rawCore.hp !== undefined ? rawCore.hp : d.hp,
      fp: rawCore.fp !== undefined ? rawCore.fp : d.fp,
      conds: { ...d.conds, ...(rawCore.conds || {}) },
      enemies: Array.isArray(rawCore.enemies) ? rawCore.enemies.map((e) => ({ ...e })) : d.enemies,
      inv: Array.isArray(rawCore.inv) ? rawCore.inv.map((it) => ({ ...it })) : d.inv,
      offerings: rawCore.offerings !== undefined ? rawCore.offerings : d.offerings,
      thrown: rawCore.thrown !== undefined ? rawCore.thrown : d.thrown,
      holderAssembled: rawCore.holderAssembled !== undefined ? rawCore.holderAssembled : d.holderAssembled,
    };

    const version = parsedObj._v;
    const hasTopChronicle = Object.prototype.hasOwnProperty.call(parsedObj, 'chronicle');
    const hasInnerChronicle = hasWrapper && Object.prototype.hasOwnProperty.call(rawCore, 'chronicle');
    const hasChronicle = hasTopChronicle || hasInnerChronicle;

    if (typeof version === 'number' && version >= 2 && !hasChronicle) {
      throw new Error('В файле версии 2 отсутствует секция дополнительных данных.');
    }

    let nextChronicle;
    if (hasChronicle) {
      const rawCh = hasTopChronicle ? parsedObj.chronicle : rawCore.chronicle;
      nextChronicle = validateChronicleStrict(rawCh, char);
    } else {
      // Старый файл без новой секции сохраняет уже существующие новые данные на устройстве
      const existingCh = currentState && currentState.chronicle ? currentState.chronicle : emptyChronicle();
      nextChronicle = sanitizeChronicle(existingCh, char);
    }

    return {
      ...mergedCore,
      chronicle: nextChronicle,
    };
  }

  function buildExportPayload(state) {
    const core = getCoreState(state);
    const ch = sanitizeChronicle(state.chronicle, globalScope.CHAR);
    return {
      _app: 'kaban-sheet',
      _v: 2,
      savedAt: Date.now(),
      state: core,
      chronicle: {
        entries: ch.entries,
        promises: ch.promises,
        pin: ch.pin,
      },
    };
  }

  // Чтение из хранилища без автоматической перезаписи (резервная выгрузка доступна до миграции)
  function loadFromStorage(storage, char) {
    const d = defaults(char);
    try {
      const rawText = storage.getItem(KEY);
      if (!rawText) {
        return { state: d, needsMigration: false, rawBeforeMigration: null, loadError: null };
      }
      const parsed = JSON.parse(rawText);
      if (!isPlainObject(parsed)) {
        return { state: d, needsMigration: false, rawBeforeMigration: null, loadError: 'Повреждённые данные в хранилище.' };
      }
      const hasChronicle = Object.prototype.hasOwnProperty.call(parsed, 'chronicle') && isPlainObject(parsed.chronicle);
      const chronicle = hasChronicle
        ? sanitizeChronicle(parsed.chronicle, char)
        : emptyChronicle();

      const state = {
        ...d,
        hp: typeof parsed.hp === 'number' && Number.isFinite(parsed.hp) ? parsed.hp : d.hp,
        fp: typeof parsed.fp === 'number' && Number.isFinite(parsed.fp) ? parsed.fp : d.fp,
        conds: { ...d.conds, ...(isPlainObject(parsed.conds) ? parsed.conds : {}) },
        enemies: Array.isArray(parsed.enemies) ? parsed.enemies : d.enemies,
        inv: Array.isArray(parsed.inv) ? parsed.inv : d.inv,
        offerings: typeof parsed.offerings === 'number' && Number.isFinite(parsed.offerings) ? parsed.offerings : d.offerings,
        thrown: typeof parsed.thrown === 'boolean' ? parsed.thrown : d.thrown,
        holderAssembled: typeof parsed.holderAssembled === 'boolean' ? parsed.holderAssembled : d.holderAssembled,
        chronicle,
      };
      return {
        state,
        needsMigration: !hasChronicle,
        rawBeforeMigration: !hasChronicle ? rawText : null,
        loadError: null,
      };
    } catch (e) {
      return { state: d, needsMigration: false, rawBeforeMigration: null, loadError: 'Не удалось прочитать сохранённый лист.' };
    }
  }

  // Атомарная запись в единый ключ с предварительным бэкапом исходного состояния до миграции/импорта
  function commitToStorage(storage, nextState, options) {
    const opts = options || {};
    const serialized = JSON.stringify({
      ...getCoreState(nextState),
      _schema: 2,
      chronicle: sanitizeChronicle(nextState.chronicle, opts.char || globalScope.CHAR),
    });

    if (opts.saveBackupBeforeWrite) {
      const existingRaw = storage.getItem(KEY);
      if (existingRaw && (!opts.onlyIfNoBackup || !storage.getItem(BACKUP_KEY))) {
        storage.setItem(BACKUP_KEY, existingRaw);
      }
    }

    storage.setItem(KEY, serialized);
    return true;
  }

  const StoreCore = {
    KEY,
    BACKUP_KEY,
    DEFENSE_PIN_ID,
    createId,
    emptyChronicle,
    defaults,
    getCoreState,
    isPinTargetValid,
    resolvePinTarget,
    sanitizeChronicle,
    validateChronicleStrict,
    buildImportCandidate,
    buildExportPayload,
    loadFromStorage,
    commitToStorage,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = StoreCore;
  }
  globalScope.StoreCore = StoreCore;
  globalScope.clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  // React hook — только если React загружен в браузере
  if (typeof globalScope.React !== 'undefined') {
    globalScope.useStore = function () {
      const initRef = globalScope.React.useRef(null);
      if (!initRef.current) {
        initRef.current = loadFromStorage(globalScope.localStorage, globalScope.CHAR);
      }

      const [state, setState] = globalScope.React.useState(() => initRef.current.state);
      const [meta, setMeta] = globalScope.React.useState(() => ({
        needsMigration: initRef.current.needsMigration,
        rawBeforeMigration: initRef.current.rawBeforeMigration,
        storageError: initRef.current.loadError,
      }));

      const stateRef = globalScope.React.useRef(state);
      stateRef.current = state;
      const metaRef = globalScope.React.useRef(meta);
      metaRef.current = meta;

      const applyAndPersist = globalScope.React.useCallback((computeNext, opts) => {
        const cur = stateRef.current;
        const rawNext = typeof computeNext === 'function' ? computeNext(cur) : computeNext;
        const next = {
          ...rawNext,
          chronicle: sanitizeChronicle(rawNext.chronicle, globalScope.CHAR),
        };
        try {
          commitToStorage(globalScope.localStorage, next, {
            saveBackupBeforeWrite: metaRef.current.needsMigration || Boolean(opts && opts.backup),
            onlyIfNoBackup: !(opts && opts.forceBackup),
            char: globalScope.CHAR,
          });
          stateRef.current = next;
          setState(next);
          if (metaRef.current.needsMigration || metaRef.current.storageError) {
            setMeta((m) => ({ ...m, needsMigration: false, storageError: null }));
          }
          return { ok: true, state: next };
        } catch (err) {
          const msg = 'Не удалось сохранить изменения в памяти браузера. Прежнее состояние сохранено.';
          setMeta((m) => ({ ...m, storageError: msg }));
          return { ok: false, error: msg };
        }
      }, []);

      const patch = globalScope.React.useCallback((p) => {
        return applyAndPersist((s) => (typeof p === 'function' ? { ...s, ...p(s) } : { ...s, ...p }));
      }, [applyAndPersist]);

      const patchChronicle = globalScope.React.useCallback((updater) => {
        return applyAndPersist((s) => {
          const curCh = s.chronicle || emptyChronicle();
          const nextCh = typeof updater === 'function' ? updater(curCh, s) : { ...curCh, ...updater };
          return { ...s, chronicle: nextCh };
        });
      }, [applyAndPersist]);

      const reset = globalScope.React.useCallback(() => {
        return applyAndPersist(defaults(globalScope.CHAR), { backup: true, forceBackup: true });
      }, [applyAndPersist]);

      const replace = globalScope.React.useCallback((nextState) => {
        return applyAndPersist(nextState, { backup: true, forceBackup: true });
      }, [applyAndPersist]);

      const clearStorageError = globalScope.React.useCallback(() => {
        setMeta((m) => ({ ...m, storageError: null }));
      }, []);

      return [state, patch, reset, replace, { patchChronicle, meta, clearStorageError }];
    };

    async function shareOrDownloadJson(payloadStr, fname, title) {
      const blob = new Blob([payloadStr], { type: 'application/json' });
      const file = new File([blob], fname, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: title || 'Лист Кабана', text: 'Состояние листа Кабана' });
          return 'shared';
        } catch (e) {
          if (e && e.name === 'AbortError') return 'cancelled';
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      return 'downloaded';
    }

    globalScope.exportState = async function (state) {
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const fname = `kaban-${stamp}.json`;
      const payload = JSON.stringify(buildExportPayload(state), null, 2);
      return shareOrDownloadJson(payload, fname, 'Лист Кабана');
    };

    // Резервная выгрузка исходного v1-состояния до миграции
    globalScope.exportPreMigrationBackup = async function () {
      const raw = globalScope.localStorage.getItem(BACKUP_KEY) || globalScope.localStorage.getItem(KEY);
      if (!raw) throw new Error('Нет исходных данных для резервной копии.');
      const parsed = JSON.parse(raw);
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const fname = `kaban-backup-v1-${stamp}.json`;
      const core = getCoreState(parsed);
      const payload = JSON.stringify({ _app: 'kaban-sheet', _v: 1, savedAt: Date.now(), state: core }, null, 2);
      return shareOrDownloadJson(payload, fname, 'Резервная копия листа Кабана');
    };

    // Импорт с полной проверкой в памяти; currentState передаётся для сохранения новых данных при импорте старого v1
    globalScope.importState = function (file, currentState) {
      return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => {
          try {
            const obj = JSON.parse(r.result);
            const candidate = buildImportCandidate(obj, currentState, globalScope.CHAR);
            resolve(candidate);
          } catch (e) {
            reject(e);
          }
        };
        r.onerror = () => reject(r.error || new Error('Не удалось прочитать файл.'));
        r.readAsText(file);
      });
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
