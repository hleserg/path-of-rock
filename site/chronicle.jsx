/* chronicle.jsx — три новые функции на вкладках «Путь» и «Слово»:
   1. «Житие Кабана» и блок «Чему научился Кабан»
   2. «Держу слово» и компактный виджет активного обещания на «Слове»
   3. Интеграция кнопок «Придавить камнем» («Серый подержит»). */

const PROMISE_STATUS_META = {
  open:   { label: 'Помню',    color: 'var(--fg)',        bg: 'var(--surface-hi)', border: 'var(--rule)' },
  kept:   { label: 'Сдержал',  color: 'var(--ok)',        bg: 'var(--ok-bg)',      border: 'var(--ok-ring)' },
  failed: { label: 'Не вышло', color: 'var(--danger-hi)', bg: 'var(--danger-bg)',  border: 'var(--danger-ring)' },
};

function shortSnippet(str, maxLen = 64) {
  const s = (str || '').trim().replace(/\s+/g, ' ');
  if (s.length <= maxLen) return s;
  return s.slice(0, maxLen - 1).trimEnd() + '…';
}

const ChronicleSection = ({
  chronicle,
  patchChronicle,
  pin,
  onTogglePin,
  highlightDomId,
  onCreatePromiseFromEntry,
  onScrollToDomId,
  imageGenEnabled = false,
  openArtStudio,
  artVersion = 0,
}) => {
  const entries = React.useMemo(
    () => [...(chronicle.entries || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    [chronicle.entries]
  );

  const lessons = React.useMemo(
    () => entries.filter((e) => e.isLesson && e.takeaway && e.takeaway.trim()),
    [entries]
  );

  const [expandedMap, setExpandedMap] = React.useState({});
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState(null);
  const [undoEntry, setUndoEntry] = React.useState(null);
  const [entryThumbs, setEntryThumbs] = React.useState({});

  React.useEffect(() => {
    let alive = true;
    const urls = [];
    if (!window.ArtStore || typeof window.ArtStore.listArtByPrefix !== 'function') {
      setEntryThumbs({});
      return;
    }
    window.ArtStore.listArtByPrefix('entry:', 200).then((records) => {
      if (!alive) return;
      const groups = window.ArtStore.groupArtVariants(records || []);
      const map = {};
      groups.forEach((g) => {
        const ordered = [];
        ['scratch', 'grim', '_single'].forEach((st) => {
          const rec = g.variants[st];
          if (!rec || !rec.blob) return;
          const u = URL.createObjectURL(rec.blob);
          urls.push(u);
          const styleId = st === 'grim' ? 'grim' : 'scratch';
          ordered.push({
            key: rec.key,
            style: styleId,
            label: styleId === 'grim' ? 'Мрачный кадр' : 'Нацарапано',
            url: u,
          });
        });
        if (ordered.length > 0) {
          const latestStyle = (g.latest && window.ArtStore.getArtVariantStyle(g.latest) === 'grim') ? 'grim' : 'scratch';
          map[g.baseKey] = { thumbs: ordered, latestStyle };
        }
      });
      setEntryThumbs(map);
    }).catch(() => {
      if (alive) setEntryThumbs({});
    });
    return () => {
      alive = false;
      urls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) {} });
    };
  }, [artVersion, entries.length]);

  // Поля формы
  const [fact, setFact] = React.useState('');
  const [session, setSession] = React.useState('');
  const [interpretation, setInterpretation] = React.useState('');
  const [takeaway, setTakeaway] = React.useState('');
  const [formErr, setFormErr] = React.useState('');

  const addBtnRef = React.useRef(null);
  const returnFocusRef = React.useRef(null);

  const openCreate = () => {
    returnFocusRef.current = addBtnRef.current;
    setEditingId(null);
    setFact('');
    setSession('');
    setInterpretation('');
    setTakeaway('');
    setFormErr('');
    setModalOpen(true);
  };

  const openEdit = (entry, triggerEl) => {
    returnFocusRef.current = triggerEl || null;
    setEditingId(entry.id);
    setFact(entry.fact || '');
    setSession(entry.session || '');
    setInterpretation(entry.interpretation || '');
    setTakeaway(entry.takeaway || '');
    setFormErr('');
    setModalOpen(true);
  };

  const closeModal = React.useCallback(() => {
    setModalOpen(false);
  }, []);

  const saveEntry = (e) => {
    e.preventDefault();
    const cleanFact = fact.trim();
    if (!cleanFact) {
      setFormErr('Заполни хотя бы строку «Как было».');
      return;
    }
    const cleanSession = session.trim();
    const cleanInterp = interpretation.trim();
    const cleanTakeaway = takeaway.trim();
    const now = Date.now();

    if (editingId) {
      patchChronicle((ch) => ({
        ...ch,
        entries: ch.entries.map((item) => {
          if (item.id !== editingId) return item;
          return {
            ...item,
            fact: cleanFact,
            session: cleanSession,
            interpretation: cleanInterp,
            takeaway: cleanTakeaway,
            isLesson: Boolean(item.isLesson) && Boolean(cleanTakeaway),
            updatedAt: now,
          };
        }),
      }));
    } else {
      const newEntry = {
        id: window.StoreCore.createId('entry'),
        fact: cleanFact,
        session: cleanSession,
        interpretation: cleanInterp,
        takeaway: cleanTakeaway,
        isLesson: false, // Урок никогда не создаётся автоматически — только по ручному выбору игрока
        createdAt: now,
        updatedAt: now,
      };
      patchChronicle((ch) => ({
        ...ch,
        entries: [newEntry, ...ch.entries],
      }));
    }
    setModalOpen(false);
  };

  const toggleLesson = (entryId) => {
    patchChronicle((ch) => ({
      ...ch,
      entries: ch.entries.map((item) => {
        if (item.id !== entryId) return item;
        if (!item.takeaway || !item.takeaway.trim()) return item;
        return { ...item, isLesson: !item.isLesson, updatedAt: Date.now() };
      }),
    }));
  };

  const deleteEntry = (entry) => {
    const linkedPromiseIds = (chronicle.promises || [])
      .filter((p) => p.sourceEntryId === entry.id)
      .map((p) => p.id);
    const wasPinned = Boolean(pin && pin.type === 'entry' && pin.id === entry.id);

    patchChronicle((ch) => ({
      ...ch,
      entries: ch.entries.filter((item) => item.id !== entry.id),
      promises: ch.promises.map((p) =>
        p.sourceEntryId === entry.id ? { ...p, sourceEntryId: null, updatedAt: Date.now() } : p
      ),
      pin: ch.pin && ch.pin.type === 'entry' && ch.pin.id === entry.id ? null : ch.pin,
    }));
    setConfirmDeleteId(null);
    setUndoEntry({ entry, linkedPromiseIds, wasPinned });
  };

  const restoreEntry = () => {
    if (!undoEntry) return;
    const { entry, linkedPromiseIds, wasPinned } = undoEntry;
    const linkedSet = new Set(linkedPromiseIds);
    patchChronicle((ch) => ({
      ...ch,
      entries: [entry, ...ch.entries.filter((e) => e.id !== entry.id)],
      promises: ch.promises.map((p) =>
        linkedSet.has(p.id) && !p.sourceEntryId ? { ...p, sourceEntryId: entry.id } : p
      ),
      pin: wasPinned && !ch.pin ? { type: 'entry', id: entry.id } : ch.pin,
    }));
    setUndoEntry(null);
  };

  const toggleExpand = (id) => {
    setExpandedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <Section
      id="section-chronicle"
      title="Житие Кабана"
      subtitle="Реальные случаи из игры и то, как Кабан их понял."
      right={
        <Btn variant="prim" size="sm" onClick={openCreate} btnRef={addBtnRef}>
          <Icon name="plus" size={16} /> Записать случай
        </Btn>
      }
    >
      {undoEntry && (
        <div role="status" style={undoBannerStyle}>
          <span style={{ flex: 1, fontSize: 14, color: 'var(--fg)' }}>
            Запись удалена.
          </span>
          <Btn variant="sec" size="sm" onClick={restoreEntry}>
            <Icon name="undo" size={15} /> Вернуть
          </Btn>
          <button
            type="button"
            onClick={() => setUndoEntry(null)}
            aria-label="Скрыть уведомление"
            style={iconGhostBtn}
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      )}

      {/* Блок «Чему научился Кабан» — только выводы, отмеченные игроком вручную */}
      {lessons.length > 0 && (
        <div style={{
          marginBottom: 18,
          padding: '14px 14px 12px',
          borderRadius: 'var(--r-2)',
          background: 'var(--surface)',
          border: '1px solid var(--rule)',
        }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--fg)' }}>
              Чему научился Кабан
            </h3>
            <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>мысли, не догмы</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {lessons.map((e, idx) => (
              <div
                key={e.id}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingTop: idx === 0 ? 0 : 8,
                  borderTop: idx === 0 ? 0 : '1px solid var(--hairline)',
                }}
              >
                <span style={{ fontSize: 15, color: 'var(--fg)', lineHeight: 1.45, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {e.takeaway}
                </span>
                <button
                  type="button"
                  onClick={() => onScrollToDomId('pin-entry-' + e.id)}
                  style={inlineLinkBtn}
                >
                  К случаю
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div style={emptyBoxStyle}>
          <div style={{ fontSize: 15, color: 'var(--fg)', marginBottom: 4 }}>
            Пока ни одного случая не записано.
          </div>
          <div style={{ fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
            Хватит одной строки в «Как было». Толкование и вывод можно дописать позже.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {entries.map((entry) => {
            const domId = 'pin-entry-' + entry.id;
            const isPinned = Boolean(pin && pin.type === 'entry' && pin.id === entry.id);
            const isHighlighted = highlightDomId === domId;
            const isExpanded = Boolean(expandedMap[entry.id]);
            const hasInterp = Boolean(entry.interpretation && entry.interpretation.trim());
            const hasTakeaway = Boolean(entry.takeaway && entry.takeaway.trim());
            const artInfo = entryThumbs['entry:' + entry.id] || { thumbs: [], latestStyle: 'scratch' };
            const thumbs = artInfo.thumbs;
            const openEntryArt = (chosenStyle, preferExisting) => {
              if (typeof openArtStudio !== 'function') return;
              openArtStudio({
                mode: 'chronicle',
                style: chosenStyle || artInfo.latestStyle || 'scratch',
                preferExistingStyle: Boolean(preferExisting),
                allowStyleChoice: true,
                title: 'Нарисовать сцену',
                subject: entry.fact,
                extra: [entry.interpretation, entry.takeaway].filter(Boolean).join(' · '),
                artKey: 'entry:' + entry.id,
              });
            };

            return (
              <article
                key={entry.id}
                id={domId}
                className={
                  'pin-target' +
                  (isPinned ? ' is-pinned' : '') +
                  (isHighlighted ? ' is-highlighted' : '')
                }
                style={cardBoxStyle}
              >
                {/* Заголовок карточки: Как было + сессия + кнопка «Придавить камнем» */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, minWidth: 0 }}>
                    <span style={microLabelStyle}>Как было</span>
                    {entry.session && (
                      <span style={metaBadgeStyle}>{entry.session}</span>
                    )}
                  </div>
                  <PinButton
                    compact
                    pinned={isPinned}
                    targetLabel={shortSnippet(entry.fact, 42)}
                    onToggle={() => onTogglePin('entry', entry.id)}
                  />
                </div>

                {/* Короткий факт виден сразу */}
                <p style={{ margin: 0, fontSize: 16, color: 'var(--fg)', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {entry.fact}
                </p>

                {thumbs.length === 1 && (
                  <button
                    type="button"
                    className="art-thumb-btn"
                    onClick={() => openEntryArt(thumbs[0].style, false)}
                    aria-label={'Открыть иллюстрацию: ' + thumbs[0].label}
                    style={{ marginTop: 10 }}
                  >
                    <img src={thumbs[0].url} alt="" className="art-thumb-img" />
                  </button>
                )}
                {thumbs.length >= 2 && (
                  <div className="art-thumb-pair">
                    {thumbs.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        className="art-thumb-btn"
                        onClick={() => openEntryArt(t.style, false)}
                        aria-label={'Открыть иллюстрацию: ' + t.label}
                      >
                        <img src={t.url} alt="" className="art-thumb-img" />
                        <span className="art-thumb-tag">{t.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Раскрываемое толкование «Как понял Кабан» */}
                {hasInterp && (
                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--hairline)' }}>
                    <button
                      type="button"
                      onClick={() => toggleExpand(entry.id)}
                      aria-expanded={isExpanded}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '4px 0',
                        border: 0,
                        background: 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ fontSize: 14, fontWeight: 500, color: 'var(--fg-muted)' }}>
                        Как понял Кабан
                      </span>
                      <span style={{
                        display: 'inline-flex',
                        color: 'var(--fg-muted)',
                        transform: isExpanded ? 'rotate(180deg)' : 'none',
                        transition: 'transform 140ms ease',
                      }}>
                        <Icon name="chevron-down" size={16} />
                      </span>
                    </button>
                    {isExpanded && (
                      <p style={{ margin: '6px 0 0', fontSize: 15, color: 'var(--fg)', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        {entry.interpretation}
                      </p>
                    )}
                  </div>
                )}

                {/* Короткий вывод и ручная отметка «Запомнить как урок» */}
                {hasTakeaway && (
                  <div style={{
                    marginTop: 12,
                    padding: '10px 12px',
                    borderRadius: 'var(--r-1)',
                    background: 'var(--bg)',
                    border: '1px solid var(--hairline)',
                  }}>
                    <div style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--fg-muted)', marginBottom: 4 }}>
                      Короткий вывод
                    </div>
                    <div style={{ fontSize: 15, color: 'var(--fg)', lineHeight: 1.45, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {entry.takeaway}
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        onClick={() => toggleLesson(entry.id)}
                        aria-pressed={Boolean(entry.isLesson)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          minHeight: 34,
                          padding: '5px 10px',
                          borderRadius: 'var(--r-1)',
                          border: entry.isLesson ? '1px solid var(--ok-ring)' : '1px solid var(--rule)',
                          background: entry.isLesson ? 'var(--ok-bg)' : 'transparent',
                          color: entry.isLesson ? 'var(--ok)' : 'var(--fg-muted)',
                          fontSize: 13,
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
                      >
                        <Icon name={entry.isLesson ? 'check' : 'bookmark'} size={15} />
                        <span>{entry.isLesson ? 'В уроках Кабана' : 'Запомнить как урок'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Действия карточки */}
                {confirmDeleteId === entry.id ? (
                  <div style={confirmRowStyle}>
                    <span style={{ flex: 1, fontSize: 14, color: 'var(--fg-muted)' }}>Удалить эту запись?</span>
                    <Btn variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>Отмена</Btn>
                    <Btn variant="danger" size="sm" onClick={() => deleteEntry(entry)}>Удалить</Btn>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--hairline)' }}>
                    <button
                      type="button"
                      onClick={(e) => onCreatePromiseFromEntry(entry, e.currentTarget)}
                      style={cardActionBtn}
                    >
                      <Icon name="plus" size={14} /> Дать слово
                    </button>
                    {imageGenEnabled && typeof openArtStudio === 'function' && (
                      <button
                        type="button"
                        onClick={() => openEntryArt(artInfo.latestStyle, true)}
                        style={cardActionBtn}
                      >
                        <Icon name="image" size={14} /> {thumbs.length >= 2 ? 'Картинки (' + thumbs.length + ')' : (thumbs.length === 1 ? 'Картинка' : 'Нарисовать')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => openEdit(entry, e.currentTarget)}
                      style={cardActionBtn}
                    >
                      <Icon name="edit" size={14} /> Изменить
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      style={{ ...cardActionBtn, color: 'var(--danger-hi)', borderColor: 'var(--danger-ring)', marginLeft: 'auto' }}
                    >
                      <Icon name="trash" size={14} /> Удалить
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Модальная форма добавления / редактирования записи жития */}
      <Modal
        open={modalOpen}
        title={editingId ? 'Изменить запись жития' : 'Записать случай'}
        onClose={closeModal}
        returnFocusRef={returnFocusRef}
      >
        <form onSubmit={saveEntry} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label style={fieldLabelStyle}>
            <span>Как было <span style={{ color: 'var(--danger-hi)' }}>*</span></span>
            <textarea
              className="ui-textarea"
              rows={3}
              value={fact}
              onChange={(e) => { setFact(e.target.value); if (formErr) setFormErr(''); }}
              placeholder="Например: Противник воздействовал на спутницу. Кабан ударил её Серым."
            />
          </label>

          <label style={fieldLabelStyle}>
            <span>Сессия <span style={{ color: 'var(--fg-faint)', fontWeight: 400 }}>(необязательно)</span></span>
            <input
              type="text"
              className="ui-input"
              value={session}
              onChange={(e) => setSession(e.target.value)}
              placeholder="Например: Сессия 4"
            />
          </label>

          <label style={fieldLabelStyle}>
            <span>Как понял Кабан <span style={{ color: 'var(--fg-faint)', fontWeight: 400 }}>(необязательно)</span></span>
            <textarea
              className="ui-textarea"
              rows={2}
              value={interpretation}
              onChange={(e) => setInterpretation(e.target.value)}
              placeholder="Например: Чужая воля пришла без спроса. Серый тоже."
            />
          </label>

          <label style={fieldLabelStyle}>
            <span>Короткий вывод <span style={{ color: 'var(--fg-faint)', fontWeight: 400 }}>(необязательно)</span></span>
            <input
              type="text"
              className="ui-input"
              value={takeaway}
              onChange={(e) => setTakeaway(e.target.value)}
              placeholder="Например: Своих не отдаём. Даже если они временно сами против."
            />
          </label>

          {formErr && (
            <div role="alert" style={{ fontSize: 14, color: 'var(--danger-hi)' }}>{formErr}</div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
            <Btn variant="ghost" onClick={closeModal}>Отмена</Btn>
            <Btn variant="prim" type="submit">Сохранить</Btn>
          </div>
        </form>
      </Modal>
    </Section>
  );
};

const PromisesSection = ({
  chronicle,
  patchChronicle,
  pin,
  onTogglePin,
  highlightDomId,
  draftFromEntry,
  onClearDraftFromEntry,
  forceExpandCompleted,
  onScrollToDomId,
}) => {
  const promises = chronicle.promises || [];
  const entriesById = React.useMemo(() => {
    const map = {};
    (chronicle.entries || []).forEach((e) => { map[e.id] = e; });
    return map;
  }, [chronicle.entries]);

  const openPromises = React.useMemo(
    () => promises.filter((p) => p.status === 'open').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)),
    [promises]
  );
  const completedPromises = React.useMemo(
    () => promises.filter((p) => p.status !== 'open').sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)),
    [promises]
  );

  const [showCompleted, setShowCompleted] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = React.useState(null);
  const [undoPromise, setUndoPromise] = React.useState(null);

  const [text, setText] = React.useState('');
  const [to, setTo] = React.useState('');
  const [outcomeNote, setOutcomeNote] = React.useState('');
  const [sourceEntryId, setSourceEntryId] = React.useState(null);
  const [formErr, setFormErr] = React.useState('');

  const addBtnRef = React.useRef(null);
  const returnFocusRef = React.useRef(null);

  // Автораскрытие завершённых при переходе по закладке на завершённое обещание
  React.useEffect(() => {
    if (forceExpandCompleted) setShowCompleted(true);
  }, [forceExpandCompleted]);

  // Открытие пустой формы обещания из записи жития (текст за игрока не придумывается)
  React.useEffect(() => {
    if (!draftFromEntry) return;
    returnFocusRef.current = draftFromEntry.triggerEl || null;
    setEditingId(null);
    setText('');
    setTo('');
    setOutcomeNote('');
    setSourceEntryId(draftFromEntry.entry.id);
    setFormErr('');
    setModalOpen(true);
  }, [draftFromEntry]);

  const openCreate = () => {
    returnFocusRef.current = addBtnRef.current;
    setEditingId(null);
    setText('');
    setTo('');
    setOutcomeNote('');
    setSourceEntryId(null);
    setFormErr('');
    setModalOpen(true);
  };

  const openEdit = (pr, triggerEl) => {
    returnFocusRef.current = triggerEl || null;
    setEditingId(pr.id);
    setText(pr.text || '');
    setTo(pr.to || '');
    setOutcomeNote(pr.outcomeNote || '');
    setSourceEntryId(pr.sourceEntryId || null);
    setFormErr('');
    setModalOpen(true);
  };

  const closeModal = React.useCallback(() => {
    setModalOpen(false);
    if (onClearDraftFromEntry) onClearDraftFromEntry();
  }, [onClearDraftFromEntry]);

  const savePromise = (e) => {
    e.preventDefault();
    const cleanText = text.trim();
    if (!cleanText) {
      setFormErr('Напиши, что именно Кабан обещал.');
      return;
    }
    const cleanTo = to.trim();
    const cleanNote = outcomeNote.trim();
    const now = Date.now();

    if (editingId) {
      patchChronicle((ch) => ({
        ...ch,
        promises: ch.promises.map((p) =>
          p.id === editingId
            ? { ...p, text: cleanText, to: cleanTo, outcomeNote: cleanNote, sourceEntryId: sourceEntryId || null, updatedAt: now }
            : p
        ),
      }));
    } else {
      const nextPr = {
        id: window.StoreCore.createId('promise'),
        text: cleanText,
        to: cleanTo,
        status: 'open',
        outcomeNote: cleanNote,
        sourceEntryId: sourceEntryId || null,
        createdAt: now,
        updatedAt: now,
      };
      patchChronicle((ch) => ({
        ...ch,
        promises: [...ch.promises, nextPr],
      }));
    }
    closeModal();
  };

  const setStatus = (promiseId, nextStatus) => {
    patchChronicle((ch) => ({
      ...ch,
      promises: ch.promises.map((p) =>
        p.id === promiseId ? { ...p, status: nextStatus, updatedAt: Date.now() } : p
      ),
    }));
  };

  const deletePromise = (pr) => {
    const wasPinned = Boolean(pin && pin.type === 'promise' && pin.id === pr.id);
    patchChronicle((ch) => ({
      ...ch,
      promises: ch.promises.filter((p) => p.id !== pr.id),
      pin: ch.pin && ch.pin.type === 'promise' && ch.pin.id === pr.id ? null : ch.pin,
    }));
    setConfirmDeleteId(null);
    setUndoPromise({ promise: pr, wasPinned });
  };

  const restorePromise = () => {
    if (!undoPromise) return;
    const { promise, wasPinned } = undoPromise;
    patchChronicle((ch) => ({
      ...ch,
      promises: [...ch.promises.filter((p) => p.id !== promise.id), promise],
      pin: wasPinned && !ch.pin ? { type: 'promise', id: promise.id } : ch.pin,
    }));
    setUndoPromise(null);
  };

  const renderPromiseCard = (pr) => {
    const domId = 'pin-promise-' + pr.id;
    const isPinned = Boolean(pin && pin.type === 'promise' && pin.id === pr.id);
    const isHighlighted = highlightDomId === domId;
    const st = PROMISE_STATUS_META[pr.status] || PROMISE_STATUS_META.open;
    const linkedEntry = pr.sourceEntryId ? entriesById[pr.sourceEntryId] : null;

    return (
      <article
        key={pr.id}
        id={domId}
        className={
          'pin-target' +
          (isPinned ? ' is-pinned' : '') +
          (isHighlighted ? ' is-highlighted' : '')
        }
        style={cardBoxStyle}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, minWidth: 0 }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '2px 8px',
              borderRadius: 'var(--r-1)',
              fontSize: 12,
              fontWeight: 600,
              color: st.color,
              background: st.bg,
              border: '1px solid ' + st.border,
            }}>
              {st.label}
            </span>
            {pr.to && (
              <span style={{ fontSize: 14, color: 'var(--fg-muted)' }}>
                Кому: <strong style={{ color: 'var(--fg)', fontWeight: 500 }}>{pr.to}</strong>
              </span>
            )}
          </div>
          <PinButton
            compact
            pinned={isPinned}
            targetLabel={shortSnippet(pr.to ? pr.to + ': ' + pr.text : pr.text, 42)}
            onToggle={() => onTogglePin('promise', pr.id)}
          />
        </div>

        <p style={{ margin: 0, fontSize: 16, color: 'var(--fg)', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {pr.text}
        </p>

        {pr.outcomeNote && (
          <div style={{ marginTop: 8, fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.45, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            Итог: {pr.outcomeNote}
          </div>
        )}

        {linkedEntry && (
          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              onClick={() => onScrollToDomId('pin-entry-' + linkedEntry.id)}
              style={inlineLinkBtn}
            >
              Из жития: {shortSnippet(linkedEntry.fact, 46)}
            </button>
          </div>
        )}

        {/* Переключатель состояний: можно перевести и вернуть обратно */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {(['open', 'kept', 'failed']).map((key) => {
            const active = pr.status === key;
            const meta = PROMISE_STATUS_META[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(pr.id, key)}
                style={{
                  minHeight: 34,
                  padding: '5px 10px',
                  borderRadius: 'var(--r-1)',
                  border: active ? '1px solid ' + meta.border : '1px solid var(--rule)',
                  background: active ? meta.bg : 'transparent',
                  color: active ? meta.color : 'var(--fg-muted)',
                  fontSize: 13,
                  fontWeight: active ? 600 : 400,
                  cursor: 'pointer',
                }}
              >
                {meta.label}
              </button>
            );
          })}
        </div>

        {confirmDeleteId === pr.id ? (
          <div style={confirmRowStyle}>
            <span style={{ flex: 1, fontSize: 14, color: 'var(--fg-muted)' }}>Удалить обещание?</span>
            <Btn variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>Отмена</Btn>
            <Btn variant="danger" size="sm" onClick={() => deletePromise(pr)}>Удалить</Btn>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8, marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--hairline)' }}>
            <button
              type="button"
              onClick={(e) => openEdit(pr, e.currentTarget)}
              style={cardActionBtn}
            >
              <Icon name="edit" size={14} /> Изменить
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(pr.id)}
              style={{ ...cardActionBtn, color: 'var(--danger-hi)', borderColor: 'var(--danger-ring)', marginLeft: 'auto' }}
            >
              <Icon name="trash" size={14} /> Удалить
            </button>
          </div>
        )}
      </article>
    );
  };

  const linkedPreview = sourceEntryId ? entriesById[sourceEntryId] : null;

  return (
    <Section
      id="section-promises"
      title="Держу слово"
      subtitle="Это я обещал. Серый не обещал."
      right={
        <Btn variant="sec" size="sm" onClick={openCreate} btnRef={addBtnRef}>
          <Icon name="plus" size={16} /> Дать слово
        </Btn>
      }
    >
      {undoPromise && (
        <div role="status" style={undoBannerStyle}>
          <span style={{ flex: 1, fontSize: 14, color: 'var(--fg)' }}>Обещание удалено.</span>
          <Btn variant="sec" size="sm" onClick={restorePromise}>
            <Icon name="undo" size={15} /> Вернуть
          </Btn>
          <button
            type="button"
            onClick={() => setUndoPromise(null)}
            aria-label="Скрыть уведомление"
            style={iconGhostBtn}
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      )}

      {openPromises.length === 0 && completedPromises.length === 0 ? (
        <div style={emptyBoxStyle}>
          <div style={{ fontSize: 15, color: 'var(--fg)', marginBottom: 4 }}>
            Обещаний пока нет.
          </div>
          <div style={{ fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
            Личная память Кабана о том, что он пообещал спутникам.
          </div>
        </div>
      ) : (
        <React.Fragment>
          {openPromises.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {openPromises.map(renderPromiseCard)}
            </div>
          ) : (
            <p style={{ margin: '0 0 12px', fontSize: 14, color: 'var(--fg-muted)' }}>
              Активных обещаний нет.
            </p>
          )}

          {completedPromises.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setShowCompleted((v) => !v)}
                aria-expanded={showCompleted}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  minHeight: 42,
                  padding: '8px 12px',
                  borderRadius: 'var(--r-2)',
                  border: '1px solid var(--rule)',
                  background: 'var(--surface)',
                  color: 'var(--fg-muted)',
                  fontSize: 14,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <span>Завершённые обещания ({completedPromises.length})</span>
                <span style={{ display: 'inline-flex', transform: showCompleted ? 'rotate(180deg)' : 'none', transition: 'transform 140ms ease' }}>
                  <Icon name="chevron-down" size={16} />
                </span>
              </button>
              {showCompleted && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 12 }}>
                  {completedPromises.map(renderPromiseCard)}
                </div>
              )}
            </div>
          )}
        </React.Fragment>
      )}

      {/* Модальная форма обещания */}
      <Modal
        open={modalOpen}
        title={editingId ? 'Изменить обещание' : 'Дать слово'}
        onClose={closeModal}
        returnFocusRef={returnFocusRef}
      >
        <form onSubmit={savePromise} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {linkedPreview && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '9px 11px',
              borderRadius: 'var(--r-1)',
              background: 'var(--bg)',
              border: '1px solid var(--hairline)',
              fontSize: 13.5,
              color: 'var(--fg-muted)',
            }}>
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Связь со случаем: {shortSnippet(linkedPreview.fact, 44)}
              </span>
              <button
                type="button"
                onClick={() => setSourceEntryId(null)}
                style={{ border: 0, background: 'transparent', color: 'var(--fg-muted)', cursor: 'pointer', fontSize: 13, textDecoration: 'underline', flex: 'none' }}
              >
                Убрать
              </button>
            </div>
          )}

          <label style={fieldLabelStyle}>
            <span>Обещание <span style={{ color: 'var(--danger-hi)' }}>*</span></span>
            <textarea
              className="ui-textarea"
              rows={3}
              value={text}
              onChange={(e) => { setText(e.target.value); if (formErr) setFormErr(''); }}
              placeholder="Например: В следующий раз сначала позову по имени"
            />
          </label>

          <label style={fieldLabelStyle}>
            <span>Кому <span style={{ color: 'var(--fg-faint)', fontWeight: 400 }}>(необязательно)</span></span>
            <input
              type="text"
              className="ui-input"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="Например: Спутнице"
            />
          </label>

          <label style={fieldLabelStyle}>
            <span>Заметка об исходе <span style={{ color: 'var(--fg-faint)', fontWeight: 400 }}>(необязательно)</span></span>
            <input
              type="text"
              className="ui-input"
              value={outcomeNote}
              onChange={(e) => setOutcomeNote(e.target.value)}
              placeholder="Коротко, чем закончилось"
            />
          </label>

          {formErr && (
            <div role="alert" style={{ fontSize: 14, color: 'var(--danger-hi)' }}>{formErr}</div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
            <Btn variant="ghost" onClick={closeModal}>Отмена</Btn>
            <Btn variant="prim" type="submit">Сохранить</Btn>
          </div>
        </form>
      </Modal>
    </Section>
  );
};

// Компактный виджет на вкладке «Слово»: самое раннее по времени создания обещание со статусом «Помню»
const ActivePromiseWidget = ({ chronicle, onOpenPromises }) => {
  const earliestOpen = React.useMemo(() => {
    const open = (chronicle && chronicle.promises ? chronicle.promises : [])
      .filter((p) => p.status === 'open')
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    return open[0] || null;
  }, [chronicle]);

  if (!earliestOpen) return null;

  return (
    <div style={{
      marginBottom: 20,
      padding: '14px 16px',
      borderRadius: 'var(--r-2)',
      background: 'var(--surface)',
      border: '1px solid var(--rule)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 6 }}>
        <span style={microLabelStyle}>
          Держу слово{earliestOpen.to ? ' · ' + earliestOpen.to : ''}
        </span>
        <button
          type="button"
          onClick={onOpenPromises}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            border: 0,
            background: 'transparent',
            color: 'var(--fg-muted)',
            fontSize: 13,
            fontWeight: 500,
            cursor: 'pointer',
            padding: '2px 0',
          }}
        >
          <span>Все обещания</span>
          <Icon name="arrow-right" size={14} />
        </button>
      </div>
      <p style={{ margin: 0, fontSize: 16, color: 'var(--fg)', lineHeight: 1.45, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {earliestOpen.text}
      </p>
      <div style={{ marginTop: 6, fontSize: 13, color: 'var(--fg-muted)' }}>
        Это я обещал. Серый не обещал.
      </div>
    </div>
  );
};

const cardBoxStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--rule)',
  borderRadius: 'var(--r-2)',
  padding: '14px 14px 12px',
};

const emptyBoxStyle = {
  padding: '16px',
  borderRadius: 'var(--r-2)',
  border: '1px dashed var(--rule)',
  background: 'var(--surface-soft)',
};

const microLabelStyle = {
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--fg-muted)',
};

const metaBadgeStyle = {
  fontSize: 12,
  color: 'var(--fg-muted)',
  background: 'var(--bg)',
  border: '1px solid var(--hairline)',
  borderRadius: 'var(--r-1)',
  padding: '2px 7px',
};

const cardActionBtn = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  minHeight: 34,
  padding: '5px 9px',
  borderRadius: 'var(--r-1)',
  border: '1px solid var(--rule)',
  background: 'transparent',
  color: 'var(--fg-muted)',
  fontSize: 13,
  cursor: 'pointer',
};

const inlineLinkBtn = {
  border: 0,
  background: 'transparent',
  padding: '2px 0',
  color: 'var(--fg-muted)',
  fontSize: 13,
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
  cursor: 'pointer',
  flex: 'none',
  textAlign: 'left',
};

const confirmRowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginTop: 12,
  paddingTop: 10,
  borderTop: '1px solid var(--hairline)',
};

const undoBannerStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginBottom: 14,
  padding: '10px 12px',
  borderRadius: 'var(--r-2)',
  background: 'var(--surface-hi)',
  border: '1px solid var(--rule)',
};

const iconGhostBtn = {
  width: 32,
  height: 32,
  border: 0,
  background: 'transparent',
  color: 'var(--fg-muted)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  borderRadius: 'var(--r-1)',
};

const fieldLabelStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 14,
  fontWeight: 500,
  color: 'var(--fg)',
};

Object.assign(window, { ChronicleSection, PromisesSection, ActivePromiseWidget });
