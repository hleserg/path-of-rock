/* grey.jsx — вкладка «Серый»: гадание на камне («Тяжесть тишины»),
   согласованные ракурсы Серого, однопоточная машина состояний анимации,
   быстрые проверки Воли/Бесстрашия и бросок 3d6. */

const STONE_IMAGES = {
  idle: 'assets/stone-flat.png',
  flat: 'assets/stone-flat.png',
  edge: 'assets/stone-edge.png',
  mute: 'assets/stone-mute.png',
  roll: 'assets/stone-roll.png',
};

const OMEN_TONE = {
  ok:   { color: 'var(--ok)',        dot: '#89A682' },
  warn: { color: 'var(--warn)',      dot: '#C79F65' },
  mute: { color: 'var(--fg-muted)',  dot: '#ADB5B4' },
  fail: { color: 'var(--danger-hi)', dot: '#CE7B6B' },
};

function prefersReducedMotionNow() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const GreyPage = ({ roll, state, patch, omenSession, setOmenSession, omenControllerRef }) => {
  const omens = window.STONE_OMENS;
  const [target, setTarget] = React.useState('');
  const [stagePhase, setStagePhase] = React.useState(() =>
    omenSession.status === 'result' ? 'result' : 'idle'
  ); // idle | picking | falling | settling | result
  const [displayPose, setDisplayPose] = React.useState(() =>
    omenSession.omen ? omenSession.omen.id : 'idle'
  );
  const [brokenImgs, setBrokenImgs] = React.useState({});

  const stoneRef = React.useRef(null);
  const shadowRef = React.useRef(null);
  const rafRef = React.useRef(null);
  const watchdogRef = React.useRef(null);
  const activeRunRef = React.useRef(null); // { runId, omen, line }

  const away = Boolean(state.thrown || (state.conds && state.conds.lost));

  // Предзагрузка ракурсов для мгновенной смены в полёте (без блокировки интерфейса)
  React.useEffect(() => {
    const urls = ['assets/ground-bg.png', ...Object.values(STONE_IMAGES)];
    const unique = Array.from(new Set(urls));
    unique.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const resetVisuals = React.useCallback((poseId) => {
    const el = stoneRef.current;
    const sh = shadowRef.current;
    if (el) {
      if (poseId === 'roll') {
        el.style.transform = 'translateX(128px) translateY(8px) rotate(32deg)';
        el.style.opacity = '0.28';
        el.style.filter = 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.45))';
      } else {
        el.style.transform = 'translate3d(0, 0, 0) rotate(0deg)';
        el.style.opacity = '1';
        el.style.filter = 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.55))';
      }
    }
    if (sh) {
      if (poseId === 'roll') {
        sh.style.transform = 'translateX(calc(-50% + 112px)) scaleX(0.55)';
        sh.style.opacity = '0.25';
      } else if (poseId === 'edge') {
        sh.style.transform = 'translateX(-50%) scaleX(0.82)';
        sh.style.opacity = '0.86';
      } else {
        sh.style.transform = 'translateX(-50%) scaleX(1)';
        sh.style.opacity = '0.88';
      }
    }
  }, []);

  // Идемпотентное завершение конкретного запуска (устаревшие callbacks игнорируются)
  const finishRun = React.useCallback((runId, pickedOmen, pickedLine) => {
    const ctrl = omenControllerRef.current;
    if (ctrl.runId !== runId) return;
    if (ctrl.settledRunId === runId) return;

    ctrl.settledRunId = runId;
    ctrl.inFlight = false;
    activeRunRef.current = null;

    cancelAnimationFrame(rafRef.current);
    clearTimeout(watchdogRef.current);

    setDisplayPose(pickedOmen.id);
    setStagePhase('result');
    resetVisuals(pickedOmen.id);

    const announcement = `Как лёг: Камень ${pickedOmen.land}. Кабан толкует: ${pickedOmen.verdict}. ${pickedLine}`;
    setOmenSession({
      status: 'result',
      omen: pickedOmen,
      line: pickedLine,
      runId,
      announcement,
    });
  }, [omenControllerRef, resetVisuals, setOmenSession]);

  // Синхронизация визуального вида при монтировании / возврате на вкладку
  React.useEffect(() => {
    const ctrl = omenControllerRef.current;
    if (omenSession.status === 'rolling' && omenSession.omen) {
      // Если анимация была прервана уходом со вкладки (а не идёт прямо сейчас здесь) — сразу показываем уже выбранный исход
      const isLocallyRunning = Boolean(activeRunRef.current && activeRunRef.current.runId === omenSession.runId);
      if (!isLocallyRunning) {
        finishRun(omenSession.runId, omenSession.omen, omenSession.line);
      }
      return;
    }
    if (omenSession.status === 'result' && omenSession.omen) {
      setDisplayPose(omenSession.omen.id);
      setStagePhase('result');
      resetVisuals(omenSession.omen.id);
    } else if (omenSession.status === 'idle' && !ctrl.inFlight) {
      setDisplayPose('idle');
      setStagePhase('idle');
      resetVisuals('idle');
    }
  }, [omenSession.status, omenSession.runId, omenSession.omen, omenSession.line, omenControllerRef, finishRun, resetVisuals]);

  // При скрытии вкладки браузера, смене prefers-reduced-motion или размонтировании:
  // прекращаем анимацию и фиксируем уже выбранный исход без повторного броска
  React.useEffect(() => {
    const settleIfActive = () => {
      const act = activeRunRef.current;
      if (act) finishRun(act.runId, act.omen, act.line);
    };

    const onVisibility = () => {
      if (document.hidden) settleIfActive();
    };
    document.addEventListener('visibilitychange', onVisibility);

    let mq = null;
    const onMotionChange = (e) => {
      if (e.matches) settleIfActive();
    };
    if (typeof window.matchMedia === 'function') {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMotionChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onMotionChange);
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', onMotionChange);
        else if (typeof mq.removeListener === 'function') mq.removeListener(onMotionChange);
      }
      settleIfActive();
      cancelAnimationFrame(rafRef.current);
      clearTimeout(watchdogRef.current);
    };
  }, [finishRun]);

  const animateStone = (runId, pickedOmen, pickedLine) => {
    const t0 = performance.now();
    const LIFT_END = 110;
    const DROP_END = 300;
    const SETTLE_END = 540;
    let swappedPose = false;

    const frame = (now) => {
      if (omenControllerRef.current.runId !== runId || omenControllerRef.current.settledRunId === runId) {
        return;
      }
      if (prefersReducedMotionNow() || document.hidden) {
        finishRun(runId, pickedOmen, pickedLine);
        return;
      }

      const elapsed = now - t0;
      const el = stoneRef.current;
      const sh = shadowRef.current;

      if (elapsed < LIFT_END) {
        // 0–110 мс: короткое поднятие, небольшой поворот, без зависания
        const p = elapsed / LIFT_END;
        const ease = 1 - Math.pow(1 - p, 2);
        const y = -48 * ease;
        const rot = -13 * ease;
        if (el) {
          el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
          el.style.opacity = '1';
          el.style.filter = 'drop-shadow(0 18px 22px rgba(0, 0, 0, 0.42))';
        }
        if (sh) {
          sh.style.transform = `translateX(-50%) scaleX(${(1 - 0.34 * ease).toFixed(3)})`;
          sh.style.opacity = (0.88 - 0.56 * ease).toFixed(2);
        }
      } else if (elapsed < DROP_END) {
        // 110–300 мс: быстрое тяжёлое падение к опоре
        const p = (elapsed - LIFT_END) / (DROP_END - LIFT_END);
        const grav = p * p;
        if (!swappedPose && p >= 0.42) {
          swappedPose = true;
          setDisplayPose(pickedOmen.id);
        }
        const y = -48 * (1 - grav) + 4 * grav;
        const rot = -13 * (1 - grav) + 4.2 * grav;
        if (el) {
          el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
          el.style.opacity = '1';
          el.style.filter = 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.58))';
        }
        if (sh) {
          const sx = 0.66 + 0.38 * grav;
          sh.style.transform = `translateX(-50%) scaleX(${sx.toFixed(3)})`;
          sh.style.opacity = (0.32 + 0.60 * grav).toFixed(2);
        }
      } else if (elapsed < SETTLE_END) {
        // 300–540 мс: один короткий тяжёлый качок с затуханием и полная остановка
        if (!swappedPose) {
          swappedPose = true;
          setDisplayPose(pickedOmen.id);
        }
        setStagePhase((cur) => (cur === 'settling' ? cur : 'settling'));
        const p = (elapsed - DROP_END) / (SETTLE_END - DROP_END);
        const damp = Math.exp(-3.8 * p);

        if (pickedOmen.id === 'roll') {
          const prog = Math.pow(p, 1.15);
          const tx = prog * 136;
          const ty = prog * 8;
          const rot = prog * 38;
          const op = p > 0.55 ? 1 - ((p - 0.55) / 0.45) * 0.72 : 1;
          if (el) {
            el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
            el.style.opacity = op.toFixed(2);
          }
          if (sh) {
            sh.style.transform = `translateX(calc(-50% + ${(prog * 116).toFixed(1)}px)) scaleX(${(1 - prog * 0.45).toFixed(2)})`;
            sh.style.opacity = Math.max(0.25, 0.9 - prog * 0.65).toFixed(2);
          }
        } else if (pickedOmen.id === 'edge') {
          const rock = Math.sin(p * Math.PI * 1.65) * 7.5 * damp;
          const tx = Math.sin(p * Math.PI) * 3.5 * damp;
          const ty = (1 - p) * 3.5 * damp;
          if (el) {
            el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rock.toFixed(2)}deg)`;
            el.style.opacity = '1';
          }
          if (sh) {
            sh.style.transform = `translateX(-50%) scaleX(${(1.04 - 0.22 * p).toFixed(3)})`;
            sh.style.opacity = '0.86';
          }
        } else if (pickedOmen.id === 'mute') {
          const ty = (1 - p) * 3.5 * damp;
          const dim = Math.sin(p * Math.PI);
          if (el) {
            el.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) rotate(0deg)`;
            el.style.opacity = '1';
            el.style.filter = `drop-shadow(0 8px 14px rgba(0, 0, 0, 0.55)) saturate(${(1 - 0.45 * dim).toFixed(2)}) brightness(${(1 - 0.16 * dim).toFixed(2)})`;
          }
          if (sh) {
            sh.style.transform = 'translateX(-50%) scaleX(1)';
            sh.style.opacity = '0.88';
          }
        } else {
          // flat: тяжёлый одиночный качок и плотная посадка
          const rock = Math.sin(p * Math.PI * 1.45) * 4.8 * damp;
          const ty = (1 - p) * 3.5 * damp;
          if (el) {
            el.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) rotate(${rock.toFixed(2)}deg)`;
            el.style.opacity = '1';
          }
          if (sh) {
            sh.style.transform = `translateX(-50%) scaleX(${(1.06 - 0.06 * p).toFixed(3)})`;
            sh.style.opacity = '0.88';
          }
        }
      } else {
        // 540 мс: движение завершено, 540–700 мс — плавное появление текста
        finishRun(runId, pickedOmen, pickedLine);
        return;
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
  };

  // Единый обработчик броска (и кнопка, и тап по камню)
  const ask = () => {
    const ctrl = omenControllerRef.current;
    // Синхронная блокировка до вызова генератора
    if (ctrl.inFlight || away) return;
    ctrl.inFlight = true;

    const prevSession = omenSession;
    const prevPose = displayPose;
    const prevStage = stagePhase;

    setStagePhase('picking');

    let pickedOmen;
    let pickedLine;
    try {
      pickedOmen = window.pickOmen
        ? window.pickOmen(omens)
        : omens[Math.floor(Math.random() * omens.length)];
      if (!pickedOmen || !pickedOmen.id || !Array.isArray(pickedOmen.lines) || pickedOmen.lines.length === 0) {
        throw new Error('Некорректный исход гадания');
      }
      pickedLine = pickedOmen.lines[Math.floor(Math.random() * pickedOmen.lines.length)];
    } catch (err) {
      // Ошибка выбора: вернуть предыдущее стабильное состояние без автоповтора
      ctrl.inFlight = false;
      setStagePhase(prevStage);
      setDisplayPose(prevPose);
      setOmenSession(prevSession);
      return;
    }

    const nextRunId = ctrl.runId + 1;
    ctrl.runId = nextRunId;
    activeRunRef.current = { runId: nextRunId, omen: pickedOmen, line: pickedLine };

    // При уменьшенном движении или скрытой вкладке сразу фиксируем исход
    if (prefersReducedMotionNow() || document.hidden) {
      finishRun(nextRunId, pickedOmen, pickedLine);
      return;
    }

    setStagePhase('falling');
    setOmenSession({
      status: 'rolling',
      omen: pickedOmen,
      line: pickedLine,
      runId: nextRunId,
      announcement: omenSession.announcement,
    });

    // Страховочный таймер на случай сбоя rAF
    clearTimeout(watchdogRef.current);
    watchdogRef.current = setTimeout(() => {
      finishRun(nextRunId, pickedOmen, pickedLine);
    }, 950);

    try {
      animateStone(nextRunId, pickedOmen, pickedLine);
    } catch (err) {
      finishRun(nextRunId, pickedOmen, pickedLine);
    }
  };

  const fetchLocal = () => {
    const ctrl = omenControllerRef.current;
    ctrl.runId += 1;
    ctrl.settledRunId = ctrl.runId;
    ctrl.inFlight = false;
    activeRunRef.current = null;
    cancelAnimationFrame(rafRef.current);
    clearTimeout(watchdogRef.current);
    setDisplayPose('idle');
    setStagePhase('idle');
    resetVisuals('idle');
    setOmenSession({ status: 'idle', omen: null, line: '', runId: ctrl.runId, announcement: '' });
  };

  const fetchGrey = () => {
    fetchLocal();
    patch((s) => ({ thrown: false, conds: { ...s.conds, lost: false } }));
  };

  const isRolling = omenSession.status === 'rolling' || stagePhase === 'picking' || stagePhase === 'falling' || stagePhase === 'settling';
  const showResult = !away && omenSession.status === 'result' && Boolean(omenSession.omen);
  const rolledAway = showResult && omenSession.omen.id === 'roll';
  const currentOmen = omenSession.omen;
  const tone = currentOmen ? (OMEN_TONE[currentOmen.tone] || OMEN_TONE.mute) : null;

  const activeStoneSrc = STONE_IMAGES[displayPose] || STONE_IMAGES.idle;
  const stoneImgBroken = Boolean(brokenImgs[activeStoneSrc]);
  const bgImgBroken = Boolean(brokenImgs['assets/ground-bg.png']);

  const markImgBroken = (src) => {
    setBrokenImgs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const handleStageTap = () => {
    if (away) {
      fetchGrey();
    } else if (rolledAway) {
      fetchLocal();
    } else {
      ask();
    }
  };

  return (
    <React.Fragment>
      {/* Заголовок вкладки — как в выбранном макете */}
      <div style={{ marginBottom: 4 }}>
        <h1 className="grey-hero-title">Серый</h1>
        <p className="grey-hero-sub">Спросить и выслушать тишину</p>
      </div>

      {/* Живая сцена камня на тёмной земле */}
      <div className="stone-stage">
        {!bgImgBroken && (
          <img
            src="assets/ground-bg.png"
            alt=""
            aria-hidden="true"
            className="stone-stage-bg"
            onError={() => markImgBroken('assets/ground-bg.png')}
          />
        )}

        {away ? (
          <div style={{
            position: 'relative', zIndex: 4, height: '100%',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            padding: '20px 24px', textAlign: 'center',
            background: 'rgba(21, 27, 28, 0.72)',
          }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--danger-hi)', marginBottom: 6 }}>
              Серого нет
            </div>
            <div style={{ fontSize: 15, color: 'var(--fg-muted)', maxWidth: 300, lineHeight: 1.45 }}>
              {state.thrown
                ? 'Ты метнул бога во врага. Без камня воли не спросишь — сперва догони.'
                : 'Серый потерян. Кабан стоит столбом и не свой, пока бог не вернётся.'}
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="stone-hit-btn"
            onClick={handleStageTap}
            disabled={isRolling}
            aria-label={rolledAway ? 'Догнать Серого' : 'Спросить Серого — уронить камень'}
          >
            {!stoneImgBroken ? (
              <React.Fragment>
                <div ref={shadowRef} className="stone-shadow" aria-hidden="true" />
                <img
                  ref={stoneRef}
                  src={activeStoneSrc}
                  alt={showResult ? `Серый: камень ${currentOmen.land}` : 'Серый лежит на земле'}
                  className="stone-figure"
                  draggable="false"
                  onError={() => markImgBroken(activeStoneSrc)}
                />
              </React.Fragment>
            ) : (
              /* Безопасный фолбэк при недоступной картинке ракурса — без ложной иллюстрации другого положения */
              <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
                padding: '16px 22px', borderRadius: 'var(--r-2)',
                background: 'rgba(21, 27, 28, 0.84)', border: '1px solid var(--rule)',
                textAlign: 'center',
              }}>
                <Icon name="nav-grey" size={38} color="var(--fg-muted)" />
                <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--fg)' }}>
                  {showResult ? `Камень ${currentOmen.land}` : isRolling ? 'Камень падает…' : 'Серый лежит на земле'}
                </span>
              </div>
            )}
          </button>
        )}
      </div>

      {/* Однократное объявление результата для скринридера */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {omenSession.announcement}
      </div>

      {/* Блок наблюдения и толкования — фиксированная мин. высота удерживает кнопку на месте */}
      <div className="omen-readout">
        {away && (
          <div style={{ paddingTop: 6 }}>
            <div style={{ fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--danger-hi)', fontWeight: 600 }}>
              Бог не в руках
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--fg)', marginTop: 4 }}>
              Верни Серого, чтобы спросить
            </div>
          </div>
        )}

        {!away && !isRolling && !showResult && (
          <div style={{ paddingTop: 6 }}>
            <div style={{ fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--fg-muted)', fontWeight: 500 }}>
              Как лёг
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--fg)', marginTop: 3, lineHeight: 1.18 }}>
              Серый ждёт в ладони
            </div>
            <div style={{ fontSize: 15, color: 'var(--fg-muted)', marginTop: 10, lineHeight: 1.45 }}>
              Серый отвечает молчанием. Ты — толкуешь. Урони камень и смотри, как лёг.
            </div>
          </div>
        )}

        {!away && isRolling && (
          <div style={{ paddingTop: 6 }}>
            <div style={{ fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--fg-muted)', fontWeight: 500 }}>
              Как лёг
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--fg-muted)', marginTop: 3, lineHeight: 1.18 }}>
              Камень падает…
            </div>
            <div style={{ fontSize: 15, color: 'var(--fg-faint)', marginTop: 10, lineHeight: 1.45 }}>
              Слушаем тишину.
            </div>
          </div>
        )}

        {showResult && currentOmen && (
          <div key={omenSession.runId} className="omen-fade-in">
            <div style={{ fontSize: 13, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--fg-muted)', fontWeight: 500 }}>
              Как лёг
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: 'var(--fg)', marginTop: 3, lineHeight: 1.16 }}>
              Камень {currentOmen.land}
            </div>

            <div style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 8px' }}>
                <span style={{ fontSize: 14, color: 'var(--fg-muted)' }}>Кабан толкует</span>
                <span style={{ fontSize: 14, fontWeight: 600, color: tone.color }}>
                  · {currentOmen.verdict}
                </span>
              </div>
              <p style={{ margin: '5px 0 0', fontSize: 16, color: 'var(--fg)', lineHeight: 1.5, overflowWrap: 'anywhere' }}>
                {omenSession.line}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Основная светлая кнопка */}
      <div style={{ marginTop: 18 }}>
        {away ? (
          <Btn variant="prim" size="lg" onClick={fetchGrey} style={{ width: '100%' }}>
            Догнать и вернуть Серого
          </Btn>
        ) : rolledAway ? (
          <Btn variant="prim" size="lg" onClick={fetchLocal} style={{ width: '100%' }}>
            Догнать Серого
          </Btn>
        ) : (
          <Btn
            variant="prim"
            size="lg"
            onClick={ask}
            disabled={isRolling}
            style={{ width: '100%' }}
          >
            {isRolling ? 'Камень падает…' : showResult ? 'Спросить снова' : 'Спросить Серого'}
          </Btn>
        )}
      </div>

      {/* Быстрые проверки Воля 13 | Бесстрашие 17 — как в выбранном макете */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1px 1fr',
        alignItems: 'stretch',
        marginTop: 22,
        paddingTop: 6,
        paddingBottom: 6,
      }}>
        <button
          type="button"
          onClick={() => roll('Проверка Воли', 13)}
          style={quickCheckBtn}
        >
          <span style={quickCheckLabel}>Воля</span>
          <span className="t-num" style={quickCheckVal}>13</span>
        </button>

        <div style={{ background: 'var(--hairline)', margin: '6px 0' }} aria-hidden="true" />

        <button
          type="button"
          onClick={() => roll('Проверка страха (Бесстрашие +4)', 17)}
          style={{ ...quickCheckBtn, paddingLeft: 20 }}
        >
          <span style={quickCheckLabel}>Бесстрашие</span>
          <span className="t-num" style={quickCheckVal}>17</span>
        </button>
      </div>
      <p style={{ margin: '6px 0 22px', fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
        Страх бросаем от Воли с бонусом Бесстрашия (13 + 4). Серый своих в панику не пускает.
      </p>

      {/* Остальные существующие броски 3d6 */}
      <Section
        title="Бросок 3d6"
        subtitle="Нажми навык или характеристику — в GURPS успех при сумме меньше или равной цели."
        right={<span style={{ fontSize: 13, color: 'var(--fg-muted)' }}>меньше — лучше</span>}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {window.CHAR.attrs.map((a) => (
            <button
              type="button"
              key={a.k}
              onClick={() => roll('Проверка · ' + a.k, a.roll)}
              style={rollChip}
            >
              <span>{a.k}</span>
              <span className="t-num" style={rollChipNum}>{a.roll}</span>
            </button>
          ))}
          {window.CHAR.derived.filter((d) => d.roll).map((d) => (
            <button
              type="button"
              key={d.k}
              onClick={() => roll('Проверка · ' + d.k, d.roll)}
              style={rollChip}
            >
              <span>{d.k}</span>
              <span className="t-num" style={rollChipNum}>{d.roll}</span>
            </button>
          ))}
          {window.CHAR.skills.map((s) => (
            <button
              type="button"
              key={s.name}
              onClick={() => roll('Навык · ' + s.name, s.lvl)}
              style={rollChip}
            >
              <span>{s.name}</span>
              <span className="t-num" style={rollChipNum}>{s.lvl}</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <input
            type="number"
            inputMode="numeric"
            placeholder="Своя цель…"
            aria-label="Своя цель для броска 3d6"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && target) roll('Цель ' + target, +target); }}
            className="ui-input"
            style={{ flex: 1 }}
          />
          <Btn
            variant="sec"
            onClick={() => { if (target) roll('Цель ' + target, +target); }}
            disabled={!target}
          >
            Бросить
          </Btn>
        </div>
      </Section>
    </React.Fragment>
  );
};

const quickCheckBtn = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  justifyContent: 'center',
  gap: 2,
  padding: '8px 12px 8px 2px',
  border: 0,
  background: 'transparent',
  cursor: 'pointer',
  textAlign: 'left',
  borderRadius: 'var(--r-1)',
};

const quickCheckLabel = {
  fontSize: 16,
  fontWeight: 400,
  color: 'var(--fg-muted)',
  lineHeight: 1.3,
};

const quickCheckVal = {
  fontSize: 38,
  fontWeight: 700,
  color: 'var(--fg)',
  lineHeight: 1.08,
  letterSpacing: '-0.02em',
};

const rollChip = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 7,
  minHeight: 38,
  padding: '7px 12px',
  borderRadius: 'var(--r-1)',
  border: '1px solid var(--rule)',
  background: 'var(--surface)',
  color: 'var(--fg)',
  fontSize: 14,
  lineHeight: 1.2,
  cursor: 'pointer',
};

const rollChipNum = {
  fontWeight: 700,
  color: 'var(--fg-strong)',
};

Object.assign(window, { GreyPage });
