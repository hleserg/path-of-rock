/* app.jsx — каркас листа Кабана: шапка, 6 вкладок, бросок 3d6, персистентное состояние. */

const TABS = [
  ['Серый', 'rock', 'grey'],
  ['Бой', 'crossed-swords', 'fight'],
  ['Лист', 'scroll-unfurled', 'sheet'],
  ['Скарб', 'backpack', 'gear'],
  ['Путь', 'footprint', 'path'],
  ['Слово', 'public-speaker', 'word'],
];

const App = () => {
  const char = window.CHAR;
  const [state, patch, reset, replace] = window.useStore();
  const [tab, setTab] = React.useState('grey');
  const [request, setRequest] = React.useState(null);
  const mainRef = React.useRef(null);
  const roll = (label, target) => setRequest({ label, target, _id: Date.now() });

  const greyAway = state.thrown || (state.conds && state.conds.lost);
  const returnGrey = () => patch((s) => ({ thrown: false, conds: { ...s.conds, lost: false } }));

  React.useEffect(() => { if (mainRef.current) mainRef.current.scrollTop = 0; }, [tab]);

  const Page = {
    grey: <GreyPage roll={roll} state={state} patch={patch} />,
    fight: <FightPage char={char} state={state} patch={patch} roll={roll} />,
    sheet: <SheetPage char={char} roll={roll} />,
    gear: <GearPage char={char} state={state} patch={patch} reset={reset} replace={replace} />,
    path: <PathPage char={char} />,
    word: <WordPage />,
  }[tab];

  return (
    <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }} className="parchment">
      <header style={{
        flex: 'none',
        background: 'radial-gradient(120% 140% at 80% 0%, rgba(181,83,42,.28), transparent 55%), linear-gradient(#2a1d13, #1a120c)',
        padding: '9px 16px 8px', paddingTop: 'max(9px, env(safe-area-inset-top, 0px))', display: 'flex', alignItems: 'center', gap: 11,
      }}>
        <Seal size={34} icon="rock" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 21, color: '#e7d6ba', letterSpacing: '.06em', lineHeight: 1 }}>{char.name}</div>
          <div style={{ fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 11.5, color: 'var(--ember)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{char.epithet}</div>
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: '#d8b487', textAlign: 'right', lineHeight: 1.35, whiteSpace: 'nowrap' }}>
          <div>ОЖ {state.hp}/{char.hpMax}</div>
          <div>ОУ {state.fp}/{char.fpMax}</div>
        </div>
      </header>

      {greyAway && (
        <div className="gw-alert" style={{
          flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px',
          background: 'linear-gradient(var(--danger), var(--wax-edge))',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,.12)',
        }}>
          <Icon name="rock" color="f0b24a" size={20} />
          <span style={{ flex: 1, fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: '#f3e3c8', lineHeight: 1.3 }}>
            {state.thrown ? 'Серый улетел — подбери бога!' : 'Серый потерян. Кабан сам не свой.'}
          </span>
          <button onClick={() => { returnGrey(); setTab('grey'); }} style={{
            flex: 'none', border: 0, cursor: 'pointer', borderRadius: 'var(--r-1)',
            background: 'var(--ember)', color: '#2a1d13', padding: '8px 13px',
            fontFamily: 'var(--font-sc)', fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)',
          }}>Вернуть Серого</button>
        </div>
      )}

      <main ref={mainRef} style={{ flex: 1, overflowY: 'auto', padding: '16px 14px 24px', WebkitOverflowScrolling: 'touch' }}>
        {Page}
      </main>

      <nav style={{ flex: 'none', display: 'flex', background: 'var(--paper-2)', borderTop: '2px solid var(--rust)', boxShadow: '0 -1px 0 rgba(42,29,19,.15)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {TABS.map(([name, icon, id]) => {
          const on = tab === id;
          return (
            <button key={id} onClick={() => setTab(id)} style={{
              flex: 1, border: 0, cursor: 'pointer', padding: '8px 1px 7px',
              background: on ? 'var(--paper-0)' : 'transparent',
              boxShadow: on ? 'inset 0 3px 0 var(--rust)' : 'none',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
            }}>
              <Icon name={icon} color={on ? '7a3b1e' : '6b5740'} size={20} />
              <span style={{ fontFamily: 'var(--font-sc)', fontSize: 10, letterSpacing: '.04em', textTransform: 'uppercase', color: on ? 'var(--rust-deep)' : 'var(--ink-2)' }}>{name}</span>
            </button>
          );
        })}
      </nav>

      <DiceRoller request={request} onClose={() => setRequest(null)} />
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
