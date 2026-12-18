/* server/art-prompt.mjs — сборка промптов и выбор референсов для генерации
   иллюстраций Кабана (Nano Banana 3 / POST /api/draw).
   Мир: Умирающая Земля (тёмное фэнтези / меч и магия, доиндустриальный TL 0–3,
   по рассказу Владимира Яркина «Бог, что живёт в озере»). */

export const VALID_STYLES = new Set(['scratch', 'grim', 'relic', 'vision']);
export const VALID_MODES = new Set(['chronicle', 'scene', 'item', 'catch', 'vision']);

const HOLDER_SUBJECT_RE = /держал|оправ/i;
const HOLDER_UNLATCHED_RE = /(?:в\s+руках|в\s+ладон|на\s+земл|гада|расст[её]гнут|пуст\w*\s+держал|вынул|мешоч|метнул|бросил\s+сер)/iu;
const HOLDER_ASSEMBLED_RE = /(?:в\s+сборе|заст[её]гнут|на\s+плече|удар\w*\s+держал|размах\w*\s+держал|палиц)/iu;
const WHOLE_PARTY_RE = /(?:^|[^\p{L}])(?:отряд|спутник|команд|друз|товарищ|парти|втро[её]м|вчетвером|все\s+вместе)/iu;

export function resolveHolderVisualState({ mode, subject, extra, holderAssembled } = {}) {
  const combined = `${String(subject || '')} ${String(extra || '')}`.trim();
  if (mode === 'vision' || HOLDER_UNLATCHED_RE.test(combined)) return 'unlatched';
  if (HOLDER_ASSEMBLED_RE.test(combined)) return 'assembled';
  if (typeof holderAssembled === 'boolean') return holderAssembled ? 'assembled' : 'unlatched';
  return 'auto';
}

export const COMPANIONS = [
  {
    id: 'warrior',
    nameRu: 'Воин',
    file: 'ref-warrior.jpg',
    pattern: /(?:^|[^\p{L}])воин(?:а|у|ом|е)?(?=$|[^\p{L}])/iu,
    grimDesc: 'Companion "Воин" (Kaban\'s nickname because he cannot remember his real name): tall, muscular, grim dark-haired man with long straight loose black hair, light stubble, and a small forehead bruise/scrape. Wears a tattered long dirty-brown sleeveless coat/duster over a worn dark tunic, wrapped cloth forearms, a wide worn leather belt with a ragged draped cloth skirt/tunic-tails, small dark amulets on a cord around his neck, and worn flat-soled dark leather boots (NO modern lugged rubber soles or zippers). Wields a massive, crude, heavily rusted hand-forged iron cleaver-falchion blade. IMPORTANT: IGNORE the faint diagonal white watermark text across the middle of his reference photo — never reproduce any letters or URLs. Redraw him in the exact same gritty inked comic/graphic-novel style as Kaban (NOT photorealistic).',
    scratchDesc: 'Companion "Воин": tall grim man with long straight loose black hair, ragged long coat, and a huge crude cleaver blade.',
  },
  {
    id: 'priestess',
    nameRu: 'Жрица',
    file: 'ref-priestess.jpg',
    pattern: /(?:^|[^\p{L}])жриц(?:а|ы|е|у|ей|ею)?(?=$|[^\p{L}])/iu,
    grimDesc: 'Companion "Жрица" (Kaban\'s nickname): fierce, stern young woman with a completely shaved bald head and thin symmetrical dark ritual scars/marks above her eyebrows and on her cheeks. Wears a coarse pale linen shirt with rolled sleeves, a worn brown stitched leather cuirass with round hammered metal bosses and a cross-strap, a single layered leather/metal pauldron on her right shoulder, leather tassets over dark trousers, and a riveted metal-and-leather bracer on her left forearm. Carries a round wooden plank shield with an iron boss and rim in her right hand, and a short straight hand-forged iron sword in her left hand. Redraw her in the exact same gritty inked comic/graphic-novel style as Kaban (NOT photorealistic, and keep her lighting muted overcast like the Dying Earth — NOT bright orange desert sunlight).',
    scratchDesc: 'Companion "Жрица": stern bald woman with tiny marks on her cheeks, round wooden shield, and short sword.',
  },
  {
    id: 'witch',
    nameRu: 'Колдунья',
    file: 'ref-witch.jpg',
    pattern: /(?:^|[^\p{L}])колдунь(?:я|и|е|ю|ей|ею)?(?=$|[^\p{L}])/iu,
    grimDesc: 'Companion "Колдунья" (Kaban\'s nickname): serious young woman with tousled shoulder-length dark brown hair, faint scratches on her cheeks, a small earring in her left ear, and a round carved pendant/amulet on a cord. Wears a weathered dark olive-grey hooded wool cloak over a dark laced leather vest and rough pale linen tunic, worn leather bracers/wraps, and dark leather boots. Carries a simple wooden recurve bow and a fur-trimmed leather quiver of feathered arrows over her back, a straight sword in a leather scabbard at her hip, and a round leather-strapped metal/leather canteen on her belt (render strictly as weathered hammered iron/leather, never modern plastic/aluminum). Redraw her in the exact same gritty inked comic/graphic-novel style as Kaban (NOT photorealistic).',
    scratchDesc: 'Companion "Колдунья": woman with messy shoulder-length dark hair, hooded cloak, wooden bow and quiver on her back.',
  },
];

