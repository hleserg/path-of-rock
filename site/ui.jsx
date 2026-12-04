/* ui.jsx — общие компоненты оформления «Тяжесть тишины». Экспортируются в window. */

const Icon = ({ name, size = 20, color, strokeWidth = 1.75, style }) => {
  const uiBody = window.UI_ICONS && window.UI_ICONS[name];
  if (uiBody) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ display: 'block', flex: 'none', color: color || 'currentColor', ...style }}
        dangerouslySetInnerHTML={{ __html: uiBody }}
      />
    );
  }
  const legacyBody = (window.ICONS && window.ICONS[name]) || '';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      style={{ display: 'block', flex: 'none', color: color || 'currentColor', ...style }}
      dangerouslySetInnerHTML={{ __html: legacyBody }}
    />
  );
};

const Btn = ({ variant = 'prim', size = 'md', children, onClick, disabled, type = 'button', ariaLabel, style, btnRef }) => {
  const sizes = {
    sm: { minHeight: 36, padding: '7px 12px', fontSize: 14 },
    md: { minHeight: 44, padding: '11px 16px', fontSize: 15 },
    lg: { minHeight: 52, padding: '14px 20px', fontSize: 17 },
  }[size] || { minHeight: 44, padding: '11px 16px', fontSize: 15 };

  const skins = {
    prim: {
      background: 'var(--btn-prim-bg)',
      color: 'var(--btn-prim-fg)',
      border: '1px solid transparent',
      fontWeight: 600,
    },
    sec: {
      background: 'var(--surface)',
      color: 'var(--fg)',
      border: '1px solid var(--rule)',
      fontWeight: 500,
    },
    ghost: {
      background: 'transparent',
      color: 'var(--fg-muted)',
      border: '1px solid var(--rule)',
      fontWeight: 500,
    },
    danger: {
      background: 'var(--danger-bg)',
      color: 'var(--danger-hi)',
      border: '1px solid var(--danger-ring)',
      fontWeight: 500,
    },
  };

  const disabledStyle = {
    opacity: 0.48,
    cursor: 'not-allowed',
  };

  return (
    <button
      ref={btnRef}
      type={type}
      aria-label={ariaLabel}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        borderRadius: 'var(--r-2)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        lineHeight: 1.2,
        transition: 'opacity 140ms ease, background-color 140ms ease, border-color 140ms ease',
        ...sizes,
        ...(skins[variant] || skins.sec),
        ...(disabled ? disabledStyle : null),
        ...style,
      }}
    >
      {children}
    </button>
  );
};

const Tag = ({ kind = 'adv', children, pts }) => {
  const skins = {
    adv: { background: 'var(--surface)', color: 'var(--fg)', border: '1px solid var(--rule)', ptsColor: 'var(--ok)' },
    dis: { background: 'var(--surface)', color: 'var(--fg)', border: '1px solid var(--danger-ring)', ptsColor: 'var(--danger-hi)' },
    qrk: { background: 'transparent', color: 'var(--fg-muted)', border: '1px solid var(--rule)', ptsColor: 'var(--fg-muted)' },
  }[kind] || { background: 'var(--surface)', color: 'var(--fg)', border: '1px solid var(--rule)', ptsColor: 'var(--fg-muted)' };

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'baseline',
      gap: 7,
      padding: '6px 11px',
      borderRadius: 'var(--r-1)',
      fontSize: 14,
      lineHeight: 1.35,
      background: skins.background,
      color: skins.color,
      border: skins.border,
    }}>
      <span>{children}</span>
      {pts != null && (
        <span className="t-num" style={{ fontSize: 13, fontWeight: 600, color: skins.ptsColor, whiteSpace: 'nowrap' }}>
          {pts}
        </span>
      )}
    </span>
  );
};

// Группировка интервалами и тонкими линиями (без тяжёлых коричневых шапок и вложенных рамок)
const Section = ({ title, subtitle, right, id, className = '', children, style }) => (
  <section
    id={id}
    className={className}
    style={{
      paddingTop: 22,
      paddingBottom: 22,
      borderTop: '1px solid var(--hairline)',
      ...style,
    }}
  >
    {(title || right) && (
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: subtitle ? 6 : 14 }}>
        {title && (
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.015em', color: 'var(--fg)' }}>
            {title}
          </h2>
        )}
        {right && <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>{right}</div>}
      </div>
    )}
    {subtitle && (
      <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
        {subtitle}
      </p>
    )}
    {children}
  </section>
);

