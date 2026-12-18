/* fishing.jsx — мини-игра «Рыбалка у воды» от первого лица в стиле Умирающей Земли:
   атмосферный фон затона (assets/fishing-pond-bg.jpg) + живой Canvas (requestAnimationFrame):
   колышущаяся мутная вода, лёгкий туман, кривая деревянная удочка Кабана с реальным замахом
   и броском, пеньковая леска, самодельный поплавок из коры с отражением, круги и брызги.
   Хранит «Садок» в отдельном ключе localStorage (kaban_fishing_v1). */

const FISHING_STORAGE_KEY = 'kaban_fishing_v1';

const CATCH_TABLE = [
  // common (38% — рыба и речная живность Серых земель)
  { id: 'roach', name: 'Вялая пустошная плотва', rarity: 'common', shortNote: 'мелкая, но съедобная', kabanLine: 'Мелковата. Но Серому всё равно, а я съем.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'loach', name: 'Скользкий иловый вьюн', rarity: 'common', shortNote: 'вырывается из рук', kabanLine: 'Вёрткий, как вор. Не люблю вёртких.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'mussel', name: 'Крупная речная ракушка', rarity: 'common', shortNote: 'плотно захлопнулась', kabanLine: 'Упрямая. Держит створки, как камень. Уважаю.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'perch', name: 'Колючий окунь-молчун', rarity: 'common', shortNote: 'смотрит строго', kabanLine: 'Молчит и колется. Наш человек.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'gudgeon', name: 'Пятнистый пескарь', rarity: 'common', shortNote: 'серенький, с ладонь', kabanLine: 'Серый и тихий. Почти родня.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'crayfish', name: 'Речной рак-панцирник', rarity: 'common', shortNote: 'щёлкает клешнёй', kabanLine: 'В броне весь. Как Воин, только маленький и в уху годится.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'eel', name: 'Бледный болотный угорь', rarity: 'common', shortNote: 'длинный и холодный', kabanLine: 'На верёвку похож, только шевелится. Пожарим.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'blind-catfish', name: 'Слепой сомик-альбинос', rarity: 'common', shortNote: 'безглазый, усатый', kabanLine: 'В мутной воде глаза и не нужны. Серый тоже без глаз — и всё видит.', invCat: 'Припасы', invIcon: 'meat' },

  // junk (28% — доиндустриальный хлам со дна, строго без пластика/современщины)
  { id: 'boot', name: 'Дырявый кожаный сапог', rarity: 'junk', shortNote: 'сшитый, пахнет тиной', kabanLine: 'Ничего, подошва кожаная крепкая. Может, пригодится.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'nail', name: 'Ржавый кованый гвоздь', rarity: 'junk', shortNote: 'длинный, четырёхгранный', kabanLine: 'Тяжёлый. Железо честное.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'button', name: 'Костяная пуговица', rarity: 'junk', shortNote: 'с тремя дырками', kabanLine: 'Кто-то штаны потерял. Бывает.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'rope', name: 'Обрывок смоляной верёвки', rarity: 'junk', shortNote: 'локтя три, пеньковый', kabanLine: 'Верёвка в дороге всегда добро.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'spoon', name: 'Гнутая оловянная ложка', rarity: 'junk', shortNote: 'помята со всех боков', kabanLine: 'Похлёбку хлебать сойдёт.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'copper-bowl', name: 'Мятая медная миска', rarity: 'junk', shortNote: 'позеленевшая от ила', kabanLine: 'Увесистая. Хорошая посудина, только помыть.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'bone-needle', name: 'Костяная игла', rarity: 'junk', shortNote: 'крупная, для шкур', kabanLine: 'Накидку подлатать можно. Или Колдунье отдам, у неё пальцы ловче.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'rusty-key', name: 'Ржавый ключ от кандалов', rarity: 'junk', shortNote: 'грубая ковка, без замка', kabanLine: 'Замка нет, а ключ есть. Знак. Какой — потом пойму.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'tile', name: 'Черепок глиняной миски', rarity: 'junk', shortNote: 'обожжённая глина', kabanLine: 'Сломано. Земля дала — земля пусть и держит.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },

  // stone (20% — «родня Серого»)
  { id: 'pebble-smooth', name: 'Гладкий речной камешек', rarity: 'stone', shortNote: 'родня Серого', kabanLine: 'Глянь, Серый, твоего брата вытащил. Мокрый, бедный.', invCat: 'Прочее', invIcon: 'rock' },
  { id: 'pebble-flat', name: 'Плоский серый голыш', rarity: 'stone', shortNote: 'удобно ложится в ладонь', kabanLine: 'Ровный. Такой можно и в мешочек положить.', invCat: 'Прочее', invIcon: 'rock' },
  { id: 'pebble-warm', name: 'Тёплый пятнистый булыжничек', rarity: 'stone', shortNote: 'согрелся на мелководье', kabanLine: 'Славный камешек. Будет Серому компания.', invCat: 'Прочее', invIcon: 'rock' },
  { id: 'basalt-chip', name: 'Чёрный базальтовый окатыш', rarity: 'stone', shortNote: 'тяжёлый, как из древних плит', kabanLine: 'Суровый камешек. Будто от храма откололся. Уважаю.', invCat: 'Прочее', invIcon: 'rock' },

  // rare (14% — редкости Умирающей Земли)
  { id: 'catfish', name: 'Одноглазый сом', rarity: 'rare', shortNote: 'здоровенный и осуждающий', kabanLine: 'Смотрит на меня, будто я ему должен. Не должен. В уху пойдёт.', invCat: 'Припасы', invIcon: 'meat' },
  { id: 'shard', name: 'Глиняный черепок с рожицей', rarity: 'rare', shortNote: 'старая грубая работа', kabanLine: 'Кто-то давно нацарапал. Может, тоже писать не умел.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'false-seriy', name: 'Камень, похожий на Серого', rarity: 'rare', shortNote: 'чужой — не Серый', kabanLine: 'Тьфу, аж сердце ёкнуло. Не Серый. Чужой бог не нужен — обратно его.', invCat: 'Прочее', invIcon: 'rock' },
  { id: 'mask-shard', name: 'Обломок костяной маски', rarity: 'rare', shortNote: 'с прорезью под один глаз', kabanLine: 'Жуткая штука, городские такие носят. Жрице покажу — она в этом понимает.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
  { id: 'faceless-disc', name: 'Тусклый медный кружок', rarity: 'rare', shortNote: 'стёртый лик, Кабан думает — бляха', kabanLine: 'Блестящая пуговица без дырок. Серому такое без надобности, но красивая.', invCat: 'Прочее', invIcon: 'scroll-unfurled' },
];

const RARITY_META = {
  common: { label: 'Улов',          color: 'var(--fg)',        bg: 'var(--surface-hi)', border: 'var(--rule)' },
  junk:   { label: 'Хлам со дна',   color: 'var(--fg-muted)',  bg: 'var(--bg)',         border: 'var(--hairline)' },
  stone:  { label: 'Родня Серого',  color: 'var(--ok)',        bg: 'var(--ok-bg)',      border: 'var(--ok-ring)' },
  rare:   { label: 'Редкость',      color: 'var(--warn)',      bg: 'var(--warn-bg)',    border: 'var(--warn-ring)' },
};

const BITE_STYLES = [
  { id: 'calm',  hint: 'Тихое покачивание…',   minWait: 2400, maxWait: 4400, nibbles: [0, 1] },
  { id: 'tease', hint: 'Кто-то хитрый кружит…', minWait: 3200, maxWait: 5600, nibbles: [2, 3] },
  { id: 'snap',  hint: 'Вода насторожилась…',   minWait: 1800, maxWait: 3200, nibbles: [0, 0] },
];

function pickRandomCatch() {
  const r = Math.random() * 100;
  let rarity = 'common';
  if (r < 38) rarity = 'common';
  else if (r < 66) rarity = 'junk';
  else if (r < 86) rarity = 'stone';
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
      recent: Array.isArray(parsed.recent) ? parsed.recent.slice(0, 10) : [],
    };
  } catch (e) {
    return { totalCaught: 0, discovered: [], recent: [] };
  }
}

function saveFishingLog(log) {
  try { localStorage.setItem(FISHING_STORAGE_KEY, JSON.stringify(log)); } catch (e) {}
}

function prefersReducedMotionFish() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeInOutQuad(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

const FishingModal = ({ open, onClose, onTakeToInv, onAddOffering, imageGenEnabled, onDrawCatch }) => {
  const [phase, setPhase] = React.useState('idle'); // idle | casting | waiting | bite | caught | escaped
  const [nibble, setNibble] = React.useState(false);
  const [statusHint, setStatusHint] = React.useState('');
  const [escapeReason, setEscapeReason] = React.useState('');
  const [catchItem, setCatchItem] = React.useState(null);
  const [catchArtUrl, setCatchArtUrl] = React.useState('');
  const [savedToInv, setSavedToInv] = React.useState(false);
  const [savedToOfferings, setSavedToOfferings] = React.useState(false);
  const [log, setLog] = React.useState(() => loadFishingLog());
  const [showLog, setShowLog] = React.useState(false);

  const timersRef = React.useRef([]);
  const canvasRef = React.useRef(null);
  const rafRef = React.useRef(null);
  const bgImgRef = React.useRef(null);
  const catchArtUrlRef = React.useRef('');

  // Императивное состояние анимации (без лишних ререндеров React на 60fps)
  const animRef = React.useRef({
    phase: 'idle',
    castStart: 0,
    castDuration: 680,
    pullStart: 0,
    pullDuration: 420,
    nibbleUntil: 0,
    biteStart: 0,
    targetX: 0.48,
    targetY: 0.62,
    ripples: [], // { x, y, r, maxR, alpha, color, speed }
    splashes: [], // { x, y, vx, vy, life, maxLife, size }
    ambientShimmers: Array.from({ length: 14 }, (_, i) => ({
      x: (i * 0.17 + 0.08) % 0.88 + 0.06,
      y: 0.42 + ((i * 0.23) % 0.50),
      w: 0.05 + (i % 4) * 0.025,
      speed: 0.008 + (i % 3) * 0.005,
      seed: i * 1.7,
    })),
    nextIdleRipple: 0,
  });

  const spawnRipple = React.useCallback((nx, ny, maxR, alpha, color, speed) => {
    animRef.current.ripples.push({
      x: nx,
      y: ny,
      r: 3,
      maxR: maxR || 44,
      alpha: alpha || 0.45,
      color: color || '210, 218, 212',
      speed: speed || 0.9,
    });
    if (animRef.current.ripples.length > 28) {
      animRef.current.ripples.shift();
    }
  }, []);

  const spawnSplash = React.useCallback((nx, ny, count, power) => {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.18 + Math.random() * 0.64);
      const spd = (0.7 + Math.random() * 1.5) * (power || 1);
      animRef.current.splashes.push({
        x: nx,
        y: ny,
        vx: Math.cos(ang) * spd * 1.15,
        vy: Math.sin(ang) * spd * 1.8,
        life: 0,
        maxLife: 24 + Math.random() * 18,
        size: 1.4 + Math.random() * 1.8,
      });
    }
  }, []);

  const clearTimers = React.useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const schedule = React.useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Загрузка фоновой иллюстрации
  React.useEffect(() => {
    const img = new Image();
    img.src = 'assets/fishing-pond-bg.jpg';
    img.onload = () => { bgImgRef.current = img; };
  }, []);

  // Проверка сохранённого рисунка для текущего улова
  React.useEffect(() => {
    let alive = true;
    const clearUrl = () => {
      if (catchArtUrlRef.current) {
        URL.revokeObjectURL(catchArtUrlRef.current);
        catchArtUrlRef.current = '';
      }
      setCatchArtUrl('');
    };
    if (!open || !catchItem || !window.ArtStore) {
      clearUrl();
      return clearUrl;
    }
    window.ArtStore.getArt('catch:' + catchItem.id).then((rec) => {
      if (!alive || !rec || !rec.blob) return;
      clearUrl();
      const u = URL.createObjectURL(rec.blob);
      catchArtUrlRef.current = u;
      setCatchArtUrl(u);
    }).catch(() => {});
    return () => { alive = false; clearUrl(); };
  }, [open, catchItem]);

  // Сброс при закрытии
  React.useEffect(() => {
    if (!open) {
      clearTimers();
      setPhase('idle');
      setNibble(false);
      setStatusHint('');
      animRef.current.phase = 'idle';
      animRef.current.ripples = [];
      animRef.current.splashes = [];
    }
    return clearTimers;
  }, [open, clearTimers]);

  // Отрисовка сцены на Canvas (60fps или статичный кадр при prefers-reduced-motion)
  React.useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotionFish();
    let alive = true;

    const drawFrame = (now) => {
      if (!alive) return;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(160, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const st = animRef.current;
      const t = now * 0.001;
      const horizonY = h * 0.39;

      // 1. Фон (cover)
      const bg = bgImgRef.current;
      if (bg && bg.naturalWidth > 0) {
        const scale = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
        const dw = bg.naturalWidth * scale;
        const dh = bg.naturalHeight * scale;
        ctx.drawImage(bg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
      } else {
        const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
        sky.addColorStop(0, '#232B2C');
        sky.addColorStop(1, '#3B4546');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, horizonY);
        const water = ctx.createLinearGradient(0, horizonY, 0, h);
        water.addColorStop(0, '#263031');
        water.addColorStop(1, '#101617');
        ctx.fillStyle = water;
        ctx.fillRect(0, horizonY, w, h - horizonY);
      }

      // 2. Мягкое живое колыхание мутной воды (полупрозрачные полосы бликов)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, w, h - horizonY);
      ctx.clip();
      for (const sh of st.ambientShimmers) {
        const depth = (sh.y - 0.39) / 0.61;
        const drift = reduced ? 0 : Math.sin(t * (0.9 + sh.speed * 40) + sh.seed) * 14 * (0.4 + depth);
        const sx = sh.x * w + drift;
        const sy = sh.y * h + (reduced ? 0 : Math.sin(t * 1.4 + sh.seed) * 1.5);
        const sw = sh.w * w * (0.7 + depth * 0.7);
        const alpha = 0.045 + (1 - depth) * 0.04 + (reduced ? 0 : Math.sin(t * 1.8 + sh.seed) * 0.015);
        ctx.strokeStyle = `rgba(218, 224, 219, ${Math.max(0.015, alpha).toFixed(3)})`;
        ctx.lineWidth = 1 + depth * 0.9;
        ctx.beginPath();
        ctx.moveTo(sx - sw * 0.5, sy);
        ctx.quadraticCurveTo(sx, sy + (reduced ? 0 : Math.sin(t * 2.1 + sh.seed) * 1.8), sx + sw * 0.5, sy);
        ctx.stroke();
      }

      // Лёгкая дымка у дальнего берега
      const mist = ctx.createLinearGradient(0, horizonY - 4, 0, horizonY + 26);
      mist.addColorStop(0, 'rgba(186, 194, 190, 0.14)');
      mist.addColorStop(1, 'rgba(186, 194, 190, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, horizonY - 4, w, 30);

      // 3. Расходящиеся круги на воде (в перспективе — сплюснутые эллипсы)
      for (let i = st.ripples.length - 1; i >= 0; i--) {
        const rp = st.ripples[i];
        if (!reduced) {
          rp.r += rp.speed;
          rp.alpha *= 0.968;
        }
        if (rp.r >= rp.maxR || rp.alpha <= 0.012) {
          st.ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = rp.color.startsWith('206') ? 1.7 : 1.15;
        ctx.beginPath();
        ctx.ellipse(rp.x * w, rp.y * h, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Положение удочки (вид от первого лица из правого нижнего угла)
      const buttX = w * 0.94;
      const buttY = h * 1.06;
      let tipX = w * 0.67;
      let tipY = h * 0.44;
      let bend = 0;

      const swayX = reduced ? 0 : Math.sin(t * 1.15) * 3.5;
      const swayY = reduced ? 0 : Math.cos(t * 1.65) * 2.2;

      if (st.phase === 'idle') {
        tipX = w * 0.78 + swayX;
        tipY = h * 0.50 + swayY;
      } else if (st.phase === 'casting') {
        const p = Math.min(1, (now - st.castStart) / st.castDuration);
        if (p < 0.34) {
          // Замах назад-вверх
          const k = easeInOutQuad(p / 0.34);
          tipX = w * (0.78 + 0.20 * k);
          tipY = h * (0.50 - 0.34 * k);
          bend = -14 * k;
        } else {
          // Хлёсткий посыл вперёд
          const k = easeOutCubic((p - 0.34) / 0.66);
          tipX = w * (0.98 - 0.31 * k);
          tipY = h * (0.16 + 0.28 * k);
          bend = 18 * Math.sin(k * Math.PI);
        }
      } else if (st.phase === 'waiting') {
        const isNib = now < st.nibbleUntil;
        tipX = w * 0.67 + swayX;
        tipY = h * 0.44 + swayY + (isNib ? 3 : 0);
        bend = isNib ? 7 : 2;
      } else if (st.phase === 'bite') {
        const jitter = reduced ? 0 : Math.sin(t * 28) * 3.2;
        tipX = w * 0.66 + swayX * 0.4;
        tipY = h * 0.47 + jitter;
        bend = 18 + jitter;
      } else if (st.phase === 'caught' || st.phase === 'escaped') {
        const p = Math.min(1, (now - st.pullStart) / st.pullDuration);
        const k = easeOutCubic(p);
        const recoil = Math.sin(k * Math.PI);
        tipX = w * (0.67 + 0.14 * k);
        tipY = h * (0.44 - 0.24 * recoil);
        bend = st.phase === 'caught' ? 28 * recoil : -10 * recoil;
      }

      // 5. Поплавок и пеньковая леска
      const bxBase = st.targetX * w;
      const byBase = st.targetY * h;
      let showBobber = false;
      let bx = bxBase;
      let by = byBase;
      let sink = 0; // 0..1 (насколько ушёл под воду)
      let tilt = 0;

      if (st.phase === 'casting') {
        const p = Math.min(1, (now - st.castStart) / st.castDuration);
        if (p >= 0.34) {
          const k = (p - 0.34) / 0.66;
          showBobber = true;
          bx = tipX + (bxBase - tipX) * k;
          const arc = Math.sin(k * Math.PI) * (h * 0.34);
          by = tipY + (byBase - tipY) * k - arc;
          tilt = (1 - k) * 0.65;
        }
      } else if (st.phase === 'waiting') {
        showBobber = true;
        const isNib = now < st.nibbleUntil;
        const bob = reduced ? 0 : Math.sin(t * 2.4) * 2.1;
        const nibDip = isNib ? (reduced ? 5 : Math.abs(Math.sin(t * 22)) * 6.5) : 0;
        by = byBase + bob + nibDip;
        bx = bxBase + (reduced ? 0 : Math.cos(t * 1.3) * 1.4);
        sink = isNib ? 0.32 : 0;
        tilt = isNib ? Math.sin(t * 18) * 0.18 : (reduced ? 0 : Math.sin(t * 1.7) * 0.06);

        if (!reduced && now > st.nextIdleRipple) {
          spawnRipple(bx / w, byBase / h, 26 + Math.random() * 14, 0.22, '206, 214, 208', 0.45);
          st.nextIdleRipple = now + 1800 + Math.random() * 1600;
        }
      } else if (st.phase === 'bite') {
        showBobber = true;
        const bp = Math.min(1, (now - st.biteStart) / 180);
        sink = 0.85 * easeOutCubic(bp) + (reduced ? 0 : Math.sin(t * 32) * 0.08);
        bx = bxBase + (reduced ? 0 : Math.sin(t * 26) * 2.4);
        by = byBase + 13 * easeOutCubic(bp);
        tilt = 0.28;
        if (!reduced && Math.random() < 0.26) {
          spawnRipple(bx / w, byBase / h, 48 + Math.random() * 24, 0.55, '206, 123, 107', 1.35);
        }
      }

      if (showBobber) {
        // Отражение поплавка в воде (когда он на воде)
        if (st.phase !== 'casting' && sink < 0.75) {
          ctx.save();
          ctx.globalAlpha = 0.24 * (1 - sink);
          ctx.fillStyle = '#0B1011';
          ctx.beginPath();
          ctx.ellipse(bx, byBase + 7, 5, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Самодельный поплавок из коры с пером/палочкой
        const topY = by - 13 + sink * 6;
        ctx.save();
        if (st.phase !== 'casting') {
          ctx.beginPath();
          ctx.rect(0, 0, w, byBase + 4);
          ctx.clip();
        }
        ctx.translate(bx, by + sink * 6);
        ctx.rotate(tilt);

        // Костяная/перьевая палочка
        ctx.strokeStyle = st.phase === 'bite' ? '#E5A091' : '#DDDCD1';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(0, 10);
        ctx.stroke();

        // Тело поплавка из резной коры (перевязанное бечёвкой)
        ctx.fillStyle = st.phase === 'bite' ? '#B66657' : '#7B654E';
        ctx.strokeStyle = '#1E1A16';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.8, 7.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Светлая верхняя метка (чтобы поплавок хорошо читался в сумерках)
        ctx.fillStyle = st.phase === 'bite' ? '#CE7B6B' : '#E3E5DC';
        ctx.beginPath();
        ctx.ellipse(0, -4.4, 3.2, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Повязка бечёвкой посередине
        ctx.strokeStyle = '#3B3126';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-4.6, 0.5);
        ctx.lineTo(4.6, 0.5);
        ctx.stroke();
        ctx.restore();

        // Пеньковая леска (провисает в покое, натянута в струну при поклёвке)
        const slack = st.phase === 'bite' ? 1 : (st.phase === 'casting' ? 14 : 26);
        const midX = (tipX + bx) * 0.5;
        const midY = (tipY + topY) * 0.5 + slack + (reduced ? 0 : Math.sin(t * 2.1) * 1.5);
        ctx.strokeStyle = st.phase === 'bite' ? 'rgba(233, 210, 198, 0.85)' : 'rgba(202, 196, 178, 0.62)';
        ctx.lineWidth = st.phase === 'bite' ? 1.4 : 1.05;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.quadraticCurveTo(midX, midY, bx, Math.min(topY, byBase + 1));
        ctx.stroke();
      } else if (st.phase === 'idle') {
        // Свободно свисающий кончик лески от удочки
        ctx.strokeStyle = 'rgba(202, 196, 178, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.quadraticCurveTo(tipX - 8, tipY + 26, tipX - 3, tipY + 52);
        ctx.stroke();
      }

      // 6. Брызги воды
      for (let i = st.splashes.length - 1; i >= 0; i--) {
        const sp = st.splashes[i];
        if (!reduced) {
          sp.x += sp.vx / w;
          sp.y += sp.vy / h;
          sp.vy += 0.14;
          sp.life += 1;
        }
        if (sp.life >= sp.maxLife) {
          st.splashes.splice(i, 1);
          continue;
        }
        const op = (1 - sp.life / sp.maxLife) * 0.78;
        ctx.fillStyle = `rgba(224, 232, 226, ${op.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x * w, sp.y * h, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. Кривая сучковатая деревянная удочка Кабана (на переднем плане)
      const cpX = (buttX + tipX) * 0.52 - 12;
      const cpY = (buttY + tipY) * 0.48 + bend;

      // Тень-обводка для чёткого комиксного силуэта
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#12100E';
      ctx.lineWidth = 11.5;
      ctx.beginPath();
      ctx.moveTo(buttX, buttY);
      ctx.quadraticCurveTo(cpX, cpY, tipX, tipY);
      ctx.stroke();

      // Основной ствол с сужением (рисуем сегментами, чтобы ветка утончалась к кончику)
      const segs = 12;
      for (let i = 0; i < segs; i++) {
        const a = i / segs;
        const b = (i + 1) / segs;
        const qx = (u) => (1 - u) * (1 - u) * buttX + 2 * (1 - u) * u * cpX + u * u * tipX;
        const qy = (u) => (1 - u) * (1 - u) * buttY + 2 * (1 - u) * u * cpY + u * u * tipY;
        const width = 9.5 * (1 - a * 0.74);
        ctx.strokeStyle = i < 2 ? '#4D3B2B' : '#6A5642';
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(qx(a), qy(a));
        ctx.lineTo(qx(b), qy(b));
        ctx.stroke();
      }

      // Узелок бечёвки на самом кончике
      ctx.fillStyle = '#B8AE94';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Лёгкая тёмная виньетка по нижнему краю для читаемости текста
      const vig = ctx.createLinearGradient(0, h - 54, 0, h);
      vig.addColorStop(0, 'rgba(12, 16, 17, 0)');
      vig.addColorStop(1, 'rgba(12, 16, 17, 0.78)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, h - 54, w, 54);

      if (!reduced) {
        rafRef.current = requestAnimationFrame(drawFrame);
      }
    };

    rafRef.current = requestAnimationFrame(drawFrame);
    return () => {
      alive = false;
      cancelAnimationFrame(rafRef.current);
    };
  }, [open, phase, nibble, spawnRipple]);

  const castLine = () => {
    clearTimers();
    setCatchItem(null);
    setEscapeReason('');
    setSavedToInv(false);
    setSavedToOfferings(false);
    setNibble(false);

    const style = BITE_STYLES[Math.floor(Math.random() * BITE_STYLES.length)];
    setStatusHint(style.hint);

    const tx = 0.34 + Math.random() * 0.24;
    const ty = 0.56 + Math.random() * 0.16;
    const now = performance.now();
    const castDur = prefersReducedMotionFish() ? 10 : 680;

    animRef.current.targetX = tx;
    animRef.current.targetY = ty;
    animRef.current.castStart = now;
    animRef.current.castDuration = castDur;
    animRef.current.phase = 'casting';
    animRef.current.ripples = [];
    animRef.current.splashes = [];
    animRef.current.nibbleUntil = 0;
    animRef.current.nextIdleRipple = now + castDur + 1200;

    setPhase('casting');

    schedule(() => {
      animRef.current.phase = 'waiting';
      setPhase('waiting');
      spawnRipple(tx, ty, 52, 0.55, '220, 228, 222', 1.15);
      spawnRipple(tx, ty, 30, 0.4, '220, 228, 222', 0.85);
      spawnSplash(tx, ty, 9, 0.9);
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) {}

      const totalWait = style.minWait + Math.floor(Math.random() * (style.maxWait - style.minWait));
      const [nMin, nMax] = style.nibbles;
      const nibbleCount = nMin + Math.floor(Math.random() * (nMax - nMin + 1));
      for (let i = 0; i < nibbleCount; i++) {
        const at = Math.floor(totalWait * ((i + 1) / (nibbleCount + 1.35)));
        if (at > 650 && at < totalWait - 600) {
          schedule(() => {
            setNibble(true);
            animRef.current.nibbleUntil = performance.now() + 380;
            spawnRipple(tx, ty, 38, 0.42, '218, 226, 220', 0.95);
            if (navigator.vibrate) try { navigator.vibrate(25); } catch (e) {}
          }, at);
          schedule(() => setNibble(false), at + 380);
        }
      }

      schedule(() => {
        setNibble(false);
        animRef.current.phase = 'bite';
        animRef.current.biteStart = performance.now();
        setPhase('bite');
        spawnRipple(tx, ty, 74, 0.72, '206, 123, 107', 1.5);
        spawnSplash(tx, ty, 12, 1.15);
        if (navigator.vibrate) try { navigator.vibrate([60, 40, 90]); } catch (e) {}

        // Окно подсечки: 1300 мс
        schedule(() => {
          animRef.current.phase = 'escaped';
          animRef.current.pullStart = performance.now();
          setPhase('escaped');
          setEscapeReason('Ушло на дно. Не успел подсечь.');
        }, 1300);
      }, totalWait);
    }, castDur);
  };

  const pullLine = () => {
    if (phase === 'waiting') {
      clearTimers();
      setNibble(false);
      animRef.current.phase = 'escaped';
      animRef.current.pullStart = performance.now();
      spawnSplash(animRef.current.targetX, animRef.current.targetY, 7, 0.85);
      setPhase('escaped');
      setEscapeReason('Рано дёрнул — только воду взбаламутил.');
      return;
    }
    if (phase === 'bite') {
      clearTimers();
      const caught = pickRandomCatch();
      animRef.current.phase = 'caught';
      animRef.current.pullStart = performance.now();
      spawnRipple(animRef.current.targetX, animRef.current.targetY, 82, 0.65, '220, 228, 222', 1.45);
      spawnSplash(animRef.current.targetX, animRef.current.targetY, 18, 1.45);
      if (navigator.vibrate) try { navigator.vibrate([35, 25, 55]); } catch (e) {}

      setCatchItem(caught);
      setPhase('caught');

      setLog((prev) => {
        const discovered = prev.discovered.includes(caught.id)
          ? prev.discovered
          : [...prev.discovered, caught.id];
        const next = {
          totalCaught: prev.totalCaught + 1,
          discovered,
          recent: [{ id: caught.id, name: caught.name, rarity: caught.rarity, at: Date.now() }, ...prev.recent].slice(0, 10),
        };
        saveFishingLog(next);
        return next;
      });
    }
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
  const canTapScene = phase === 'idle' || phase === 'waiting' || phase === 'bite' || phase === 'escaped';

  return (
    <Modal open={open} title="Рыбалка у воды" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Живая сцена от первого лица */}
        <div
          className="fish-scene-fp"
          onClick={() => {
            if (phase === 'waiting' || phase === 'bite') pullLine();
            else if (phase === 'idle' || phase === 'escaped') castLine();
          }}
          style={{
            borderColor: phase === 'bite' ? 'var(--danger-ring)' : 'var(--rule)',
            cursor: canTapScene ? 'pointer' : 'default',
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (phase === 'waiting' || phase === 'bite') pullLine();
              else if (phase === 'idle' || phase === 'escaped') castLine();
            }
          }}
          aria-label={
            phase === 'bite'
              ? 'Клюёт! Подсечь!'
              : phase === 'waiting'
                ? 'Ждём поклёвку — нажми, чтобы подсечь'
                : 'Забросить удочку'
          }
        >
          <canvas ref={canvasRef} className="fish-canvas" />

          {/* Подпись состояния поверх нижней кромки воды */}
          <div style={{
            position: 'absolute',
            inset: 'auto 12px 10px',
            textAlign: 'center',
            pointerEvents: 'none',
          }}>
            {phase === 'idle' && (
              <span style={{ fontSize: 13.5, color: 'var(--fg)' }}>
                Тихий мутный затон. Нажми, чтобы забросить.
              </span>
            )}
            {phase === 'casting' && (
              <span style={{ fontSize: 13.5, color: 'var(--fg-muted)' }}>
                Заброс…
              </span>
            )}
            {phase === 'waiting' && (
              <span style={{ fontSize: 14, color: nibble ? 'var(--fg)' : 'var(--fg-muted)', fontWeight: nibble ? 600 : 400 }}>
                {nibble ? 'Поплавок чуть дрогнул… не спеши' : (statusHint || 'Ждём поклёвку…')}
              </span>
            )}
            {phase === 'bite' && (
              <span style={{
                display: 'inline-block',
                padding: '5px 16px',
                borderRadius: 'var(--r-1)',
                background: 'var(--danger-bg)',
                border: '1px solid var(--danger-ring)',
                color: 'var(--danger-hi)',
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: '0.02em',
              }}>
                КЛЮЁТ! ПОДСЕКАЙ!
              </span>
            )}
            {phase === 'escaped' && (
              <span style={{ fontSize: 13.5, color: 'var(--fg-muted)' }}>
                {escapeReason}
              </span>
            )}
          </div>
        </div>

        {/* Карточка улова */}
        {phase === 'caught' && catchItem && rMeta && (
          <div style={{
            padding: '12px 14px',
            borderRadius: 'var(--r-2)',
            background: 'var(--bg)',
            border: '1px solid ' + rMeta.border,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{
                fontSize: 11.5,
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 'var(--r-1)',
                color: rMeta.color,
                background: rMeta.bg,
                border: '1px solid ' + rMeta.border,
              }}>
                {rMeta.label}
              </span>
              <span style={{ fontSize: 12.5, color: 'var(--fg-faint)' }}>{catchItem.shortNote}</span>
            </div>

            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)', lineHeight: 1.25 }}>
              {catchItem.name}
            </div>

            {catchArtUrl && (
              <button
                type="button"
                className="art-thumb-btn"
                onClick={() => typeof onDrawCatch === 'function' && onDrawCatch(catchItem)}
                aria-label={'Открыть рисунок: ' + catchItem.name}
              >
                <img src={catchArtUrl} alt="" className="art-thumb-img" style={{ maxHeight: 160 }} />
              </button>
            )}

            <p style={{ margin: 0, fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
              «{catchItem.kabanLine}»
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
              <Btn
                variant="sec"
                size="sm"
                onClick={takeToInv}
                disabled={savedToInv}
                style={{ flex: 1 }}
              >
                <Icon name={savedToInv ? 'check' : 'plus'} size={15} />
                <span>{savedToInv ? 'В скарбе' : 'В скарб'}</span>
              </Btn>

              {catchItem.rarity === 'stone' && (
                <Btn
                  variant="sec"
                  size="sm"
                  onClick={addOffering}
                  disabled={savedToOfferings}
                  style={{ flex: 1 }}
                >
                  <Icon name={savedToOfferings ? 'check' : 'plus'} size={15} />
                  <span>{savedToOfferings ? 'В мешочке' : 'Серому (+1)'}</span>
                </Btn>
              )}

              {imageGenEnabled && typeof onDrawCatch === 'function' && (
                <Btn variant="ghost" size="sm" onClick={() => onDrawCatch(catchItem)} style={{ width: '100%' }}>
                  <Icon name="image" size={15} /> {catchArtUrl ? 'Открыть / перерисовать улов' : 'Нарисовать улов'}
                </Btn>
              )}
            </div>
          </div>
        )}

        {/* Главная кнопка действия */}
        <div style={{ display: 'flex', gap: 8 }}>
          {(phase === 'idle' || phase === 'escaped' || phase === 'caught') && (
            <Btn variant="prim" onClick={castLine} style={{ flex: 1 }}>
              <Icon name="fish" size={17} />
              <span>{phase === 'idle' ? 'Забросить удочку' : 'Забросить ещё раз'}</span>
            </Btn>
          )}
          {(phase === 'casting' || phase === 'waiting') && (
            <Btn variant="sec" onClick={pullLine} disabled={phase === 'casting'} style={{ flex: 1 }}>
              {phase === 'casting' ? 'Летит…' : 'Вытащить'}
            </Btn>
          )}
          {phase === 'bite' && (
            <Btn variant="danger" onClick={pullLine} style={{ flex: 1 }}>
              Подсечь!
            </Btn>
          )}
          <Btn variant="ghost" onClick={onClose}>Закрыть</Btn>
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
              padding: '2px 0',
              background: 'transparent',
              color: 'var(--fg-muted)',
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            <span>
              Садок: поймано <strong className="t-num" style={{ color: 'var(--fg)' }}>{log.totalCaught}</strong> · видов{' '}
              <strong className="t-num" style={{ color: 'var(--fg)' }}>{log.discovered.length}/{CATCH_TABLE.length}</strong>
            </span>
            <span style={{
              display: 'inline-flex',
              transform: showLog ? 'rotate(180deg)' : 'none',
              transition: 'transform 140ms ease',
            }}>
              <Icon name="chevron-down" size={16} />
            </span>
          </button>

          {showLog && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {log.recent.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--fg-faint)' }}>
                  Пока пусто. Закинь удочку — вода в затоне тихая.
                </div>
              ) : (
                log.recent.map((r, i) => {
                  const rm = RARITY_META[r.rarity] || RARITY_META.common;
                  return (
                    <div
                      key={r.at + '-' + i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 13,
                        color: 'var(--fg)',
                        padding: '4px 0',
                        borderBottom: i === log.recent.length - 1 ? 0 : '1px solid var(--hairline)',
                      }}
                    >
                      <span>{r.name}</span>
                      <span style={{ fontSize: 11.5, color: rm.color, flex: 'none' }}>{rm.label}</span>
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
