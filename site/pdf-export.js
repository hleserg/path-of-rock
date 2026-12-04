/* pdf-export.js — клиентская генерация иллюстрированного A4 PDF «PDF для мастера»
   на базе pdf-lib + @pdf-lib/fontkit со встроенными кириллическими шрифтами Golos Text.
   Работает целиком в браузере (и тестируется в Node), делает неизменяемый снимок
   актуального состояния и не мутирует данные персонажа. */

(function (globalScope) {
  const PAGE_W = 595.28; // A4 pt
  const PAGE_H = 841.89;
  const MARGIN_X = 38;
  const MARGIN_TOP = 38;
  const MARGIN_BOTTOM = 50;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;

  function rgb01(PDFLib, r, g, b) {
    return PDFLib.rgb(r / 255, g / 255, b / 255);
  }

  function formatMoscowDate(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Moscow',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const map = {};
    parts.forEach((p) => { map[p.type] = p.value; });
    const iso = `${map.year}-${map.month}-${map.day}`;
    const ru = `${map.day}.${map.month}.${map.year}`;
    return { iso, ru };
  }

  // Безопасная нормализация текста: сохраняем переносы строк, заменяем неподдерживаемые символы,
  // чтобы сборка PDF никогда не падала на произвольном пользовательском тексте.
  function sanitizeForFont(text, font) {
    const raw = String(text == null ? '' : text)
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\t/g, '  ');
    if (!font || typeof font.encodeText !== 'function') return raw;

    let out = '';
    for (const ch of raw) {
      if (ch === '\n') {
        out += '\n';
        continue;
      }
      try {
        font.encodeText(ch);
        out += ch;
      } catch (e) {
        if (ch === '−') out += '-';
        else if (ch === '–' || ch === '—') out += '-';
        else if (ch === '«' || ch === '»') out += '"';
        else if (ch === '·') out += '-';
        else out += '?';
      }
    }
    return out;
  }

  function wrapLines(text, font, size, maxWidth) {
    const safe = sanitizeForFont(text, font);
    const paragraphs = safe.split('\n');
    const result = [];

    for (const para of paragraphs) {
      const trimmedRight = para.replace(/\s+$/g, '');
      if (!trimmedRight) {
        result.push('');
        continue;
      }
      const words = trimmedRight.split(/\s+/);
      let line = '';

      for (const word of words) {
        const candidate = line ? line + ' ' + word : word;
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
          line = candidate;
        } else {
          if (line) {
            result.push(line);
            line = '';
          }
          // Слишком длинное слово переносим по символам
          if (font.widthOfTextAtSize(word, size) > maxWidth) {
            let chunk = '';
            for (const ch of word) {
              const nextChunk = chunk + ch;
              if (chunk && font.widthOfTextAtSize(nextChunk, size) > maxWidth) {
                result.push(chunk);
                chunk = ch;
              } else {
                chunk = nextChunk;
              }
            }
            line = chunk;
          } else {
            line = word;
          }
        }
      }
      if (line) result.push(line);
    }

    return result.length ? result : [''];
  }

  function drawRoundedRectPath(page, PDFLib, x, y, w, h, r, fillColor, borderColor, borderWidth) {
    const rad = Math.min(r, w / 2, h / 2);
    // В PDF (0,0) снизу-слева, а SVG path в pdf-lib рисуется с координатами от верхнего левого угла yTop
    // Поэтому используем простое аккуратное скругление через SVG path с y = y + h
    const d = [
      `M ${rad} 0`,
      `L ${w - rad} 0`,
      `Q ${w} 0 ${w} ${rad}`,
      `L ${w} ${h - rad}`,
      `Q ${w} ${h} ${w - rad} ${h}`,
      `L ${rad} ${h}`,
      `Q 0 ${h} 0 ${h - rad}`,
      `L 0 ${rad}`,
      `Q 0 0 ${rad} 0`,
      'Z',
    ].join(' ');

    const opts = {
      x,
      y: y + h,
      scale: 1,
    };
    if (fillColor) opts.color = fillColor;
    if (borderColor) {
      opts.borderColor = borderColor;
      opts.borderWidth = borderWidth || 0.75;
    }
    page.drawSvgPath(d, opts);
  }

  function makeImmutableSnapshot(input) {
    const char = JSON.parse(JSON.stringify(input.char));
    const state = JSON.parse(JSON.stringify(input.state));
    const proposals = input.proposals ? JSON.parse(JSON.stringify(input.proposals)) : null;
    return { char, state, proposals };
  }

  async function buildKabanPdfBytes(options) {
    const PDFLib = options.PDFLib || globalScope.PDFLib;
    const fontkit = options.fontkit || globalScope.fontkit;
    if (!PDFLib || !fontkit) {
      throw new Error('Библиотеки PDF (pdf-lib / fontkit) не загружены.');
    }

    const loadAsset = options.loadAsset;
    if (typeof loadAsset !== 'function') {
      throw new Error('Не передан загрузчик ресурсов PDF.');
    }

    const snapshot = makeImmutableSnapshot(options);
    const { char, state, proposals } = snapshot;
    const dateInfo = formatMoscowDate(options.now || new Date());

    // 1. Загружаем встроенные кириллические шрифты Golos Text
    const [fontRegBytes, fontSemiBytes, fontBoldBytes] = await Promise.all([
      loadAsset('fonts/golos-text-400.ttf'),
      loadAsset('fonts/golos-text-600.ttf'),
      loadAsset('fonts/golos-text-700.ttf'),
    ]);

    // 2. Пытаемся загрузить иллюстрации; их отсутствие не должно прерывать сборку PDF
    const missingImages = [];
    async function tryLoadImage(path) {
      try {
        const bytes = await loadAsset(path);
        if (!bytes || bytes.byteLength === 0) throw new Error('Пустой файл');
        return bytes;
      } catch (e) {
        missingImages.push(path);
        return null;
      }
    }

    const [heroImgBytes, holderImgBytes] = await Promise.all([
      tryLoadImage('assets/kaban-and-seriy.png'),
      tryLoadImage('assets/seriy-holder-concept.png'),
    ]);

    const pdfDoc = await PDFLib.PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);

    pdfDoc.setTitle(`${char.name} — лист персонажа GURPS 4e`);
    pdfDoc.setSubject('Лист персонажа для мастера');
    pdfDoc.setCreator('Путь Камня · Лист Кабана');

    const fontReg = await pdfDoc.embedFont(fontRegBytes);
    const fontSemi = await pdfDoc.embedFont(fontSemiBytes);
    const fontBold = await pdfDoc.embedFont(fontBoldBytes);

    let heroImg = null;
    let holderImg = null;
    if (heroImgBytes) {
      try { heroImg = await pdfDoc.embedPng(heroImgBytes); } catch (e) { missingImages.push('assets/kaban-and-seriy.png'); }
    }
    if (holderImgBytes) {
      try { holderImg = await pdfDoc.embedPng(holderImgBytes); } catch (e) { missingImages.push('assets/seriy-holder-concept.png'); }
    }

    // Палитра «Тяжесть тишины» для светлого печатного листа с угольной шапкой
    const C = {
      charcoal: rgb01(PDFLib, 21, 27, 28),      // #151B1C
      charcoalAlt: rgb01(PDFLib, 34, 42, 43),   // #222A2B
      ink: rgb01(PDFLib, 21, 27, 28),           // #151B1C
      muted: rgb01(PDFLib, 90, 101, 102),       // #5A6566
      faint: rgb01(PDFLib, 130, 140, 141),
      bannerFg: rgb01(PDFLib, 233, 237, 229),   // #E9EDE5
      bannerSub: rgb01(PDFLib, 173, 181, 180),  // #ADB5B4
      surface: rgb01(PDFLib, 242, 244, 240),    // #F2F4F0
      surfaceAlt: rgb01(PDFLib, 235, 239, 234), // #EBEFEA
      rule: rgb01(PDFLib, 210, 216, 214),       // #D2D8D6
      ruleStrong: rgb01(PDFLib, 175, 184, 182),
      accent: rgb01(PDFLib, 75, 94, 87),        // спокойный серо-зелёный
      danger: rgb01(PDFLib, 168, 78, 63),       // приглушённый красный #A84E3F
      dangerBg: rgb01(PDFLib, 249, 239, 237),
      white: rgb01(PDFLib, 255, 255, 255),
    };

    // Менеджер страниц и курсора сверху вниз (topY уменьшается от PAGE_H - MARGIN_TOP до MARGIN_BOTTOM)
    const pages = [];
    const pageFooters = [];
    let page = null;
    let cursorY = 0;

    function newPage(footerTitle) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      pages.push(page);
      pageFooters.push(footerTitle || `${char.name} / ЛИСТ ДЛЯ МАСТЕРА`);
      cursorY = PAGE_H - MARGIN_TOP;
      return page;
    }

    function ensureSpace(neededHeight, footerTitle) {
      if (!page || cursorY - neededHeight < MARGIN_BOTTOM) {
        newPage(footerTitle || pageFooters[pageFooters.length - 1]);
        return true;
      }
      return false;
    }

    function drawText(text, x, yBaseline, opts) {
      const f = (opts && opts.font) || fontReg;
      const s = (opts && opts.size) || 10;
      const color = (opts && opts.color) || C.ink;
      const safe = sanitizeForFont(text, f);
      let drawX = x;
      if (opts && opts.align === 'right') {
        drawX = x - f.widthOfTextAtSize(safe, s);
      } else if (opts && opts.align === 'center') {
        drawX = x - f.widthOfTextAtSize(safe, s) / 2;
      }
      page.drawText(safe, { x: drawX, y: yBaseline, size: s, font: f, color });
    }

    function drawParagraph(text, x, maxW, opts) {
      const f = (opts && opts.font) || fontReg;
      const s = (opts && opts.size) || 10;
      const lh = (opts && opts.lineHeight) || s * 1.42;
      const color = (opts && opts.color) || C.ink;
      const lines = wrapLines(text, f, s, maxW);
      for (const ln of lines) {
        ensureSpace(lh + 2);
        if (ln) {
          drawText(ln, x, cursorY - s, { font: f, size: s, color });
        }
        cursorY -= lh;
      }
      return lines.length * lh;
    }

    function drawHLine(y, color, thickness, x1, x2) {
      page.drawLine({
        start: { x: x1 != null ? x1 : MARGIN_X, y },
        end: { x: x2 != null ? x2 : PAGE_W - MARGIN_X, y },
        thickness: thickness || 0.7,
        color: color || C.rule,
      });
    }

    function drawSectionHeading(title, rightText, minFollowingSpace) {
      // Не оставляем заголовок один внизу страницы
      ensureSpace(26 + (minFollowingSpace || 44));
      drawText(title, MARGIN_X, cursorY - 15, { font: fontBold, size: 15, color: C.ink });
      if (rightText != null && rightText !== '') {
        drawText(String(rightText), PAGE_W - MARGIN_X, cursorY - 13, {
          font: fontSemi,
          size: 9.5,
          color: C.muted,
          align: 'right',
        });
      }
      cursorY -= 24;
    }

    // =========================================================================
    // СТРАНИЦА 1: ШАПКА, ХАРАКТЕРИСТИКИ, ЖИЗНЕННЫЕ ПОКАЗАТЕЛИ, НАВЫКИ, УРОН/СТРАХ
    // =========================================================================
    newPage(`${char.name} / ЛИСТ ДЛЯ МАСТЕРА`);

    // Тёмная угольная скруглённая шапка как в образце
    const bannerH = 172;
    const bannerY = cursorY - bannerH;
    drawRoundedRectPath(page, PDFLib, MARGIN_X, bannerY, CONTENT_W, bannerH, 10, C.charcoal);

    if (heroImg) {
      const imgBoxW = 248;
      const imgBoxH = bannerH - 12;
      const scale = Math.min(imgBoxW / heroImg.width, imgBoxH / heroImg.height);
      const drawW = heroImg.width * scale;
      const drawH = heroImg.height * scale;
      const imgX = MARGIN_X + CONTENT_W - drawW - 10;
      const imgY = bannerY + (bannerH - drawH) / 2;
      page.drawImage(heroImg, { x: imgX, y: imgY, width: drawW, height: drawH });
    }

    const bannerTextMaxW = heroImg ? CONTENT_W - 266 : CONTENT_W - 40;
    const bx = MARGIN_X + 22;
    drawText('ПУТЬ КАМНЯ / GURPS 4E', bx, bannerY + bannerH - 26, {
      font: fontSemi,
      size: 8.5,
      color: C.bannerSub,
    });
    drawText(char.name, bx, bannerY + bannerH - 68, {
      font: fontBold,
      size: 36,
      color: C.bannerFg,
    });
    drawText(char.epithet, bx, bannerY + bannerH - 92, {
      font: fontReg,
      size: 11.5,
      color: C.bannerSub,
    });

    const mottoLines = wrapLines('«Ну пошли. Серый поможет».', fontSemi, 11.5, bannerTextMaxW);
    let my = bannerY + 46;
    for (const ln of mottoLines) {
      drawText(ln, bx, my, { font: fontSemi, size: 11.5, color: C.bannerFg });
      my -= 15;
    }

    if (!heroImg) {
      drawText('Иллюстрация шапки недоступна — текстовая версия', bx, bannerY + 14, {
        font: fontReg,
        size: 8,
        color: C.bannerSub,
      });
    }

    cursorY = bannerY - 16;

    // 4 базовые характеристики (карточки на светлом серо-каменном фоне)
    const attrLabels = {
      'СЛ': 'СЛ / СИЛА',
      'ЛВ': 'ЛВ / ЛОВКОСТЬ',
      'ИНт': 'ИНТ / ИНТЕЛЛЕКТ',
      'ЗД': 'ЗД / ЗДОРОВЬЕ',
    };
    const gap = 10;
    const cardW = (CONTENT_W - gap * 3) / 4;
    const cardH = 62;
    const cardY = cursorY - cardH;

    char.attrs.forEach((a, idx) => {
      const cx = MARGIN_X + idx * (cardW + gap);
      drawRoundedRectPath(page, PDFLib, cx, cardY, cardW, cardH, 7, C.surface);
      drawText(attrLabels[a.k] || a.k.toUpperCase(), cx + 11, cardY + cardH - 17, {
        font: fontSemi,
        size: 7.5,
        color: C.muted,
      });
      drawText(String(a.v), cx + 11, cardY + 14, {
        font: fontBold,
        size: 24,
        color: C.ink,
      });
      drawText(String(a.cp || ''), cx + cardW - 11, cardY + 17, {
        font: fontSemi,
        size: 9.5,
        color: C.muted,
        align: 'right',
      });
    });

    cursorY = cardY - 16;

    // Актуальные ОЖ/ОУ + Воля + Восприятие
    const derivedMap = {};
    (char.derived || []).forEach((d) => { derivedMap[d.k] = d.v; });

    const vitalsRow = [
      { label: 'ОЖ / ЗДОРОВЬЕ', val: `${state.hp}/${char.hpMax}`, danger: state.hp <= char.hpMax / 3 },
      { label: 'ОУ / УСТАЛОСТЬ', val: `${state.fp}/${char.fpMax}`, danger: state.fp <= Math.floor(char.fpMax / 3) },
      { label: 'ВОЛЯ', val: String(derivedMap['Воля'] || '13') },
      { label: 'ВОСПРИЯТИЕ', val: String(derivedMap['Восприятие'] || '9') },
    ];
    const col4W = CONTENT_W / 4;
    vitalsRow.forEach((v, i) => {
      const vx = MARGIN_X + i * col4W;
      drawText(v.label, vx, cursorY - 9, { font: fontSemi, size: 7.5, color: C.muted });
      drawText(v.val, vx, cursorY - 32, {
        font: fontBold,
        size: 21,
        color: v.danger ? C.danger : C.ink,
      });
    });
    cursorY -= 44;
    drawHLine(cursorY, C.rule, 0.7);
    cursorY -= 12;

    // Производные и защиты (5 колонок)
    const secRow = [
      { label: 'СКОРОСТЬ', val: String(derivedMap['Скорость'] || '6.0') },
      { label: 'ДВИЖЕНИЕ', val: String(derivedMap['Движение'] || '6') },
      { label: 'УВОРОТ', val: String(derivedMap['Уворот'] || '9') },
      { label: 'ПАРИР. КУЛАК / БУЛАВА', val: `${derivedMap['Парир. кулак'] || '9'} / 9` },
      { label: 'СУ (БРОНЯ / ШКУРА)', val: `${char.dr} / 2` },
    ];
    const col5W = CONTENT_W / 5;
    secRow.forEach((v, i) => {
      const vx = MARGIN_X + i * col5W;
      drawText(v.label, vx, cursorY - 8, { font: fontSemi, size: 7.2, color: C.muted });
      drawText(v.val, vx, cursorY - 26, { font: fontBold, size: 15.5, color: C.ink });
    });
    cursorY -= 36;

    // Активные состояния (если есть)
    const activeConds = [];
    const condLabels = { reel: 'Шатается', stun: 'Оглушён', prone: 'Лежит', lost: 'Серый потерян' };
    if (state.conds) {
      Object.keys(condLabels).forEach((k) => {
        if (state.conds[k]) activeConds.push(condLabels[k]);
      });
    }
    if (state.thrown) activeConds.push('Серый брошен во врага');

    if (activeConds.length > 0) {
      const boxH = 24;
      drawRoundedRectPath(page, PDFLib, MARGIN_X, cursorY - boxH, CONTENT_W, boxH, 5, C.dangerBg, C.danger, 0.6);
      drawText('Активные состояния на момент выгрузки: ' + activeConds.join(', '), MARGIN_X + 10, cursorY - 15.5, {
        font: fontSemi,
        size: 9,
        color: C.danger,
      });
      cursorY -= boxH + 8;
    }

    // Примечание о нагрузке и защите
    drawParagraph(char.loadNote, MARGIN_X, CONTENT_W, { font: fontReg, size: 8.5, lineHeight: 12, color: C.muted });
    drawParagraph(char.defenseNote, MARGIN_X, CONTENT_W, { font: fontReg, size: 8.5, lineHeight: 12, color: C.muted });
    cursorY -= 10;

    // НАВЫКИ — двухколоночная таблица для компактности и повторением шапки при переносе
    drawSectionHeading('Навыки', String((char.skills || []).length), 70);

    const skills = char.skills || [];
    const colGap = 24;
    const halfW = (CONTENT_W - colGap) / 2;
    const leftCount = Math.ceil(skills.length / 2);
    const leftSkills = skills.slice(0, leftCount);
    const rightSkills = skills.slice(leftCount);

    function drawSkillsHeader() {
      drawText('НАВЫК', MARGIN_X, cursorY - 9, { font: fontSemi, size: 7.5, color: C.muted });
      drawText('УРОВЕНЬ', MARGIN_X + halfW, cursorY - 9, { font: fontSemi, size: 7.5, color: C.muted, align: 'right' });
      drawText('НАВЫК', MARGIN_X + halfW + colGap, cursorY - 9, { font: fontSemi, size: 7.5, color: C.muted });
      drawText('УРОВЕНЬ', PAGE_W - MARGIN_X, cursorY - 9, { font: fontSemi, size: 7.5, color: C.muted, align: 'right' });
      cursorY -= 14;
      drawHLine(cursorY, C.ruleStrong, 0.7, MARGIN_X, MARGIN_X + halfW);
      drawHLine(cursorY, C.ruleStrong, 0.7, MARGIN_X + halfW + colGap, PAGE_W - MARGIN_X);
      cursorY -= 4;
    }

    drawSkillsHeader();

    for (let i = 0; i < leftCount; i++) {
      const sL = leftSkills[i];
      const sR = rightSkills[i];
      const lLines = sL ? wrapLines(`${sL.name} (${sL.diff})`, fontReg, 9.8, halfW - 34) : [];
      const rLines = sR ? wrapLines(`${sR.name} (${sR.diff})`, fontReg, 9.8, halfW - 34) : [];
      const maxLines = Math.max(lLines.length, rLines.length, 1);
      const rowH = maxLines * 13 + 8;

      if (ensureSpace(rowH + 8)) {
        drawSkillsHeader();
      }

      if (sL) {
        lLines.forEach((ln, li) => {
          drawText(ln, MARGIN_X, cursorY - 12 - li * 13, { font: fontReg, size: 9.8, color: C.ink });
        });
        drawText(String(sL.lvl), MARGIN_X + halfW, cursorY - 12, {
          font: fontBold,
          size: 11,
          color: C.ink,
          align: 'right',
        });
        drawHLine(cursorY - rowH + 2, C.rule, 0.5, MARGIN_X, MARGIN_X + halfW);
      }

      if (sR) {
        const rx = MARGIN_X + halfW + colGap;
        rLines.forEach((ln, li) => {
          drawText(ln, rx, cursorY - 12 - li * 13, { font: fontReg, size: 9.8, color: C.ink });
        });
        drawText(String(sR.lvl), PAGE_W - MARGIN_X, cursorY - 12, {
          font: fontBold,
          size: 11,
          color: C.ink,
          align: 'right',
        });
        drawHLine(cursorY - rowH + 2, C.rule, 0.5, rx, PAGE_W - MARGIN_X);
      }

      cursorY -= rowH;
    }

    cursorY -= 14;

    // Блок Урон с Ударной силой 2 + Бросок страха
    const summaryH = 64;
    ensureSpace(summaryH + 8);
    const sumY = cursorY - summaryH;
    drawRoundedRectPath(page, PDFLib, MARGIN_X, sumY, CONTENT_W, summaryH, 8, C.surface);

    const midX = MARGIN_X + CONTENT_W * 0.62;
    drawText('УРОН С УДАРНОЙ СИЛОЙ 2', MARGIN_X + 14, sumY + summaryH - 16, { font: fontSemi, size: 7.5, color: C.muted });
    drawText('СЛ 18', MARGIN_X + 14, sumY + 20, { font: fontBold, size: 17, color: C.ink });
    drawText('Прямой: 1d+2 · Амплитудный: 3d', MARGIN_X + 76, sumY + 28, { font: fontSemi, size: 9.5, color: C.ink });
    drawText('СЛ 16 + Ударная сила 2 [GURPS 4e, с. 16, 88–89]', MARGIN_X + 76, sumY + 13, { font: fontReg, size: 7.8, color: C.muted });

    drawText('БРОСОК СТРАХА', midX, sumY + summaryH - 16, { font: fontSemi, size: 7.5, color: C.muted });
    drawText('17 + модификаторы', midX, sumY + 28, { font: fontBold, size: 10.5, color: C.ink });
    drawText('Воля 13 + Бесстрашие 4. Итог ≤ 13.', midX, sumY + 13, { font: fontReg, size: 7.8, color: C.muted });

    // =========================================================================
    // СТРАНИЦА 2: ЧЕРТЫ, ПРИЧУДЫ И ПРЕДЛОЖЕНИЯ МАСТЕРУ ПОСЛЕ СЕССИИ
    // =========================================================================
    newPage(`${char.name} / ЧЕРТЫ И РАЗВИТИЕ`);

    drawText('ПУТЬ КАМНЯ / ХАРАКТЕР И РАЗВИТИЕ', MARGIN_X, cursorY - 9, { font: fontSemi, size: 8, color: C.muted });
    drawText('Серый молчит. Кабан верит.', MARGIN_X, cursorY - 34, { font: fontBold, size: 22, color: C.ink });
    drawText('Актуальные преимущества, недостатки и все пять причуд листа.', MARGIN_X, cursorY - 50, { font: fontReg, size: 9.5, color: C.muted });
    cursorY -= 66;

    // Преимущества и Недостатки в 2 сбалансированные колонки (или с переносом на след. страницу)
    const advs = char.advantages || [];
    const diss = char.disadvantages || [];
    const traitRows = Math.max(advs.length, diss.length);

    function drawTraitsHeader() {
      drawText('Преимущества', MARGIN_X, cursorY - 14, { font: fontBold, size: 13.5, color: C.ink });
      drawText('Недостатки', MARGIN_X + halfW + colGap, cursorY - 14, { font: fontBold, size: 13.5, color: C.ink });
      cursorY -= 22;
      drawHLine(cursorY, C.ruleStrong, 0.7, MARGIN_X, MARGIN_X + halfW);
      drawHLine(cursorY, C.ruleStrong, 0.7, MARGIN_X + halfW + colGap, PAGE_W - MARGIN_X);
      cursorY -= 4;
    }

    ensureSpace(64);
    drawTraitsHeader();

    for (let i = 0; i < traitRows; i++) {
      const a = advs[i];
      const d = diss[i];
      const aLines = a ? wrapLines(a.name, fontSemi, 9.5, halfW - 36) : [];
      const dLines = d ? wrapLines(d.name, fontSemi, 9.5, halfW - 36) : [];
      const rowH = Math.max(aLines.length, dLines.length, 1) * 13 + 8;

      if (ensureSpace(rowH + 6)) {
        drawTraitsHeader();
      }

      if (a) {
        aLines.forEach((ln, li) => {
          drawText(ln, MARGIN_X, cursorY - 11 - li * 13, { font: fontSemi, size: 9.5, color: C.ink });
        });
        drawText(String(a.pts || ''), MARGIN_X + halfW, cursorY - 11, {
          font: fontReg,
          size: 9.5,
          color: C.muted,
          align: 'right',
        });
        drawHLine(cursorY - rowH + 2, C.rule, 0.5, MARGIN_X, MARGIN_X + halfW);
      }

      if (d) {
        const rx = MARGIN_X + halfW + colGap;
        dLines.forEach((ln, li) => {
          drawText(ln, rx, cursorY - 11 - li * 13, { font: fontSemi, size: 9.5, color: C.ink });
        });
        drawText(String(d.pts || ''), PAGE_W - MARGIN_X, cursorY - 11, {
          font: fontReg,
          size: 9.5,
          color: C.muted,
          align: 'right',
        });
        drawHLine(cursorY - rowH + 2, C.rule, 0.5, rx, PAGE_W - MARGIN_X);
      }

      cursorY -= rowH;
    }

    cursorY -= 12;

    // Причуды (ВСЕ 5, включая «Косится на магов»)
    drawSectionHeading('Причуды', '−5 по листу', 26);
    const quirksText = (char.quirks || []).join(' · ') + '.';
    drawParagraph(quirksText, MARGIN_X, CONTENT_W, { font: fontReg, size: 9.8, lineHeight: 14, color: C.ink });
    cursorY -= 16;

    // Явно подписанный блок неутверждённых предложений мастеру (Высокая цель + резерв очков)
    if (proposals && proposals.higherPurpose) {
      const hp = proposals.higherPurpose;
      const formLines = wrapLines(hp.formulation, fontBold, 11.5, CONTENT_W - 34);
      const ruleLines = wrapLines(hp.ruleNote, fontReg, 9, CONTENT_W - 34);
      const cavLines = wrapLines(hp.caveat, fontReg, 8.5, CONTENT_W - 34);
      const resLines = proposals.pointsReserve
        ? wrapLines(`Очки за сессию: ${proposals.sessionPointsEarned} (не потрачены). ${proposals.pointsReserve.note}`, fontReg, 8.5, CONTENT_W - 34)
        : [];
      const boxH = 44 + formLines.length * 15 + ruleLines.length * 12.5 + cavLines.length * 12 + resLines.length * 12 + 16;

      ensureSpace(boxH + 10);
      const boxY = cursorY - boxH;
      drawRoundedRectPath(page, PDFLib, MARGIN_X, boxY, CONTENT_W, boxH, 8, C.surface);
      page.drawRectangle({
        x: MARGIN_X,
        y: boxY + 8,
        width: 3.5,
        height: boxH - 16,
        color: C.accent,
      });

      let ty = cursorY - 16;
      drawText('ПОСЛЕ СЕССИИ / НА СОГЛАСОВАНИЕ МАСТЕРУ (НЕ УТВЕРЖДЕНО)', MARGIN_X + 16, ty, {
        font: fontSemi,
        size: 7.8,
        color: C.accent,
      });
      drawText(hp.cost || '', PAGE_W - MARGIN_X - 14, ty - 14, {
        font: fontSemi,
        size: 9.5,
        color: C.muted,
        align: 'right',
      });
      ty -= 18;
      drawText(hp.title, MARGIN_X + 16, ty, { font: fontBold, size: 15, color: C.ink });
      ty -= 18;

      formLines.forEach((ln) => {
        drawText(ln, MARGIN_X + 16, ty, { font: fontBold, size: 11.5, color: C.ink });
        ty -= 15;
      });
      ty -= 2;
      ruleLines.forEach((ln) => {
        drawText(ln, MARGIN_X + 16, ty, { font: fontReg, size: 9, color: C.ink });
        ty -= 12.5;
      });
      ty -= 3;
      cavLines.forEach((ln) => {
        drawText(ln, MARGIN_X + 16, ty, { font: fontSemi, size: 8.5, color: C.muted });
        ty -= 12;
      });
      if (resLines.length) {
        ty -= 3;
        resLines.forEach((ln) => {
          drawText(ln, MARGIN_X + 16, ty, { font: fontReg, size: 8.5, color: C.muted });
          ty -= 12;
        });
      }

      cursorY = boxY - 10;
    }

    // =========================================================================
    // СТРАНИЦА 3: АКТУАЛЬНОЕ ОРУЖИЕ И СНАРЯЖЕНИЕ (ЖИВОЙ СНИМОК)
    // =========================================================================
    newPage(`${char.name} / ОРУЖИЕ И СКАРБ`);

    drawText('ПУТЬ КАМНЯ / ДЕЙСТВУЮЩИЙ ИНВЕНТАРЬ', MARGIN_X, cursorY - 9, { font: fontSemi, size: 8, color: C.muted });
    drawText('Оружие и скарб Кабана', MARGIN_X, cursorY - 34, { font: fontBold, size: 22, color: C.ink });
    drawText('Только предметы и атаки, реально имеющиеся на листе на момент выгрузки.', MARGIN_X, cursorY - 50, { font: fontReg, size: 9.5, color: C.muted });
    cursorY -= 66;

    // АКТУАЛЬНОЕ ОРУЖИЕ (из char.attacks — без неподтверждённой оправы)
    drawSectionHeading('Актуальное оружие и атаки', 'действующий лист', 58);

    const atkCols = [
      { label: 'АТАКА', x: MARGIN_X, w: 140 },
      { label: 'НАВЫК', x: MARGIN_X + 144, w: 112 },
      { label: 'УРОН', x: MARGIN_X + 260, w: 62 },
      { label: 'ПРИМЕЧАНИЕ', x: MARGIN_X + 326, w: CONTENT_W - 326 },
    ];

    function drawAttackHeader() {
      atkCols.forEach((c) => {
        drawText(c.label, c.x, cursorY - 9, { font: fontSemi, size: 7.5, color: C.muted });
      });
      cursorY -= 13;
      drawHLine(cursorY, C.ruleStrong, 0.7);
      cursorY -= 4;
    }

    drawAttackHeader();
    (char.attacks || []).forEach((a) => {
      const nameL = wrapLines(a.name, fontSemi, 9.5, atkCols[0].w);
      const skillL = wrapLines(`${a.skill} ${a.target}`, fontReg, 9.5, atkCols[1].w);
      const dmgL = wrapLines(a.dmg, fontBold, 9.5, atkCols[2].w);
      const tipL = wrapLines(a.tip || '—', fontReg, 9, atkCols[3].w);
      const maxL = Math.max(nameL.length, skillL.length, dmgL.length, tipL.length, 1);
      const rowH = maxL * 12.5 + 8;

      if (ensureSpace(rowH + 6)) {
        drawAttackHeader();
      }
      nameL.forEach((ln, li) => drawText(ln, atkCols[0].x, cursorY - 11 - li * 12.5, { font: fontSemi, size: 9.5, color: C.ink }));
      skillL.forEach((ln, li) => drawText(ln, atkCols[1].x, cursorY - 11 - li * 12.5, { font: fontReg, size: 9.5, color: C.ink }));
      dmgL.forEach((ln, li) => drawText(ln, atkCols[2].x, cursorY - 11 - li * 12.5, { font: fontBold, size: 9.5, color: C.ink }));
      tipL.forEach((ln, li) => drawText(ln, atkCols[3].x, cursorY - 11 - li * 12.5, { font: fontReg, size: 9, color: C.muted }));
      drawHLine(cursorY - rowH + 2, C.rule, 0.5);
      cursorY -= rowH;
    });

    cursorY -= 16;

    // АКТУАЛЬНОЕ СНАРЯЖЕНИЕ (живые данные из state.inv + state.offerings)
    const invItems = Array.isArray(state.inv) ? state.inv : [];
    const offeringsText = `Приношения Серому: ${typeof state.offerings === 'number' ? state.offerings : 0} камешков`;
    drawSectionHeading('Актуальный скарб', offeringsText, 58);

    const invCols = [
      { label: 'КАТЕГОРИЯ', x: MARGIN_X, w: 78 },
      { label: 'ПРЕДМЕТ', x: MARGIN_X + 84, w: 224 },
      { label: 'ПОДРОБНОСТИ', x: MARGIN_X + 314, w: CONTENT_W - 314 },
    ];

    function drawInvHeader() {
      invCols.forEach((c) => {
        drawText(c.label, c.x, cursorY - 9, { font: fontSemi, size: 7.5, color: C.muted });
      });
      cursorY -= 13;
      drawHLine(cursorY, C.ruleStrong, 0.7);
      cursorY -= 4;
    }

    drawInvHeader();
    if (invItems.length === 0) {
      drawParagraph('Снаряжение не указано.', MARGIN_X, CONTENT_W, { font: fontReg, size: 9.5, color: C.muted });
    } else {
      invItems.forEach((it) => {
        const catL = wrapLines(it.cat || 'Прочее', fontSemi, 8.5, invCols[0].w);
        const nameL = wrapLines(it.name || '', it.sacred ? fontBold : fontReg, 9.5, invCols[1].w);
        const noteL = wrapLines(it.note || '—', fontReg, 9, invCols[2].w);
        const maxL = Math.max(catL.length, nameL.length, noteL.length, 1);
        const rowH = maxL * 12.5 + 7;

        if (ensureSpace(rowH + 6)) {
          drawInvHeader();
        }
        catL.forEach((ln, li) => drawText(ln, invCols[0].x, cursorY - 11 - li * 12.5, { font: fontSemi, size: 8.5, color: C.muted }));
        nameL.forEach((ln, li) => drawText(ln, invCols[1].x, cursorY - 11 - li * 12.5, { font: it.sacred ? fontBold : fontReg, size: 9.5, color: C.ink }));
        noteL.forEach((ln, li) => drawText(ln, invCols[2].x, cursorY - 11 - li * 12.5, { font: fontReg, size: 9, color: C.muted }));
        drawHLine(cursorY - rowH + 2, C.rule, 0.5);
        cursorY -= rowH;
      });
    }

    // =========================================================================
    // ФИНАЛЬНАЯ СТРАНИЦА: ХУДОЖЕСТВЕННЫЙ КОНЦЕПТ ОПРАВЫ («ДЕРЖАЛО СЕРОГО»)
    // =========================================================================
    if (proposals && proposals.holderConcept) {
      const hc = proposals.holderConcept;
      newPage(`${char.name} / КОНЦЕПТ ОПРАВЫ`);

      drawText('ПУТЬ КАМНЯ / КОНЦЕПТ НА РЕШЕНИЕ МАСТЕРА (НЕ УТВЕРЖДЕНО)', MARGIN_X, cursorY - 9, {
        font: fontSemi,
        size: 8,
        color: C.accent,
      });
      drawText(`${hc.title} — концепт съёмной оправы`, MARGIN_X, cursorY - 34, {
        font: fontBold,
        size: 21,
        color: C.ink,
      });
      drawText('Предмет не получен в игре, не входит в текущий инвентарь и атаки.', MARGIN_X, cursorY - 50, {
        font: fontReg,
        size: 9.5,
        color: C.muted,
      });
      cursorY -= 64;

      if (holderImg) {
        const maxImgH = 310;
        const scale = Math.min(CONTENT_W / holderImg.width, maxImgH / holderImg.height);
        const drawW = holderImg.width * scale;
        const drawH = holderImg.height * scale;
        const imgX = MARGIN_X + (CONTENT_W - drawW) / 2;
        const imgY = cursorY - drawH;
        page.drawImage(holderImg, { x: imgX, y: imgY, width: drawW, height: drawH });
        cursorY = imgY - 14;
      } else {
        const noticeH = 44;
        drawRoundedRectPath(page, PDFLib, MARGIN_X, cursorY - noticeH, CONTENT_W, noticeH, 6, C.surface, C.rule, 0.7);
        drawText('Иллюстрация концепта недоступна — сохранена полная текстовая версия.', MARGIN_X + 14, cursorY - 26, {
          font: fontReg,
          size: 9.5,
          color: C.muted,
        });
        cursorY -= noticeH + 14;
      }

      drawParagraph(`Художественный концепт. ${hc.motto}`, MARGIN_X, CONTENT_W, {
        font: fontSemi,
        size: 10,
        lineHeight: 14,
        color: C.muted,
      });
      cursorY -= 4;
      drawParagraph(hc.description, MARGIN_X, CONTENT_W, {
        font: fontReg,
        size: 10,
        lineHeight: 14.5,
        color: C.ink,
      });
      cursorY -= 14;

      // Табличный ориентир (явно обозначен как неутверждённый вариант для мастера)
      drawSectionHeading('Ориентир для мастера: одноручная палица (не утверждено)', '', 96);
      drawParagraph(hc.tableNote, MARGIN_X, CONTENT_W, {
        font: fontReg,
        size: 9,
        lineHeight: 13,
        color: C.muted,
      });
      cursorY -= 8;

      const prof = hc.referenceProfile || [];
      if (prof.length > 0) {
        const pH = 54;
        ensureSpace(pH + 12);
        const pY = cursorY - pH;
        drawRoundedRectPath(page, PDFLib, MARGIN_X, pY, CONTENT_W, pH, 7, C.surface);
        const colWidths = [108, 134, 82, 82, 88];
        let px = MARGIN_X + 14;
        prof.forEach((cell, idx) => {
          drawText(cell.label, px, pY + pH - 16, { font: fontSemi, size: 7.2, color: C.muted });
          drawText(cell.value, px, pY + 14, { font: fontBold, size: 14, color: C.ink });
          px += colWidths[idx] || 90;
        });
        cursorY = pY - 12;
      }

      drawParagraph(
        '* Урон ориентира: амп 3d при СЛ 18 + 3 от палицы. Н — несбалансированная. Масса, качество и способ получения нестандартной съёмной оправы не утверждены и определяются мастером в рамках кампании.',
        MARGIN_X,
        CONTENT_W,
        { font: fontReg, size: 8.5, lineHeight: 12.5, color: C.muted }
      );
      cursorY -= 12;

      // Строки для решения мастера
      ensureSpace(64);
      drawHLine(cursorY, C.ruleStrong, 0.7);
      cursorY -= 14;
      drawText('РЕШЕНИЕ МАСТЕРА ПО ПРЕДМЕТУ', MARGIN_X, cursorY - 9, { font: fontSemi, size: 8, color: C.muted });
      cursorY -= 20;
      (hc.decisionFields || []).forEach((line) => {
        drawParagraph(line, MARGIN_X, CONTENT_W, { font: fontReg, size: 9.2, lineHeight: 17, color: C.ink });
      });
    }

    // =========================================================================
    // КОЛОНТИТУЛЫ НА ВСЕХ СТРАНИЦАХ (имя персонажа, дата Europe/Moscow, i / N)
    // =========================================================================
    const totalPages = pages.length;
    pages.forEach((p, idx) => {
      const yLine = 34;
      const yText = 21;
      p.drawLine({
        start: { x: MARGIN_X, y: yLine },
        end: { x: PAGE_W - MARGIN_X, y: yLine },
        thickness: 0.6,
        color: C.rule,
      });
      const leftLabel = sanitizeForFont(pageFooters[idx] || `${char.name} / ЛИСТ ДЛЯ МАСТЕРА`, fontSemi);
      const centerLabel = sanitizeForFont(dateInfo.ru, fontReg);
      const rightLabel = sanitizeForFont(`${idx + 1} / ${totalPages}`, fontSemi);

      p.drawText(leftLabel, { x: MARGIN_X, y: yText, size: 8, font: fontSemi, color: C.muted });
      p.drawText(centerLabel, {
        x: PAGE_W / 2 - fontReg.widthOfTextAtSize(centerLabel, 8) / 2,
        y: yText,
        size: 8,
        font: fontReg,
        color: C.muted,
      });
      p.drawText(rightLabel, {
        x: PAGE_W - MARGIN_X - fontSemi.widthOfTextAtSize(rightLabel, 8),
        y: yText,
        size: 8,
        font: fontSemi,
        color: C.muted,
      });
    });

    const bytes = await pdfDoc.save();
    return {
      bytes,
      filename: `kaban-character-sheet-${dateInfo.iso}.pdf`,
      pageCount: totalPages,
      moscowDate: dateInfo,
      missingImages,
    };
  }

  async function browserLoadAsset(relativePath) {
    const resp = await fetch(relativePath);
    if (!resp.ok) {
      throw new Error(`Не удалось загрузить ресурс ${relativePath} (${resp.status})`);
    }
    return new Uint8Array(await resp.arrayBuffer());
  }

  async function exportKabanPdf({ char, state, proposals }) {
    const res = await buildKabanPdfBytes({
      char: char || globalScope.CHAR,
      state,
      proposals: proposals !== undefined ? proposals : globalScope.GM_PROPOSALS,
      PDFLib: globalScope.PDFLib,
      fontkit: globalScope.fontkit,
      loadAsset: browserLoadAsset,
    });

    const blob = new Blob([res.bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    return res;
  }

  const PdfExportCore = {
    formatMoscowDate,
    wrapLines,
    buildKabanPdfBytes,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PdfExportCore;
  }
  globalScope.PdfExportCore = PdfExportCore;
  globalScope.exportKabanPdf = exportKabanPdf;
})(typeof window !== 'undefined' ? window : globalThis);
