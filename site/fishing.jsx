/* fishing.jsx — тихая мини-игра «Рыбалка у воды» в стиле «Тяжесть тишины».
   Хранит «Садок» в отдельном ключе localStorage (kaban_fishing_v1),
   не затрагивая kaban_sheet_v1, миграции и PDF мастера. */

const FISHING_STORAGE_KEY = 'kaban_fishing_v1';

const CATCH_TABLE = [
  // common (42%)
  { id: 'roach', name: 'Вялая пустошная плотва', rarity: 'common', shortNote: 'мелкая, но съедобная', kabanLine: 'Мелковата. Но Серому всё равно, а я съем.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'loach', name: 'Скользкий иловый вьюн', rarity: 'common', shortNote: 'вырывается из рук', kabanLine: 'Вёрткий, как вор. Не люблю вёртких.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'mussel', name: 'Крупная речная ракушка', rarity: 'common', shortNote: 'плотно захлопнулась', kabanLine: 'Упрямая. Держит створки, как камень. Уважаю.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'perch', name: 'Колючий окунь-молчун', rarity: 'common', shortNote: 'смотрит строго', kabanLine: 'Молчит и колется. Наш человек.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'gudgeon', name: 'Пятнистый пескарь', rarity: 'common', shortNote: 'серенький, с ладонь', kabanLine: 'Серый и тихий. Почти родня.', invCat: 'Припасы', invIcon: 'meat' },

  // junk (26%)
  { id: 'boot', name: 'Дырявый левый сапог', rarity: 'junk', shortNote: 'пахнет тиной', kabanLine: 'Ничего, подошва крепкая. Может, пригодится.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'nail', name: 'Ржавый кованый гвоздь', rarity: 'junk', shortNote: 'длинный, гнутый', kabanLine: 'Тяжёлый. Железо честное.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'button', name: 'Костяная пуговица', rarity: 'junk', shortNote: 'с тремя дырками', kabanLine: 'Кто-то штаны потерял. Бывает.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'rope', name: 'Обрывок смоляной верёвки', rarity: 'junk', shortNote: 'локтя три длиной', kabanLine: 'Верёвка в дороге всегда добро.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'spoon', name: 'Гнутая оловянная ложка', rarity: 'junk', shortNote: 'помята со всех боков', kabanLine: 'Похлёбку хлебать сойдёт.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },

  // stone (20% — «родня Серого»)
  { id: 'pebble-smooth', name: 'Гладкий речной камешек', rarity: 'stone', shortNote: 'родня Серого', kabanLine: 'Глянь, Серый, твоего брата вытащил. Мокрый, бедный.', invCat: 'Прочее', invIcon: 'rock' },
  { id: 'pebble-flat', name: 'Плоский серый голыш', rarity: 'stone', shortNote: 'удобно ложится в ладонь', kabanLine: 'Ровный. Такой можно и в мешочек положить.', invCat: 'Прочее', invIcon: 'rock' },
  { id: 'pebble-warm', name: 'Тёплый пятнистый булыжничек', rarity: 'stone', shortNote: 'согрелся на мелководье', kabanLine: 'Славный камешек. Будет Серому компания.', invCat: 'Прочее', invIcon: 'rock' },

  // rare (12%)
  { id: 'catfish', name: 'Одноглазый сом', rarity: 'rare', shortNote: 'здоровенный и осуждающий', kabanLine: 'Смотрит на меня, будто я ему должен. Не должен. В уху пойдёт.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'shard', name: 'Глиняный черепок с рожицей', rarity: 'rare', shortNote: 'старая грубая работа', kabanLine: 'Кто-то давно нацарапал. Может, тоже писать не умел.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'false-seriy', name: 'Камень, похожий на Серого', rarity: 'rare', shortNote: 'чужой — не Серый', kabanLine: 'Тьфу, аж сердце ёкнуло. Не Серый. Чужой бог не нужен — обратно его.', invCat: 'Прочее', invIcon: 'rock' },
];

const RARITY_META = {
  common: { label: 'Улов',          color: 'var(--fg)',        bg: 'var(--surface-hi)', border: 'var(--rule)' },
  junk:   { label: 'Хлам со дна',   color: 'var(--fg-muted)',  bg: 'var(--bg)',         border: 'var(--hairline)' },
  stone:  { label: 'Родня Серого',  color: 'var(--ok)',        bg: 'var(--ok-bg)',      border: 'var(--ok-ring)' },
  rare:   { label: 'Редкость',      color: 'var(--warn)',      bg: 'var(--warn-bg)',    border: 'var(--warn-ring)' },
};

function pickRandomCatch() {
  const r = Math.random() * 100;
  let rarity = 'common';
  if (r < 42) rarity = 'common';
  else if (r < 68) rarity = 'junk';
  else if (r < 88) rarity = 'stone';
  else rarity = 'rare';
  const pool = CATCH_TABLE.filter((c) => c.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

function loadFishingLog() {
  try {
    const raw = localStorage.getItem(FISHING_STORAGE_KEY);
    if (!raw) return { totalCaught: 0, discovered: [], recent: [] };
    const parsed = JSON.parse(raw);
    return {
      totalCaught: typeof parsed.totalCaught === 'number' ? parsed.totalCaught : 0,
      discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
      recent: Array.isArray(parsed.recent) ? parsed.recent.slice(0, 8) : [],
    };
  } catch (e) {
    return { totalCaught: 0, discovered: [], recent: [] };
  }
}

function saveFishingLog(log) {
  try { localStorage.setItem(FISHING_STORAGE_KEY, JSON.stringify(log)); } catch (e) {}
}

const FishingModal = ({ open, onClose, onTakeToInv, onAddOffering, imageGenEnabled, onDrawCatch }) => {
  const [phase, setPhase] = React.useState('idle'); // idle | waiting | bite | caught | escaped
  const [nibble, setNibble] = React.useState(false);
  const [escapeReason, setEscapeReason] = React.useState('');
  const [catchItem, setCatchItem] = React.useState(null);
  const [savedToInv, setSavedToInv] = React.useState(false);
  const [savedToOfferings, setSavedToOfferings] = React.useState(false);
  const [log, setLog] = React.useState(() => loadFishingLog());
  const [showLog, setShowLog] = React.useState(false);

  const timersRef = React.useRef([]);

  const clearTimers = React.useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const schedule = (fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  React.useEffect(() => {
    if (!open) {
      clearTimers();
      setPhase('idle');
      setNibble(false);
    }
    return clearTimers;
  }, [open, clearTimers]);

  const castLine = () => {
    clearTimers();
    setCatchItem(null);
    setEscapeReason('');
    setSavedToInv(false);
    setSavedToOfferings(false);
    setNibble(false);
    setPhase('waiting');

    const totalWait = 2200 + Math.floor(Math.random() * 3600);
    // 1–2 лёгких фальстарт-подёргивания
    const nibbleCount = Math.random() < 0.65 ? (Math.random() < 0.45 ? 2 : 1) : 0;
    for (let i = 0; i < nibbleCount; i++) {
      const at = Math.floor(totalWait * ((i + 1) / (nibbleCount + 1.4)));
      if (at > 700 && at < totalWait - 650) {
        schedule(() => setNibble(true), at);
        schedule(() => setNibble(false), at + 350);
      }
    }

    schedule(() => {
      setNibble(false);
      setPhase('bite');
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate([40, 30, 80]); } catch (e) {}
      }
      schedule(() => {
        setPhase('escaped');
        setEscapeReason('Ушло. Кабан долго чесал затылок.');
      }, 1200);
    }, totalWait);
  };

  const pullLine = () => {
    if (phase === 'waiting') {
      clearTimers();
      setNibble(false);
      setPhase('escaped');
      setEscapeReason('Рано дёрнул — только ил поднял.');
      return;
    }
    if (phase === 'bite') {
      clearTimers();
      const item = pickRandomCatch();
      setCatchItem(item);
      setPhase('caught');
      setLog((prev) => {
        const discovered = prev.discovered.includes(item.id) ? prev.discovered : [...prev.discovered, item.id];
        const recent = [{ id: item.id, name: item.name, rarity: item.rarity, caughtAt: Date.now() }, ...prev.recent].slice(0, 8);
        const next = { totalCaught: prev.totalCaught + 1, discovered, recent };
        saveFishingLog(next);
        return next;
      });
    }
  };

  const resetToIdle = () => {
    clearTimers();
    setPhase('idle');
    setCatchItem(null);
    setNibble(false);
  };

  const takeToInv = () => {
    if (!catchItem || savedToInv) return;
    if (typeof onTakeToInv === 'function') onTakeToInv(catchItem);
    setSavedToInv(true);
  };

  const addOffering = () => {
    if (!catchItem || savedToOfferings) return;
    if (typeof onAddOffering === 'function') onAddOffering();
    setSavedToOfferings(true);
  };

  if (!open) return null;

  const rMeta = catchItem ? (RARITY_META[catchItem.rarity] || RARITY_META.common) : null;
  const bobberClass =
    'fish-bobber' +
    (phase === 'waiting' && !nibble ? ' is-idle' : '') +
    (nibble ? ' is-nibble' : '') +
    (phase === 'bite' ? ' is-bite' : '');

  return (
    <Modal open={open} title="Рыбалка у воды" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Спокойная тёмная сцена воды */}
        <div
          className="fish-scene"
          onClick={() => {
            if (phase === 'waiting' || phase === 'bite') pullLine();
          }}
          style={{
            borderColor: phase === 'bite' ? 'var(--danger-ring)' : 'var(--rule)',
            cursor: phase === 'waiting' || phase === 'bite' ? 'pointer' : 'default',
          }}
        >
          <svg viewBox="0 0 320 150" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="fishSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F1415" />
                <stop offset="100%" stopColor="#1A2223" />
              </linearGradient>
              <linearGradient id="fishWater" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1D2627" />
                <stop offset="100%" stopColor="#101617" />
              </linearGradient>
            </defs>
            <rect width="320" height="84" fill="url(#fishSky)" />
            <rect y="84" width="320" height="66" fill="url(#fishWater)" />
            <line x1="0" y1="84" x2="320" y2="84" stroke="#465051" strokeWidth="1" opacity="0.6" />

            {/* Лёгкие линии ряби */}
            <line x1="46" y1="104" x2="108" y2="104" stroke="#465051" strokeWidth="1" opacity="0.35" />
            <line x1="210" y1="112" x2="278" y2="112" stroke="#465051" strokeWidth="1" opacity="0.3" />
            <line x1="120" y1="128" x2="205" y2="128" stroke="#465051" strokeWidth="1" opacity="0.25" />

            {/* Леска */}
            {(phase === 'waiting' || phase === 'bite') && (
              <line
                x1="28"
                y1="14"
                x2="160"
                y2={phase === 'bite' ? '98' : (nibble ? '86' : '79')}
                stroke="#ADB5B4"
                strokeWidth="1"
                opacity="0.55"
              />
            )}

            {/* Круги по воде при подёргивании или поклёвке */}
            {(nibble || phase === 'bite') && (
              <g>
                <ellipse
                  cx="160"
                  cy="87"
                  rx={phase === 'bite' ? '38' : '22'}
                  ry={phase === 'bite' ? '9' : '5'}
                  fill="none"
                  stroke={phase === 'bite' ? '#CE7B6B' : '#ADB5B4'}
                  strokeWidth={phase === 'bite' ? '1.8' : '1'}
                  opacity="0.75"
                />
                {phase === 'bite' && (
                  <ellipse cx="160" cy="87" rx="60" ry="14" fill="none" stroke="#CE7B6B" strokeWidth="1" opacity="0.4" />
                )}
              </g>
            )}

            {/* Поплавок */}
            {(phase === 'waiting' || phase === 'bite') && (
              <g className={bobberClass} transform="translate(160, 82)">
                <line x1="0" y1="-12" x2="0" y2="10" stroke="#ADB5B4" strokeWidth="1.5" />
                <ellipse cx="0" cy="0" rx="5.5" ry="7.5" fill={phase === 'bite' ? '#CE7B6B' : '#E9EDE5'} />
                <path d="M-5.3 1 A5.5 7.5 0 0 0 5.3 1 Z" fill="#465051" />
              </g>
            )}
          </svg>

          {/* Текстовая подсказка поверх сцены (работает и при reduced-motion) */}
          <div style={{
            position: 'absolute',
            inset: 'auto 12px 10px',
            textAlign: 'center',
            pointerEvents: 'none',
          }}>
            {phase === 'idle' && (
              <span style={{ fontSize: 13.5, color: 'var(--fg-muted)' }}>Тихая мутная вода. Удочка готова.</span>
            )}
            {phase === 'waiting' && (
              <span style={{ fontSize: 14, color: nibble ? 'var(--fg)' : 'var(--fg-muted)' }}>
                {nibble ? 'Поплавок чуть дрогнул…' : 'Ждём поклёвку…'}
              </span>
            )}
            {phase === 'bite' && (
              <span style={{
                display: 'inline-block',
                padding: '4px 14px',
                borderRadius: 'var(--r-1)',
                background: 'var(--danger-bg)',
                border: '1px solid var(--danger-ring)',
                color: 'var(--danger-hi)',
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: '0.08em',
              }}>
                ТЯНИ!
              </span>
            )}
            {phase === 'escaped' && (
              <span style={{ fontSize: 14, color: 'var(--fg-muted)' }}>{escapeReason}</span>
            )}
          </div>
        </div>

        {/* Карточка улова */}
        {phase === 'caught' && catchItem && (
          <div style={{
            padding: '14px',
            borderRadius: 'var(--r-2)',
            background: 'var(--bg)',
            border: '1px solid ' + rMeta.border,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
              <span style={{
                padding: '2px 8px',
                borderRadius: 'var(--r-1)',
                fontSize: 12,
                fontWeight: 600,
                color: rMeta.color,
                background: rMeta.bg,
                border: '1px solid ' + rMeta.border,
              }}>
                {rMeta.label}
              </span>
              <span style={{ fontSize: 12.5, color: 'var(--fg-faint)' }}>{catchItem.shortNote}</span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)' }}>{catchItem.name}</div>
            <p style={{ margin: '6px 0 0', fontSize: 14.5, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
              «{catchItem.kabanLine}»
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              <Btn variant="ghost" size="sm" onClick={resetToIdle}>
                Отпустить / выкинуть
              </Btn>
              {catchItem.rarity === 'stone' && (
                <Btn variant="sec" size="sm" onClick={addOffering} disabled={savedToOfferings}>
                  {savedToOfferings ? 'В мешочке (+1)' : 'В мешочек Серому (+1)'}
                </Btn>
              )}
              <Btn variant="sec" size="sm" onClick={takeToInv} disabled={savedToInv}>
                {savedToInv ? 'В скарбе' : 'В скарб'}
              </Btn>
              {imageGenEnabled && typeof onDrawCatch === 'function' && (
                <Btn variant="sec" size="sm" onClick={() => onDrawCatch(catchItem)}>
                  <Icon name="image" size={15} /> Нарисовать улов
                </Btn>
              )}
            </div>
          </div>
        )}

        {/* Главная кнопка действия */}
        <div>
          {(phase === 'idle' || phase === 'escaped' || phase === 'caught') && (
            <Btn variant="prim" onClick={castLine} style={{ width: '100%' }}>
              <Icon name="fish" size={18} />
              <span>{phase === 'idle' ? 'Закинуть удочку' : 'Закинуть ещё раз'}</span>
            </Btn>
          )}
          {(phase === 'waiting' || phase === 'bite') && (
            <Btn
              variant={phase === 'bite' ? 'prim' : 'sec'}
              onClick={pullLine}
              style={{
                width: '100%',
                ...(phase === 'bite' ? { background: 'var(--danger-hi)', color: '#151B1C' } : null),
              }}
            >
              {phase === 'bite' ? 'ТЯНИ! Подсечь!' : 'Подсечь'}
            </Btn>
          )}
        </div>

        {/* Сворачиваемый «Садок» */}
        <div style={{ borderTop: '1px solid var(--hairline)', paddingTop: 10 }}>
          <button
            type="button"
            onClick={() => setShowLog((v) => !v)}
            aria-expanded={showLog}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              border: 0,
              padding: '4px 0',
              background: 'transparent',
              color: 'var(--fg-muted)',
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            <span className="t-num">Садок · поймано {log.totalCaught} · видов {log.discovered.length}/{CATCH_TABLE.length}</span>
            <span style={{ display: 'inline-flex', transform: showLog ? 'rotate(180deg)' : 'none', transition: 'transform 140ms ease' }}>
              <Icon name="chevron-down" size={16} />
            </span>
          </button>
          {showLog && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {log.recent.length === 0 ? (
                <div style={{ fontSize: 13.5, color: 'var(--fg-faint)' }}>Пока пусто.</div>
              ) : (
                log.recent.map((r, i) => {
                  const m = RARITY_META[r.rarity] || RARITY_META.common;
                  return (
                    <div key={r.caughtAt + '_' + i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13.5 }}>
                      <span style={{ color: 'var(--fg)' }}>{r.name}</span>
                      <span style={{ color: m.color, flex: 'none' }}>{m.label}</span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

Object.assign(window, { FishingModal, FISHING_STORAGE_KEY });
