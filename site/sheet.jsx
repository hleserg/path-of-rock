/* sheet.jsx — страница «Лист»: атрибуты, производные, преимущества/недостатки/причуды, навыки.
   gear.jsx ниже — «Скарб»: инвентарь по категориям + приношения. */

const SheetPage = ({ char, roll }) => (
  <React.Fragment>
    <Panel title="Атрибуты" icon="weight-lifting-up" right="база">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 9 }}>
        {char.attrs.map((a) => (
          <button key={a.k} onClick={() => roll('Проверка · ' + a.k, a.roll)} style={attrCell}>
            <div style={{ fontFamily: 'var(--font-sc)', fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--ink-2)' }}>{a.k}</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 28, lineHeight: 1, color: 'var(--ink-0)', margin: '3px 0 1px' }}>{a.v}</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--rust-deep)' }}>{a.cp}</div>
            <span style={{ position: 'absolute', inset: 4, border: '1px solid var(--hairline)', borderRadius: 2, pointerEvents: 'none' }} />
          </button>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 9 }}>
        {char.derived.map((d) => (
          <div key={d.k} style={{ background: 'var(--paper-1)', borderRadius: 'var(--r-2)', boxShadow: 'var(--edge)', padding: '8px 4px', textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-sc)', fontSize: 10, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--ink-2)' }}>{d.k}</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 20, color: 'var(--rust-deep)' }}>{d.v}</div>
          </div>
        ))}
      </div>
      <p style={{ margin: '9px 0 0', fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.5 }}>{char.loadNote}</p>
    </Panel>

    <Panel title="Преимущества" icon="prayer">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {char.advantages.map((a) => <Tag key={a.name} kind="adv" pts={a.pts}>{a.name}</Tag>)}
      </div>
    </Panel>

    <Panel title="Недостатки" icon="skull-crack">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {char.disadvantages.map((a) => <Tag key={a.name} kind="dis" pts={a.pts}>{a.name}</Tag>)}
      </div>
      <div style={{ height: 1, background: 'var(--hairline)', margin: '2px 0 12px' }} />
      <div style={{ fontFamily: 'var(--font-sc)', fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 8 }}>Причуды · −5</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {char.quirks.map((q) => <Tag key={q} kind="qrk">{q}</Tag>)}
      </div>
    </Panel>

    <Panel title="Навыки" icon="prayer" right={String(char.skills.length)}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {char.skills.map((s, i) => (
          <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderBottom: i === char.skills.length - 1 ? 0 : '1px solid var(--hairline)' }}>
            <span style={{ flex: 1, fontFamily: 'var(--font-body)', fontSize: 16, color: 'var(--ink-1)' }}>{s.name}</span>
            <span style={{ fontFamily: 'var(--font-sc)', fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ink-3)', width: 56, textAlign: 'right' }}>{s.diff}</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 18, color: 'var(--ink-0)', width: 28, textAlign: 'right' }}>{s.lvl}</span>
            <button onClick={() => roll('Навык · ' + s.name, s.lvl)} aria-label="бросок" style={{
              border: 0, background: 'var(--rust)', borderRadius: 'var(--r-1)', padding: '7px 9px', cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', gap: 5,
            }}>
              <Icon name="rolling-dices" color="f5e8d2" size={16} />
            </button>
          </div>
        ))}
      </div>
    </Panel>
  </React.Fragment>
);

