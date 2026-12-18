/* fight.jsx — вкладка «Бой» в оформлении «Тяжесть тишины»:
   здоровье и усталость, состояния, атаки с «Придавить камнем» (без вложенных кнопок),
   «Защита · справка» с «Придавить камнем», затем враги. */

const ATTACK_ICON_MAP = {
  'spiked-mace': 'mace',
  'fist': 'fist',
  'rock': 'nav-grey',
  'throwing-ball': 'throw',
};

const VitalTracker = ({ kind, cur, max, onChange }) => {
  const [amt, setAmt] = React.useState('');
  const [fx, setFx] = React.useState(null);
  const prev = React.useRef(cur);

  const isHp = kind === 'hp';
  const label = isHp ? 'Здоровье' : 'Усталость';
  const unit = isHp ? 'ОЖ' : 'ОУ';
  const pct = window.clamp((cur / max) * 100, 0, 100);
  const isDanger = isHp ? cur <= max / 3 : cur <= Math.floor(max / 3);
  const fillColor = isHp
    ? (isDanger ? 'var(--danger)' : 'var(--ok)')
    : (isDanger ? 'var(--warn)' : 'var(--fg-muted)');

  React.useEffect(() => {
    if (cur === prev.current) return;
    const dir = cur < prev.current ? 'hit' : 'heal';
    prev.current = cur;
    setFx(dir);
    const t = setTimeout(() => setFx(null), 500);
    return () => clearTimeout(t);
  }, [cur]);

  const apply = (sign) => {
    const n = parseInt(amt, 10);
    onChange(cur + sign * (isNaN(n) ? 1 : Math.abs(n)));
    setAmt('');
  };

  return (
    <div style={{ marginBottom: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
        <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg)' }}>{label}</span>
        <span
          className={'t-num ' + (fx === 'hit' ? 'fx-numdown' : fx === 'heal' ? 'fx-numup' : '')}
          style={{ fontSize: 22, fontWeight: 700, color: isDanger && isHp ? 'var(--danger-hi)' : 'var(--fg)' }}
        >
          {cur}
          <span style={{ fontSize: 14, fontWeight: 400, color: 'var(--fg-muted)' }}> / {max} {unit}</span>
        </span>
      </div>

      <div
        className={fx ? 'fx-' + fx : ''}
        style={{
          height: 10,
          borderRadius: 'var(--r-pill)',
          background: 'var(--surface)',
          border: '1px solid var(--rule)',
          overflow: 'hidden',
        }}
      >
        <div style={{
          height: '100%',
          width: pct + '%',
          background: fillColor,
          transition: 'width 200ms var(--ease-out), background-color 200ms ease',
        }} />
      </div>

      <div style={{ display: 'flex', gap: 6, marginTop: 10, alignItems: 'center' }}>
        <button
          type="button"
          onClick={() => onChange(cur - 1)}
          aria-label={isHp ? 'Уменьшить ОЖ на 1' : 'Уменьшить ОУ на 1'}
          style={miniStepBtn}
        >−</button>
        <input
          type="number"
          inputMode="numeric"
          placeholder="1"
          aria-label={isHp ? 'Величина изменения ОЖ' : 'Величина изменения ОУ'}
          value={amt}
          onChange={(e) => setAmt(e.target.value)}
          className="ui-input t-num"
          style={{ width: 62, flex: 'none', textAlign: 'center', padding: '8px 6px', fontSize: 15 }}
        />
        <Btn variant="danger" size="sm" onClick={() => apply(-1)} style={{ flex: 1 }}>
          {isHp ? 'Урон' : 'Трата'}
        </Btn>
        <Btn variant="sec" size="sm" onClick={() => apply(+1)} style={{ flex: 1 }}>
          {isHp ? 'Лечить' : 'Отдых'}
        </Btn>
        <button
          type="button"
          onClick={() => onChange(cur + 1)}
          aria-label={isHp ? 'Увеличить ОЖ на 1' : 'Увеличить ОУ на 1'}
          style={miniStepBtn}
        >+</button>
      </div>
    </div>
  );
};

const hpStatus = (hp, max) => {
  if (hp > max / 3) return { cls: 'ok', tag: 'В строю', text: 'Здоров как бык. Серый доволен.' };
  if (hp > 0) return { cls: 'warn', tag: 'Тяжело ранен', text: 'Ниже трети ОЖ — шатается: полскорости и уворота. Прёт на упрямстве.' };
  if (hp > -max) return { cls: 'fail', tag: 'Опасность · 0 и ниже', text: 'Каждый ход бросай ЗД-13, иначе вырубится.' };
  return { cls: 'fail', tag: 'Смертельная угроза', text: 'Ниже −ОЖ! Бросок ЗД на выживание. Серый, спаси.' };
};

const StatusLine = ({ cls, tag, children }) => {
  const skin = {
    ok:   { bg: 'var(--surface)', fg: 'var(--fg-muted)', tagColor: 'var(--ok)',        border: 'var(--rule)' },
    warn: { bg: 'var(--warn-bg)', fg: 'var(--fg)',       tagColor: 'var(--warn)',      border: 'var(--warn-ring)' },
    fail: { bg: 'var(--danger-bg)', fg: 'var(--fg)',     tagColor: 'var(--danger-hi)', border: 'var(--danger-ring)' },
  }[cls];
  return (
    <div style={{
      fontSize: 14,
      lineHeight: 1.45,
      padding: '9px 12px',
      borderRadius: 'var(--r-1)',
      marginTop: 10,
      background: skin.bg,
      color: skin.fg,
      border: '1px solid ' + skin.border,
    }}>
      <strong style={{ color: skin.tagColor, fontWeight: 600 }}>{tag}.</strong> {children}
    </div>
  );
};

const FightPage = ({ char, state, patch, roll, rollAttack, pin, onTogglePin, highlightDomId }) => {
  const setHp = (v) => patch({ hp: window.clamp(v, -char.hpMax * 5, char.hpMax) });
  const setFp = (v) => patch({ fp: window.clamp(v, -char.fpMax, char.fpMax) });
  const st = hpStatus(state.hp, char.hpMax);

  const greyAway = Boolean(state.thrown || (state.conds && state.conds.lost));
  const holderAssembled = !greyAway && state.holderAssembled !== false;

  const setHolderState = (assembled) => {
    if (assembled && greyAway) return;
    patch({ holderAssembled: Boolean(assembled) });
    setAtkOut((prev) => (prev && prev.needUnlatch ? null : prev));
  };

  const resolveAttack = (rawAtk) => {
    if (rawAtk.isHolderWeapon && !holderAssembled && rawAtk.emptyProfile) {
      return { ...rawAtk, ...rawAtk.emptyProfile, name: rawAtk.emptyName || rawAtk.name };
    }
    if (rawAtk.isHolderWeapon && holderAssembled) {
      return { ...rawAtk, name: rawAtk.assembledName || rawAtk.name };
    }
    return rawAtk;
  };

  const [atkOut, setAtkOut] = React.useState(null);
  const doAttack = (rawAtk) => {
    if (state.conds && state.conds.lost) {
      setAtkOut({ blocked: true, nonce: Date.now() });
      return;
    }
    if (rawAtk.requiresLooseGrey && holderAssembled) {
      setAtkOut({ needUnlatch: true, atkName: rawAtk.name, nonce: Date.now() });
      return;
    }
    const atk = resolveAttack(rawAtk);
    if (typeof rollAttack === 'function') {
      rollAttack(atk, ({ hit, dmg }) => {
        setAtkOut({ atk, hit, dmg, nonce: Date.now() });
        if (atk.isThrow) patch({ thrown: true, holderAssembled: false });
      });
      return;
    }
    const hit = window.roll3d6(atk.target);
    let dmg = null;
    if (hit.outcome === 'ok' || hit.outcome === 'crit') {
      dmg = window.rollDamage(atk.dn, atk.dm);
    }
    setAtkOut({ atk, hit, dmg, nonce: Date.now() });
    if (atk.isThrow) patch({ thrown: true, holderAssembled: false });
  };

  const toggleCond = (k) => patch((s) => {
    const turningLostOn = k === 'lost' && !(s.conds && s.conds.lost);
    return {
      conds: { ...s.conds, [k]: !(s.conds && s.conds[k]) },
      ...(turningLostOn ? { holderAssembled: false } : null),
    };
  });
  const isDefensePinned = Boolean(pin && pin.type === 'defense' && pin.id === window.StoreCore.DEFENSE_PIN_ID);

  return (
    <React.Fragment>
      <h1 className="page-title">Бой</h1>

      {/* 1. Здоровье и усталость */}
      <Section title="Здоровье и усталость" style={{ borderTop: 0, paddingTop: 10 }}>
        <VitalTracker kind="hp" cur={state.hp} max={char.hpMax} onChange={setHp} />
        <StatusLine cls={st.cls} tag={st.tag}>{st.text}</StatusLine>
        <div style={{ height: 1, background: 'var(--hairline)', margin: '18px 0' }} />
        <VitalTracker kind="fp" cur={state.fp} max={char.fpMax} onChange={setFp} />
      </Section>

      {/* 2. Состояния */}
      <Section title="Состояние">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {window.CONDITIONS.map((c) => {
            const on = Boolean(state.conds && state.conds[c.k]);
            return (
              <button
                key={c.k}
                type="button"
                aria-pressed={on}
                onClick={() => toggleCond(c.k)}
                style={{
                  minHeight: 38,
                  padding: '7px 13px',
                  borderRadius: 'var(--r-1)',
                  border: on
                    ? (c.stone ? '1px solid var(--danger-ring)' : '1px solid var(--fg)')
                    : '1px solid var(--rule)',
                  background: on
                    ? (c.stone ? 'var(--danger-bg)' : 'var(--btn-prim-bg)')
                    : 'transparent',
                  color: on
                    ? (c.stone ? 'var(--danger-hi)' : 'var(--btn-prim-fg)')
                    : 'var(--fg-muted)',
                  fontSize: 14,
                  fontWeight: on ? 600 : 400,
                  cursor: 'pointer',
                }}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        {state.conds && state.conds.lost && (
          <div style={{
            marginTop: 12,
            padding: '12px 14px',
            borderRadius: 'var(--r-2)',
            background: 'var(--danger-bg)',
            border: '1px solid var(--danger-ring)',
          }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--danger-hi)' }}>Серый потерян</div>
            <div style={{ fontSize: 14, color: 'var(--fg)', marginTop: 4, lineHeight: 1.45 }}>
              Кабан в ступоре: ни уверенности, ни воли. Бесполезен, пока не вернёт бога.
            </div>
          </div>
        )}
      </Section>

      {/* 3. Атаки (кнопка атаки и кнопка «Придавить камнем» — отдельные соседние кнопки) */}
      <Section title="Бить и метать">
        {/* Переключатель состояния «Держала Серого» */}
        <div style={{
          marginBottom: 12,
          padding: '10px 12px',
          borderRadius: 'var(--r-2)',
          background: 'var(--surface)',
          border: '1px solid var(--rule)',
        }}>
          <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--fg-muted)', marginBottom: 8 }}>
            Держало Серого
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              disabled={greyAway}
              aria-pressed={holderAssembled}
              onClick={() => setHolderState(true)}
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--r-1)',
                border: holderAssembled ? '1px solid var(--fg)' : '1px solid var(--rule)',
                background: holderAssembled ? 'var(--surface-hi)' : 'var(--bg)',
                color: greyAway ? 'var(--fg-faint)' : 'var(--fg)',
                fontSize: 13.5,
                fontWeight: holderAssembled ? 600 : 400,
                cursor: greyAway ? 'not-allowed' : 'pointer',
              }}
            >
              Застёгнуто · 3d+3
            </button>
            <button
              type="button"
              aria-pressed={!holderAssembled}
              onClick={() => setHolderState(false)}
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--r-1)',
                border: !holderAssembled ? '1px solid var(--fg)' : '1px solid var(--rule)',
                background: !holderAssembled ? 'var(--surface-hi)' : 'var(--bg)',
                color: 'var(--fg)',
                fontSize: 13.5,
                fontWeight: !holderAssembled ? 600 : 400,
                cursor: 'pointer',
              }}
            >
              Расстёгнуто · 3d+1
            </button>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--fg-muted)', marginTop: 7, lineHeight: 1.4 }}>
            {greyAway
              ? 'Серый не в руках — оправа пуста.'
              : holderAssembled
                ? 'Серый внутри оправы: удар 3d+3 (9Н), но для гадания и метания нужно расстегнуть.'
                : 'Серый на руках: можно гадать, бить и метать камнем; пустая оправа бьёт 3d+1 (сбалансир., парир. 9).'}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {char.attacks.map((rawAtk) => {
            const a = resolveAttack(rawAtk);
            const domId = 'pin-attack-' + a.id;
            const isPinned = Boolean(pin && pin.type === 'attack' && pin.id === a.id);
            const isHighlighted = highlightDomId === domId;
            const lockedByHolder = Boolean(rawAtk.requiresLooseGrey && holderAssembled);
            return (
              <div
                key={a.id}
                id={domId}
                className={
                  'pin-target' +
                  (isPinned ? ' is-pinned' : '') +
                  (isHighlighted ? ' is-highlighted' : '')
                }
                style={{
                  display: 'flex',
                  alignItems: 'stretch',
                  gap: 8,
                  padding: '6px 8px 6px 6px',
                  borderRadius: 'var(--r-2)',
                  background: 'var(--surface)',
                  border: '1px solid var(--rule)',
                  opacity: lockedByHolder ? 0.68 : 1,
                }}
              >
                <button
                  type="button"
                  onClick={() => doAttack(rawAtk)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 11,
                    padding: '6px 8px',
                    border: 0,
                    borderRadius: 'var(--r-1)',
                    background: 'transparent',
                    color: 'var(--fg)',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <Icon name={ATTACK_ICON_MAP[a.icon] || 'mace'} size={22} color="var(--fg-muted)" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 16, fontWeight: 600, color: 'var(--fg)', lineHeight: 1.3 }}>
                      {a.name}
                    </span>
                    <span className="t-num" style={{ display: 'block', fontSize: 13, color: 'var(--fg-muted)', lineHeight: 1.4, marginTop: 2 }}>
                      {lockedByHolder
                        ? 'Серый в держале · расстегни, чтобы использовать'
                        : `${a.skill} ${a.target} · ${a.dmg} · ${a.tip}`}
                    </span>
                  </span>
                  <Icon name="dice" size={19} color="var(--fg-muted)" />
                </button>

                <div style={{ display: 'flex', alignItems: 'center', paddingLeft: 4, borderLeft: '1px solid var(--hairline)' }}>
                  <PinButton
                    compact
                    pinned={isPinned}
                    targetLabel={a.name}
                    onToggle={() => onTogglePin('attack', a.id)}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {atkOut && atkOut.needUnlatch && (
          <div style={{
            marginTop: 12,
            padding: '12px 14px',
            borderRadius: 'var(--r-2)',
            background: 'var(--warn-bg)',
            border: '1px solid var(--warn-ring)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}>
            <div style={{ fontSize: 14, color: 'var(--fg)', lineHeight: 1.45 }}>
              «{atkOut.atkName}» недоступно — Серый сейчас застёгнут в держале.
            </div>
            <div>
              <Btn variant="sec" size="sm" onClick={() => setHolderState(false)}>
                Расстегнуть держало
              </Btn>
            </div>
          </div>
        )}

        {atkOut && atkOut.blocked && (
          <div style={{
            marginTop: 12,
            padding: '11px 12px',
            borderRadius: 'var(--r-2)',
            background: 'var(--danger-bg)',
            border: '1px solid var(--danger-ring)',
            color: 'var(--danger-hi)',
            fontSize: 15,
            fontWeight: 600,
          }}>
            Не может — Серый потерян, Кабан в ступоре.
          </div>
        )}

        {atkOut && atkOut.atk && (
          <AttackResult key={atkOut.nonce} {...atkOut} />
        )}

        {state.thrown && (
          <div style={{
            marginTop: 12,
            padding: '14px',
            borderRadius: 'var(--r-2)',
            background: 'var(--danger-bg)',
            border: '1px solid var(--danger-ring)',
          }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--danger-hi)' }}>Серый брошен во врага</div>
            <div style={{ fontSize: 14, color: 'var(--fg)', margin: '4px 0 12px', lineHeight: 1.45 }}>
              Кабан без бога. Подбери, пока не накрыло паникой.
            </div>
            <Btn variant="sec" size="sm" onClick={() => patch({ thrown: false })}>Подобрать Серого</Btn>
          </div>
        )}
      </Section>

      {/* 4. Защита · справка (поддерживаемая цель «Серый подержит») */}
      <Section
        id="pin-defense-ref"
        title="Защита · справка"
        className={
          'pin-target' +
          (isDefensePinned ? ' is-pinned' : '') +
          (highlightDomId === 'pin-defense-ref' ? ' is-highlighted' : '')
        }
        style={isDefensePinned ? { paddingLeft: 12 } : undefined}
        right={
          <PinButton
            compact
            pinned={isDefensePinned}
            targetLabel="Защита · справка"
            onToggle={() => onTogglePin('defense', window.StoreCore.DEFENSE_PIN_ID)}
          />
        }
      >
        <div className="grid-defense">
          {[
            ['Уворот', '9', 9, 'Уворот'],
            ['Парир. кулак', '9', 9, 'Парирование кулаком'],
            [
              'Парир. держало',
              holderAssembled ? '9Н' : '9',
              9,
              holderAssembled ? 'Парирование Держалом (в сборе, 9Н)' : 'Парирование пустым Держалом (сбалансир.)',
            ],
          ].map(([k, disp, targetNum, full]) => (
            <button
              key={k}
              type="button"
              onClick={() => roll('Защита · ' + full, targetNum)}
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--rule)',
                borderRadius: 'var(--r-2)',
                padding: '12px 6px 10px',
                textAlign: 'center',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--fg-muted)', lineHeight: 1.2 }}>{k}</span>
              <span className="t-num" style={{ fontSize: 26, fontWeight: 700, color: 'var(--fg)', lineHeight: 1 }}>{disp}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--fg-faint)' }}>
                <Icon name="dice" size={12} /> бросок
              </span>
            </button>
          ))}
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginTop: 10,
          padding: '10px 14px',
          background: 'var(--surface)',
          border: '1px solid var(--rule)',
          borderRadius: 'var(--r-2)',
        }}>
          <span style={{ fontSize: 14, color: 'var(--fg-muted)' }}>СУ (броня торс / голова)</span>
          <span className="t-num" style={{ fontSize: 22, fontWeight: 700, color: 'var(--fg)' }}>{char.dr}</span>
        </div>

        <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.5 }}>
          {char.defenseNote}
        </p>
      </Section>

      {/* 5. Враги */}
      <EnemyPanel state={state} patch={patch} />
    </React.Fragment>
  );
};

