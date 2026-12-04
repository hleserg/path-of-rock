/* dice.jsx — оверлей броска 3d6 с тряской и вспышкой удачи/провала. */

const PIP_MAP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

const Die = ({ n, color, rolling, i }) => {
  const on = new Set(PIP_MAP[n] || []);
  return (
    <div className={rolling ? 'om-die om-die-roll' : 'om-die'} style={{ animationDelay: `${i * 90}ms` }}>
      {Array.from({ length: 9 }).map((_, k) => (
        <i key={k} style={{ background: on.has(k) ? color : 'transparent' }} />
      ))}
    </div>
  );
};

const VERDICT = {
  crit:     { label: '★ Крит. успех', banner: 'var(--ok)', dice: '#46512a', sub: 'камень благосклонен',
              border: 'var(--ok)', wash: 'rgba(95,106,58,.30)', ring: '0 0 0 2px var(--ok-lo), 0 0 36px rgba(138,148,80,.7)', cls: 'dr-crit', flashCls: 'dr-flash-crit', flash: 'rgba(170,184,96,.85)' },
  ok:       { label: '✓ Успех', banner: 'var(--ok)', dice: '#46512a',
              border: 'var(--ok)', wash: 'rgba(95,106,58,.22)', ring: '0 0 0 2px var(--ok-lo), 0 0 22px rgba(138,148,80,.5)', cls: 'dr-ok', flashCls: 'dr-flash', flash: 'rgba(138,148,80,.5)' },
  fail:     { label: '✕ Провал', banner: 'var(--danger)', dice: 'var(--danger)',
              border: 'var(--danger)', wash: 'rgba(140,47,35,.22)', ring: '0 0 0 2px var(--danger-lo), 0 0 22px rgba(192,67,47,.5)', cls: 'dr-fail', flashCls: 'dr-flash', flash: 'rgba(192,67,47,.5)' },
  critfail: { label: '✕✕ Крит. провал', banner: 'var(--danger-lo)', dice: 'var(--danger)', sub: 'судьба отвернулась',
              border: 'var(--danger-lo)', wash: 'rgba(140,47,35,.32)', ring: '0 0 0 2px var(--danger-lo), 0 0 40px rgba(192,67,47,.75)', cls: 'dr-critfail', flashCls: 'dr-flash-crit', flash: 'rgba(210,80,58,.88)' },
};

const DiceRoller = ({ request, onClose }) => {
  const [faces, setFaces] = React.useState([1, 1, 1]);
  const [phase, setPhase] = React.useState('idle'); // 'rolling' | 'settled'
  const [result, setResult] = React.useState(null);
  const timers = React.useRef([]);

  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current.forEach(clearInterval); timers.current = []; };

  const doRoll = React.useCallback((target) => {
    clearTimers();
    setResult(null); setPhase('rolling');
    // вращение с замедлением к концу — для саспенса
    const start = Date.now();
    const total = 2000;
    const tick = () => {
      const elapsed = Date.now() - start;
      if (elapsed >= total) {
        const r = window.roll3d6(target);
        setFaces(r.dice); setResult({ ...r, _n: Date.now() }); setPhase('settled');
        return;
      }
      setFaces([1, 1, 1].map(() => 1 + Math.floor(Math.random() * 6)));
      // интервал растёт: быстро в начале, медленно в конце
      const p = elapsed / total;
      const delay = 70 + Math.pow(p, 2.4) * 360;
      const id = setTimeout(tick, delay);
      timers.current.push(id);
    };
    tick();
  }, []);

  React.useEffect(() => {
    if (request) doRoll(request.target);
    return clearTimers;
  }, [request, doRoll]);

  if (!request) return null;
  const v = result ? VERDICT[result.outcome] : null;
  const diceColor = v ? v.dice : 'var(--ink-2)';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'absolute', inset: 0, zIndex: 40, display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: 24,
        background: 'radial-gradient(120% 100% at 50% 40%, rgba(26,18,12,.55), rgba(26,18,12,.82))',
        backdropFilter: 'blur(1.5px)',
      }}
    >
      <div
        key={result ? result._n : 'rolling'}
        onClick={(e) => e.stopPropagation()}
        className={'parchment' + (result ? ' ' + v.cls : '')}
        style={{
          position: 'relative', width: '100%', maxWidth: 320, background: 'var(--paper-1)', borderRadius: 'var(--r-3)',
          boxShadow: result ? `var(--lift), ${v.ring}` : 'var(--lift)', padding: '20px 20px 18px',
          textAlign: 'center', transition: 'box-shadow 220ms cubic-bezier(0.22,1,0.36,1), border-color 220ms',
          border: '2px solid ' + (result ? v.border : 'transparent'),
        }}
      >
        {result && (
          <span aria-hidden="true" style={{
            position: 'absolute', inset: 0, borderRadius: 'var(--r-3)', pointerEvents: 'none',
            background: v.wash, transition: 'background 220ms cubic-bezier(0.22,1,0.36,1)',
          }} />
        )}
        {result && (
          <span key={result._n} className={v.flashCls} style={{
            position: 'absolute', inset: 0, borderRadius: 'var(--r-3)', pointerEvents: 'none', opacity: 0,
            background: `radial-gradient(circle at 50% 42%, ${v.flash}, transparent 72%)`,
          }} />
        )}
        <div style={{ position: 'relative' }}>
        <div style={{ fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-2)' }}>
          {request.label}
        </div>
        {request.target != null && (
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>
            порог ≤ {request.target}
          </div>
        )}

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', margin: '18px 0 14px' }}>
          {faces.map((n, i) => <Die key={i} i={i} n={n} color={diceColor} rolling={phase === 'rolling'} />)}
        </div>

        <div style={{ minHeight: 64, position: 'relative' }}>
          {result ? (
            <React.Fragment>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: 'var(--ink-2)' }}>
                3d6 = {result.total}{result.target != null ? ` ${result.total <= result.target ? '≤' : '>'} ${result.target}` : ''}
              </div>
              <div style={{
                display: 'block', margin: '9px auto 0', maxWidth: 240, padding: '9px 16px', borderRadius: 'var(--r-1)',
                background: v.banner, color: '#f7efe0', whiteSpace: 'nowrap',
                fontFamily: 'var(--font-sc)', fontSize: 17, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,.25), 0 1px 0 rgba(42,29,19,.3)',
              }}>
                {v.label}
              </div>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-3)', marginTop: 6 }}>
                {v.sub || (result.margin != null && result.margin >= 0 ? `запас ${result.margin}` : result.margin != null ? `перебор ${-result.margin}` : '')}
              </div>
            </React.Fragment>
          ) : (
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: 'var(--ink-3)', paddingTop: 16 }}>
              кости катятся…
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 12 }}>
          <Btn variant="sec" onClick={() => doRoll(request.target)} disabled={phase === 'rolling'}>Ещё раз</Btn>
          <Btn variant="prim" onClick={onClose}>Закрыть</Btn>
        </div>
        </div>
      </div>
    </div>
  );
};

Object.assign(window, { DiceRoller });