export function detectCompanions(text) {
  const src = String(text || '').trim();
  if (!src) return [];
  if (WHOLE_PARTY_RE.test(src)) {
    return COMPANIONS.slice();
  }
  const found = [];
  for (const c of COMPANIONS) {
    if (c.pattern.test(src)) found.push(c);
  }
  return found;
}

export function getDefaultAspectRatio(style) {
  return style === 'relic' ? '1:1' : '4:3';
}

// ВАЖНО: никогда не передаём seriy-holder-concept.png (на нём русские текстовые подписи).
// Для «Держала Серого» используется очищенный ref-holder.jpg без текста.
// Спутники подключаются автоматически, если их прозвища (или слово «отряд/спутники») есть в тексте.
export function getReferenceFiles(style, subject) {
  const companions = (style === 'grim' || style === 'scratch') ? detectCompanions(subject) : [];
  const compFiles = companions.map((c) => c.file);

  if (style === 'grim') {
    return ['ref-kaban-sheet.jpg', 'ref-kaban-scene.jpg', 'stone-flat.png', 'ref-holder.jpg', ...compFiles];
  }
  if (style === 'scratch') {
    return ['ref-kaban-sheet.jpg', 'stone-flat.png', 'ref-holder.jpg', ...compFiles];
  }
  if (style === 'relic') {
    if (HOLDER_SUBJECT_RE.test(String(subject || ''))) {
      return ['ground-bg.png', 'ref-holder.jpg'];
    }
    return ['ground-bg.png'];
  }
  if (style === 'vision') {
    return ['ref-kaban-sheet.jpg', 'ref-kaban-scene.jpg', 'stone-flat.png', 'ref-holder.jpg', ...detectCompanions(subject).map((c) => c.file)];
  }
  return ['ref-kaban-sheet.jpg', 'stone-flat.png', 'ref-holder.jpg', ...compFiles];
}

export const WORLD_CANON = [
  'World & era: bleak, ancient Dying Earth dark weird fantasy / sword-and-sorcery — millions of years in the far future, after countless human and non-human civilizations rose, fell, and turned completely to dust.',
  'Planet & sky: exhausted, barren, dying world; receding oceans; thinning atmosphere; a weak sun hidden behind perpetual heavy grey overcast haze by day; multiple dim moons in the cold night sky.',
  'The Grey Lands (Серые земли): desolate cracked grey-brown earth, scarce dirty murky water, sparse twisted dead trees and scrub, savage tribal settlements (barbarian Bronze and Iron Age life), and weathered ancient ruins of vanished human and non-human races — eroded cyclopean stone monoliths, crumbling basalt slabs, broken masonry arches, half-buried alien pillars. NEVER draw 20th/21st-century concrete apartment buildings, rectangular window grids, asphalt roads, or exposed steel rebar.',
  'Ancient decadent cities (ONLY if the scene explicitly mentions a city, temple, or Хоазар): asymmetric towering stone/masonry hive-structures riddled with tiny windows, multi-tier narrow bridges over twisted labyrinthine alleys, perimeter towers with twisted spires burning with dim corpse-pale light, titanic stepped-pyramid temples of black basalt slabs, and copper/bronze braziers or small lamps with eerie faint greenish eldritch flame.',
  'Fauna & horrors: rare mutated/ancient unrecognizable beasts and otherworldly horrors (such as masked temple guards or blind crimson-robed cultists) — grounded and eerie, never glossy sci-fi or comic-book neon monsters.',
].join(' ');

