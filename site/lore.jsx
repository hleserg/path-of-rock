/* lore.jsx — вкладки «Путь» (догмы, свитки, Житие и Держу слово)
   и «Слово» (живые реплики Кабана через Gemini, «Зарисовать момент» и «Фразы в карман»). */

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

const KABAN_SAY_MODES = [
  { id: 'pep', label: 'Подбодрить', placeholder: 'Например: Воин устал, лезем в сырой склеп…' },
  { id: 'intimidate', label: 'Припугнуть', placeholder: 'Например: стражник не пускает в ворота…' },
  { id: 'excuse', label: 'Отмазаться', placeholder: 'Например: сломал стол в трактире случайно…' },
  { id: 'explain', label: 'Объяснить чужое', placeholder: 'Например: налоги, магия, любовь, зеркало…' },
  { id: 'nickname', label: 'Дать прозвище', placeholder: 'Например: тощий купец с кривым глазом…' },
];

const WordPage = ({
  state,
  char,
  chronicle,
  onOpenPromises,
  voiceOracleEnabled = false,
  oraclePinRequired = false,
  imageGenEnabled = false,
  openArtStudio,
  artVersion = 0,
}) => {
  const [sayMode, setSayMode] = React.useState('pep');
  const [topic, setTopic] = React.useState('');
  const [sayLine, setSayLine] = React.useState('');
  const [sayBusy, setSayBusy] = React.useState(false);
  const [sayError, setSayError] = React.useState('');
  const [sayHistory, setSayHistory] = React.useState([]);
  const [needPin, setNeedPin] = React.useState(false);
  const [pinDraft, setPinDraft] = React.useState('');
  const busyRef = React.useRef(false);

  const [recentScenes, setRecentScenes] = React.useState([]);
  React.useEffect(() => {
    if (!imageGenEnabled || !window.ArtStore || typeof window.ArtStore.listArtByPrefix !== 'function') {
      setRecentScenes([]);
      return;
    }
    let alive = true;
    const urls = [];
    window.ArtStore.listArtByPrefix('scene:', 40).then((records) => {
      if (!alive) return;
      const groups = window.ArtStore.groupArtVariants(records || []);
      const flat = [];
      groups.forEach((g) => {
        Object.keys(g.variants).forEach((slot) => {
          const rec = g.variants[slot];
          if (!rec || !rec.blob) return;
          flat.push({ baseKey: g.baseKey, rec, slot });
        });
      });
      flat.sort((a, b) => (b.rec.updatedAt || 0) - (a.rec.updatedAt || 0));
      const items = flat.slice(0, 8).map(({ baseKey, rec, slot }) => {
        const url = URL.createObjectURL(rec.blob);
        urls.push(url);
        const styleId = slot === 'scratch' ? 'scratch' : 'grim';
        return {
          key: rec.key,
          baseKey,
          url,
          style: styleId,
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

  const currentModeObj = KABAN_SAY_MODES.find((m) => m.id === sayMode) || KABAN_SAY_MODES[0];

  const generateSay = async (pinOverride) => {
    if (busyRef.current) return;
    const storedPin = pinOverride || (window.ArtStore && window.ArtStore.readOraclePin ? window.ArtStore.readOraclePin() : '');
    if (oraclePinRequired && !storedPin) {
      setNeedPin(true);
      setSayError('');
      return;
    }

    busyRef.current = true;
    setSayBusy(true);
    setSayError('');
    setNeedPin(false);

    const openPromises = ((chronicle && chronicle.promises) || []).filter((p) => p.status === 'open');
    const condLabels = { reel: 'Шатается', stun: 'Оглушён', prone: 'Лежит', lost: 'Серый потерян' };
    const activeConds = [];
    if (state && state.conds) {
      Object.keys(condLabels).forEach((k) => { if (state.conds[k]) activeConds.push(condLabels[k]); });
    }
    if (state && state.thrown) activeConds.push('Серый брошен во врага');

    try {
      const headers = { 'Content-Type': 'application/json' };
      if (storedPin) headers['X-Oracle-Pin'] = storedPin;
      const resp = await fetch('api/kaban-say', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode: sayMode,
          topic: topic.trim(),
          avoid: sayHistory.slice(-3),
          liveState: {
            hp: state ? state.hp : (char ? char.hp : 20),
            hpMax: char ? char.hpMax : 20,
            holderAssembled: !(state && (state.thrown || (state.conds && state.conds.lost))) && (!state || state.holderAssembled !== false),
            activeConds,
            activePromise: openPromises[0] ? { text: openPromises[0].text } : null,
          },
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 401 || (data && data.authRequired)) {
        if (window.ArtStore && window.ArtStore.saveOraclePin) window.ArtStore.saveOraclePin('');
        setNeedPin(true);
        setSayError('Нужен верный пин-код.');
        return;
      }
      if (!resp.ok || !data || !data.ok || !data.line) {
        throw new Error((data && data.error) || 'Не удалось придумать реплику.');
      }
      setSayLine(data.line);
      setSayHistory((prev) => [...prev.slice(-4), data.line]);
    } catch (err) {
      setSayError((err && err.message) || 'Связь моргнула — попробуй ещё раз.');
    } finally {
      busyRef.current = false;
      setSayBusy(false);
    }
  };

  const confirmPin = (e) => {
    e.preventDefault();
    const cleaned = pinDraft.trim();
    if (!cleaned) return;
    if (window.ArtStore && window.ArtStore.saveOraclePin) window.ArtStore.saveOraclePin(cleaned);
    setPinDraft('');
    setNeedPin(false);
    generateSay(cleaned);
  };

  return (
    <React.Fragment>
      <h1 className="page-title">Слово</h1>

      {/* Самое раннее активное обещание («Помню») — не занимает места, если таких нет */}
      <window.ActivePromiseWidget chronicle={chronicle} onOpenPromises={onOpenPromises} />

      {voiceOracleEnabled ? (
        <Section
          title="Что бы сказал Кабан"
          subtitle="Живая реплика через Gemini по ситуации — без шаблонов и пафоса. Учитывает Воина, Жрицу, Колдунью и правдивость Кабана."
          style={{ borderTop: 0, paddingTop: 10 }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {KABAN_SAY_MODES.map((m) => {
              const active = sayMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={sayBusy}
                  aria-pressed={active}
                  onClick={() => { setSayMode(m.id); setSayError(''); }}
                  style={{
                    minHeight: 34,
                    padding: '6px 11px',
                    borderRadius: 'var(--r-1)',
                    border: active ? '1px solid var(--fg)' : '1px solid var(--rule)',
                    background: active ? 'var(--surface-hi)' : 'var(--bg)',
                    color: active ? 'var(--fg)' : 'var(--fg-muted)',
                    fontSize: 13,
                    fontWeight: active ? 600 : 400,
                    cursor: sayBusy ? 'not-allowed' : 'pointer',
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); generateSay(); }}
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <input
              type="text"
              className="ui-input"
              placeholder={currentModeObj.placeholder}
              aria-label="Ситуация или про кого (необязательно)"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={260}
              disabled={sayBusy}
            />

            <Btn variant="prim" type="submit" disabled={sayBusy} style={{ width: '100%' }}>
              {sayBusy ? 'Кабан думает…' : (sayLine ? 'Сказать по-другому' : 'Сказать')}
            </Btn>
          </form>

          {needPin && (
            <form
              onSubmit={confirmPin}
              style={{
                marginTop: 10,
                padding: '10px 12px',
                borderRadius: 'var(--r-2)',
                background: 'var(--surface)',
                border: '1px solid var(--rule)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 13.5, color: 'var(--fg-muted)' }}>
                Введи пин-код один раз — он общий с гаданием и рисованием.
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="password"
                  inputMode="numeric"
                  placeholder="Пин-код…"
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value)}
                  className="ui-input t-num"
                  style={{ flex: 1 }}
                />
                <Btn variant="prim" size="sm" type="submit" disabled={!pinDraft.trim()}>Открыть</Btn>
              </div>
            </form>
          )}

          {sayError && (
            <div role="alert" style={{ marginTop: 10, fontSize: 13.5, color: 'var(--danger-hi)', lineHeight: 1.4 }}>
              {sayError}
            </div>
          )}

          {sayLine && (
            <div style={{
              marginTop: 12,
              padding: '14px 16px',
              borderRadius: 'var(--r-2)',
              background: 'var(--surface)',
              border: '1px solid var(--rule)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}>
              <div style={{ fontSize: 16, lineHeight: 1.55, color: 'var(--fg)', overflowWrap: 'anywhere' }}>
                {sayLine}
              </div>
              {imageGenEnabled && typeof openArtStudio === 'function' && (
                <div>
                  <Btn
                    variant="ghost"
                    size="sm"
                    onClick={() => openArtStudio({
                      mode: 'scene',
                      style: 'scratch',
                      allowStyleChoice: true,
                      editableSubject: true,
                      allowVoice: true,
                      title: 'Зарисовать сцену',
                      subject: topic.trim() ? `${topic.trim()}. ${sayLine}` : sayLine,
                      artKey: 'scene:' + Date.now(),
                    })}
                  >
                    <Icon name="image" size={15} /> Нарисовать это
                  </Btn>
                </div>
              )}
            </div>
          )}
        </Section>
      ) : (
        <Section
          title="Что бы сказал Кабан"
          subtitle="Доступно на основном сайте в облаке (здесь нет сервера Gemini)."
          style={{ borderTop: 0, paddingTop: 10 }}
        />
      )}

      {imageGenEnabled && typeof openArtStudio === 'function' && (
        <Section
          title="Зарисовать момент"
          subtitle="Быстрый кадр в чат партии — текстом или голосом. Можно упоминать Воина, Жрицу, Колдунью или весь отряд."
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
              {recentScenes.map((sc) => {
                const styleLabel = sc.style === 'scratch' ? 'нацарапано Кабаном' : 'мрачный кадр';
                return (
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
                      artKey: sc.baseKey,
                    })}
                    aria-label={sc.subject ? `Открыть кадр (${styleLabel}): ${sc.subject}` : `Открыть сохранённый кадр (${styleLabel})`}
                  >
                    <img src={sc.url} alt="" className="art-thumb-img" />
                  </button>
                );
              })}
            </div>
          )}
        </Section>
      )}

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
