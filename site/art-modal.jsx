/* art-modal.jsx — единая модальная студия иллюстраций (Nano Banana 3):
   выбор стиля («Нацарапано Кабаном» / «Мрачный кадр»), редактирование или голосовая
   диктовка сцены, общий пин-код, сжатие в IndexedDB и кнопка «Поделиться / скачать». */

const ART_STYLES = [
  { id: 'scratch', label: 'Нацарапано Кабаном', hint: 'Углём на камне, глазами Кабана' },
  { id: 'grim', label: 'Мрачный кадр', hint: 'Иллюстрация с твоим Кабаном и Серым' },
];

const ART_MAX_REC_SEC = 15;

function pickArtRecorderMime() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') return '';
  if (typeof window.MediaRecorder.isTypeSupported !== 'function') return '';
  for (const t of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) {
    if (window.MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

function artBlobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => {
      const s = typeof r.result === 'string' ? r.result : '';
      const i = s.indexOf(',');
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    r.onerror = () => reject(r.error || new Error('Ошибка чтения аудио.'));
    r.readAsDataURL(blob);
  });
}

const ArtStudioModal = ({ open, request, onClose, onSaved, pinRequired }) => {
  const [style, setStyle] = React.useState('scratch');
  const [subject, setSubject] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [statusMsg, setStatusMsg] = React.useState('');
  const [previewUrl, setPreviewUrl] = React.useState('');
  const [previewBlob, setPreviewBlob] = React.useState(null);
  const [activeKey, setActiveKey] = React.useState('');
  const [needPin, setNeedPin] = React.useState(false);
  const [pinDraft, setPinDraft] = React.useState('');

  // Голосовая диктовка для быстрого кадра
  const [recording, setRecording] = React.useState(false);
  const [recSec, setRecSec] = React.useState(0);
  const recorderRef = React.useRef(null);
  const streamRef = React.useRef(null);
  const chunksRef = React.useRef([]);
  const recTimerRef = React.useRef(null);
  const recCancelRef = React.useRef(false);

  const busyRef = React.useRef(false);
  const urlRef = React.useRef('');
  const reqId = request ? request._id : null;

  const replacePreview = React.useCallback((blob) => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = '';
    }
    if (blob) {
      const u = URL.createObjectURL(blob);
      urlRef.current = u;
      setPreviewUrl(u);
      setPreviewBlob(blob);
    } else {
      setPreviewUrl('');
      setPreviewBlob(null);
    }
  }, []);

  const stopRec = React.useCallback(() => {
    clearInterval(recTimerRef.current);
    recTimerRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} });
      streamRef.current = null;
    }
    recorderRef.current = null;
    setRecording(false);
    setRecSec(0);
  }, []);

  React.useEffect(() => {
    return () => {
      recCancelRef.current = true;
      stopRec();
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = '';
      }
    };
  }, [stopRec]);

  // Загрузка состояния при открытии нового запроса
  React.useEffect(() => {
    if (!open || !request) {
      recCancelRef.current = true;
      stopRec();
      return;
    }
    let alive = true;
    setStyle(request.style || 'scratch');
    setSubject(request.subject || '');
    setError('');
    setStatusMsg('');
    setBusy(false);
    busyRef.current = false;
    setNeedPin(false);
    setPinDraft('');
    setActiveKey(request.artKey || '');
    replacePreview(null);

    if (request.artKey && window.ArtStore) {
      window.ArtStore.getArt(request.artKey).then((rec) => {
        if (!alive || !rec || !rec.blob) return;
        replacePreview(rec.blob);
        if (rec.meta && rec.meta.style && request.allowStyleChoice) {
          setStyle(rec.meta.style);
        }
        if (rec.meta && rec.meta.subject && !request.subject && request.editableSubject) {
          setSubject(rec.meta.subject);
        }
      });
    }

    return () => { alive = false; };
  }, [open, reqId, request, replacePreview, stopRec]);

  const runGenerate = async (opts) => {
    if (!request || busyRef.current) return;
    const store = window.ArtStore;
    if (!store) return;

    const pinToUse = (opts && opts.pinOverride) || store.readOraclePin();
    if (pinRequired && !pinToUse) {
      setNeedPin(true);
      setError('');
      return;
    }

    const useAudio = Boolean(opts && opts.audioBase64);
    const cleanSubject = (opts && typeof opts.subjectOverride === 'string' ? opts.subjectOverride : subject).trim();
    if (!useAudio && !cleanSubject) {
      setError('Напиши пару слов о сцене или продиктуй голосом.');
      return;
    }

    busyRef.current = true;
    setBusy(true);
    setError('');
    setStatusMsg('');
    setNeedPin(false);

    try {
      const data = await store.requestDraw({
        mode: request.mode || 'scene',
        style,
        subject: cleanSubject,
        extra: request.extra || '',
        aspectRatio: request.aspectRatio,
        audioBase64: useAudio ? opts.audioBase64 : '',
        audioMimeType: useAudio ? opts.audioMimeType : '',
        pin: pinToUse,
      });

      const finalSubject = data.transcript || cleanSubject;
      if (finalSubject && request.editableSubject) setSubject(finalSubject);

      const compressed = await store.compressBase64Image(data.imageBase64, data.mimeType || 'image/jpeg', 960);
      const saveKey = activeKey || request.artKey || `scene:${Date.now()}`;
      setActiveKey(saveKey);

      await store.saveArt(saveKey, compressed, {
        mode: request.mode || 'scene',
        style,
        subject: finalSubject,
        title: request.title || 'Иллюстрация Кабана',
        model: data.model || '',
      }).catch(() => {});

      replacePreview(compressed);
      if (typeof onSaved === 'function') onSaved(saveKey);
      setStatusMsg('Сохранено в памяти браузера.');
    } catch (err) {
      if (err && err.authRequired) {
        setNeedPin(true);
        setError('Неверный пин-код — введи ещё раз.');
      } else {
        setError((err && err.message) || 'Не удалось нарисовать картинку.');
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handlePinSubmit = (e) => {
    e.preventDefault();
    const cleaned = pinDraft.trim();
    if (!cleaned) return;
    window.ArtStore.saveOraclePin(cleaned);
    setPinDraft('');
    setNeedPin(false);
    runGenerate({ pinOverride: cleaned });
  };

  const startVoice = async () => {
    if (busyRef.current || recording) return;
    setError('');
    if (pinRequired && !window.ArtStore.readOraclePin()) {
      setNeedPin(true);
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof window.MediaRecorder === 'undefined') {
      setError('Браузер не поддерживает запись голоса — напиши текстом.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickArtRecorderMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      recCancelRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const cancelled = recCancelRef.current;
        const rawMime = recorder.mimeType || mimeType || 'audio/webm';
        const parts = chunksRef.current.slice();
        chunksRef.current = [];
        stopRec();
        if (cancelled) return;
        const blob = new Blob(parts, { type: rawMime });
        if (blob.size < 250) {
          setError('Слишком короткая запись — попробуй ещё раз.');
          return;
        }
        try {
          const b64 = await artBlobToBase64(blob);
          runGenerate({ audioBase64: b64, audioMimeType: rawMime, subjectOverride: '' });
        } catch (err) {
          setError('Не удалось прочитать запись.');
        }
      };

      recorder.start();
      setRecording(true);
      setRecSec(0);
      const t0 = Date.now();
      recTimerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - t0) / 1000);
        setRecSec(sec);
        if (sec >= ART_MAX_REC_SEC && recorderRef.current && recorderRef.current.state === 'recording') {
          recorderRef.current.stop();
        }
      }, 250);
    } catch (err) {
      stopRec();
      setError('Нет доступа к микрофону — напиши пару слов текстом.');
    }
  };

  const stopVoiceAndDraw = () => {
    recCancelRef.current = false;
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    } else {
      stopRec();
    }
  };

  const cancelVoice = () => {
    recCancelRef.current = true;
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    } else {
      stopRec();
    }
  };

  const handleShare = async () => {
    if (!previewBlob || !window.ArtStore) return;
    setStatusMsg('');
    const baseName = activeKey ? `kaban-${activeKey}` : 'kaban-art';
    const r = await window.ArtStore.shareOrDownloadArt(previewBlob, baseName, request && request.title);
    if (r === 'downloaded') setStatusMsg('Картинка скачана.');
    else if (r === 'shared') setStatusMsg('Отправлено.');
  };

  const handleDelete = async () => {
    if (!activeKey || !window.ArtStore) return;
    await window.ArtStore.deleteArt(activeKey);
    replacePreview(null);
    setStatusMsg('Картинка удалена.');
    if (typeof onSaved === 'function') onSaved(activeKey);
  };

  if (!open || !request) return null;

  return (
    <Modal open={open} title={request.title || 'Иллюстрация'} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Выбор стиля (для Жития, быстрого кадра и боя) */}
        {request.allowStyleChoice && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {ART_STYLES.map((st) => {
              const active = style === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => setStyle(st.id)}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 'var(--r-1)',
                    border: active ? '1px solid var(--fg)' : '1px solid var(--rule)',
                    background: active ? 'var(--surface-hi)' : 'var(--bg)',
                    color: 'var(--fg)',
                    textAlign: 'left',
                    cursor: busy ? 'not-allowed' : 'pointer',
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.25 }}>{st.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--fg-muted)', marginTop: 2, lineHeight: 1.3 }}>{st.hint}</div>
                </button>
              );
            })}
          </div>
        )}

        {/* Описание сцены */}
        {request.editableSubject ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <textarea
              className="ui-textarea"
              rows={2}
              disabled={busy || recording}
              value={subject}
              onChange={(e) => { setSubject(e.target.value); if (error) setError(''); }}
              placeholder="Опиши сцену в 5 слов, например: Кабан машет палицей на гоблина у костра"
              maxLength={400}
            />
            {request.allowVoice && !recording && (
              <Btn variant="sec" size="sm" onClick={startVoice} disabled={busy} style={{ alignSelf: 'flex-start' }}>
                <Icon name="mic" size={16} /> Продиктовать голосом
              </Btn>
            )}
            {recording && (
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                padding: '9px 11px', borderRadius: 'var(--r-1)',
                background: 'var(--bg)', border: '1px solid var(--danger-ring)',
              }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: 'var(--fg)' }}>
                  <span className="rec-dot" aria-hidden="true" />
                  <span className="t-num">0:{String(Math.min(recSec, ART_MAX_REC_SEC)).padStart(2, '0')} / 0:{ART_MAX_REC_SEC}</span>
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Btn variant="prim" size="sm" onClick={stopVoiceAndDraw}>Нарисовать</Btn>
                  <Btn variant="ghost" size="sm" onClick={cancelVoice}>Отмена</Btn>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{
            padding: '10px 12px',
            borderRadius: 'var(--r-1)',
            background: 'var(--bg)',
            border: '1px solid var(--hairline)',
            fontSize: 14,
            color: 'var(--fg-muted)',
            lineHeight: 1.45,
          }}>
            <div style={{ color: 'var(--fg)' }}>{request.subject}</div>
            {request.extra && <div style={{ marginTop: 4, fontSize: 13 }}>{request.extra}</div>}
          </div>
        )}

        {/* Одноразовый ввод общего пин-кода */}
        {needPin && (
          <form onSubmit={handlePinSubmit} style={{
            padding: '10px 12px', borderRadius: 'var(--r-1)',
            background: 'var(--bg)', border: '1px solid var(--rule)',
            display: 'flex', flexDirection: 'column', gap: 8,
          }}>
            <div style={{ fontSize: 13.5, color: 'var(--fg-muted)' }}>
              Введи пин-код один раз — он общий с голосовым гаданием и запомнится.
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="password"
                inputMode="numeric"
                className="ui-input t-num"
                placeholder="Пин-код…"
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value)}
                style={{ flex: 1 }}
              />
              <Btn variant="prim" size="sm" type="submit" disabled={!pinDraft.trim()}>Открыть</Btn>
            </div>
          </form>
        )}

        {/* Превью картинки или индикатор генерации */}
        {busy && (
          <div style={{
            padding: '32px 16px',
            borderRadius: 'var(--r-2)',
            background: 'var(--bg)',
            border: '1px solid var(--rule)',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--fg)' }}>Рисую…</div>
            <div style={{ fontSize: 13.5, color: 'var(--fg-muted)', marginTop: 6 }}>
              Nano Banana 3 рисует (обычно 10–25 сек).
            </div>
          </div>
        )}

        {!busy && previewUrl && (
          <div style={{
            borderRadius: 'var(--r-2)',
            overflow: 'hidden',
            border: '1px solid var(--rule)',
            background: 'var(--bg)',
          }}>
            <img
              src={previewUrl}
              alt={request.title || 'Иллюстрация Кабана'}
              style={{ display: 'block', width: '100%', height: 'auto', maxHeight: '52dvh', objectFit: 'contain' }}
            />
          </div>
        )}

        {error && (
          <div role="alert" style={{ fontSize: 13.5, color: 'var(--danger-hi)', lineHeight: 1.4 }}>
            {error}
          </div>
        )}
        {statusMsg && !error && (
          <div role="status" style={{ fontSize: 13.5, color: 'var(--ok)', lineHeight: 1.4 }}>
            {statusMsg}
          </div>
        )}

        {/* Кнопки действий */}
        {previewUrl && !busy ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Btn variant="prim" size="sm" onClick={handleShare} style={{ flex: 1 }}>
              <Icon name="share" size={16} /> Поделиться / скачать
            </Btn>
            <Btn variant="sec" size="sm" onClick={() => runGenerate()}>
              <Icon name="image" size={16} /> Перерисовать
            </Btn>
            {activeKey && (
              <Btn variant="danger" size="sm" onClick={handleDelete} ariaLabel="Удалить картинку">
                <Icon name="trash" size={16} />
              </Btn>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn
              variant="prim"
              onClick={() => runGenerate()}
              disabled={busy || recording || (request.editableSubject && !subject.trim())}
              style={{ flex: 1 }}
            >
              <Icon name="image" size={17} />
              <span>{busy ? 'Рисую…' : 'Нарисовать'}</span>
            </Btn>
            <Btn variant="ghost" onClick={onClose}>Закрыть</Btn>
          </div>
        )}
      </div>
    </Modal>
  );
};

Object.assign(window, { ArtStudioModal });
