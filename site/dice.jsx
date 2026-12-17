/* dice.jsx — оверлей броска 3d6 и боевых атак (попадание + урон) в стиле «Тяжесть тишины»
   с анимацией кубиков, поддержкой prefers-reduced-motion и Escape. */

const PIP_MAP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

const Die = ({ n, color, rolling, i, small }) => {
  const on = new Set(PIP_MAP[n] || []);
  return (
    <div
      className={rolling ? 'om-die om-die-roll' : 'om-die'}
      style={{
        animationDelay: `${i * 80}ms`,
        ...(small ? { width: 42, height: 42, padding: 6, borderRadius: 8 } : null),
      }}
    >
      {Array.from({ length: 9 }).map((_, k) => (
        <i
          key={k}
          style={{
            background: on.has(k) ? color : 'transparent',
            ...(small ? { width: 6, height: 6 } : null),
          }}
        />
      ))}
    </div>
  );
};

const VERDICT = {
  crit:     { label: 'Крит. успех',  hitLabel: 'Крит. попадание!', bg: 'var(--ok-bg)',     fg: 'var(--ok)',        border: 'var(--ok-ring)',     pips: '#233220', sub: 'Камень благосклонен' },
  ok:       { label: 'Успех',        hitLabel: 'Попал!',           bg: 'var(--ok-bg)',     fg: 'var(--ok)',        border: 'var(--ok-ring)',     pips: '#233220' },
  fail:     { label: 'Провал',       hitLabel: 'Мимо',             bg: 'var(--danger-bg)', fg: 'var(--danger-hi)', border: 'var(--danger-ring)', pips: '#6b271c' },
  critfail: { label: 'Крит. провал', hitLabel: 'Крит. промах!',    bg: 'var(--danger-bg)', fg: 'var(--danger-hi)', border: 'var(--danger-ring)', pips: '#6b271c', sub: 'Судьба отвернулась' },
};

