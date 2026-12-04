/* fight.jsx — страница «Бой»: HP/FP трекер, атаки с костями, «Серый потерян»,
   состояния, враги, справка по защите. */

const VITAL = {
  hp: { label: 'Здоровье', unit: 'ОЖ', fill: 'linear-gradient(90deg, var(--danger), var(--ember))' },
  fp: { label: 'Силы', unit: 'ОУ', fill: 'linear-gradient(90deg, var(--arcane), var(--ok))' },
};

const VitalTracker = ({ kind, cur, max, onChange }) => {
  const [amt, setAmt] = React.useState('');
  const [fx, setFx] = React.useState(null);
  const prev = React.useRef(cur);
  const v = VITAL[kind];
  const pct = window.clamp((cur / max) * 100, 0, 100);
  React.useEffect(() => {
    if (cur === prev.current) return;
    const dir = cur < prev.current ? 'hit' : 'heal';
    prev.current = cur;
    setFx(dir);
    const t = setTimeout(() => setFx(null), 560);
    return () => clearTimeout(t);
  }, [cur]);
  const apply = (sign) => {
    const n = parseInt(amt, 10);
    onChange(cur + sign * (isNaN(n) ? 1 : Math.abs(n)));
    setAmt('');
  };
  return (
    <div style={{ marginBottom: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: 'var(--fg-strong)', letterSpacing: '.02em' }}>{v.label}</span>
        <span className={fx === 'hit' ? 'fx-numdown' : fx === 'heal' ? 'fx-numup' : ''} style={{ display: 'inline-block', fontFamily: 'var(--font-mono)', fontSize: 18, color: 'var(--ink-0)' }}>{cur}<span style={{ color: 'var(--ink-3)', fontSize: 14 }}> / {max} {v.unit}</span></span>
      </div>
      <div className={fx ? 'fx-' + fx : ''} style={{ height: 16, borderRadius: 'var(--r-1)', background: 'var(--paper-3)', boxShadow: 'var(--press-sm)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: pct + '%', background: v.fill, transition: 'width 220ms cubic-bezier(0.22,1,0.36,1)' }} />
      </div>
      <div style={{ display: 'flex', gap: 6, marginTop: 8, alignItems: 'center' }}>
        <button onClick={() => onChange(cur - 1)} style={miniStep}>−</button>
        <input type="number" inputMode="numeric" placeholder="число" value={amt}
          onChange={(e) => setAmt(e.target.value)} style={{ ...fieldS, width: 64, textAlign: 'center', flex: 'none' }} />
        <Btn variant="prim" onClick={() => apply(-1)} style={{ padding: '9px 12px' }}>Урон</Btn>
        <Btn variant="ghost" onClick={() => apply(+1)} style={{ padding: '9px 12px' }}>Лечить</Btn>
        <button onClick={() => onChange(cur + 1)} style={miniStep}>+</button>
      </div>
    </div>
  );
};

const hpStatus = (hp, max) => {
  if (hp > max / 3) return { cls: 'ok', text: 'Здоров как бык. Серый доволен.' };
  if (hp > 0) return { cls: 'warn', text: 'Ниже трети ОЖ — шатается: полскорости и уворота. Прёт на упрямстве.' };
  if (hp > -max) return { cls: 'fail', text: '0 и ниже! Каждый ход бросай ЗД-13, иначе вырубится.' };
  return { cls: 'fail', text: 'Ниже −ОЖ! Бросок ЗД на выживание. Серый, спаси.' };
};

const StatusLine = ({ cls, children }) => {
  const skin = {
    ok:   { bg: 'rgba(95,106,58,.14)', fg: 'var(--ok)', ring: 'rgba(95,106,58,.4)' },
    warn: { bg: 'rgba(200,127,42,.14)', fg: 'var(--warn)', ring: 'rgba(200,127,42,.4)' },
    fail: { bg: 'rgba(140,47,35,.14)', fg: 'var(--danger-lo)', ring: 'rgba(140,47,35,.45)' },
  }[cls];
  return (
    <div style={{ fontFamily: 'var(--font-body)', fontSize: 13.5, textAlign: 'center', padding: '8px 10px',
      borderRadius: 'var(--r-1)', marginTop: 8, background: skin.bg, color: skin.fg, boxShadow: `inset 0 0 0 1px ${skin.ring}` }}>
      {children}
    </div>
  );
};

const FightPage = ({ char, state, patch, roll }) => {
  const setHp = (v) => patch({ hp: window.clamp(v, -char.hpMax * 5, char.hpMax) });
  const setFp = (v) => patch({ fp: window.clamp(v, -char.fpMax, char.fpMax) });
  const st = hpStatus(state.hp, char.hpMax);

  const [atkOut, setAtkOut] = React.useState(null);
  const doAttack = (atk) => {
    if (state.conds.lost) { setAtkOut({ blocked: true, nonce: Date.now() }); return; }
    const hit = window.roll3d6(atk.target);
    let dmg = null;
    if (hit.outcome === 'ok' || hit.outcome === 'crit') dmg = window.rollDamage(atk.dn, atk.dm);
    setAtkOut({ atk, hit, dmg, nonce: Date.now() });
    if (atk.isThrow) patch({ thrown: true });
  };

  const toggleCond = (k) => patch((s) => ({ conds: { ...s.conds, [k]: !s.conds[k] } }));

  return (
    <React.Fragment>
      <Panel title="Кабан жив?" icon="health-normal">
        <VitalTracker kind="hp" cur={state.hp} max={char.hpMax} onChange={setHp} />
        <StatusLine cls={st.cls}>{st.text}</StatusLine>
        <div style={{ height: 1, background: 'var(--hairline)', margin: '14px 0' }} />
        <VitalTracker kind="fp" cur={state.fp} max={char.fpMax} onChange={setFp} />
      </Panel>

      <Panel title="Бить и метать" icon="crossed-swords">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {char.attacks.map((a) => (
            <button key={a.id} onClick={() => doAttack(a)} style={atkBtn}>
              <Icon name={a.icon} color="3a2c1e" size={26} />
              <span style={{ flex: 1, textAlign: 'left' }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 16, color: 'var(--ink-1)' }}>{a.name}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>{a.skill} {a.target} · {a.dmg} · {a.tip}</span>
              </span>
              <Icon name="rolling-dices" color="7a3b1e" size={20} />
            </button>
          ))}
        </div>

        {atkOut && atkOut.blocked && (
          <div style={{ marginTop: 12, textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: 17, color: 'var(--danger)' }}>
            Не может — Серый потерян, Кабан в ступоре.
          </div>
        )}
        {atkOut && atkOut.atk && (
          <AttackResult key={atkOut.nonce} {...atkOut} />
        )}

        {state.thrown && (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 'var(--r-2)', textAlign: 'center',
            background: 'rgba(140,47,35,.14)', boxShadow: 'inset 0 0 0 1px var(--danger)' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: 'var(--danger-lo)', letterSpacing: '.02em' }}>СЕРЫЙ БРОШЕН ВО ВРАГА</div>
            <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-2)', margin: '4px 0 10px' }}>Кабан без бога. Подбери, пока не накрыло паникой.</div>
            <Btn variant="sec" onClick={() => patch({ thrown: false })}>Подобрать Серого</Btn>
          </div>
        )}
      </Panel>

      <Panel title="Состояние" icon="skull-crack">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {window.CONDITIONS.map((c) => {
            const on = state.conds[c.k];
            return (
              <button key={c.k} onClick={() => toggleCond(c.k)} style={{
                fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase',
                padding: '8px 13px', borderRadius: 'var(--r-pill)', border: 0, cursor: 'pointer',
                background: on ? (c.stone ? 'var(--danger)' : 'var(--rust)') : 'transparent',
                color: on ? '#f5e8d2' : 'var(--ink-3)',
                boxShadow: on ? 'none' : 'inset 0 0 0 1px var(--paper-edge)',
              }}>{c.label}</button>
            );
          })}
        </div>
        {state.conds.lost && (
          <div style={{ marginTop: 10, padding: 12, borderRadius: 'var(--r-2)', textAlign: 'center',
            background: 'rgba(140,47,35,.14)', boxShadow: 'inset 0 0 0 1px var(--danger)' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, color: 'var(--danger-lo)' }}>СЕРЫЙ ПОТЕРЯН</div>
            <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-2)', marginTop: 4 }}>Кабан в ступоре: ни уверенности, ни воли. Бесполезен, пока не вернёт бога.</div>
          </div>
        )}
      </Panel>

      <Panel title="Защита · справка" icon="bordered-shield">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[['Уворот', 9, 'Уворот'], ['Парир. кулак', 9, 'Парирование кулаком'], ['Парир. булава', 9, 'Парирование булавой']].map(([k, v, full]) => (
            <button key={k} onClick={() => roll('Защита · ' + full, v)} style={{
              background: 'var(--paper-1)', border: 0, borderRadius: 'var(--r-2)', boxShadow: 'var(--edge)',
              padding: '10px 6px 9px', textAlign: 'center', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
            }}>
              <span style={{ fontFamily: 'var(--font-sc)', fontSize: 10.5, letterSpacing: '.07em', textTransform: 'uppercase', color: 'var(--ink-2)' }}>{k}</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 24, color: 'var(--rust-deep)', lineHeight: 1 }}>{v}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-sc)', fontSize: 9, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
                <Icon name="rolling-dices" color="978468" size={12} /> бросок
              </span>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10, padding: '8px', background: 'var(--paper-1)', borderRadius: 'var(--r-2)', boxShadow: 'var(--edge)' }}>
          <span style={{ fontFamily: 'var(--font-sc)', fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--ink-2)' }}>СУ (броня)</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 20, color: 'var(--ink-0)' }}>{char.dr}</span>
        </div>
        <p style={{ margin: '10px 0 0', fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.5 }}>{char.defenseNote}</p>
      </Panel>

      <EnemyPanel state={state} patch={patch} />
    </React.Fragment>
  );
};