const AttackResult = ({ atk, hit, dmg }) => {
  const color = {
    crit: 'var(--ok)',
    ok: 'var(--ok)',
    fail: 'var(--danger-hi)',
    critfail: 'var(--danger-hi)',
  }[hit.outcome];
  const label = {
    crit: 'КРИТ. УСПЕХ',
    ok: 'ПОПАЛ',
    fail: 'МИМО',
    critfail: 'КРИТ. ПРОВАЛ',
  }[hit.outcome];

  return (
    <div className="fx-pop" style={{
      marginTop: 12,
      padding: '14px',
      borderRadius: 'var(--r-2)',
      background: 'var(--surface)',
      border: '1px solid var(--rule)',
      textAlign: 'center',
    }}>
      <div className="t-num" style={{ fontSize: 24, fontWeight: 700, color: 'var(--fg)', letterSpacing: '0.06em' }}>
        {hit.dice.join(' · ')}
      </div>
      <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.06em', color, marginTop: 4 }}>
        {atk.name}: {label}
      </div>
      <div className="t-num" style={{ fontSize: 13, color: 'var(--fg-muted)', marginTop: 2 }}>
        Бросок {hit.total} против {atk.target}
      </div>
      {dmg && (
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--hairline)' }}>
          <div className="t-num" style={{ fontSize: 22, fontWeight: 700, color: 'var(--fg)' }}>
            Урон <span style={{ color: 'var(--danger-hi)' }}>{dmg.sum}</span>
          </div>
          <div className="t-num" style={{ fontSize: 13, color: 'var(--fg-muted)', marginTop: 2 }}>
            {atk.dn}d6 [{dmg.arr.join('+')}]{atk.dm ? (atk.dm > 0 ? ' +' + atk.dm : ' ' + atk.dm) : ''} дробящий · вычесть СУ врага
          </div>
        </div>
      )}
      <div style={{ fontSize: 14, color: 'var(--fg-muted)', marginTop: 8 }}>
        {dmg ? atk.after : 'Мимо. Серый разочарован.'}
      </div>
    </div>
  );
};