const DiceRoller = ({ request, onClose, imageGenEnabled = false, onDrawAttack }) => {
  const [faces, setFaces] = React.useState([1, 1, 1]);
  const [phase, setPhase] = React.useState('idle');
  const [result, setResult] = React.useState(null);
  const [dmgResult, setDmgResult] = React.useState(null);
  const timers = React.useRef([]);
  const closeBtnRef = React.useRef(null);
  const savedTriggerRef = React.useRef(null);
  const reqRef = React.useRef(request);
  reqRef.current = request;

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const finalize = React.useCallback((req) => {
    const r = window.roll3d6(req.target);
    let dmg = null;
    if (req.attack && (r.outcome === 'ok' || r.outcome === 'crit')) {
      dmg = window.rollDamage(req.attack.dn, req.attack.dm);
    }
    setFaces(r.dice);
    setResult({ ...r, _n: Date.now() });
    setDmgResult(dmg);
    setPhase('settled');
    if (req.attack && typeof req.onAttackDone === 'function') {
      req.onAttackDone({ hit: r, dmg });
    }
  }, []);

  const doRoll = React.useCallback((req) => {
    if (!req) return;
    clearTimers();
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      finalize(req);
      return;
    }

    setResult(null);
    setDmgResult(null);
    setPhase('rolling');
    const start = Date.now();
    const total = req.attack ? 820 : 1000;
    const tick = () => {
      const elapsed = Date.now() - start;
      if (elapsed >= total) {
        finalize(req);
        return;
      }
      setFaces([1, 1, 1].map(() => 1 + Math.floor(Math.random() * 6)));
      const p = elapsed / total;
      const delay = 60 + Math.pow(p, 2.1) * 190;
      const id = setTimeout(tick, delay);
      timers.current.push(id);
    };
    tick();
  }, [finalize]);

  const reqId = request ? request._id : null;

  React.useEffect(() => {
    if (!reqId) return;
    savedTriggerRef.current = document.activeElement;
    doRoll(reqRef.current);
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
  }, [reqId, doRoll, onClose]);

  if (!request) return null;
  const v = result ? VERDICT[result.outcome] : null;
  const diceColor = v ? v.pips : '#151B1C';
  const atk = request.attack || null;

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
          maxWidth: 356,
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
            {atk ? `${atk.skill} ≤ ${request.target} · урон ${atk.dmg}` : `Порог ≤ ${request.target}`}
          </div>
        )}

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', margin: '18px 0 14px' }}>
          {faces.map((n, i) => <Die key={i} i={i} n={n} color={diceColor} rolling={phase === 'rolling'} />)}
        </div>

        <div style={{ minHeight: 82 }} aria-live="polite">
          {result ? (
            <React.Fragment>
              <div className="t-num" style={{ fontSize: 15, color: 'var(--fg-muted)' }}>
                3d6 = <strong style={{ color: 'var(--fg)' }}>{result.total}</strong>
                {result.target != null ? ` ${result.total <= result.target ? '≤' : '>'} ${result.target}` : ''}
              </div>
              <div style={{
                display: 'inline-block',
                marginTop: 8,
                padding: '6px 16px',
                borderRadius: 'var(--r-1)',
                background: v.bg,
                color: v.fg,
                border: '1px solid ' + v.border,
                fontSize: 16,
                fontWeight: 700,
              }}>
                {atk ? v.hitLabel : v.label}
              </div>

              {atk && dmgResult && (
                <div style={{
                  marginTop: 14,
                  padding: '12px',
                  borderRadius: 'var(--r-2)',
                  background: 'var(--bg)',
                  border: '1px solid var(--rule)',
                }}>
                  <div style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--fg-muted)', marginBottom: 8 }}>
                    Бросок урона ({atk.dmg})
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 8 }}>
                    {dmgResult.arr.map((n, i) => (
                      <Die key={i} i={i} n={n} color="#6b271c" rolling={false} small />
                    ))}
                  </div>
                  <div className="t-num" style={{ fontSize: 24, fontWeight: 700, color: 'var(--fg)' }}>
                    Урон <span style={{ color: 'var(--danger-hi)' }}>{dmgResult.sum}</span>
                  </div>
                  <div className="t-num" style={{ fontSize: 12.5, color: 'var(--fg-muted)', marginTop: 2 }}>
                    {atk.dn}d6 [{dmgResult.arr.join('+')}]{atk.dm ? (atk.dm > 0 ? ' +' + atk.dm : ' ' + atk.dm) : ''} дробящий · вычесть СУ врага
                  </div>
                </div>
              )}

              <div style={{ fontSize: 13.5, color: 'var(--fg-muted)', marginTop: 8 }}>
                {atk
                  ? (dmgResult ? atk.after : 'Мимо. Серый разочарован.')
                  : (v.sub || (result.margin != null && result.margin >= 0 ? `Запас ${result.margin}` : result.margin != null ? `Перебор ${-result.margin}` : ''))}
              </div>
            </React.Fragment>
          ) : (
            <div style={{ fontSize: 16, color: 'var(--fg-muted)', paddingTop: 22 }}>
              Кости катятся…
            </div>
          )}
        </div>

        {atk && result && imageGenEnabled && typeof onDrawAttack === 'function' && (
          <div style={{ marginTop: 12 }}>
            <Btn
              variant="ghost"
              size="sm"
              onClick={() => {
                onClose();
                onDrawAttack(atk, result, dmgResult);
              }}
              style={{ width: '100%' }}
            >
              <Icon name="image" size={15} /> Зарисовать удар
            </Btn>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <Btn variant="sec" onClick={() => doRoll(request)} disabled={phase === 'rolling'} style={{ flex: 1 }}>Ещё раз</Btn>
          <Btn btnRef={closeBtnRef} variant="prim" onClick={onClose} style={{ flex: 1 }}>Закрыть</Btn>
        </div>
      </div>
    </div>
  );
};

Object.assign(window, { DiceRoller });
