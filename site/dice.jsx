/* dice.jsx — оверлей броска 3d6 в стиле «Тяжесть тишины» с поддержкой prefers-reduced-motion и Escape. */

const PIP_MAP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

const Die = ({ n, color, rolling, i }) => {
  const on = new Set(PIP_MAP[n] || []);
  return (
    <div className={rolling ? 'om-die om-die-roll' : 'om-die'} style={{ animationDelay: `${i * 80}ms` }}>
      {Array.from({ length: 9 }).map((_, k) => (
        <i key={k} style={{ background: on.has(k) ? color : 'transparent' }} />
      ))}
    </div>
  );
};

const VERDICT = {
  crit:     { label: 'Крит. успех',  bg: 'var(--ok-bg)',     fg: 'var(--ok)',        border: 'var(--ok-ring)',     pips: '#233220', sub: 'Камень благосклонен' },
  ok:       { label: 'Успех',        bg: 'var(--ok-bg)',     fg: 'var(--ok)',        border: 'var(--ok-ring)',     pips: '#233220' },
  fail:     { label: 'Провал',       bg: 'var(--danger-bg)', fg: 'var(--danger-hi)', border: 'var(--danger-ring)', pips: '#6b271c' },
  critfail: { label: 'Крит. провал', bg: 'var(--danger-bg)', fg: 'var(--danger-hi)', border: 'var(--danger-ring)', pips: '#6b271c', sub: 'Судьба отвернулась' },
};

const DiceRoller = ({ request, onClose }) => {
  const [faces, setFaces] = React.useState([1, 1, 1]);
  const [phase, setPhase] = React.useState('idle');
  const [result, setResult] = React.useState(null);
  const timers = React.useRef([]);
  const closeBtnRef = React.useRef(null);
  const savedTriggerRef = React.useRef(null);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const doRoll = React.useCallback((target) => {
    clearTimers();
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const r = window.roll3d6(target);
      setFaces(r.dice);
      setResult({ ...r, _n: Date.now() });
      setPhase('settled');
      return;
    }

    setResult(null);
    setPhase('rolling');
    const start = Date.now();
    const total = 1100;
    const tick = () => {
      const elapsed = Date.now() - start;
      if (elapsed >= total) {
        const r = window.roll3d6(target);
        setFaces(r.dice);
        setResult({ ...r, _n: Date.now() });
        setPhase('settled');
        return;
      }
      setFaces([1, 1, 1].map(() => 1 + Math.floor(Math.random() * 6)));
      const p = elapsed / total;
      const delay = 65 + Math.pow(p, 2.2) * 210;
      const id = setTimeout(tick, delay);
      timers.current.push(id);
    };
    tick();
  }, []);

  React.useEffect(() => {
    if (!request) return;
    savedTriggerRef.current = document.activeElement;
    doRoll(request.target);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const t = setTimeout(() => { if (closeBtnRef.current) closeBtnRef.current.focus(); }, 20);
    return () => {
      clearTimeout(t);
      clearTimers();
      window.removeEventListener('keydown', onKeyDown);
      if (savedTriggerRef.current && typeof savedTriggerRef.current.focus === 'function' && document.contains(savedTriggerRef.current)) {
        setTimeout(() => savedTriggerRef.current.focus(), 0);
      }
    };
  }, [request, doRoll, onClose]);

  if (!request) return null;
  const v = result ? VERDICT[result.outcome] : null;
  const diceColor = v ? v.pips : '#151B1C';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(10, 14, 15, 0.78)',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={'Бросок 3d6: ' + request.label}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 340,
          background: 'var(--surface)',
          border: '1px solid ' + (v ? v.border : 'var(--rule)'),
          borderRadius: 'var(--r-3)',
          padding: '22px 20px 20px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--fg-muted)' }}>
          {request.label}
        </div>
        {request.target != null && (
          <div className="t-num" style={{ fontSize: 14, color: 'var(--fg-faint)', marginTop: 4 }}>
            Порог ≤ {request.target}
          </div>
        )}

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', margin: '20px 0 16px' }}>
          {faces.map((n, i) => <Die key={i} i={i} n={n} color={diceColor} rolling={phase === 'rolling'} />)}
        </div>

        <div style={{ minHeight: 74 }} aria-live="polite">
          {result ? (
            <React.Fragment>
              <div className="t-num" style={{ fontSize: 15, color: 'var(--fg-muted)' }}>
                3d6 = <strong style={{ color: 'var(--fg)' }}>{result.total}</strong>
                {result.target != null ? ` ${result.total <= result.target ? '≤' : '>'} ${result.target}` : ''}
              </div>
              <div style={{
                display: 'inline-block',
                marginTop: 10,
                padding: '7px 16px',
                borderRadius: 'var(--r-1)',
                background: v.bg,
                color: v.fg,
                border: '1px solid ' + v.border,
                fontSize: 16,
                fontWeight: 700,
              }}>
                {v.label}
              </div>
              <div style={{ fontSize: 13, color: 'var(--fg-muted)', marginTop: 6 }}>
                {v.sub || (result.margin != null && result.margin >= 0 ? `Запас ${result.margin}` : result.margin != null ? `Перебор ${-result.margin}` : '')}
              </div>
            </React.Fragment>
          ) : (
            <div style={{ fontSize: 16, color: 'var(--fg-muted)', paddingTop: 20 }}>
              Кости катятся…
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <Btn variant="sec" onClick={() => doRoll(request.target)} disabled={phase === 'rolling'} style={{ flex: 1 }}>Ещё раз</Btn>
          <Btn btnRef={closeBtnRef} variant="prim" onClick={onClose} style={{ flex: 1 }}>Закрыть</Btn>
        </div>
      </div>
    </div>
  );
};

Object.assign(window, { DiceRoller });