const Stepper = ({ label, value, onDec, onInc }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: 'var(--surface)',
    border: '1px solid var(--rule)',
    borderRadius: 'var(--r-2)',
    padding: '10px 12px',
  }}>
    <span style={{ flex: 1, fontSize: 15, color: 'var(--fg-muted)' }}>{label}</span>
    <button type="button" onClick={onDec} aria-label={'Уменьшить: ' + label} style={stepBtnStyle}>−</button>
    <span className="t-num" style={{ fontSize: 22, fontWeight: 700, color: 'var(--fg)', minWidth: 38, textAlign: 'center' }}>{value}</span>
    <button type="button" onClick={onInc} aria-label={'Увеличить: ' + label} style={stepBtnStyle}>+</button>
  </div>
);

const stepBtnStyle = {
  width: 38,
  height: 38,
  flex: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px solid var(--rule)',
  borderRadius: 'var(--r-1)',
  background: 'var(--bg)',
  color: 'var(--fg)',
  fontSize: 20,
  cursor: 'pointer',
  lineHeight: 1,
};

// Доступная кнопка «Придавить камнем» (всегда отдельная кнопка, никогда не вложена в другую)
const PinButton = ({ pinned, onToggle, targetLabel, compact = false }) => {
  const [dropKey, setDropKey] = React.useState(0);
  const handleClick = (e) => {
    e.stopPropagation();
    if (!pinned) setDropKey((k) => k + 1);
    onToggle();
  };
  const label = pinned
    ? 'Убрать камень с: ' + targetLabel
    : 'Придавить камнем: ' + targetLabel;
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={pinned}
      aria-label={label}
      title={pinned ? 'Серый держит (нажми, чтобы убрать)' : 'Придавить камнем'}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        minWidth: compact ? 40 : 'auto',
        minHeight: 38,
        padding: compact ? '0 9px' : '6px 10px',
        borderRadius: 'var(--r-1)',
        border: pinned ? '1px solid var(--fg)' : '1px solid var(--rule)',
        background: pinned ? 'var(--btn-prim-bg)' : 'transparent',
        color: pinned ? 'var(--btn-prim-fg)' : 'var(--fg-muted)',
        fontSize: 13,
        fontWeight: 500,
        cursor: 'pointer',
        flex: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      <span key={dropKey} className={pinned && dropKey > 0 ? 'pin-stone-drop' : undefined} style={{ display: 'inline-flex' }}>
        <Icon name="stone-pin" size={16} />
      </span>
      {!compact && <span>{pinned ? 'Серый держит' : 'Придавить камнем'}</span>}
    </button>
  );
};

// Доступное модальное окно с закрытием по Escape и возвратом фокуса на вызвавшую кнопку
const Modal = ({ open, title, onClose, returnFocusRef, children }) => {
  const dialogRef = React.useRef(null);
  const savedTriggerRef = React.useRef(null);

  React.useEffect(() => {
    if (!open) return;
    savedTriggerRef.current = (returnFocusRef && returnFocusRef.current) || document.activeElement;

    const focusTimer = setTimeout(() => {
      if (!dialogRef.current) return;
      const focusable = dialogRef.current.querySelector(
        'input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled])'
      );
      if (focusable) focusable.focus();
      else dialogRef.current.focus();
    }, 10);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      const target = (returnFocusRef && returnFocusRef.current) || savedTriggerRef.current;
      if (target && typeof target.focus === 'function' && document.contains(target)) {
        setTimeout(() => target.focus(), 0);
      }
    };
  }, [open, onClose, returnFocusRef]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(10, 14, 15, 0.78)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 520,
          maxHeight: '88dvh',
          overflowY: 'auto',
          background: 'var(--surface)',
          border: '1px solid var(--rule)',
          borderRadius: 'var(--r-3)',
          padding: '18px 18px 20px',
          marginBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--fg)' }}>{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            style={{
              width: 36,
              height: 36,
              border: '1px solid var(--rule)',
              borderRadius: 'var(--r-1)',
              background: 'transparent',
              color: 'var(--fg-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

Object.assign(window, { Icon, Btn, Tag, Section, Stepper, PinButton, Modal });