export const MATERIAL_CULTURE = [
  'Strict pre-industrial material culture (Stone, Bronze, Iron Age, and early medieval, GURPS TL 0–3): everyday humanity lives at a primitive tribal-to-early-medieval level. Every item, tool, weapon, and garment is hand-crafted, worn, uneven, and weathered.',
  'ALLOWED materials ONLY: crooked or hand-carved raw wood, chipped or weathered stone, bone, horn, rawhide, hand-tanned stitched leather, coarse fur and hide, rough-spun linen or wool, frayed braided hemp twine, animal sinew, horsehair, dry reed, bark, goose quill, rough clay/terracotta pottery, hammered dented copper, bronze, crude hand-forged dark or rusty iron, bent pewter, beeswax or tallow, pine pitch.',
  'STRICTLY FORBIDDEN (ZERO modern or industrial artifacts anywhere): NO plastic, NO rubber, NO fiberglass, NO carbon fiber, NO nylon or synthetic cord, NO machined aluminum, NO stainless steel, NO chrome, NO fishing spinning reels, NO fishing-rod metal or ceramic line guides/rings/eyelets, NO telescopic poles, NO cork/foam/rubber grips, NO factory-made screws/bolts/nuts/gears/springs, NO zippers, NO Velcro, NO duct tape, NO molded-sole boots, NO tin cans, NO modern screw-top glass or metal bottles/canteens, NO firearms, NO electricity, NO wires, NO watches, NO printed labels, NO modern concrete slabs, NO exposed steel rebar.',
  'Primitive equivalent translation (translate ANY generic Russian or English everyday object word into a TL 0–2 hand-crafted equivalent): fishing rod ("удочка") = a single crooked, roughly peeled raw wooden sapling branch pole with coarse braided hemp twine or animal sinew tied straight to the tip, a tiny carved dry-bark/reed/goose-quill float, a small tied pebble sinker, and a crude carved bone, thorn, or bent hand-forged rusty iron hook (NO reel, NO rings/guides, NO telescopic segments); knife ("нож") = rough hand-forged dark iron blade with wrapped rawhide, wood, or bone grip; waterskin/flask ("бурдюк", "фляга") = hand-stitched oiled leather waterskin with carved wooden stopper and twine strap; lamp/torch ("лампа", "фонарь", "факел") = pitch-soaked rag torch on wood or small hammered copper/bronze oil lamp; boot ("сапог") = hand-stitched worn leather/rawhide boot with flat stitched leather sole; rope/line ("верёвка", "леска") = frayed braided hemp twine, animal sinew, or horsehair; bowl/spoon ("миска", "ложка") = hammered dented copper/bronze, rough clay, carved wood, or bent pewter; nail/hook/tool ("гвоздь", "крюк") = uneven square-shanked hand-forged hammered iron or bronze; bag/pouch ("сумка", "мешок") = rough-stitched leather pouch or coarse burlap sack with rawhide drawstring.',
].join(' ');