const AttackResult = ({ atk, hit, dmg }) => {
  const v = { crit: 'var(--ok)', ok: 'var(--ok)', fail: 'var(--danger)', critfail: 'var(--danger-lo)' }[hit.outcome];
  const label = { crit: 'КРИТ. УСПЕХ', ok: 'ПОПАЛ', fail: 'МИМО', critfail: 'КРИТ. ПРОВАЛ' }[hit.outcome];
  return (
    <div className="fx-pop" style={{ marginTop: 12, padding: '12px', borderRadius: 'var(--r-2)', background: 'var(--paper-1)', boxShadow: 'var(--press-sm)', textAlign: 'center' }}>
      <div className="fx-dice" style={{ fontFamily: 'var(--font-mono)', fontSize: 26, color: 'var(--ink-0)', letterSpacing: '.05em' }}>
        {hit.dice.map((d, i) => <span key={i}>{d}{i < 2 ? ' · ' : ''}</span>)}
      </div>
      <div style={{ fontFamily: 'var(--font-sc)', fontSize: 13, letterSpacing: '.1em', textTransform: 'uppercase', color: v, marginTop: 4 }}>
        {atk.name}: {label}
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>бросок {hit.total} против {atk.target}</div>
      {dmg ? (
        <React.Fragment>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: 'var(--rust)', marginTop: 8 }}>УРОН <span className="fx-impact" style={{ color: 'var(--danger)' }}>{dmg.sum}</span></div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>{atk.dn}d6 [{dmg.arr.join('+')}]{atk.dm ? (atk.dm > 0 ? ' +' + atk.dm : ' ' + atk.dm) : ''} дробящ · вычесть СУ врага</div>
        </React.Fragment>
      ) : null}
      <div style={{ fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: 'var(--ink-2)', marginTop: 8 }}>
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
    setTimeout(() => setFx((f) => { const n = { ...f }; delete n[i]; return n; }), 540);
  };
  const add = () => {
    const nm = name.trim() || 'Тварь';
    const h = parseInt(hp, 10);
    patch((s) => ({ enemies: [...s.enemies, { name: nm, hp: isNaN(h) ? 10 : h }] }));
    setName(''); setHp('');
  };
  const bump = (i, d) => {
    const cur = state.enemies[i].hp; const next = cur + d;
    patch((s) => ({ enemies: s.enemies.map((e, j) => j === i ? { ...e, hp: e.hp + d } : e) }));
    flash(i, d < 0 ? (next <= 0 && cur > 0 ? 'kill' : 'down') : 'up');
  };
  const del = (i) => patch((s) => ({ enemies: s.enemies.filter((_, j) => j !== i) }));
  return (
    <Panel title="Враги" icon="skull-crack">
      {state.enemies.length === 0 && (
        <p style={{ margin: '0 0 10px', fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: 'var(--ink-3)' }}>Пока никто не лезет. Тишина да камень.</p>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {state.enemies.map((e, i) => (
          <div key={i} className={fx[i] === 'kill' ? 'fx-die' : ''} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--paper-1)', borderRadius: 'var(--r-2)', boxShadow: e.hp <= 0 ? 'var(--press-sm)' : 'var(--edge)', padding: '8px 10px', opacity: e.hp <= 0 ? .5 : 1, transition: 'opacity 220ms, box-shadow 220ms' }}>
            <Icon name={e.hp <= 0 ? 'skull-crack' : 'crossed-swords'} color={e.hp <= 0 ? '8c2f23' : '6b5740'} size={18} />
            <span style={{ flex: 1, fontFamily: 'var(--font-body)', fontSize: 15, color: 'var(--ink-1)', textDecoration: e.hp <= 0 ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.name}</span>
            <button onClick={() => bump(i, -1)} style={miniStep}>−</button>
            <span className={fx[i] === 'down' || fx[i] === 'kill' ? 'fx-numdown' : fx[i] === 'up' ? 'fx-numup' : ''} style={{ display: 'inline-block', fontFamily: 'var(--font-mono)', fontSize: 18, color: e.hp <= 0 ? 'var(--danger)' : 'var(--rust-deep)', minWidth: 28, textAlign: 'center' }}>{e.hp}</span>
            <button onClick={() => bump(i, +1)} style={miniStep}>+</button>
            <button onClick={() => del(i)} style={{ ...miniStep, color: 'var(--danger)' }}>✕</button>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 7, marginTop: 10 }}>
        <input type="text" placeholder="кто полез…" value={name} onChange={(e) => setName(e.target.value)} style={{ ...fieldS, flex: 2 }} />
        <input type="number" inputMode="numeric" placeholder="ОЖ" value={hp} onChange={(e) => setHp(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') add(); }} style={{ ...fieldS, flex: '0 0 60px' }} />
        <Btn variant="prim" onClick={add} style={{ padding: '9px 14px' }}>+</Btn>
      </div>
    </Panel>
  );
};

const miniStep = {
  width: 34, height: 34, flex: 'none', border: 0, borderRadius: 'var(--r-1)',
  background: 'var(--paper-3)', color: 'var(--rust-deep)', fontSize: 18, cursor: 'pointer',
  boxShadow: 'var(--press-sm)', lineHeight: 1,
};
const atkBtn = {
  display: 'flex', alignItems: 'center', gap: 11, width: '100%', textAlign: 'left',
  background: 'var(--paper-1)', border: 0, borderRadius: 'var(--r-2)', boxShadow: 'var(--edge)',
  padding: '11px 13px', cursor: 'pointer',
};
const fieldS = {
  fontFamily: 'var(--font-body)', fontSize: 15, color: 'var(--ink-0)',
  background: 'var(--paper-0)', border: 0, borderRadius: 'var(--r-1)', padding: '9px 11px',
  boxShadow: 'var(--press-sm), inset 0 0 0 1px var(--hairline)', minWidth: 0,
};

Object.assign(window, { FightPage });
