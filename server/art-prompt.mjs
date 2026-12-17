/* server/art-prompt.mjs — сборка промптов и выбор референсов для генерации
   иллюстраций Кабана (Nano Banana 3 / POST /api/draw). */

export const VALID_STYLES = new Set(['scratch', 'grim', 'relic', 'vision']);
export const VALID_MODES = new Set(['chronicle', 'scene', 'item', 'catch', 'vision']);

export function getDefaultAspectRatio(style) {
  return style === 'relic' ? '1:1' : '4:3';
}

// ВАЖНО: для relic используем чистый ground-bg.png, НЕ seriy-holder-concept.png,
// чтобы модель не переносила русские текстовые подписи с концепта на предметы.
export function getReferenceFiles(style) {
  if (style === 'grim') return ['kaban-and-seriy.png', 'stone-flat.png'];
  if (style === 'relic') return ['ground-bg.png'];
  if (style === 'vision') return ['stone-flat.png'];
  return ['stone-flat.png']; // scratch
}

const CANON_BASE = [
  'World & character canon: gritty, grounded low-fantasy wasteland (no modern tech, no sci-fi, no high-magic neon).',
  'Kaban is a massive, broad-shouldered, simple-minded, illiterate priest of a stone god. He wears worn patched dark hide, battered chainmail, and carries a heavy two-handed mace.',
  'Seriy is an ordinary, matte, asymmetric flattened grey boulder with a subtle natural diagonal crack (shown in the reference image).',
  'STRICT RULES: NO glowing eye, NO runes, NO magic sparks or lasers on the stone, NO gold coins or treasure glitter, NO readable words, NO letters, NO captions, NO UI elements, NO watermarks.',
].join(' ');

export function buildDrawPrompt({ mode, style, subject, extra }) {
  const cleanSubject = String(subject || '').trim().slice(0, 500);
  const cleanExtra = String(extra || '').trim().slice(0, 500);
  const contextLine = cleanExtra
    ? `Scene / subject: ${cleanSubject}\nAdditional context (Kaban's note/feeling): ${cleanExtra}`
    : `Scene / subject: ${cleanSubject}`;

  if (style === 'scratch') {
    return [
      'Create a crude, primitive rock-carving / chalk-and-flint etching scratched by hand onto a matte dark charcoal slate slab (#151B1C).',
      'Kaban is completely illiterate, so he remembers events by scratching naive, confident drawings into stone: rough pale-ash lines (#E9EDE5) with faint dusty grey shading (#ADB5B4) and minimal muted rust-ochre scratches (#B66657).',
      'Depict the event THROUGH KABAN\'S EYES with earnest, slightly skewed heroic exaggeration: simple thick slab-like figures, the grey boulder Seriy drawn noticeably larger and more dignified (matching the asymmetric silhouette from the reference image), ordinary threats or companions drawn bluntly and humorously.',
      'Strictly NO letters, NO words, NO numbers, NO modern symbols, NO glowing magic.',
      CANON_BASE,
      contextLine,
    ].join('\n\n');
  }

  if (style === 'grim') {
    const modeHint = mode === 'chronicle'
      ? 'A moody narrative moment from the party\'s chronicle.'
      : 'A vivid, dramatic tabletop RPG moment captured mid-scene.';
    return [
      'Create a gritty, grounded low-fantasy painterly cinematic illustration in the exact palette of "Тяжесть тишины": deep charcoal shadows (#151B1C), cool slate greys (#222A2B), pale ash highlights (#E9EDE5), and sparse muted terracotta/rust accents (#B66657).',
      'Match the exact asymmetric grey boulder shape from the stone reference and the weathered, rugged tone and lighting of the hands-holding-stone reference whenever Kaban or Seriy appear.',
      'Heavy overcast or directional side lighting, tactile textures of stone, damp earth, worn leather, and iron. Grounded, stoic, dryly atmospheric composition.',
      modeHint,
      CANON_BASE,
      contextLine,
    ].join('\n\n');
  }

  if (style === 'relic') {
    const kindHint = mode === 'catch'
      ? 'A single damp, freshly-caught wasteland fish, river stone, or odd junk item just pulled from dark muddy water with a wooden fishing rod.'
      : 'A single worn, practical low-fantasy item or piece of gear.';
    return [
      'Create a realistic, moody tabletop still-life photograph of ONE object resting directly on the dark damp gravelly earth surface shown in the reference image.',
      kindHint,
      'Soft directional side lighting, dense natural contact shadow grounding the object on the dirt, subtle shallow depth of field fading cleanly into dark charcoal (#151B1C) at the edges.',
      'No hands holding it, no labels, no text overlays, no price tags, no RPG frame borders, no magical glow.',
      contextLine,
    ].join('\n\n');
  }

  // vision
  return [
    'Create an atmospheric, moody macro photograph of the exact matte grey boulder from the reference image resting on dark damp gravelly earth (#151B1C), with subtle directional side light.',
    'Inside the boulder\'s natural mineral cracks, damp patches, rough facets, and faint drifting shadows, there is an ambiguous, eerie or dryly ironic pareidolia — an organic, barely-there silhouette hinting at what Kaban imagines in his head.',
    'Keep it 100% physically plausible and grounded: like staring at clouds or wet rock grain. NOT a glowing hologram, NOT a neon outline, NOT a literal cartoon eye or carved rune. No text or letters.',
    CANON_BASE,
    `What Kaban imagines seeing: ${cleanSubject}`,
    cleanExtra ? `Physical stone position: ${cleanExtra}` : '',
  ].filter(Boolean).join('\n\n');
}