const CANON_BASE = [
  WORLD_CANON,
  MATERIAL_CULTURE,
  'Kaban: massive, broad-shouldered, simple-minded, illiterate man in his late 20s to early 30s from the Grey Lands. Clean-shaven or very faint light stubble (NO full beard). Short cropped sandy-brown hair. Distinct vertical scar crossing his right eye and upper cheek. Wears a jagged, patchy brown fur pelt mantle draped over a worn muted olive-grey tunic, tied cloth belt, brown leather chest sling pouch/bib carrying Seriy against his chest, cloth-wrapped forearms and shins, and simple worn flat-soled dark leather boots. (Only draw a helmet or chainmail armor if the scene text explicitly mentions them.)',
  'Seriy: an ordinary, matte, asymmetric rough grey boulder with a subtle natural diagonal crack. Strictly mundane plain rock — NO glowing eye, NO runes, NO magic sparks, NO light emanating from it.',
  'Weapon ("Держало Серого"): Kaban\'s removable hand-forged dark-iron mace cradle on a short weathered dark-wood handle, holding Seriy intact inside its curved hinged iron jaws. Whenever Kaban wields a mace or fights with the assembled weapon, depict this exact iron-cradle stone mace (NOT a generic spiked morningstar); when walking, resting, or praying peacefully, he carries his simple rough wooden walking staff or keeps Seriy in his chest pouch or on the ground for divination.',
  'SINGLE SERIY RULE (CRITICAL — NEVER VIOLATE): There is strictly ONE boulder Seriy in the entire world. NEVER draw two grey boulders on the same image! NEVER show Seriy both in Kaban\'s hands/pouch/on the ground AND locked inside "Держало Серого" at the same time! The two states are strictly mutually exclusive: (A) if Seriy is held in Kaban\'s hands, kept in his chest pouch, lying on the ground, thrown, or used for divination, then "Держало Серого" (if shown anywhere in the frame) MUST be UNLATCHED, OPEN (hinged curved top arch swung open), and COMPLETELY EMPTY with ZERO rock inside; (B) if Seriy is locked inside the closed assembled mace "Держало Серого", then Kaban\'s hands (other than holding the mace handle) and chest pouch MUST NOT hold a second stone, and there MUST NOT be a second Seriy on the ground.',
  'Eerie lighting note: dim corpse-pale spire light or faint greenish brazier flame may appear ONLY when the scene explicitly depicts an ancient city, temple, or eldritch shrine — NEVER on Kaban, Seriy, or ordinary everyday gear.',
  'STRICT RULES: NO gold coins or glossy treasure glitter, NO readable words, NO letters, NO numbers, NO captions, NO UI elements, NO watermarks, NO URLs, NO corner sparkle logos, NO reference-sheet layout, NO duplicate poses, NO inset close-up boxes, NO callout arrows.',
].join(' ');

function buildHolderStateDirective(state) {
  if (state === 'unlatched') {
    return 'HOLDER & SERIY STATE FOR THIS SCENE: Seriy is OUT of the holder (in Kaban\'s hands, chest pouch, or on the ground). If "Держало Серого" appears anywhere in the scene (on the ground, leaning against a rock, or at his belt), its forged iron cradle MUST be UNLATCHED, OPEN (hinged arch swung up), and COMPLETELY EMPTY with NO stone inside! NEVER draw a second stone inside the holder.';
  }
  if (state === 'assembled') {
    return 'HOLDER & SERIY STATE FOR THIS SCENE: Seriy is LOCKED INSIDE the closed forged-iron cradle of "Держало Серого" (assembled mace). Do NOT draw any second grey boulder in Kaban\'s other hand, chest pouch, or on the ground — his chest pouch is flat and empty.';
  }
  return 'HOLDER & SERIY STATE FOR THIS SCENE: Keep strictly ONE Seriy in the entire frame: either locked inside the closed holder (with empty chest pouch and no stone in hands/ground), OR out in Kaban\'s hands/ground/pouch (with the holder, if visible, unlatched, open, and completely empty).';
}

