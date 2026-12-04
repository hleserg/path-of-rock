/* grey.jsx — страница «Серый»: спросить волю бога-камня (бросок камня, 3 исхода)
   + быстрые проверки 3d6. Главная фишка персонажа. */

const TONE = {
  ok:   { color: 'var(--ok)',       glow: '0 0 0 2px var(--ok-lo), 0 0 26px rgba(138,148,80,.5)',  chip: '#46512a' },
  warn: { color: 'var(--warn)',     glow: '0 0 0 2px var(--ember), 0 0 26px rgba(240,178,74,.55)', chip: 'var(--rust-deep)' },
  fail: { color: 'var(--danger)',   glow: '0 0 0 2px var(--danger-lo), 0 0 26px rgba(192,67,47,.5)', chip: 'var(--danger)' },
  mute: { color: 'var(--ash)',      glow: '0 0 0 rgba(0,0,0,0)',                                   chip: '#5c5650' },
};

const GreyPage = ({ roll, state, patch }) => {
  const omens = window.STONE_OMENS;
  const [phase, setPhase] = React.useState('idle'); // idle | rolling | landed
  const [omen, setOmen] = React.useState(null);
  const [line, setLine] = React.useState('');
  const [target, setTarget] = React.useState('');
  const timer = React.useRef(null);
  const watchdog = React.useRef(null);
  const settledRef = React.useRef(true);
  const stoneRef = React.useRef(null);
  const shadowRef = React.useRef(null);
  const rafRef = React.useRef(null);

  const away = state.thrown || (state.conds && state.conds.lost);

  // rAF-движок: иммунен к системному «масштабу анимаций» Android/iOS
  const runRAF = (duration, frame, done) => {
    cancelAnimationFrame(rafRef.current);
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      frame(p);
      if (p < 1) rafRef.current = requestAnimationFrame(step);
      else if (done) done();
    };
    rafRef.current = requestAnimationFrame(step);
  };
  const setStone = (tf, op) => {
    const el = stoneRef.current; if (!el) return;
    el.style.transform = tf;
    if (op != null) el.style.opacity = op;
  };
  const setShadow = (tf, op) => {
    const el = shadowRef.current; if (!el) return;
    if (tf != null) el.style.transform = tf;
    if (op != null) el.style.opacity = op;
  };

  const landAnim = (o) => {
    if (o.id === 'flat') {
      runRAF(480, (p) => {
        const sy = p < .6 ? 1 - (p / .6) * .16 : .84 + ((p - .6) / .4) * .06;
        const sx = p < .6 ? 1 + (p / .6) * .08 : 1.08 - ((p - .6) / .4) * .04;
        setStone(`scaleY(${sy.toFixed(3)}) scaleX(${sx.toFixed(3)})`);
      });
      setShadow('translateX(-50%) scaleX(1.15)', .9);
    } else if (o.id === 'edge') {
      runRAF(560, (p) => {
        const e = 1 - Math.pow(1 - p, 2);
        const rot = p < .45 ? (e / .82) * 34 : 34 - ((p - .45) / .55) * 8;
        const tx = 6 + Math.sin(p * Math.PI) * 3;
        setStone(`rotate(${rot.toFixed(1)}deg) translateX(${tx.toFixed(1)}px)`);
      });
      setShadow('translateX(calc(-50% + 6px)) scaleX(.7)', null);
    } else if (o.id === 'mute') {
      // лёг никак — глухо осел плашмя и замер, око не зажглось
      runRAF(420, (p) => {
        const sy = p < .5 ? 1 - (p / .5) * .07 : .93 + ((p - .5) / .5) * .05;
        setStone(`scaleY(${sy.toFixed(3)}) scaleX(${(2 - sy).toFixed(3)})`);
      }, () => {
        // «просто камень»: обесцвечивание + потускнение и возврат — вспышка страха Кабана
        const el = stoneRef.current;
        runRAF(1100, (pp) => {
          const k = Math.sin(Math.min(1, pp) * Math.PI); // 0→1→0
          if (el) el.style.filter = `grayscale(${k.toFixed(2)}) brightness(${(1 - k * 0.3).toFixed(2)})`;
        }, () => { if (el) el.style.filter = 'none'; });
      });
      setShadow('translateX(-50%) scaleX(1.06)', .8);
    } else { // roll — укатился
      runRAF(820, (p) => {
        const e = Math.pow(p, 1.4);
        setStone(`translateX(${(e * 150).toFixed(1)}px) rotate(${(e * 420).toFixed(0)}deg)`, p > .7 ? (1 - (p - .7) / .3).toFixed(2) : 1);
        setShadow(`translateX(calc(-50% + ${(e * 120).toFixed(0)}px)) scaleX(${(1 - e * .5).toFixed(2)})`, p > .7 ? (1 - (p - .7) / .3).toFixed(2) : 1);
      });
    }
  };

  const tumble = (done) => {
    runRAF(1000, (p) => {
      const e = 1 - Math.pow(1 - p, 2);          // easeOut
      const rot = e * 360;
      const y = -46 * (1 - e) - Math.abs(Math.sin(p * Math.PI * 2.5)) * 9 * (1 - p);
      setStone(`translateY(${y.toFixed(1)}px) rotate(${rot.toFixed(0)}deg)`, 1);
    }, done);
  };

  const ask = () => {
    if (phase === 'rolling' || away) return;
    clearTimeout(timer.current);
    clearTimeout(watchdog.current);
    cancelAnimationFrame(rafRef.current);
    const o = window.pickOmen ? window.pickOmen(omens) : omens[Math.floor(Math.random() * omens.length)];
    settledRef.current = false;
    setPhase('rolling'); setOmen(o); setLine('');
    setShadow('translateX(-50%)', .6);
    const settle = () => {
      if (settledRef.current) return;        // сработать строго один раз
      settledRef.current = true;
      clearTimeout(watchdog.current);
      cancelAnimationFrame(rafRef.current);
      setPhase('landed');
      setLine(o.lines[Math.floor(Math.random() * o.lines.length)]);
      landAnim(o);
    };
    // сторож: setTimeout срабатывает даже на свёрнутой странице (в отличие от rAF),
    // поэтому камень не зависнет в «падает…», если приложение свернули посреди кувырка.
    watchdog.current = setTimeout(settle, 2400);
    tumble(settle);
  };
  const fetchLocal = () => {
    clearTimeout(timer.current); clearTimeout(watchdog.current); cancelAnimationFrame(rafRef.current);
    settledRef.current = true;
    setStone('', 1); setShadow('translateX(-50%)', .6);
    setPhase('idle'); setOmen(null); setLine('');
  };
  const fetchGrey = () => {
    clearTimeout(timer.current); clearTimeout(watchdog.current); cancelAnimationFrame(rafRef.current);
    settledRef.current = true;
    setStone('', 1); setShadow('translateX(-50%)', .6);
    patch((s) => ({ thrown: false, conds: { ...s.conds, lost: false } }));
    setPhase('idle'); setOmen(null); setLine('');
  };
  React.useEffect(() => () => { clearTimeout(timer.current); clearTimeout(watchdog.current); cancelAnimationFrame(rafRef.current); }, []);

  const tone = omen ? TONE[omen.tone] : null;
  const rolledAway = phase === 'landed' && omen && omen.id === 'roll' && !away;

  return (
    <React.Fragment>
      <Panel title="Спросить Серого" icon="prayer" right="воля божия">
        <p style={{ margin: '0 0 6px', fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}>
          Серый отвечает молчанием. Ты — толкуешь. Урони камень и смотри, как лёг.
        </p>

        {/* арена камня */}
        <div style={{
          position: 'relative', minHeight: 188, margin: '6px 0 10px', borderRadius: 'var(--r-3)',
          background: 'radial-gradient(120% 90% at 50% 18%, rgba(42,29,19,.06), transparent 60%), var(--paper-1)',
          boxShadow: 'var(--press-sm)', overflow: 'hidden',
        }}>
          {away ? (
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '26px 18px', textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--danger)', letterSpacing: '.02em', marginBottom: 8, lineHeight: 1.1 }}>Серого нет!</div>
              <div style={{ fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5, maxWidth: 290, marginBottom: 16 }}>
                {state.thrown ? 'Ты метнул бога во врага. Без камня воли не спросишь — сперва догони.' : 'Серый потерян. Кабан стоит столбом и не свой, пока бог не вернётся.'}
              </div>
              <button onClick={fetchGrey} style={{
                border: 0, cursor: 'pointer', borderRadius: 'var(--r-1)', background: 'var(--rust)', color: '#f5e8d2',
                padding: '12px 20px', fontFamily: 'var(--font-sc)', fontSize: 14, letterSpacing: '.1em', textTransform: 'uppercase',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,.18), 0 1px 0 rgba(42,29,19,.25)',
                display: 'inline-flex', alignItems: 'center', gap: 8,
              }}>
                <Icon name="rock" color="f5e8d2" size={18} /> Догнать Серого
              </button>
            </div>
          ) : (
          <React.Fragment>
          {/* тень-грунт */}
          <div ref={shadowRef} style={{
            position: 'absolute', left: '50%', bottom: 34, width: 96, height: 18, transform: 'translateX(-50%)',
            background: 'radial-gradient(50% 50% at 50% 50%, rgba(42,29,19,.32), transparent 70%)', borderRadius: '50%',
          }} />
          {/* камень */}
          <button ref={stoneRef} onClick={ask} aria-label="Уронить Серого" style={{
            position: 'absolute', left: '50%', top: 38, width: 108, height: 108, marginLeft: -54,
            border: 0, background: 'transparent', cursor: phase === 'rolling' ? 'default' : 'pointer', padding: 0,
            willChange: 'transform',
            filter: phase === 'landed' && omen && omen.id !== 'mute' ? `drop-shadow(${tone.glow.split(',').pop().trim()})` : 'none',
          }}>
            <Stone glowing={phase === 'landed' && omen && omen.id !== 'mute'} tone={tone} />
          </button>
          </React.Fragment>
          )}
        </div>

        {/* вердикт */}
        <div style={{ textAlign: 'center', minHeight: 62 }}>
          {away && (
            <div style={{ fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--danger)' }}>
              верни бога, чтобы спросить
            </div>
          )}
          {!away && phase === 'idle' && (
            <div style={{ fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
              нажми на камень — узнай волю
            </div>
          )}
          {!away && phase === 'rolling' && (
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, color: 'var(--ink-3)' }}>камень падает…</div>
          )}
          {!away && phase === 'landed' && omen && (
            <React.Fragment>
              <div style={{ fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
                камень {omen.land}
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 23, color: tone.color, margin: '3px 0 5px', letterSpacing: '.02em' }}>
                {omen.verdict}
              </div>
              <div style={{ fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 15, color: 'var(--ink-1)', lineHeight: 1.5, maxWidth: 340, margin: '0 auto' }}>
                «{line}»
              </div>
            </React.Fragment>
          )}
        </div>

        <div style={{ marginTop: 14 }}>
          {away ? (
            <Btn variant="prim" onClick={fetchGrey} style={{ width: '100%', fontSize: 15, padding: '14px' }}>Догнать и вернуть Серого</Btn>
          ) : rolledAway ? (
            <Btn variant="prim" onClick={fetchLocal} style={{ width: '100%', fontSize: 15, padding: '14px' }}>Догнать Серого</Btn>
          ) : (
            <Btn variant="prim" onClick={ask} disabled={phase === 'rolling'} style={{ width: '100%', fontSize: 15, padding: '14px' }}>
              {phase === 'idle' ? 'Узнать волю' : 'Спросить снова'}
            </Btn>
          )}
        </div>
      </Panel>

      {/* частые проверки — крупные кнопки */}
      <Panel title="Частые проверки" icon="prayer" right="в один тык">
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={() => roll('Проверка Воли', 13)} style={bigCheck}>
            <span style={bigCheckName}>Воля</span>
            <span style={bigCheckNum}>13</span>
          </button>
          <button onClick={() => roll('Проверка страха (Бесстрашие +4)', 17)} style={bigCheck}>
            <span style={bigCheckName}>Бесстрашие</span>
            <span style={bigCheckNum}>17</span>
          </button>
        </div>
        <p style={{ margin: '10px 0 0', fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.45 }}>
          Страх кидаем от Воли с бонусом Бесстрашия (13 + 4). Серый своих в панику не пускает.
        </p>
      </Panel>

      {/* быстрые проверки */}
      <Panel title="Бросок 3d6" icon="rolling-dices" right="меньше — лучше">
        <p style={{ margin: '0 0 12px', fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--ink-3)' }}>
          Тыкай навык — брошу за тебя. В GURPS успех, когда сумма ≤ цели.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {window.CHAR.attrs.map((a) => (
            <button key={a.k} onClick={() => roll('Проверка · ' + a.k, a.roll)} style={skillChip}>
              {a.k} <b style={{ fontFamily: 'var(--font-mono)', color: 'var(--rust-deep)' }}>{a.roll}</b>
            </button>
          ))}
          {window.CHAR.derived.filter((d) => d.roll).map((d) => (
            <button key={d.k} onClick={() => roll('Проверка · ' + d.k, d.roll)} style={skillChip}>
              {d.k} <b style={{ fontFamily: 'var(--font-mono)', color: 'var(--rust-deep)' }}>{d.roll}</b>
            </button>
          ))}
          {window.CHAR.skills.map((s) => (
            <button key={s.name} onClick={() => roll('Навык · ' + s.name, s.lvl)} style={skillChip}>
              {s.name} <b style={{ fontFamily: 'var(--font-mono)', color: 'var(--rust-deep)' }}>{s.lvl}</b>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <input
            type="number" inputMode="numeric" placeholder="своя цель…"
            value={target} onChange={(e) => setTarget(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && target) { roll('Цель ' + target, +target); } }}
            style={fieldStyle}
          />
          <Btn variant="sec" onClick={() => { if (target) roll('Цель ' + target, +target); }}>Бросить</Btn>
        </div>
      </Panel>
    </React.Fragment>
  );
};

// Резной валун — бог Серый. Грани, трещины, мох, и резное «око», что светится по исходу.
const Stone = ({ glowing, tone }) => {
  const eye = glowing ? tone.color : '#2e2a24';
  return (
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
      <svg viewBox="0 0 120 116" width="100%" height="100%" style={{ overflow: 'visible' }} aria-hidden="true">
        <defs>
          <linearGradient id="stoneFace" x1="18%" y1="14%" x2="86%" y2="92%">
            <stop offset="0" stopColor="#a89e8d" />
            <stop offset="48%" stopColor="#7c7568" />
            <stop offset="100%" stopColor="#494339" />
          </linearGradient>
          <radialGradient id="stoneHi" cx="36%" cy="30%" r="55%">
            <stop offset="0" stopColor="#c2b9a6" stopOpacity=".8" />
            <stop offset="100%" stopColor="#c2b9a6" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* тело валуна */}
        <path d="M22,56 C17,37 34,22 55,18 C77,13 99,23 105,45 C111,66 104,88 84,99 C63,110 37,107 25,90 C15,77 18,66 22,56 Z" fill="url(#stoneFace)" stroke="#322d26" strokeWidth="2.4" />
        {/* блик-грань (свет сверху-слева) */}
        <path d="M24,54 C20,38 35,24 54,20 C61,33 51,47 41,55 C33,61 28,60 24,54 Z" fill="url(#stoneHi)" />
        {/* тёмная грань (тень справа-снизу) */}
        <path d="M104,46 C110,66 103,87 84,98 C75,86 73,69 81,57 C89,47 99,45 104,46 Z" fill="#3f392f" opacity=".5" />
        {/* трещины */}
        <path d="M40,30 L52,52 L46,72" fill="none" stroke="#322d26" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
        <path d="M92,60 L78,70 L84,86" fill="none" stroke="#322d26" strokeWidth="1.4" strokeLinecap="round" opacity=".4" />
        {/* мох-лишайник */}
        <ellipse cx="34" cy="84" rx="9" ry="5" fill="#6f7a4a" opacity=".35" />
        <ellipse cx="96" cy="36" rx="6" ry="4" fill="#6f7a4a" opacity=".28" />
        <circle cx="28" cy="46" r="2" fill="#2f2a24" opacity=".4" />
        <circle cx="70" cy="30" r="1.6" fill="#2f2a24" opacity=".4" />
        {/* резное ОКО Серого */}
        <g style={{ transition: 'all 220ms' }}>
          <path d="M40,62 Q60,47 80,62 Q60,77 40,62 Z" fill="rgba(20,16,12,.34)" stroke="rgba(255,248,235,.22)" strokeWidth="1.4" />
          <circle cx="60" cy="62" r="8.4" fill="rgba(20,16,12,.5)" />
          <circle cx="60" cy="62" r="6" fill={eye} opacity={glowing ? .95 : .8} style={{ transition: 'fill 220ms' }} />
          {glowing && <circle cx="60" cy="62" r="6" fill="none" stroke={eye} strokeWidth="2" opacity=".5" />}
          <circle cx="57.6" cy="59.6" r="1.8" fill="#e9e1cf" opacity=".7" />
        </g>
      </svg>
    </span>
  );
};

const skillChip = {
  fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--ink-1)',
  background: 'var(--paper-1)', border: 0, borderRadius: 'var(--r-pill)',
  padding: '8px 13px', cursor: 'pointer', boxShadow: 'var(--edge)', lineHeight: 1,
};
const bigCheck = {
  flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
  background: 'var(--paper-1)', border: 0, borderRadius: 'var(--r-2)',
  padding: '14px 8px', cursor: 'pointer', boxShadow: 'var(--edge)',
};
const bigCheckName = {
  fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.1em',
  textTransform: 'uppercase', color: 'var(--ink-2)',
};
const bigCheckNum = {
  fontFamily: 'var(--font-mono)', fontSize: 26, lineHeight: 1, color: 'var(--rust-deep)',
};
const fieldStyle = {
  flex: 1, fontFamily: 'var(--font-body)', fontSize: 15, color: 'var(--ink-0)',
  background: 'var(--paper-0)', border: 0, borderRadius: 'var(--r-1)', padding: '10px 12px',
  boxShadow: 'var(--press-sm), inset 0 0 0 1px var(--hairline)', minWidth: 0,
};

Object.assign(window, { GreyPage });
