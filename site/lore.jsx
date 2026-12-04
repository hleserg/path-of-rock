/* lore.jsx — страницы «Путь» (кредо + раскрываемый лор) и «Слово» (генератор проповеди + фразы). */

const PathPage = ({ char }) => {
  const [open, setOpen] = React.useState(null);
  return (
    <React.Fragment>
      <Panel title="Путь Серого" icon="footprint">
        <p style={{ margin: '0 0 12px', fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}>
          Связного учения нет. Кабан услышал пару слов после удара по голове и достроил религию своей башкой — из банальностей и удобных привычек.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {window.CREED.map(([head, body], i) => (
            <div key={i} style={{ display: 'flex', gap: 10, padding: '10px 0', borderBottom: i === window.CREED.length - 1 ? 0 : '1px solid var(--hairline)' }}>
              <span style={{ flex: 'none', color: 'var(--ember)', fontSize: 12, marginTop: 4 }}>◆</span>
              <div>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: 17, color: 'var(--rust-deep)', letterSpacing: '.01em' }}>{head}</span>
                <span style={{ fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}> {body}</span>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Свитки о Кабане" icon="scroll-unfurled">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {window.LORE.map((l, i) => {
            const isOpen = open === i;
            return (
              <div key={i} style={{ background: 'var(--paper-1)', borderRadius: 'var(--r-2)', boxShadow: 'var(--edge)', overflow: 'hidden' }}>
                <button onClick={() => setOpen(isOpen ? null : i)} style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                  background: 'transparent', border: 0, cursor: 'pointer', padding: '13px 14px', textAlign: 'left',
                }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: 'var(--rust-deep)', letterSpacing: '.02em' }}>{l.title}</span>
                  <span style={{ color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', fontSize: 14, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' }}>▾</span>
                </button>
                {isOpen && (
                  <div style={{ padding: '0 14px 14px' }}>
                    {l.body.map((p, j) => (
                      <p key={j} style={{ margin: j ? '0 0 10px' : '0 0 10px', fontFamily: 'var(--font-body)', fontSize: 14.5, color: 'var(--ink-1)', lineHeight: 1.6 }}>{p}</p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Panel>
    </React.Fragment>
  );
};

const WordPage = () => {
  const S = window.SERMON;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const make = () => {
    const parts = [pick(S.openers), pick(S.dogmas)];
    if (Math.random() < 0.7) parts.push(pick(S.observations));
    parts.push(pick(S.closers));
    return parts.join(' ');
  };
  const [sermon, setSermon] = React.useState(null);
  const izrech = () => { setSermon(make()); };

  const [talk, setTalk] = React.useState(null);
  const sayTalk = () => {
    const pool = window.STONE_TALK;
    let line; do { line = pick(pool); } while (pool.length > 1 && line === talk);
    setTalk(line);
  };

  return (
    <React.Fragment>
      <Panel title="Толкнуть речь" icon="public-speaker">
        <p style={{ margin: '0 0 12px', fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}>
          Надо подбодрить отряд перед боем или успокоить народ? Жми — Кабан выдаст топорную мотивационную речь. Читай громко и с напором — он верит, что работает.
        </p>
        <div style={{
          position: 'relative', minHeight: 86, padding: '18px 18px 16px', borderRadius: 'var(--r-2)',
          background: 'var(--paper-1)', boxShadow: 'var(--press-sm), inset 0 0 0 1px var(--hairline)',
          fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 17, color: 'var(--ink-1)', lineHeight: 1.6,
        }}>
          <span style={{ position: 'absolute', top: -2, left: 8, fontFamily: 'var(--font-display)', fontSize: 44, color: 'var(--ember)', opacity: .45 }}>„</span>
          <span style={{ position: 'relative', color: sermon ? 'var(--ink-1)' : 'var(--ink-3)' }}>{sermon || 'Тут будет огненная речь Кабана…'}</span>
        </div>
        <Btn variant="prim" onClick={izrech} style={{ width: '100%', fontSize: 15, padding: '14px', marginTop: 12 }}>Толкнуть речь</Btn>
      </Panel>

      <Panel title="Поболтать с Серым" icon="conversation">
        <p style={{ margin: '0 0 12px', fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.5 }}>
          Туговато с отыгрышем простодушного? Жми — выдам реплику невпопад: поговорить с камнем, про погоду, похвалить бога. Зачитывай как есть.
        </p>
        <div style={{
          position: 'relative', minHeight: 70, padding: '14px 16px', borderRadius: 'var(--r-2)',
          background: 'var(--paper-1)', boxShadow: 'var(--press-sm), inset 0 0 0 1px var(--hairline)',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <Icon name="rock" color="7a3b1e" size={28} style={{ opacity: .85 }} />
          <span style={{ fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 16, color: talk ? 'var(--ink-1)' : 'var(--ink-3)', lineHeight: 1.5 }}>
            {talk || 'Кабан почешет затылок и что-нибудь брякнет…'}
          </span>
        </div>
        <Btn variant="sec" onClick={sayTalk} style={{ width: '100%', fontSize: 15, padding: '13px', marginTop: 12 }}>Сказать что-нибудь</Btn>
      </Panel>

      <Panel title="Фразы в карман" icon="conversation">
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {window.PHRASES.map(([ph, ctx], i) => (
            <div key={i} style={{ padding: '10px 0', borderBottom: i === window.PHRASES.length - 1 ? 0 : '1px solid var(--hairline)' }}>
              <div style={{ fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 15.5, color: 'var(--ink-1)' }}>{ph}</div>
              <div style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--ink-3)', marginTop: 2 }}>— {ctx}</div>
            </div>
          ))}
        </div>
      </Panel>
    </React.Fragment>
  );
};

Object.assign(window, { PathPage, WordPage });
