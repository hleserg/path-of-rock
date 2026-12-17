/* lore.jsx — вкладки «Путь» (догмы, свитки, ниже Житие и Держу слово)
   и «Слово» (виджет активного обещания, проповеди, болтовня, фразы). */

const PathPage = ({
  char,
  chronicle,
  patchChronicle,
  pin,
  onTogglePin,
  highlightDomId,
  forceExpandCompleted,
  onScrollToDomId,
  imageGenEnabled = false,
  openArtStudio,
  artVersion = 0,
}) => {
  const [openLore, setOpenLore] = React.useState(null);
  const [draftFromEntry, setDraftFromEntry] = React.useState(null);

  const handleCreatePromiseFromEntry = React.useCallback((entry, triggerEl) => {
    setDraftFromEntry({ entry, triggerEl, nonce: Date.now() });
  }, []);

  const handleClearDraft = React.useCallback(() => {
    setDraftFromEntry(null);
  }, []);

  return (
    <React.Fragment>
      <h1 className="page-title">Путь</h1>

      <Section
        title="Путь Серого"
        subtitle="Связного учения нет. Кабан услышал пару слов после удара по голове и достроил религию своей башкой — из банальностей и удобных привычек."
        style={{ borderTop: 0, paddingTop: 10 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {window.CREED.map(([head, body], i) => (
            <div
              key={i}
              style={{
                padding: '12px 0',
                borderBottom: i === window.CREED.length - 1 ? 0 : '1px solid var(--hairline)',
              }}
            >
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--fg)', marginBottom: 4 }}>
                {head}
              </div>
              <div style={{ fontSize: 15, color: 'var(--fg-muted)', lineHeight: 1.55 }}>
                {body}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Свитки о Кабане">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {window.LORE.map((l, i) => {
            const isOpen = openLore === i;
            return (
              <div
                key={i}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--rule)',
                  borderRadius: 'var(--r-2)',
                  overflow: 'hidden',
                }}
              >
                <button
                  type="button"
                  onClick={() => setOpenLore(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    background: 'transparent',
                    border: 0,
                    cursor: 'pointer',
                    padding: '13px 14px',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ fontSize: 17, fontWeight: 600, color: 'var(--fg)' }}>{l.title}</span>
                  <span style={{
                    display: 'inline-flex',
                    color: 'var(--fg-muted)',
                    transform: isOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 140ms ease',
                  }}>
                    <Icon name="chevron-down" size={18} />
                  </span>
                </button>
                {isOpen && (
                  <div style={{ padding: '0 14px 14px', borderTop: '1px solid var(--hairline)' }}>
                    {l.body.map((p, j) => (
                      <p key={j} style={{ margin: '10px 0 0', fontSize: 15, color: 'var(--fg-muted)', lineHeight: 1.6 }}>
                        {p}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      {/* Новые разделы ниже существующих догм и истории */}
      <window.ChronicleSection
        chronicle={chronicle}
        patchChronicle={patchChronicle}
        pin={pin}
        onTogglePin={onTogglePin}
        highlightDomId={highlightDomId}
        onCreatePromiseFromEntry={handleCreatePromiseFromEntry}
        onScrollToDomId={onScrollToDomId}
        imageGenEnabled={imageGenEnabled}
        openArtStudio={openArtStudio}
        artVersion={artVersion}
      />

      <window.PromisesSection
        chronicle={chronicle}
        patchChronicle={patchChronicle}
        pin={pin}
        onTogglePin={onTogglePin}
        highlightDomId={highlightDomId}
        draftFromEntry={draftFromEntry}
        onClearDraftFromEntry={handleClearDraft}
        forceExpandCompleted={forceExpandCompleted}
        onScrollToDomId={onScrollToDomId}
      />
    </React.Fragment>
  );
};

const WordPage = ({
  chronicle,
  onOpenPromises,
  imageGenEnabled = false,
  openArtStudio,
  artVersion = 0,
}) => {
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
    let line;
    do { line = pick(pool); } while (pool.length > 1 && line === talk);
    setTalk(line);
  };

  const [recentScenes, setRecentScenes] = React.useState([]);
  React.useEffect(() => {
    if (!imageGenEnabled || !window.ArtStore || typeof window.ArtStore.listArtByPrefix !== 'function') {
      setRecentScenes([]);
      return;
    }
    let alive = true;
    const urls = [];
    window.ArtStore.listArtByPrefix('scene:', 4).then((records) => {
      if (!alive) return;
      const items = (records || [])
        .filter((rec) => rec && rec.key && rec.blob)
        .map((rec) => {
          const url = URL.createObjectURL(rec.blob);
          urls.push(url);
          return {
            key: rec.key,
            url,
            style: (rec.meta && rec.meta.style) || 'grim',
            subject: (rec.meta && rec.meta.subject) || '',
          };
        });
      setRecentScenes(items);
    }).catch(() => {
      if (alive) setRecentScenes([]);
    });
    return () => {
      alive = false;
      urls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) {} });
    };
  }, [imageGenEnabled, artVersion]);

  return (
    <React.Fragment>
      <h1 className="page-title">Слово</h1>

      {/* Самое раннее активное обещание («Помню») — не занимает места, если таких нет */}
      <window.ActivePromiseWidget chronicle={chronicle} onOpenPromises={onOpenPromises} />

      <Section
        title="Толкнуть речь"
        subtitle="Надо подбодрить отряд перед боем или успокоить народ? Кабан выдаст топорную мотивационную речь — читай громко и с напором."
        style={{ borderTop: 0, paddingTop: 10 }}
      >
        <div style={{
          minHeight: 88,
          padding: '16px',
          borderRadius: 'var(--r-2)',
          background: 'var(--surface)',
          border: '1px solid var(--rule)',
          fontSize: 16,
          lineHeight: 1.6,
          color: sermon ? 'var(--fg)' : 'var(--fg-faint)',
        }}>
          {sermon || 'Тут появится речь Кабана…'}
        </div>
        <Btn variant="prim" onClick={izrech} style={{ width: '100%', marginTop: 12 }}>
          Толкнуть речь
        </Btn>
      </Section>

      {imageGenEnabled && typeof openArtStudio === 'function' && (
        <Section
          title="Зарисовать момент"
          subtitle="Быстрый кадр в чат партии — текстом или голосом."
        >
          <Btn
            variant="sec"
            onClick={() => openArtStudio({
              mode: 'scene',
              style: 'grim',
              allowStyleChoice: true,
              editableSubject: true,
              allowVoice: true,
              title: 'Зарисовать момент',
              artKey: 'scene:' + Date.now(),
            })}
            style={{ width: '100%' }}
          >
            <Icon name="image" size={17} /> Нарисовать сцену
          </Btn>
          {recentScenes.length > 0 && (
            <div className="art-strip">
              {recentScenes.map((sc) => (
                <button
                  key={sc.key}
                  type="button"
                  className="art-thumb-btn"
                  onClick={() => openArtStudio({
                    mode: 'scene',
                    style: sc.style,
                    allowStyleChoice: true,
                    editableSubject: true,
                    allowVoice: true,
                    title: 'Зарисовать момент',
                    subject: sc.subject,
                    artKey: sc.key,
                  })}
                  aria-label={sc.subject ? 'Открыть кадр: ' + sc.subject : 'Открыть сохранённый кадр'}
                >
                  <img src={sc.url} alt="" className="art-thumb-img" />
                </button>
              ))}
            </div>
          )}
        </Section>
      )}

      <Section
        title="Поболтать с Серым"
        subtitle="Готовые реплики невпопад: поговорить с камнем, обсудить погоду, похвалить бога."
      >
        <div style={{
          minHeight: 72,
          padding: '14px 16px',
          borderRadius: 'var(--r-2)',
          background: 'var(--surface)',
          border: '1px solid var(--rule)',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}>
          <Icon name="nav-grey" size={24} color="var(--fg-muted)" />
          <span style={{ fontSize: 16, lineHeight: 1.5, color: talk ? 'var(--fg)' : 'var(--fg-faint)' }}>
            {talk || 'Кабан почешет затылок и что-нибудь скажет…'}
          </span>
        </div>
        <Btn variant="sec" onClick={sayTalk} style={{ width: '100%', marginTop: 12 }}>
          Сказать что-нибудь
        </Btn>
      </Section>

      <Section title="Фразы в карман">
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {window.PHRASES.map(([ph, ctx], i) => (
            <div
              key={i}
              style={{
                padding: '11px 0',
                borderBottom: i === window.PHRASES.length - 1 ? 0 : '1px solid var(--hairline)',
              }}
            >
              <div style={{ fontSize: 16, fontWeight: 500, color: 'var(--fg)' }}>{ph}</div>
              <div style={{ fontSize: 14, color: 'var(--fg-muted)', marginTop: 2 }}>— {ctx}</div>
            </div>
          ))}
        </div>
      </Section>
    </React.Fragment>
  );
};

Object.assign(window, { PathPage, WordPage });