const EnemyPanel = ({ state, patch }) => {
  const [name, setName] = React.useState('');
  const [hp, setHp] = React.useState('');
  const [fx, setFx] = React.useState({});

  const flash = (i, type) => {
    setFx((f) => ({ ...f, [i]: type }));
    setTimeout(() => setFx((f) => { const n = { ...f }; delete n[i]; return n; }), 450);
  };

  const add = () => {
    const nm = name.trim() || 'Противник';
    const h = parseInt(hp, 10);
    patch((s) => ({ enemies: [...s.enemies, { name: nm, hp: isNaN(h) ? 10 : h }] }));
    setName('');
    setHp('');
  };

  const bump = (i, d) => {
    const cur = state.enemies[i].hp;
    const next = cur + d;
    patch((s) => ({ enemies: s.enemies.map((e, j) => j === i ? { ...e, hp: e.hp + d } : e) }));
    flash(i, d < 0 ? (next <= 0 && cur > 0 ? 'kill' : 'down') : 'up');
  };

  const del = (i) => patch((s) => ({ enemies: s.enemies.filter((_, j) => j !== i) }));

  return (
    <Section title="Враги">
      {state.enemies.length === 0 && (
        <p style={{ margin: '0 0 12px', fontSize: 14, color: 'var(--fg-muted)' }}>
          Пока никто не лезет. Тишина да камень.
        </p>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {state.enemies.map((e, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'var(--surface)',
              border: '1px solid var(--rule)',
              borderRadius: 'var(--r-2)',
              padding: '9px 10px',
              opacity: e.hp <= 0 ? 0.55 : 1,
            }}
          >
            <Icon name={e.hp <= 0 ? 'skull' : 'nav-fight'} size={18} color={e.hp <= 0 ? 'var(--danger-hi)' : 'var(--fg-muted)'} />
            <span style={{
              flex: 1,
              minWidth: 0,
              fontSize: 15,
              color: 'var(--fg)',
              textDecoration: e.hp <= 0 ? 'line-through' : 'none',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>
              {e.name}
            </span>
            <button type="button" onClick={() => bump(i, -1)} aria-label={'Снять 1 ОЖ: ' + e.name} style={miniStepBtn}>−</button>
            <span
              className={'t-num ' + (fx[i] === 'down' || fx[i] === 'kill' ? 'fx-numdown' : fx[i] === 'up' ? 'fx-numup' : '')}
              style={{ fontSize: 18, fontWeight: 700, color: e.hp <= 0 ? 'var(--danger-hi)' : 'var(--fg)', minWidth: 30, textAlign: 'center' }}
            >
              {e.hp}
            </span>
            <button type="button" onClick={() => bump(i, +1)} aria-label={'Добавить 1 ОЖ: ' + e.name} style={miniStepBtn}>+</button>
            <button
              type="button"
              onClick={() => del(i)}
              aria-label={'Удалить врага: ' + e.name}
              style={{ ...miniStepBtn, color: 'var(--danger-hi)', borderColor: 'var(--danger-ring)' }}
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <input
          type="text"
          placeholder="Кто полез…"
          aria-label="Имя врага"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="ui-input"
          style={{ flex: 2 }}
        />
        <input
          type="number"
          inputMode="numeric"
          placeholder="ОЖ"
          aria-label="ОЖ врага"
          value={hp}
          onChange={(e) => setHp(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
          className="ui-input t-num"
          style={{ flex: '0 0 68px', textAlign: 'center' }}
        />
        <Btn variant="prim" onClick={add} ariaLabel="Добавить врага" style={{ padding: '0 14px' }}>
          <Icon name="plus" size={18} />
        </Btn>
      </div>
    </Section>
  );
};

const miniStepBtn = {
  width: 36,
  height: 36,
  flex: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px solid var(--rule)',
  borderRadius: 'var(--r-1)',
  background: 'var(--bg)',
  color: 'var(--fg)',
  fontSize: 18,
  cursor: 'pointer',
  lineHeight: 1,
};

Object.assign(window, { FightPage });
