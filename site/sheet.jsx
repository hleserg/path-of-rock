/* sheet.jsx — вкладки «Лист» и «Скарб» в оформлении «Тяжесть тишины»,
   включая кнопку «PDF для мастера», безопасный импорт/экспорт v2 и резервную выгрузку до миграции. */

const GEAR_ICON_MAP = {
  'rock': 'nav-grey',
  'spiked-mace': 'mace',
  'dripping-knife': 'knife',
  'visored-helm': 'helm',
  'abdominal-armor': 'armor',
  'leather-armor': 'armor',
  'meat': 'supplies',
  'water-flask': 'supplies',
  'scroll-unfurled': 'nav-sheet',
  'fishing': 'fish',
};

const SheetPage = ({ char, roll, onExportPdf, pdfBusy, pdfStatus }) => (
  <React.Fragment>
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
      <div style={{ minWidth: 0 }}>
        <h1 className="page-title" style={{ marginBottom: 4 }}>Лист</h1>
        <div style={{ fontSize: 14, color: 'var(--fg-muted)' }}>{char.sub}</div>
      </div>
      <Btn
        variant="prim"
        size="sm"
        onClick={onExportPdf}
        disabled={pdfBusy}
        style={{ flex: 'none', marginTop: 2 }}
      >
        <Icon name="pdf" size={16} />
        <span>{pdfBusy ? 'Собираю лист…' : 'PDF для мастера'}</span>
      </Btn>
    </div>

    {pdfStatus && (
      <div
        role={pdfStatus.kind === 'error' ? 'alert' : 'status'}
        style={{
          marginBottom: 14,
          padding: '10px 12px',
          borderRadius: 'var(--r-2)',
          background: pdfStatus.kind === 'error' ? 'var(--danger-bg)' : 'var(--surface)',
          border: '1px solid ' + (pdfStatus.kind === 'error' ? 'var(--danger-ring)' : 'var(--rule)'),
          color: pdfStatus.kind === 'error' ? 'var(--danger-hi)' : 'var(--fg)',
          fontSize: 13.5,
          lineHeight: 1.45,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <span>{pdfStatus.text}</span>
        {pdfStatus.kind === 'error' && (
          <Btn variant="sec" size="sm" onClick={onExportPdf} disabled={pdfBusy}>
            Повторить
          </Btn>
        )}
      </div>
    )}

    <Section title="Характеристики" style={{ borderTop: 0, paddingTop: 6 }}>
      <div className="grid-attrs">
        {char.attrs.map((a) => (
          <button
            key={a.k}
            type="button"
            onClick={() => roll('Проверка · ' + a.k, a.roll)}
            style={attrCellStyle}
          >
            <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--fg-muted)' }}>
              {a.k}
            </div>
            <div className="t-num" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.05, color: 'var(--fg)', margin: '4px 0 2px' }}>
              {a.v}
            </div>
            <div className="t-num" style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{a.cp}</div>
          </button>
        ))}
      </div>

      <div className="grid-derived" style={{ marginTop: 10 }}>
        {char.derived.map((d) => {
          const inner = (
            <React.Fragment>
              <div style={{ fontSize: 12, color: 'var(--fg-muted)', lineHeight: 1.2 }}>{d.k}</div>
              <div className="t-num" style={{ fontSize: 22, fontWeight: 700, color: 'var(--fg)', marginTop: 3, lineHeight: 1.1 }}>{d.v}</div>
            </React.Fragment>
          );
          if (d.roll) {
            return (
              <button
                key={d.k}
                type="button"
                onClick={() => roll('Проверка · ' + d.k, d.roll)}
                style={{ ...derivedCellStyle, cursor: 'pointer' }}
              >
                {inner}
              </button>
            );
          }
          return (
            <div key={d.k} style={derivedCellStyle}>
              {inner}
            </div>
          );
        })}
      </div>

      <p style={{ margin: '12px 0 0', fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.5 }}>
        {char.loadNote}
      </p>
    </Section>

    <Section title="Преимущества">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {char.advantages.map((a) => <Tag key={a.name} kind="adv" pts={a.pts}>{a.name}</Tag>)}
      </div>
    </Section>

    <Section title="Недостатки и причуды">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {char.disadvantages.map((a) => <Tag key={a.name} kind="dis" pts={a.pts}>{a.name}</Tag>)}
      </div>
      <div style={{ height: 1, background: 'var(--hairline)', margin: '16px 0 12px' }} />
      <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--fg-muted)', marginBottom: 10 }}>
        Причуды · −5
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {char.quirks.map((q) => <Tag key={q} kind="qrk">{q}</Tag>)}
      </div>
    </Section>

    <Section title="Навыки" right={<span className="t-num" style={{ fontSize: 14, color: 'var(--fg-muted)' }}>{char.skills.length}</span>}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {char.skills.map((s, i) => (
          <div
            key={s.name}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '11px 0',
              borderBottom: i === char.skills.length - 1 ? 0 : '1px solid var(--hairline)',
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 16, color: 'var(--fg)', lineHeight: 1.35, overflowWrap: 'anywhere' }}>
                {s.name}
              </div>
              <div style={{ fontSize: 12, color: 'var(--fg-faint)', marginTop: 1 }}>
                {s.diff}
              </div>
            </div>
            <span className="t-num" style={{ fontSize: 20, fontWeight: 700, color: 'var(--fg)', minWidth: 28, textAlign: 'right', flex: 'none' }}>
              {s.lvl}
            </span>
            <button
              type="button"
              onClick={() => roll('Навык · ' + s.name, s.lvl)}
              aria-label={'Бросить навык: ' + s.name + ' (' + s.lvl + ')'}
              style={{
                flex: 'none',
                width: 40,
                height: 38,
                border: '1px solid var(--rule)',
                background: 'var(--surface)',
                color: 'var(--fg)',
                borderRadius: 'var(--r-1)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="dice" size={18} />
            </button>
          </div>
        ))}
      </div>
    </Section>
  </React.Fragment>
);