const GearPage = ({ char, state, patch, reset, replace }) => {
  const [name, setName] = React.useState('');
  const add = () => {
    const nm = name.trim(); if (!nm) return;
    patch((s) => ({ inv: [...s.inv, { name: nm, note: '', icon: 'scroll-unfurled', cat: 'Прочее' }] }));
    setName('');
  };
  const del = (idx) => patch((s) => ({ inv: s.inv.filter((_, j) => j !== idx) }));
  const cats = ['Святыни', 'Оружие', 'Броня', 'Припасы', 'Прочее'];
  const catIcon = { 'Святыни': 'rock', 'Оружие': 'crossed-swords', 'Броня': 'bordered-shield', 'Припасы': 'meat', 'Прочее': 'backpack' };

  return (
    <React.Fragment>
      <Panel title="Скарб Кабана" icon="backpack">
        {cats.map((cat) => {
          const items = state.inv.map((it, idx) => ({ it, idx })).filter((x) => x.it.cat === cat);
          if (!items.length) return null;
          return (
            <div key={cat} style={{ marginBottom: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0 6px', borderBottom: '2px solid var(--rule)' }}>
                <Icon name={catIcon[cat]} color="7a3b1e" size={15} />
                <span style={{ flex: 1, fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--rust-deep)' }}>{cat}</span>
              </div>
              {items.map(({ it, idx }, j) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 0', borderBottom: j === items.length - 1 ? 0 : '1px solid var(--hairline)' }}>
                  <Icon name={it.icon || 'scroll-unfurled'} color={it.sacred ? '7a3b1e' : '3a2c1e'} size={24} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 16, color: it.sacred ? 'var(--rust-deep)' : 'var(--ink-1)' }}>{it.name}</div>
                    {it.note && <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-3)' }}>{it.note}</div>}
                  </div>
                  {it.sacred
                    ? <span style={{ fontFamily: 'var(--font-sc)', fontSize: 10, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--ember)', boxShadow: 'inset 0 0 0 1px var(--ember)', borderRadius: 'var(--r-pill)', padding: '2px 8px' }}>бог</span>
                    : <button onClick={() => del(idx)} aria-label="убрать" style={{ ...miniStepG, color: 'var(--danger)' }}>✕</button>}
                </div>
              ))}
            </div>
          );
        })}
        <div style={{ display: 'flex', gap: 7, marginTop: 12 }}>
          <input type="text" placeholder="что подобрал…" value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') add(); }} style={{ ...fieldSG, flex: 1 }} />
          <Btn variant="prim" onClick={add} style={{ padding: '9px 14px' }}>+</Btn>
        </div>
      </Panel>

      <Panel title="Приношения Серому" icon="rock">
        <p style={{ margin: '0 0 12px', fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}>
          Гладкие камешки с пути — родня бога. Кабан их бережёт.
        </p>
        <Stepper label="Собрано камешков" value={state.offerings} color="var(--rust-deep)"
          onDec={() => patch((s) => ({ offerings: Math.max(0, s.offerings - 1) }))}
          onInc={() => patch((s) => ({ offerings: s.offerings + 1 }))} />
        <p style={{ margin: '12px 0 0', fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-3)', lineHeight: 1.5 }}>
          Долю добычи берёт не монетой: «Серому злато без надобности». Бери едой или камнем.
        </p>
      </Panel>

      <SaveManager state={state} replace={replace} reset={reset} />
    </React.Fragment>
  );
};

const SaveManager = ({ state, replace, reset }) => {
  const [msg, setMsg] = React.useState('');
  const [confirm, setConfirm] = React.useState(false);
  const fileRef = React.useRef(null);

  const doExport = async () => {
    setMsg('');
    try {
      const r = await window.exportState(state);
      setMsg(r === 'shared' ? 'Отправлено — открой на другом устройстве и загрузи.'
        : r === 'downloaded' ? 'Файл сохранён. Перекинь его на другое устройство и загрузи.'
        : r === 'cancelled' ? 'Отмена.' : 'Готово.');
    } catch (e) { setMsg('Не вышло сохранить.'); }
  };
  const onFile = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const next = await window.importState(f);
      replace(next);
      setMsg('Загружено. Серый помнит всё.');
    } catch (err) { setMsg('Не разобрал файл. Это точно лист Кабана?'); }
    e.target.value = '';
  };

  return (
    <Panel title="Перенос и сброс" icon="scroll-unfurled">
      <p style={{ margin: '0 0 12px', fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}>
        Лист хранится на этом устройстве. Чтобы играть с другого — выгрузи файл (или сразу поделись в мессенджер) и загрузи там.
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Btn variant="prim" onClick={doExport} style={{ flex: 1 }}>Выгрузить · поделиться</Btn>
        <Btn variant="sec" onClick={() => fileRef.current && fileRef.current.click()} style={{ flex: 1 }}>Загрузить из файла</Btn>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} style={{ display: 'none' }} />
      {msg && (
        <div style={{ marginTop: 10, fontFamily: 'var(--font-body)', fontSize: 13.5, color: 'var(--ok)', textAlign: 'center' }}>{msg}</div>
      )}

      <div style={{ height: 1, background: 'var(--hairline)', margin: '14px 0' }} />
      {!confirm ? (
        <Btn variant="ghost" onClick={() => setConfirm(true)} style={{ width: '100%', color: 'var(--danger)', boxShadow: 'inset 0 0 0 1px rgba(140,47,35,.4)' }}>Забыть всё · начать заново</Btn>
      ) : (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ flex: 1, fontFamily: 'var(--font-body)', fontSize: 13.5, color: 'var(--ink-2)' }}>Точно стереть лист?</span>
          <Btn variant="ghost" onClick={() => setConfirm(false)}>Нет</Btn>
          <Btn variant="prim" onClick={() => { reset(); setConfirm(false); setMsg('Лист сброшен к началу.'); }} style={{ background: 'var(--danger)' }}>Стереть</Btn>
        </div>
      )}
    </Panel>
  );
};

const attrCell = {
  position: 'relative', width: '100%', textAlign: 'center', cursor: 'pointer',
  background: 'var(--paper-1)', boxShadow: 'var(--edge)', borderRadius: 'var(--r-2)', border: 0, padding: '11px 4px 9px',
};
const miniStepG = {
  width: 30, height: 30, flex: 'none', border: 0, borderRadius: 'var(--r-1)',
  background: 'var(--paper-3)', fontSize: 14, cursor: 'pointer', boxShadow: 'var(--press-sm)', lineHeight: 1,
};
const fieldSG = {
  fontFamily: 'var(--font-body)', fontSize: 15, color: 'var(--ink-0)',
  background: 'var(--paper-0)', border: 0, borderRadius: 'var(--r-1)', padding: '9px 11px',
  boxShadow: 'var(--press-sm), inset 0 0 0 1px var(--hairline)', minWidth: 0,
};

Object.assign(window, { SheetPage, GearPage });
