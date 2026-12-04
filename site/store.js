/* store.js — персистентное состояние Кабана в localStorage.
   Хранится ВСЁ изменяемое: HP/FP, состояния, враги, инвентарь, приношения,
   брошен ли Серый. Между сессиями восстанавливается. */

(function () {
  const KEY = 'kaban_sheet_v1';

  function defaults() {
    const c = window.CHAR;
    return {
      hp: c.hp, fp: c.fp,
      conds: { reel: false, stun: false, prone: false, lost: false },
      enemies: [],
      inv: c.inventory.map((it) => ({ ...it })),
      offerings: 3,
      thrown: false,
    };
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s || typeof s !== 'object') return defaults();
      const d = defaults();
      return {
        ...d, ...s,
        conds: { ...d.conds, ...(s.conds || {}) },
        enemies: Array.isArray(s.enemies) ? s.enemies : d.enemies,
        inv: Array.isArray(s.inv) ? s.inv : d.inv,
      };
    } catch (e) { return defaults(); }
  }

  // React hook: const [state, patch, reset] = useStore();
  window.useStore = function () {
    const [state, setState] = React.useState(load);
    React.useEffect(() => {
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    }, [state]);
    const patch = React.useCallback((p) => {
      setState((s) => (typeof p === 'function' ? { ...s, ...p(s) } : { ...s, ...p }));
    }, []);
    const reset = React.useCallback(() => setState(defaults()), []);
    const replace = React.useCallback((s) => setState(s), []);
    return [state, patch, reset, replace];
  };

  window.clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  // ---- Экспорт состояния: файл .json (+ «поделиться» в Телеграм на мобильном) ----
  window.exportState = async function (state) {
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const fname = `kaban-${stamp}.json`;
    const payload = JSON.stringify({ _app: 'kaban-sheet', _v: 1, savedAt: Date.now(), state }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const file = new File([blob], fname, { type: 'application/json' });

    // 1) Нативный «Поделиться» (Телеграм/мессенджеры) — если поддерживается с файлами
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Лист Кабана', text: 'Состояние листа Кабана' });
        return 'shared';
      } catch (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
        // иначе — падаем в скачивание
      }
    }
    // 2) Фолбэк — скачать файл
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return 'downloaded';
  };

  // ---- Импорт состояния из файла ----
  window.importState = function (file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        try {
          const obj = JSON.parse(r.result);
          const raw = obj && obj.state ? obj.state : obj;
          if (!raw || typeof raw !== 'object') throw new Error('bad');
          const d = defaults();
          resolve({
            ...d, ...raw,
            conds: { ...d.conds, ...(raw.conds || {}) },
            enemies: Array.isArray(raw.enemies) ? raw.enemies : d.enemies,
            inv: Array.isArray(raw.inv) ? raw.inv : d.inv,
          });
        } catch (e) { reject(e); }
      };
      r.onerror = () => reject(r.error);
      r.readAsText(file);
    });
  };
})();
