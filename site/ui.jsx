/* ui.jsx — общие примитивы листа. Экспортируются в window. */

const Icon = ({ set = 'game-icons', name, color = '3a2c1e', size = 22, style }) => {
  const body = (window.ICONS && window.ICONS[name]) || '';
  return (
    <svg
      width={size} height={size} viewBox="0 0 512 512" aria-hidden="true"
      style={{ display: 'block', flex: 'none', color: '#' + color, ...style }}
      dangerouslySetInnerHTML={{ __html: body }}
    />
  );
};

const Seal = ({ size = 30, icon = 'rock', iconColor = 'e7c9a0' }) => (
  <span style={{
    width: size, height: size, flex: 'none', borderRadius: '50%',
    background: 'radial-gradient(circle at 38% 34%, #a83a2c, #8c2f23 58%, #5e1d15)',
    boxShadow: 'inset 0 1px 2px rgba(255,255,255,.22), inset 0 -3px 6px rgba(0,0,0,.35)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  }}>
    <Icon name={icon} color={iconColor} size={Math.round(size * 0.56)} />
  </span>
);

const Btn = ({ variant = 'prim', children, onClick, disabled, style }) => {
  const [press, setPress] = React.useState(false);
  const base = {
    fontFamily: 'var(--font-sc)', fontSize: 13, letterSpacing: '.1em',
    textTransform: 'uppercase', padding: '11px 16px', borderRadius: 'var(--r-1)',
    border: 0, cursor: disabled ? 'not-allowed' : 'pointer', lineHeight: 1,
    transition: 'background 120ms, transform 120ms',
  };
  const skins = {
    prim: { background: press ? 'var(--rust-deep)' : 'var(--rust)', color: '#f5e8d2',
      boxShadow: press ? 'var(--press-sm)' : 'inset 0 1px 0 rgba(255,255,255,.18), 0 1px 0 rgba(42,29,19,.25)',
      transform: press ? 'translateY(1px)' : 'none' },
    sec: { background: 'transparent', color: 'var(--rust-deep)', boxShadow: 'inset 0 0 0 1.5px var(--rust-deep)' },
    ghost: { background: 'transparent', color: 'var(--ink-2)', boxShadow: 'inset 0 0 0 1px var(--paper-edge)' },
  };
  const dis = { background: 'var(--paper-3)', color: 'var(--ink-3)', boxShadow: 'none' };
  return (
    <button
      onClick={disabled ? undefined : onClick} disabled={disabled}
      onPointerDown={() => setPress(true)} onPointerUp={() => setPress(false)} onPointerLeave={() => setPress(false)}
      style={{ ...base, ...(disabled ? dis : skins[variant]), ...style }}
    >{children}</button>
  );
};

const Tag = ({ kind = 'adv', children, pts }) => {
  const skins = {
    adv: { background: 'rgba(95,106,58,.16)', color: '#46512a', ring: 'rgba(95,106,58,.5)' },
    dis: { background: 'rgba(140,47,35,.13)', color: 'var(--danger)', ring: 'rgba(140,47,35,.45)' },
    qrk: { background: 'rgba(74,71,99,.15)', color: 'var(--arcane)', ring: 'rgba(74,71,99,.45)' },
  }[kind];
  return (
    <span style={{
      fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.07em', textTransform: 'uppercase',
      padding: '6px 12px', borderRadius: 'var(--r-pill)', display: 'inline-flex', gap: 6, alignItems: 'center',
      background: skins.background, color: skins.color, boxShadow: `inset 0 0 0 1px ${skins.ring}`,
    }}>
      {children}{pts != null && <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, opacity: .8 }}>{pts}</span>}
    </span>
  );
};

const ResourceBar = ({ label, cur, max, kind = 'hp' }) => {
  const pct = Math.max(0, Math.min(100, (cur / max) * 100));
  const fill = kind === 'hp'
    ? 'linear-gradient(var(--danger-lo), var(--danger))'
    : 'linear-gradient(var(--ember), var(--rust))';
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <span style={{ fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink-2)' }}>{label}</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: 'var(--ink-0)' }}>{cur} / {max}</span>
      </div>
      <div style={{ height: 16, borderRadius: 'var(--r-1)', background: 'var(--paper-3)', boxShadow: 'var(--press-sm)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: pct + '%', borderRadius: 'var(--r-1)', background: fill, transition: 'width 220ms cubic-bezier(0.22,1,0.36,1)' }} />
      </div>
    </div>
  );
};

const Stat = ({ k, v, sub, onRoll }) => (
  <button onClick={onRoll} style={{
    position: 'relative', width: '100%', textAlign: 'center', cursor: onRoll ? 'pointer' : 'default',
    background: 'var(--paper-2)', boxShadow: 'var(--edge)', borderRadius: 'var(--r-2)',
    border: 0, padding: '12px 6px 10px',
  }}>
    <div style={{ fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--ink-2)' }}>{k}</div>
    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 32, lineHeight: 1, color: 'var(--ink-0)', margin: '4px 0 2px' }}>{v}</div>
    {sub && <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--rust-deep)' }}>{sub}</div>}
    <span style={{ position: 'absolute', inset: 4, border: '1px solid var(--hairline)', borderRadius: 2, pointerEvents: 'none' }} />
  </button>
);

const SectionHeader = ({ title, right, icon = 'rock' }) => (
  <div style={{ borderRadius: 'var(--r-3) var(--r-3) 0 0', overflow: 'hidden' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: 'linear-gradient(var(--char), #1f150d)' }}>
      <Seal size={28} icon={icon} />
      <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20, color: '#e7d6ba', letterSpacing: '.03em', flex: 1 }}>{title}</h3>
      {right && <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c89a5a' }}>{right}</span>}
    </div>
    <div style={{ height: 2, background: 'var(--rust)', opacity: .6 }} />
  </div>
);

const Panel = ({ title, right, icon, children, style }) => (
  <section style={{ background: 'var(--paper-2)', borderRadius: 'var(--r-3)', boxShadow: 'var(--edge)', overflow: 'hidden', marginBottom: 16, ...style }}>
    {title && <SectionHeader title={title} right={right} icon={icon} />}
    <div style={{ padding: '14px 16px' }}>{children}</div>
  </section>
);

const Stepper = ({ label, value, onDec, onInc, color = 'var(--arcane)' }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--paper-1)', borderRadius: 'var(--r-2)', padding: '8px 10px', boxShadow: 'var(--press-sm)' }}>
    <span style={{ flex: 1, fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--ink-2)' }}>{label}</span>
    <button onClick={onDec} style={stepBtn}>−</button>
    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 22, color: color, minWidth: 34, textAlign: 'center' }}>{value}</span>
    <button onClick={onInc} style={stepBtn}>+</button>
  </div>
);
const stepBtn = {
  width: 32, height: 32, border: 0, borderRadius: 'var(--r-1)', background: 'var(--paper-3)',
  color: 'var(--rust-deep)', fontSize: 18, cursor: 'pointer', boxShadow: 'var(--press-sm)', lineHeight: 1,
};

Object.assign(window, { Icon, Seal, Btn, Tag, ResourceBar, Stat, SectionHeader, Panel, Stepper });