const GearPage = ({
  char,
  state,
  patch,
  reset,
  replace,
  meta,
  clearStorageError,
  onExportPdf,
  pdfBusy,
  pdfStatus,
  imageGenEnabled = false,
  openArtStudio,
  artVersion = 0,
  installPrompt,
  isStandalone = false,
  isIos = false,
  onClearInstallPrompt,
}) => {
  const [name, setName] = React.useState('');
  const [note, setNote] = React.useState('');
  const [openRows, setOpenRows] = React.useState({});
  const [itemThumbs, setItemThumbs] = React.useState({});
  const [fishingOpen, setFishingOpen] = React.useState(false);
  const [holderModalOpen, setHolderModalOpen] = React.useState(false);
  const [petModalOpen, setPetModalOpen] = React.useState(false);
  const [petCopied, setPetCopied] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    const urls = [];
    if (!window.ArtStore || typeof window.ArtStore.listArtByPrefix !== 'function') {
      setItemThumbs({});
      return;
    }
    window.ArtStore.listArtByPrefix('item:', 50).then((records) => {
      if (!alive) return;
      const map = {};
      (records || []).forEach((rec) => {
        if (rec && rec.key && rec.blob) {
          const u = URL.createObjectURL(rec.blob);
          urls.push(u);
          map[rec.key] = u;
        }
      });
      setItemThumbs(map);
    }).catch(() => {
      if (alive) setItemThumbs({});
    });
    return () => {
      alive = false;
      urls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) {} });
    };
  }, [artVersion, state.inv.length]);

  const hasFishingRod = React.useMemo(
    () => (state.inv || []).some((it) => /удочк/i.test((it && it.name) || '')),
    [state.inv]
  );

  const addFishingRod = () => {
    if (hasFishingRod) return;
    patch((s) => ({
      inv: [...s.inv, { name: 'Удочка', note: 'кривая ветка, пеньковая бечёвка, костяной крючок', icon: 'fishing', cat: 'Прочее' }],
    }));
  };

  const greyAway = Boolean(state.thrown || (state.conds && state.conds.lost));
  const holderAssembled = !greyAway && state.holderAssembled !== false;

  const hasHolder = React.useMemo(
    () => (state.inv || []).some((it) => /держал/i.test((it && it.name) || '')),
    [state.inv]
  );

  const addHolder = () => {
    if (hasHolder) return;
    patch((s) => ({
      inv: [...s.inv, { name: 'Держало Серого', note: 'съёмная кованая оправа под Серого · в сборе 3d+3 (9Н), пустое 3d+1 (сбал.)', icon: 'spiked-mace', cat: 'Оружие' }],
    }));
  };

  const add = () => {
    const nm = name.trim();
    if (!nm) return;
    patch((s) => ({ inv: [...s.inv, { name: nm, note: note.trim(), icon: 'scroll-unfurled', cat: 'Прочее' }] }));
    setName('');
    setNote('');
  };

  const del = (idx) => patch((s) => ({ inv: s.inv.filter((_, j) => j !== idx) }));
  const toggleRow = (idx) => setOpenRows((prev) => ({ ...prev, [idx]: !prev[idx] }));

  const cats = ['Святыни', 'Оружие', 'Броня', 'Припасы', 'Прочее'];
  const catIcon = {
    'Святыни': 'nav-grey',
    'Оружие': 'mace',
    'Броня': 'shield',
    'Припасы': 'supplies',
    'Прочее': 'nav-gear',
  };

  return (
    <React.Fragment>
      <h1 className="page-title">Скарб</h1>

      <Section title="Снаряжение" style={{ borderTop: 0, paddingTop: 10 }}>
        {cats.map((cat) => {
          const items = state.inv.map((it, idx) => ({ it, idx })).filter((x) => (x.it.cat || 'Прочее') === cat);
          if (!items.length) return null;
          return (
            <div key={cat} style={{ marginBottom: 14 }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 0',
                borderBottom: '1px solid var(--rule)',
              }}>
                <Icon name={catIcon[cat] || 'nav-gear'} size={15} color="var(--fg-muted)" />
                <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--fg-muted)' }}>
                  {cat}
                </span>
              </div>

              {items.map(({ it, idx }, j) => {
                const hasNote = Boolean(it.note && it.note.trim());
                const artKey = 'item:' + (it.name || '').trim().toLowerCase();
                const thumbUrl = itemThumbs[artKey] || '';
                const canExpand = hasNote || imageGenEnabled || Boolean(thumbUrl);
                const isOpen = Boolean(openRows[idx]);
                const openItemArt = () => {
                  if (typeof openArtStudio !== 'function') return;
                  openArtStudio({
                    mode: 'item',
                    style: 'relic',
                    allowStyleChoice: false,
                    title: it.name,
                    subject: it.name,
                    extra: it.note || '',
                    artKey,
                  });
                };
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '10px 0',
                      borderBottom: j === items.length - 1 ? 0 : '1px solid var(--hairline)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {canExpand ? (
                        <button
                          type="button"
                          onClick={() => toggleRow(idx)}
                          aria-expanded={isOpen}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            border: 0,
                            padding: '2px 0',
                            background: 'transparent',
                            textAlign: 'left',
                            cursor: 'pointer',
                          }}
                        >
                          <Icon name={GEAR_ICON_MAP[it.icon] || 'nav-gear'} size={20} color={it.sacred ? 'var(--fg)' : 'var(--fg-muted)'} />
                          <span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: it.sacred ? 600 : 400, color: 'var(--fg)', overflowWrap: 'anywhere' }}>
                            {it.name}
                          </span>
                          <span style={{
                            display: 'inline-flex',
                            color: 'var(--fg-muted)',
                            transform: isOpen ? 'rotate(180deg)' : 'none',
                            transition: 'transform 140ms ease',
                          }}>
                            <Icon name="chevron-down" size={16} />
                          </span>
                        </button>
                      ) : (
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Icon name={GEAR_ICON_MAP[it.icon] || 'nav-gear'} size={20} color="var(--fg-muted)" />
                          <span style={{ flex: 1, minWidth: 0, fontSize: 16, color: 'var(--fg)', overflowWrap: 'anywhere' }}>
                            {it.name}
                          </span>
                        </div>
                      )}

                      {it.sacred ? (
                        <span style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--fg-muted)',
                          border: '1px solid var(--rule)',
                          borderRadius: 'var(--r-1)',
                          padding: '3px 8px',
                          flex: 'none',
                        }}>
                          бог
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => del(idx)}
                          aria-label={'Убрать предмет: ' + it.name}
                          style={{
                            width: 34,
                            height: 34,
                            flex: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: '1px solid var(--danger-ring)',
                            borderRadius: 'var(--r-1)',
                            background: 'transparent',
                            color: 'var(--danger-hi)',
                            cursor: 'pointer',
                          }}
                        >
                          <Icon name="x" size={16} />
                        </button>
                      )}
                    </div>

                    {canExpand && isOpen && (
                      <div style={{ marginTop: 8, paddingLeft: 30, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {hasNote && (
                          <div style={{ fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
                            {it.note}
                          </div>
                        )}
                        {thumbUrl && (
                          <button
                            type="button"
                            className="art-thumb-btn"
                            onClick={openItemArt}
                            aria-label={'Открыть рисунок: ' + it.name}
                          >
                            <img src={thumbUrl} alt="" className="art-thumb-img" />
                          </button>
                        )}
                        {imageGenEnabled && typeof openArtStudio === 'function' && (
                          <div>
                            <Btn variant="ghost" size="sm" onClick={openItemArt}>
                              <Icon name="image" size={15} /> {thumbUrl ? 'Открыть / перерисовать' : 'Нарисовать предмет'}
                            </Btn>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              placeholder="Что подобрал…"
              aria-label="Название нового предмета"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
              className="ui-input"
              style={{ flex: 1 }}
            />
            <Btn variant="prim" onClick={add} disabled={!name.trim()} ariaLabel="Добавить предмет" style={{ padding: '0 16px' }}>
              <Icon name="plus" size={18} />
            </Btn>
          </div>
          {name.trim() && (
            <input
              type="text"
              placeholder="Подробности (необязательно)…"
              aria-label="Подробности предмета"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
              className="ui-input"
            />
          )}
        </div>
      </Section>

      <Section
        title="Держало Серого"
        subtitle="Съёмная кованая оправа — булава из Серого. Камень целый, легко вынуть для гадания."
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="art-thumb-btn"
            onClick={() => setHolderModalOpen(true)}
            aria-label="Открыть картинку «Держало Серого» крупно"
          >
            <img
              src="assets/seriy-holder-concept.png"
              alt="Держало Серого: в сборе и открытое для гадания"
              className="art-thumb-img"
              style={{ maxHeight: 200 }}
            />
          </button>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
            «Ручку приделай. Бога не испорть». В бою — булава, на привале — вынул Серого и гадай.
          </p>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '8px 10px',
            borderRadius: 'var(--r-1)',
            background: 'var(--surface)',
            border: '1px solid var(--rule)',
          }}>
            <span style={{ fontSize: 13, color: 'var(--fg)', lineHeight: 1.35 }}>
              {greyAway
                ? 'Сейчас: пустое (Серый не в руках)'
                : holderAssembled
                  ? 'Сейчас: в сборе (3d+3, 9Н)'
                  : 'Сейчас: расстёгнуто (пустое 3d+1, Серый на руках)'}
            </span>
            <Btn
              variant="sec"
              size="sm"
              disabled={greyAway}
              onClick={() => patch({ holderAssembled: !holderAssembled })}
              style={{ flex: 'none' }}
            >
              {holderAssembled ? 'Расстегнуть' : 'Застегнуть'}
            </Btn>
          </div>
          {!hasHolder && (
            <Btn variant="ghost" size="sm" onClick={addHolder} style={{ width: '100%' }}>
              <Icon name="plus" size={15} /> Добавить в снаряжение
            </Btn>
          )}
        </div>
      </Section>

      <Modal open={holderModalOpen} title="Держало Серого" onClose={() => setHolderModalOpen(false)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{
            borderRadius: 'var(--r-2)',
            overflow: 'hidden',
            border: '1px solid var(--rule)',
            background: 'var(--bg)',
          }}>
            <img
              src="assets/seriy-holder-concept.png"
              alt="Держало Серого: в сборе и открытое для гадания"
              style={{ display: 'block', width: '100%', height: 'auto', maxHeight: '62dvh', objectFit: 'contain' }}
            />
          </div>
          {window.GM_PROPOSALS && window.GM_PROPOSALS.holderConcept && (
            <React.Fragment>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--fg)' }}>
                {window.GM_PROPOSALS.holderConcept.motto}
              </div>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.5 }}>
                {window.GM_PROPOSALS.holderConcept.description}
              </p>
            </React.Fragment>
          )}
        </div>
      </Modal>

      <Section
        title="Рыбалка у воды"
        subtitle="Тихая мини-игра на один палец, пока ходят другие."
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Btn variant="sec" onClick={() => setFishingOpen(true)} style={{ width: '100%' }}>
            <Icon name="fish" size={17} /> Порыбачить
          </Btn>
          {!hasFishingRod && (
            <Btn variant="ghost" size="sm" onClick={addFishingRod} style={{ width: '100%' }}>
              <Icon name="plus" size={15} /> Добавить удочку в скарб
            </Btn>
          )}
        </div>
      </Section>

      {window.FishingModal && (
        <window.FishingModal
          open={fishingOpen}
          onClose={() => setFishingOpen(false)}
          onTakeToInv={(item) => {
            patch((s) => ({
              inv: [
                ...s.inv,
                {
                  name: item.name,
                  note: 'выловлено удочкой · ' + item.shortNote,
                  icon: item.invIcon || 'scroll-unfurled',
                  cat: item.invCat || 'Прочее',
                },
              ],
            }));
          }}
          onAddOffering={() => patch((s) => ({ offerings: (s.offerings || 0) + 1 }))}
          imageGenEnabled={imageGenEnabled}
          onDrawCatch={(item) => {
            if (typeof openArtStudio !== 'function') return;
            openArtStudio({
              mode: 'catch',
              style: 'relic',
              allowStyleChoice: false,
              title: item.name,
              subject: item.name,
              extra: item.shortNote || '',
              artKey: 'catch:' + item.id,
            });
          }}
        />
      )}

      <Section
        title="Идея для мастера: Пушистый камень"
        subtitle="Не утверждено · на механику не влияет. Карманный «звёздный» грызун для отыгрыша."
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="art-thumb-btn"
            onClick={() => { setPetCopied(false); setPetModalOpen(true); }}
            aria-label="Открыть концепт питомца для мастера"
          >
            <img
              src="assets/pet-concept.jpg"
              alt="Пушистый камень: крошечный серый четырёхглазый грызун с сухарём рядом с Серым"
              className="art-thumb-img"
              style={{ maxHeight: 190 }}
            />
          </button>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
            Миниатюрный потомок древних роющих тварей, пришедших со звёзд. Кабан решил, что это младший брат Серого, который оброс мехом.
          </p>
        </div>
      </Section>

      <Modal open={petModalOpen} title="Предложение мастеру: питомец" onClose={() => setPetModalOpen(false)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{
            borderRadius: 'var(--r-2)',
            overflow: 'hidden',
            border: '1px solid var(--rule)',
            background: 'var(--bg)',
          }}>
            <img
              src="assets/pet-concept.jpg"
              alt="Пушистый камень рядом с Серым"
              style={{ display: 'block', width: '100%', height: 'auto', maxHeight: '46dvh', objectFit: 'contain' }}
            />
          </div>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--fg)' }}>
            Пепельный пылегрыз (Кабан зовёт его «Пушистый камень» или «Булыжик»)
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--fg-muted)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p style={{ margin: 0 }}>
              <strong style={{ color: 'var(--fg)' }}>Откуда в мире:</strong> в лоре Умирающей Земли полно измельчавших и мутировавших потомков древних существ, пришедших из иных миров. Это крошечный (с два кулака) потомок когда-то гигантских «звёздных» роющих зверей. Сам себя он искренне считает огромным и грозным.
            </p>
            <p style={{ margin: 0 }}>
              <strong style={{ color: 'var(--fg)' }}>Как встретились:</strong> Кабан закинул удочку в мутный затон и вытащил старый дырявый мешок / кусок коры, а оттуда вывалился мокрый серый комок с четырьмя глазками-бусинками. Ухватился за палец, откусил сухарь, увидел Серого, уважительно чихнул и полез в нагрудный мешочек.
            </p>
            <p style={{ margin: 0 }}>
              <strong style={{ color: 'var(--fg)' }}>Честный баланс (GURPS 4e):</strong> ноль боевой силы и ноль имбы (0–1 очко как питомец-талисман или просто Причуда [−1]). В бою прячется за пазухой. Польза чисто ролевая и на твоё усмотрение — например, пищит и лезет в карман перед камнепадом или чужой жутью (а может, просто просит сухарь).
            </p>
          </div>
          <Btn
            variant="prim"
            size="sm"
            onClick={() => {
              const pitch = 'Слушай, есть ролевая идея для Кабана (вообще без имбы и без бонусов в бою, чисто для атмосферы и комедии — 0 очков или причуда). По лору мира у нас же есть существа из иных миров. Пусть Кабан на привале выудит из затона старый мешок, а там — крошечный, с ладонь, пухлый серый четырёхглазый грызун, «миниатюрный потомок гигантского звёздного хомяка». В темноте он похож на камень, поэтому Кабан решит, что это младший брат Серого, который оброс мехом. В драке он ноль — прячется за пазухой, на механику не влияет, просто таскает в щеках сухари и гладкие камешки (а ты как мастер можешь иногда использовать его писк как наводку или просто шутку). Как тебе?';
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(pitch).then(() => setPetCopied(true)).catch(() => {});
              }
            }}
            style={{ width: '100%' }}
          >
            <Icon name={petCopied ? 'check' : 'share'} size={15} />
            <span>{petCopied ? 'Текст скопирован!' : 'Скопировать текст для мастера'}</span>
          </Btn>
        </div>
      </Modal>

      <Section
        title="Приношения Серому"
        subtitle="Гладкие камешки с пути — родня бога. Кабан их бережёт."
      >
        <Stepper
          label="Собрано камешков"
          value={state.offerings}
          onDec={() => patch((s) => ({ offerings: Math.max(0, s.offerings - 1) }))}
          onInc={() => patch((s) => ({ offerings: s.offerings + 1 }))}
        />
        <p style={{ margin: '12px 0 0', fontSize: 14, color: 'var(--fg-muted)', lineHeight: 1.5 }}>
          Долю добычи берёт не монетой: «Серому злато без надобности». Бери едой или камнем.
        </p>
      </Section>

      <SaveManager
        state={state}
        replace={replace}
        reset={reset}
        meta={meta}
        clearStorageError={clearStorageError}
        onExportPdf={onExportPdf}
        pdfBusy={pdfBusy}
        pdfStatus={pdfStatus}
        installPrompt={installPrompt}
        isStandalone={isStandalone}
        isIos={isIos}
        onClearInstallPrompt={onClearInstallPrompt}
      />
    </React.Fragment>
  );
};

