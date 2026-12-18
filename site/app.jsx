/* app.jsx — каркас листа Кабана («Тяжесть тишины»):
   компактная шапка, 6 вкладок, плашка «Серый подержит» над навигацией,
   состояние сеанса гадания (переживает смену вкладок без повторного броска),
   контроллер экспорта PDF для мастера и бросок 3d6. */

const TABS = [
  ['Серый', 'nav-grey', 'grey'],
  ['Бой', 'nav-fight', 'fight'],
  ['Лист', 'nav-sheet', 'sheet'],
  ['Скарб', 'nav-gear', 'gear'],
  ['Путь', 'nav-path', 'path'],
  ['Слово', 'nav-word', 'word'],
];

const App = () => {
  const char = window.CHAR;
  const [state, patch, reset, replace, storeHelpers] = window.useStore();
  const { patchChronicle, meta, clearStorageError } = storeHelpers;

  const [tab, setTab] = React.useState('grey');
  const [request, setRequest] = React.useState(null);
  const [highlightDomId, setHighlightDomId] = React.useState(null);
  const [expandCompletedSignal, setExpandCompletedSignal] = React.useState(0);

  // Состояние текущего сеанса гадания хранится в App, чтобы переход на другую вкладку
  // останавливал анимацию, но сохранял уже выбранный исход без повторного броска.
  const [omenSession, setOmenSession] = React.useState({
    status: 'idle',
    omen: null,
    line: '',
    question: '',
    aiPending: false,
    aiNotice: '',
    runId: 0,
    announcement: '',
  });
  const omenControllerRef = React.useRef({ inFlight: false, runId: 0, settledRunId: 0 });
  const [voiceOracleEnabled, setVoiceOracleEnabled] = React.useState(false);
  const [oraclePinRequired, setOraclePinRequired] = React.useState(false);
  const [imageGenEnabled, setImageGenEnabled] = React.useState(false);

  // Установка PWA (стандартный beforeinstallprompt + подсказка для iOS Safari)
  const [installPrompt, setInstallPrompt] = React.useState(null);
  const [isStandalone, setIsStandalone] = React.useState(() =>
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean(window.navigator && window.navigator.standalone)
  );
  const isIos = React.useMemo(() => {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    return /iPad|iPhone|iPod/i.test(ua) && !window.MSStream;
  }, []);

  React.useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const clearInstallPrompt = React.useCallback(() => {
    setInstallPrompt(null);
  }, []);

  // Модальная студия иллюстраций (Nano Banana 3)
  const [artRequest, setArtRequest] = React.useState(null);
  const [artVersion, setArtVersion] = React.useState(0);
  const openArtStudio = React.useCallback((req) => {
    if (!req) return;
    setArtRequest({ ...req, _id: Date.now() + Math.random() });
  }, []);
  const bumpArtVersion = React.useCallback(() => {
    setArtVersion((v) => v + 1);
  }, []);

  React.useEffect(() => {
    let alive = true;
    fetch('api/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data) return;
        if (data.voiceOracle) setVoiceOracleEnabled(true);
        if (data.imageGen) setImageGenEnabled(true);
        if (data.voiceOracle || data.imageGen) {
          setOraclePinRequired(Boolean(data.pinRequired));
        }
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // Контроллер экспорта PDF с синхронной защитой от двойного нажатия
  const [pdfBusy, setPdfBusy] = React.useState(false);
  const [pdfStatus, setPdfStatus] = React.useState(null);
  const pdfLockRef = React.useRef(false);

  const mainRef = React.useRef(null);
  const pendingScrollRef = React.useRef(null); // { domId, highlight }
  const highlightTimerRef = React.useRef(null);

  const roll = React.useCallback((label, target) => {
    setRequest({ label, target, _id: Date.now() });
  }, []);

  const rollAttack = React.useCallback((attack, onAttackDone) => {
    setRequest({ label: attack.name, target: attack.target, attack, onAttackDone, _id: Date.now() });
  }, []);

  const closeRoll = React.useCallback(() => {
    setRequest(null);
  }, []);

  const handleDrawAttack = React.useCallback((atk, result, dmgResult) => {
    if (!atk || !result) return;
    const outcomeText = result.outcome === 'crit'
      ? 'критическое попадание'
      : result.outcome === 'ok'
        ? 'попадание'
        : result.outcome === 'critfail'
          ? 'критический промах'
          : 'промах';
    const dmgText = dmgResult ? `, урон ${dmgResult.sum}` : '';
    const subject = `Кабан в бою: ${atk.name.toLowerCase()} — ${outcomeText}${dmgText}.`;
    openArtStudio({
      mode: 'scene',
      style: 'grim',
      allowStyleChoice: true,
      editableSubject: true,
      title: 'Зарисовать удар',
      subject,
      extra: atk.after || '',
      artKey: 'scene:atk-' + Date.now(),
    });
  }, [openArtStudio]);

  const greyAway = Boolean(state.thrown || (state.conds && state.conds.lost));
  const holderAssembled = !greyAway && state.holderAssembled !== false;
  const returnGrey = () => patch((s) => ({ thrown: false, holderAssembled: false, conds: { ...s.conds, lost: false } }));

  const chronicle = state.chronicle || window.StoreCore.emptyChronicle();
  const resolvedPin = React.useMemo(
    () => window.StoreCore.resolvePinTarget(chronicle.pin, char, chronicle),
    [chronicle, char]
  );

  const togglePin = React.useCallback((type, id) => {
    patchChronicle((ch) => {
      const same = ch.pin && ch.pin.type === type && ch.pin.id === id;
      return { ...ch, pin: same ? null : { type, id } };
    });
  }, [patchChronicle]);

  const clearPin = React.useCallback(() => {
    patchChronicle((ch) => ({ ...ch, pin: null }));
  }, [patchChronicle]);

  const scrollToDomIdNow = React.useCallback((domId, withHighlight) => {
    const attempt = (triesLeft) => {
      const targetEl = document.getElementById(domId);
      const scroller = mainRef.current;
      if (targetEl && scroller) {
        const reduced = typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Прокручиваем так, чтобы заголовок цели оказался между верхней шапкой и нижними панелями
        const scRect = scroller.getBoundingClientRect();
        const elRect = targetEl.getBoundingClientRect();
        const offsetTop = elRect.top - scRect.top + scroller.scrollTop;
        const desired = Math.max(0, offsetTop - 24);
        if (typeof scroller.scrollTo === 'function') {
          scroller.scrollTo({ top: desired, behavior: reduced ? 'auto' : 'smooth' });
        } else {
          scroller.scrollTop = desired;
        }

        if (withHighlight) {
          clearTimeout(highlightTimerRef.current);
          setHighlightDomId(domId);
          highlightTimerRef.current = setTimeout(() => setHighlightDomId(null), 1500);
        }
        return;
      }
      if (triesLeft > 0) {
        requestAnimationFrame(() => attempt(triesLeft - 1));
      }
    };
    requestAnimationFrame(() => attempt(8));
  }, []);

  React.useEffect(() => {
    if (pendingScrollRef.current) {
      const { domId, highlight } = pendingScrollRef.current;
      pendingScrollRef.current = null;
      scrollToDomIdNow(domId, highlight);
    } else if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [tab, expandCompletedSignal, scrollToDomIdNow]);

  React.useEffect(() => () => clearTimeout(highlightTimerRef.current), []);

  // Переход по плашке «Серый держит: ...» — строго навигация, без бросков и мутаций
  const jumpToPin = () => {
    if (!resolvedPin) return;
    const needExpandCompleted = resolvedPin.type === 'promise' && resolvedPin.status !== 'open';
    pendingScrollRef.current = { domId: resolvedPin.domId, highlight: true };
    if (needExpandCompleted) {
      setExpandCompletedSignal((n) => n + 1);
    }
    if (tab !== resolvedPin.tab) {
      setTab(resolvedPin.tab);
    } else {
      pendingScrollRef.current = null;
      scrollToDomIdNow(resolvedPin.domId, true);
    }
  };

  // Переход из виджета на «Слове» к полному списку обещаний на «Пути»
  const openPromisesOnPath = React.useCallback(() => {
    pendingScrollRef.current = { domId: 'section-promises', highlight: false };
    if (tab !== 'path') {
      setTab('path');
    } else {
      pendingScrollRef.current = null;
      scrollToDomIdNow('section-promises', false);
    }
  }, [tab, scrollToDomIdNow]);

  const handleExportPdf = React.useCallback(async () => {
    if (pdfLockRef.current) return;
    pdfLockRef.current = true;
    setPdfBusy(true);
    setPdfStatus(null);
    try {
      if (typeof window.exportKabanPdf !== 'function') {
        throw new Error('Модуль сборки PDF не загружен.');
      }
      const result = await window.exportKabanPdf({
        char,
        state,
        proposals: window.GM_PROPOSALS,
      });
      if (result && result.missingImages && result.missingImages.length > 0) {
        setPdfStatus({
          kind: 'ok',
          text: `Лист сохранён (${result.filename}) без части иллюстраций: текстовые данные полностью сохранены.`,
        });
      } else {
        setPdfStatus({
          kind: 'ok',
          text: `Готово: ${result.filename} (${result.pageCount} стр.).`,
        });
      }
    } catch (err) {
      setPdfStatus({
        kind: 'error',
        text: (err && err.message) ? 'Не удалось собрать PDF: ' + err.message : 'Не удалось собрать PDF. Попробуй снова.',
      });
    } finally {
      pdfLockRef.current = false;
      setPdfBusy(false);
    }
  }, [char, state]);

  const hpDanger = state.hp <= char.hpMax / 3;

  const Page = {
    grey: (
      <window.GreyPage
        roll={roll}
        state={state}
        patch={patch}
        omenSession={omenSession}
        setOmenSession={setOmenSession}
        omenControllerRef={omenControllerRef}
        voiceOracleEnabled={voiceOracleEnabled}
        oraclePinRequired={oraclePinRequired}
        imageGenEnabled={imageGenEnabled}
        openArtStudio={openArtStudio}
      />
    ),
    fight: (
      <window.FightPage
        char={char}
        state={state}
        patch={patch}
        roll={roll}
        rollAttack={rollAttack}
        pin={chronicle.pin}
        onTogglePin={togglePin}
        highlightDomId={highlightDomId}
      />
    ),
    sheet: (
      <window.SheetPage
        char={char}
        roll={roll}
        onExportPdf={handleExportPdf}
        pdfBusy={pdfBusy}
        pdfStatus={pdfStatus}
      />
    ),
    gear: (
      <window.GearPage
        char={char}
        state={state}
        patch={patch}
        reset={reset}
        replace={replace}
        meta={meta}
        clearStorageError={clearStorageError}
        onExportPdf={handleExportPdf}
        pdfBusy={pdfBusy}
        pdfStatus={pdfStatus}
        imageGenEnabled={imageGenEnabled}
        openArtStudio={openArtStudio}
        artVersion={artVersion}
        installPrompt={installPrompt}
        isStandalone={isStandalone}
        isIos={isIos}
        onClearInstallPrompt={clearInstallPrompt}
      />
    ),
    path: (
      <window.PathPage
        char={char}
        chronicle={chronicle}
        patchChronicle={patchChronicle}
        pin={chronicle.pin}
        onTogglePin={togglePin}
        highlightDomId={highlightDomId}
        forceExpandCompleted={expandCompletedSignal}
        onScrollToDomId={(id) => scrollToDomIdNow(id, true)}
        imageGenEnabled={imageGenEnabled}
        openArtStudio={openArtStudio}
        artVersion={artVersion}
      />
    ),
    word: (
      <window.WordPage
        state={state}
        char={char}
        chronicle={chronicle}
        onOpenPromises={openPromisesOnPath}
        voiceOracleEnabled={voiceOracleEnabled}
        oraclePinRequired={oraclePinRequired}
        imageGenEnabled={imageGenEnabled}
        openArtStudio={openArtStudio}
        artVersion={artVersion}
      />
    ),
  }[tab];

  return (
    <div className="app-stage">
      <div className="app-column">
        {/* Компактная шапка «Тяжесть тишины» */}
        <header className="app-header">
          <div className="app-brand">{char.name}</div>
          <div className="app-vitals">
            <div style={{ color: hpDanger ? 'var(--danger-hi)' : 'var(--fg)' }}>
              ОЖ {state.hp}/{char.hpMax}
            </div>
            <div style={{ color: 'var(--fg-muted)' }}>
              ОУ {state.fp}/{char.fpMax}
            </div>
          </div>
        </header>

        {/* Полоса тревоги, если Серый брошен или потерян */}
        {greyAway && (
          <div style={{
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px var(--pad-x)',
            background: 'var(--danger-bg)',
            borderBottom: '1px solid var(--danger-ring)',
          }}>
            <Icon name="alert" size={18} color="var(--danger-hi)" />
            <span style={{ flex: 1, fontSize: 14, color: 'var(--fg)', lineHeight: 1.35 }}>
              {state.thrown ? 'Серый улетел — подбери бога.' : 'Серый потерян. Кабан сам не свой.'}
            </span>
            <Btn variant="sec" size="sm" onClick={() => { returnGrey(); setTab('grey'); }}>
              Вернуть Серого
            </Btn>
          </div>
        )}

        {/* Прокручиваемое содержимое */}
        <main
          ref={mainRef}
          className={
            'app-main' +
            (tab === 'grey' ? ' tab-grey' : '') +
            (resolvedPin ? ' has-pin-bar' : '')
          }
        >
          {Page}
        </main>

        {/* Плашка «Серый подержит» непосредственно над нижней навигацией */}
        {resolvedPin && (
          <div className="pin-bar" role="region" aria-label="Закреплённое место: Серый подержит">
            <button
              type="button"
              className="pin-bar-jump"
              onClick={jumpToPin}
              title={'Перейти: ' + resolvedPin.title}
            >
              <Icon name="stone-pin" size={18} color="var(--fg)" />
              <span className="pin-bar-text">
                <span className="pin-bar-prefix">Серый держит: </span>
                {resolvedPin.title}
              </span>
            </button>
            <button
              type="button"
              className="pin-bar-clear"
              onClick={clearPin}
              aria-label="Убрать камень с закреплённой цели"
            >
              Убрать камень
            </button>
          </div>
        )}

        {/* Нижняя навигация — 6 вкладок в прежнем порядке */}
        <nav className="app-nav" aria-label="Разделы листа Кабана">
          {TABS.map(([name, icon, id]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                className={'nav-tab' + (active ? ' is-active' : '')}
                aria-current={active ? 'page' : undefined}
                onClick={() => setTab(id)}
              >
                <Icon name={icon} size={21} />
                <span className="nav-tab-label">{name}</span>
              </button>
            );
          })}
        </nav>

        <window.DiceRoller
          request={request}
          onClose={closeRoll}
          imageGenEnabled={imageGenEnabled}
          onDrawAttack={handleDrawAttack}
        />

        {window.ArtStudioModal && (
          <window.ArtStudioModal
            open={Boolean(artRequest)}
            request={artRequest}
            onClose={() => setArtRequest(null)}
            onSaved={bumpArtVersion}
            pinRequired={oraclePinRequired}
            holderAssembled={holderAssembled}
          />
        )}
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