export function buildDrawPrompt({ mode, style, subject, extra, holderAssembled }) {
  const cleanSubject = String(subject || '').trim().slice(0, 500);
  const cleanExtra = String(extra || '').trim().slice(0, 500);
  const combinedText = `${cleanSubject} ${cleanExtra}`.trim();
  const holderState = resolveHolderVisualState({ mode, subject: cleanSubject, extra: cleanExtra, holderAssembled });
  const holderDirective = buildHolderStateDirective(holderState);
  const contextLine = cleanExtra
    ? `Scene / subject: ${cleanSubject}\nAdditional context (Kaban's note/feeling): ${cleanExtra}`
    : `Scene / subject: ${cleanSubject}`;

  if (style === 'scratch') {
    const companions = detectCompanions(combinedText);
    const totalRefs = 3 + companions.length;
    const compLines = companions.map((c, idx) => `(${4 + idx}) ${c.scratchDesc}`).join(' ');
    return [
      'Create a crude, primitive rock-carving / chalk-and-flint etching scratched by hand onto a matte dark charcoal slate slab (#151B1C).',
      'Kaban is completely illiterate, so he remembers events by scratching naive, confident drawings into stone: rough pale-ash lines (#E9EDE5) with faint dusty grey shading (#ADB5B4) and minimal muted rust-ochre scratches (#B66657).',
      `Use the ${totalRefs} attached references: (1) Kaban's character sheet — keep his clean-shaven square jaw (NO beard), short cropped hair, tiny vertical scratch-scar over one eye, jagged fur mantle, and chest pouch; (2) Seriy's asymmetric grey boulder with diagonal crack — drawn noticeably larger and more dignified in Kaban's naive heroic eyes; (3) the SAME single iron-cradle holder ("Держало Серого") shown in two mutually exclusive states (assembled on the left, unlatched and empty on the right) — if a weapon appears, draw strictly ONE Seriy (never both loose and inside the holder!).${compLines ? ' ' + compLines : ''}`,
      holderDirective,
      'Depict a SINGLE scene through Kaban\'s eyes with earnest, slightly skewed heroic exaggeration. Keep every depicted object strictly pre-industrial (wood, stone, bone, twine, iron). Do NOT draw reference-sheet boxes or duplicate figures. Strictly NO letters, NO words, NO numbers, NO modern symbols, NO glowing magic.',
      CANON_BASE,
      contextLine,
    ].join('\n\n');
  }

  if (style === 'grim') {
    const companions = detectCompanions(combinedText);
    const totalRefs = 4 + companions.length;
    const modeHint = mode === 'vision'
      ? 'This illustrates a STONE DIVINATION moment: do NOT draw just a close-up of a lone rock! Depict the FULL dramatic or dryly ironic SCENE/SITUATION implied by Kaban\'s question and interpretation, with Kaban (and any mentioned companions) acting out the physical divination outcome right inside that setting: if the stone landed flat (ровно/одобряет), Kaban looks calmly resolute and ready to act; if on its edge (на бок/тревожится), he pauses alert and wary; if it simply lies silent (просто лежит/молчит), he squats scratching his head in deadpan bewilderment over the stone; if it rolled away (укатился/гневается), he lunges/runs urgently after the rolling boulder. Seriy sits on the ground (or rolls) as a small part of the wider scene, NOT a macro close-up.'
      : (mode === 'chronicle'
        ? 'A moody narrative moment from the party\'s chronicle in this Dying Earth world.'
        : 'A vivid, dramatic dark-fantasy tabletop RPG moment captured mid-scene.');
    const bgPeopleRule = companions.length > 0
      ? 'IMPORTANT: IGNORE the 3 generic background figures in Reference 2 — depict ONLY the named companion(s) listed in the references below using their exact personal reference photos!'
      : 'Omit the background figures from Reference 2 unless other people are mentioned.';
    const compRefsBlock = companions.map((c, idx) => `Reference ${5 + idx}: ${c.grimDesc}`).join('\n\n');

    return [
      `Create a single gritty, grounded inked comic / graphic-novel painterly illustration matching the ${totalRefs} attached references:`,
      'Reference 1 (character sheet): Kaban\'s exact face, vertical right-eye scar, clean-shaven jaw (NO beard), short sandy-brown hair, broad build, and fur-mantle outfit with chest pouch. Draw ONE single cohesive scene with ONE Kaban — do NOT reproduce the turnaround layout, duplicate figure, inset close-up boxes, or callout leader lines.',
      `Reference 2 (art-style & mood reference ONLY): match its gritty inked comic/graphic-novel painterly art style (crisp dark ink outlines, muted desaturated earth/slate/charcoal tones), cracked dry earth, dead trees, and bleak overcast mood. IMPORTANT: do NOT copy the modern-looking boxy rectangular concrete apartment buildings from Reference 2's background! Instead, for backgrounds depict either desolate empty Grey Lands or ancient weathered Dying Earth ruins — eroded cyclopean stone monoliths, crumbling basalt and masonry arches, half-buried strange alien pillars, or distant asymmetric twisted-spire hive-towers. ZERO modern rectangular concrete apartment blocks, ZERO window grids, ZERO exposed steel rebar. ${bgPeopleRule}`,
      'Reference 3 (stone): Seriy\'s exact matte grey boulder silhouette and natural diagonal crack.',
      'Reference 4 (holder mace — two states of the SAME single item): "Держало Серого" — Kaban\'s removable hand-forged dark-iron mace cradle with weathered dark-wood handle. Reference 4 shows it in TWO mutually exclusive states: assembled with Seriy locked inside (left), and unlatched/open/empty when Seriy is taken out (right). NEVER draw both stones at once — Seriy is strictly ONE unique boulder!',
      holderDirective,
      compRefsBlock,
      'UNIFIED ART STYLE: Every single character in the scene (including any companion taken from a photorealistic reference photo) MUST be rendered in the exact same cohesive gritty inked comic/graphic-novel painterly style with unified muted overcast lighting — never paste a photorealistic figure into an inked illustration.',
      'Heavy overcast grey haze or directional side lighting, moody subdued palette blending Reference 2 with deep charcoal (#151B1C), cool slate grey (#222A2B), pale ash highlights (#E9EDE5), and sparse muted rust accents (#B66657).',
      modeHint,
      CANON_BASE,
      contextLine,
    ].filter(Boolean).join('\n\n');
  }

  if (style === 'relic') {
    const isHolder = HOLDER_SUBJECT_RE.test(cleanSubject);
    const kindHint = mode === 'catch'
      ? 'A single damp, freshly-caught murky-water Dying Earth river fish (plain or subtly archaic/strange), river pebble, or primitive hand-crafted pre-industrial scrap item just pulled from dark muddy water with a crooked wooden branch pole. Never modern trash, plastic, or tin cans.'
      : 'A single worn, practical, hand-crafted pre-industrial Dying Earth (Stone, Bronze, or Iron Age, TL 0–3) item or piece of tribal/early-medieval gear. Apply the primitive equivalent translation strictly (for example, a fishing rod MUST be a single crooked raw wooden sapling pole with coarse braided twine tied straight to the tip, a tiny bark/quill float, pebble sinker, and bone or bent crude-iron hook — NEVER a spinning reel, guides/rings, or telescopic rod).';
    const holderHint = isHolder
      ? 'The second attached reference image shows the exact shape of "Держало Серого" — the hand-forged dark-iron hinged mace cradle on a short dark-wood handle holding Seriy intact. Depict it faithfully.'
      : '';
    return [
      'Create a realistic, moody tabletop still-life photograph of ONE ancient, hand-crafted, pre-industrial object resting directly on the dark damp gravelly earth surface shown in the first attached reference image.',
      WORLD_CANON,
      MATERIAL_CULTURE,
      kindHint,
      holderHint,
      'Soft directional side lighting, dense natural contact shadow grounding the object on the dirt, subtle shallow depth of field fading cleanly into dark charcoal (#151B1C) at the edges.',
      'No hands holding it, no labels, no text overlays, no price tags, no RPG frame borders, no magical glow, no watermarks.',
      contextLine,
    ].filter(Boolean).join('\n\n');
  }

  // vision (fallback — перенаправляем на полноценную сцену ситуации гадания, а не макрофото камня)
  return buildDrawPrompt({ mode: 'vision', style: 'grim', subject, extra });
}