const SaveManager = ({
  state,
  replace,
  reset,
  meta,
  clearStorageError,
  onExportPdf,
  pdfBusy,
  pdfStatus,
  installPrompt,
  isStandalone = false,
  isIos = false,
  onClearInstallPrompt,
}) => {
  const [msg, setMsg] = React.useState(null); // { kind: 'ok' | 'error', text }
  const [confirm, setConfirm] = React.useState(false);
  const fileRef = React.useRef(null);

  const doExport = async () => {
    setMsg(null);
    try {
      const r = await window.exportState(state);
      setMsg({
        kind: 'ok',
        text: r === 'shared'
          ? 'Отправлено — открой файл на другом устройстве и загрузи.'
          : r === 'downloaded'
            ? 'Файл сохранён. Перекинь его на другое устройство и загрузи.'
            : r === 'cancelled'
              ? 'Отменено.'
              : 'Готово.',
      });
    } catch (e) {
      setMsg({ kind: 'error', text: 'Не вышло сохранить файл.' });
    }
  };

  const doPreMigrationBackup = async () => {
    setMsg(null);
    try {
      const r = await window.exportPreMigrationBackup();
      setMsg({
        kind: 'ok',
        text: r === 'cancelled'
          ? 'Отменено.'
          : 'Исходная резервная копия (до обновления) сохранена.',
      });
    } catch (e) {
      setMsg({ kind: 'error', text: (e && e.message) || 'Не удалось выгрузить резервную копию.' });
    }
  };

  const onFile = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    setMsg(null);
    try {
      const candidate = await window.importState(f, state);
      const res = replace(candidate);
      if (res && !res.ok) {
        setMsg({ kind: 'error', text: res.error || 'Не удалось сохранить загруженный лист.' });
      } else {
        setMsg({ kind: 'ok', text: 'Загружено. Серый помнит всё.' });
      }
    } catch (err) {
      setMsg({
        kind: 'error',
        text: (err && err.message) ? 'Импорт отменён: ' + err.message : 'Не разобрал файл. Текущий лист не изменён.',
      });
    }
    e.target.value = '';
  };

  return (
    <Section
      title="Перенос, PDF и сброс"
      subtitle="Лист хранится в этом браузере. Выгрузи файл JSON для переноса или PDF для мастера."
    >
      {meta && meta.storageError && (
        <div role="alert" style={{
          marginBottom: 14,
          padding: '10px 12px',
          borderRadius: 'var(--r-2)',
          background: 'var(--danger-bg)',
          border: '1px solid var(--danger-ring)',
          color: 'var(--danger-hi)',
          fontSize: 13.5,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}>
          <Icon name="alert" size={18} />
          <span style={{ flex: 1 }}>{meta.storageError}</span>
          <button
            type="button"
            onClick={clearStorageError}
            aria-label="Скрыть ошибку хранения"
            style={{ border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 4 }}
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      )}

      {meta && meta.needsMigration && (
        <div style={{
          marginBottom: 14,
          padding: '12px',
          borderRadius: 'var(--r-2)',
          background: 'var(--surface)',
          border: '1px solid var(--rule)',
        }}>
          <div style={{ fontSize: 14, color: 'var(--fg)', marginBottom: 8, lineHeight: 1.45 }}>
            Обнаружено прежнее сохранение листа. При первом изменении оно автоматически обновится с резервной копией в памяти браузера.
          </div>
          <Btn variant="sec" size="sm" onClick={doPreMigrationBackup}>
            <Icon name="download" size={15} /> Скачать копию до обновления
          </Btn>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Btn variant="sec" onClick={onExportPdf} disabled={pdfBusy} style={{ width: '100%' }}>
          <Icon name="pdf" size={17} />
          <span>{pdfBusy ? 'Собираю лист…' : 'PDF для мастера'}</span>
        </Btn>

        {pdfStatus && (
          <div
            role={pdfStatus.kind === 'error' ? 'alert' : 'status'}
            style={{
              fontSize: 13.5,
              color: pdfStatus.kind === 'error' ? 'var(--danger-hi)' : 'var(--ok)',
              lineHeight: 1.4,
            }}
          >
            {pdfStatus.text}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Btn variant="prim" onClick={doExport} style={{ flex: 1 }}>
            <Icon name="download" size={16} /> Выгрузить · поделиться
          </Btn>
          <Btn variant="sec" onClick={() => fileRef.current && fileRef.current.click()} style={{ flex: 1 }}>
            <Icon name="upload" size={16} /> Загрузить из файла
          </Btn>
        </div>

        {!isStandalone && installPrompt && (
          <Btn
            variant="sec"
            onClick={async () => {
              try {
                installPrompt.prompt();
                await installPrompt.userChoice;
              } catch (e) {}
              if (typeof onClearInstallPrompt === 'function') onClearInstallPrompt();
            }}
            style={{ width: '100%' }}
          >
            <Icon name="download" size={16} /> Установить как приложение
          </Btn>
        )}

        {!isStandalone && !installPrompt && isIos && (
          <div style={{ fontSize: 13, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
            Чтобы поставить на экран iPhone: нажми «Поделиться» в Safari → «На экран „Домой“».
          </div>
        )}
      </div>

      <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} style={{ display: 'none' }} />

      {msg && (
        <div
          role={msg.kind === 'error' ? 'alert' : 'status'}
          style={{
            marginTop: 12,
            padding: '10px 12px',
            borderRadius: 'var(--r-1)',
            background: msg.kind === 'error' ? 'var(--danger-bg)' : 'var(--surface)',
            border: '1px solid ' + (msg.kind === 'error' ? 'var(--danger-ring)' : 'var(--rule)'),
            color: msg.kind === 'error' ? 'var(--danger-hi)' : 'var(--ok)',
            fontSize: 13.5,
            lineHeight: 1.45,
          }}
        >
          {msg.text}
        </div>
      )}

      <div style={{ height: 1, background: 'var(--hairline)', margin: '18px 0' }} />

      {!confirm ? (
        <Btn variant="danger" onClick={() => setConfirm(true)} style={{ width: '100%' }}>
          Забыть всё · начать заново
        </Btn>
      ) : (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 12px',
          borderRadius: 'var(--r-2)',
          background: 'var(--surface)',
          border: '1px solid var(--danger-ring)',
        }}>
          <span style={{ flex: 1, fontSize: 14, color: 'var(--fg)' }}>Точно стереть лист?</span>
          <Btn variant="ghost" size="sm" onClick={() => setConfirm(false)}>Нет</Btn>
          <Btn
            variant="danger"
            size="sm"
            onClick={() => {
              reset();
              setConfirm(false);
              setMsg({ kind: 'ok', text: 'Лист сброшен к началу.' });
            }}
          >
            Стереть
          </Btn>
        </div>
      )}
    </Section>
  );
};

const attrCellStyle = {
  width: '100%',
  textAlign: 'center',
  cursor: 'pointer',
  background: 'var(--surface)',
  border: '1px solid var(--rule)',
  borderRadius: 'var(--r-2)',
  padding: '12px 4px 10px',
};

const derivedCellStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--rule)',
  borderRadius: 'var(--r-2)',
  padding: '10px 6px',
  textAlign: 'center',
};

Object.assign(window, { SheetPage, GearPage });
