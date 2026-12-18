const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ASSETS_DIR = path.join(__dirname, '..', 'site', 'assets');
const ArtStore = require(path.join(__dirname, '..', 'site', 'art-store.js'));

let artPrompt;
let serverMod;
let kabanPrompt;

test.before(async () => {
  artPrompt = await import(pathToFileURL(path.join(__dirname, '..', 'server', 'art-prompt.mjs')).href);
  serverMod = await import(pathToFileURL(path.join(__dirname, '..', 'server', 'index.mjs')).href);
  kabanPrompt = await import(pathToFileURL(path.join(__dirname, '..', 'server', 'kaban-prompt.mjs')).href);
});

test('getReferenceFiles returns clean existing refs for all 4 styles without seriy-holder-concept.png', () => {
  const checked = new Set();
  for (const style of ['scratch', 'grim', 'relic', 'vision']) {
    const refs = artPrompt.getReferenceFiles(style);
    assert.ok(Array.isArray(refs) && refs.length >= 1, `Expected refs for style=${style}`);
    assert.ok(
      !refs.includes('seriy-holder-concept.png'),
      `Style ${style} must NOT include seriy-holder-concept.png`
    );
    refs.forEach((f) => checked.add(f));
  }
  assert.deepEqual(artPrompt.getReferenceFiles('grim'), [
    'ref-kaban-sheet.jpg',
    'ref-kaban-scene.jpg',
    'stone-flat.png',
    'ref-holder.jpg',
  ]);
  assert.deepEqual(artPrompt.getReferenceFiles('scratch'), [
    'ref-kaban-sheet.jpg',
    'stone-flat.png',
    'ref-holder.jpg',
  ]);
  assert.deepEqual(artPrompt.getReferenceFiles('relic'), ['ground-bg.png']);
  assert.deepEqual(artPrompt.getReferenceFiles('relic', 'Обычный ржавый гвоздь'), ['ground-bg.png']);
  assert.deepEqual(artPrompt.getReferenceFiles('relic', 'Держало Серого'), ['ground-bg.png', 'ref-holder.jpg']);
  assert.deepEqual(artPrompt.getReferenceFiles('relic', 'Кованая оправа'), ['ground-bg.png', 'ref-holder.jpg']);
  assert.deepEqual(artPrompt.getReferenceFiles('vision'), [
    'ref-kaban-sheet.jpg',
    'ref-kaban-scene.jpg',
    'stone-flat.png',
    'ref-holder.jpg',
  ]);

  for (const filename of checked) {
    assert.ok(fs.existsSync(path.join(ASSETS_DIR, filename)), `Missing asset file: ${filename}`);
  }
});

test('ArtStore key helpers normalize base keys and scope allowStyleChoice keys', () => {
  assert.equal(ArtStore.getBaseArtKey('entry:abc:scratch'), 'entry:abc');
  assert.equal(ArtStore.getBaseArtKey('entry:abc:grim'), 'entry:abc');
  assert.equal(ArtStore.getBaseArtKey('entry:abc'), 'entry:abc');
  assert.equal(ArtStore.getBaseArtKey('scene:atk-123:grim'), 'scene:atk-123');
  assert.equal(ArtStore.getBaseArtKey('item:удочка'), 'item:удочка');

  assert.equal(ArtStore.getStyledArtKey('entry:abc', 'scratch', true), 'entry:abc:scratch');
  assert.equal(ArtStore.getStyledArtKey('entry:abc:scratch', 'grim', true), 'entry:abc:grim');
  assert.equal(ArtStore.getStyledArtKey('entry:abc:grim', 'relic', true), 'entry:abc');
  assert.equal(ArtStore.getStyledArtKey('item:удочка', 'relic', false), 'item:удочка');
  assert.equal(ArtStore.getStyledArtKey('catch:roach', 'grim', false), 'catch:roach');
  assert.equal(ArtStore.getStyledArtKey('vision:5', 'vision', false), 'vision:5');
  assert.equal(ArtStore.getStyledArtKey('', 'grim', true), '');

  assert.equal(ArtStore.getArtVariantStyle({ key: 'entry:1:grim', meta: { style: 'scratch' } }), 'grim');
  assert.equal(ArtStore.getArtVariantStyle({ key: 'entry:1', meta: { style: 'grim' } }), 'grim');
  assert.equal(ArtStore.getArtVariantStyle({ key: 'entry:1', meta: {} }), '');
});

test('ArtStore.groupArtVariants keeps legacy + new styles together and deduplicates same style', () => {
  const groups = ArtStore.groupArtVariants([
    { key: 'entry:1', updatedAt: 100, meta: { style: 'grim' }, blob: 'legacy-grim' },
    { key: 'entry:1:scratch', updatedAt: 200, meta: { style: 'scratch' }, blob: 'new-scratch' },
    { key: 'entry:2', updatedAt: 300, meta: { style: 'grim' }, blob: 'legacy-dup' },
    { key: 'entry:2:grim', updatedAt: 250, meta: { style: 'grim' }, blob: 'suffixed-grim' },
    { key: 'entry:3', updatedAt: 50, meta: {}, blob: 'legacy-unknown' },
  ]);

  assert.equal(groups.length, 3);
  // Sorted by updatedAt desc: entry:2 (250) -> entry:1 (200) -> entry:3 (50)
  assert.equal(groups[0].baseKey, 'entry:2');
  assert.equal(groups[0].variants.grim.key, 'entry:2:grim');
  assert.equal(groups[0].variants.grim.blob, 'suffixed-grim');
  assert.equal(groups[0].latest.key, 'entry:2:grim');
  assert.equal(groups[0].updatedAt, 250);

  assert.equal(groups[1].baseKey, 'entry:1');
  assert.equal(groups[1].variants.grim.key, 'entry:1');
  assert.equal(groups[1].variants.scratch.key, 'entry:1:scratch');
  assert.equal(groups[1].latest.key, 'entry:1:scratch');
  assert.equal(groups[1].updatedAt, 200);

  assert.equal(groups[2].baseKey, 'entry:3');
  assert.equal(groups[2].variants._single.key, 'entry:3');
  assert.equal(groups[2].latest.key, 'entry:3');
});

test('buildDrawPrompt generates distinct prompts for all 4 styles and forbids text/letters', () => {
  const outputs = {};
  for (const style of ['scratch', 'grim', 'relic', 'vision']) {
    const prompt = artPrompt.buildDrawPrompt({
      mode: style === 'relic' ? 'catch' : style === 'vision' ? 'vision' : 'scene',
      style,
      subject: 'Гоблин стащил сухарь',
      extra: 'Кабан недоволен',
    });
    assert.equal(typeof prompt, 'string');
    assert.ok(prompt.includes('Гоблин стащил сухарь'), `Missing subject for ${style}`);
    assert.ok(prompt.includes('Кабан недоволен'), `Missing extra for ${style}`);
    assert.match(prompt, /no (text|readable words|letters)/i, `Should forbid text in ${style}`);
    outputs[style] = prompt;
  }
  const uniqueCount = new Set(Object.values(outputs)).size;
  assert.equal(uniqueCount, 4);

  // Every style must enforce Dying Earth / pre-industrial canon without "post-apocalyptic"
  for (const [style, prompt] of Object.entries(outputs)) {
    assert.ok(!/post-apocalyptic/i.test(prompt), `Style ${style} must not contain "post-apocalyptic"`);
    assert.match(prompt, /Dying Earth/i, `Style ${style} must mention Dying Earth`);
    assert.match(prompt, /pre-industrial/i, `Style ${style} must enforce pre-industrial material culture`);
  }
});

test('relic prompt enforces primitive TL 0-3 materials and forbids modern fishing gear', () => {
  assert.equal(typeof artPrompt.WORLD_CANON, 'string');
  assert.equal(typeof artPrompt.MATERIAL_CULTURE, 'string');
  const prompt = artPrompt.buildDrawPrompt({
    mode: 'item',
    style: 'relic',
    subject: 'Удочка',
    extra: 'для тихой рыбалки у пустошных луж',
  });
  assert.match(prompt, /NO fishing spinning reels/i);
  assert.match(prompt, /NO plastic/i);
  assert.match(prompt, /NO fiberglass/i);
  assert.match(prompt, /NO carbon fiber/i);
  assert.match(prompt, /wooden sapling/i);
  assert.match(prompt, /hemp twine/i);
});

test('grim prompt warns against copying modern concrete apartment blocks and rebar', () => {
  const prompt = artPrompt.buildDrawPrompt({
    mode: 'scene',
    style: 'grim',
    subject: 'Кабан среди древних руин',
  });
  assert.match(prompt, /concrete apartment/i);
  assert.match(prompt, /exposed steel rebar/i);
  assert.match(prompt, /do NOT copy/i);
});

test('kaban oracle system instruction includes Dying Earth world context', () => {
  const data = kabanPrompt.loadStaticCharacterData();
  const sys = kabanPrompt.buildKabanSystemInstruction(data);
  assert.match(sys, /Умирающая Земля/);
  assert.match(sys, /Серые земли/);
  assert.match(sys, /Воин/);
  assert.match(sys, /Жрица/);
  assert.match(sys, /Колдунья/);
  assert.ok(!data.CHAR.attacks.some((a) => a.id === 'mace'), 'Old two-handed mace should be removed from attacks');
  assert.ok(data.CHAR.attacks.some((a) => a.id === 'heavy-mace'), 'Heavy mace should remain in attacks');
  assert.equal(data.CHAR.attacks[0].name, 'Держало Серого');
  assert.equal(data.CHAR.attacks[0].emptyProfile.dmg, '3d+1');
});

test('resolveHolderVisualState and buildDrawPrompt enforce Single-Seriy rule', () => {
  assert.equal(artPrompt.resolveHolderVisualState({ mode: 'vision', subject: 'Что делать?' }), 'unlatched');
  assert.equal(artPrompt.resolveHolderVisualState({ mode: 'scene', subject: 'Кабан держит Серого в ладонях' }), 'unlatched');
  assert.equal(artPrompt.resolveHolderVisualState({ mode: 'scene', subject: 'Рядом расстёгнутое держало' }), 'unlatched');
  assert.equal(artPrompt.resolveHolderVisualState({ mode: 'scene', subject: 'Держало Серого на плече' }), 'assembled');
  assert.equal(artPrompt.resolveHolderVisualState({ mode: 'scene', subject: 'Кабан идёт по дороге', holderAssembled: false }), 'unlatched');
  assert.equal(artPrompt.resolveHolderVisualState({ mode: 'scene', subject: 'Кабан идёт по дороге', holderAssembled: true }), 'assembled');
  assert.equal(artPrompt.resolveHolderVisualState({ mode: 'scene', subject: 'Кабан идёт по дороге' }), 'auto');

  const pUnlatched = artPrompt.buildDrawPrompt({ mode: 'scene', style: 'grim', subject: 'Кабан с Серым в ладонях' });
  assert.match(pUnlatched, /SINGLE SERIY RULE/);
  assert.match(pUnlatched, /UNLATCHED, OPEN.*COMPLETELY EMPTY/);

  const pAssembled = artPrompt.buildDrawPrompt({ mode: 'scene', style: 'grim', subject: 'Кабан стоит', holderAssembled: true });
  assert.match(pAssembled, /LOCKED INSIDE the closed forged-iron cradle/);
});

test('detectCompanions and getReferenceFiles attach matching companion refs and all asset files exist', () => {
  assert.deepEqual(artPrompt.detectCompanions('Кабан идёт один').map((c) => c.id), []);
  assert.deepEqual(artPrompt.detectCompanions('Кабан и Воин стоят у костра').map((c) => c.id), ['warrior']);
  assert.deepEqual(artPrompt.detectCompanions('Помог Жрице и Колдунье в руинах').map((c) => c.id), ['priestess', 'witch']);
  assert.deepEqual(artPrompt.detectCompanions('Весь отряд на привале').map((c) => c.id), ['warrior', 'priestess', 'witch']);

  const grimWithTwo = artPrompt.getReferenceFiles('grim', 'Кабан, Воин и Жрица');
  assert.ok(grimWithTwo.includes('ref-warrior.jpg'));
  assert.ok(grimWithTwo.includes('ref-priestess.jpg'));
  assert.ok(!grimWithTwo.includes('ref-witch.jpg'));

  const scratchWithWitch = artPrompt.getReferenceFiles('scratch', 'Колдунья стреляет из лука');
  assert.ok(scratchWithWitch.includes('ref-witch.jpg'));

  const relicWithWarrior = artPrompt.getReferenceFiles('relic', 'Меч Воина');
  assert.deepEqual(relicWithWarrior, ['ground-bg.png']);

  const promptGrim = artPrompt.buildDrawPrompt({ mode: 'scene', style: 'grim', subject: 'Кабан и Воин' });
  assert.match(promptGrim, /Reference 5:/);
  assert.match(promptGrim, /watermark/i);
  assert.match(promptGrim, /IGNORE the 3 generic background figures/i);

  for (const f of ['ref-warrior.jpg', 'ref-priestess.jpg', 'ref-witch.jpg', 'fishing-pond-bg.jpg', 'pet-concept.jpg']) {
    assert.ok(fs.existsSync(path.join(ASSETS_DIR, f)), `Missing new asset: ${f}`);
  }
});

test('getDefaultAspectRatio returns 1:1 for relic and 4:3 otherwise', () => {
  assert.equal(artPrompt.getDefaultAspectRatio('relic'), '1:1');
  assert.equal(artPrompt.getDefaultAspectRatio('scratch'), '4:3');
  assert.equal(artPrompt.getDefaultAspectRatio('grim'), '4:3');
  assert.equal(artPrompt.getDefaultAspectRatio('vision'), '4:3');
});

test('createAppServer serves PWA manifest, sw.js with no-cache, capabilities, and guards /api/draw with PIN', async () => {
  const prevPin = process.env.ORACLE_PIN;
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.ORACLE_PIN = '987654';
  process.env.GEMINI_API_KEY = 'unit-test-placeholder-key';

  const server = serverMod.createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // /manifest.webmanifest
    const mRes = await fetch(`${base}/manifest.webmanifest`);
    assert.equal(mRes.status, 200);
    const mType = mRes.headers.get('content-type') || '';
    assert.ok(mType.includes('application/manifest+json'), `Unexpected manifest content-type: ${mType}`);
    const manifest = await mRes.json();
    assert.ok(manifest.name && Array.isArray(manifest.icons) && manifest.icons.length >= 3);
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');

    // /sw.js
    const swRes = await fetch(`${base}/sw.js`);
    assert.equal(swRes.status, 200);
    const swCache = swRes.headers.get('cache-control') || '';
    assert.ok(swCache.includes('no-cache'), `Expected no-cache on sw.js, got: ${swCache}`);

    // /api/capabilities
    const capRes = await fetch(`${base}/api/capabilities`);
    assert.equal(capRes.status, 200);
    const cap = await capRes.json();
    assert.equal(cap.imageGen, true);
    assert.equal(cap.voiceOracle, true);
    assert.equal(cap.pinRequired, true);
    assert.equal(cap.imageModel, 'gemini-nano-banana-3');

    // POST /api/draw without PIN -> 401
    const noPinRes = await fetch(`${base}/api/draw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'scene', style: 'scratch', subject: 'Тест' }),
    });
    assert.equal(noPinRes.status, 401);
    const noPinBody = await noPinRes.json();
    assert.equal(noPinBody.authRequired, true);

    // POST /api/draw with wrong PIN -> 401
    const badPinRes = await fetch(`${base}/api/draw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Oracle-Pin': '000000' },
      body: JSON.stringify({ mode: 'scene', style: 'scratch', subject: 'Тест' }),
    });
    assert.equal(badPinRes.status, 401);

    // POST /api/kaban-say without PIN -> 401
    const sayNoPin = await fetch(`${base}/api/kaban-say`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'pep', topic: 'Тест' }),
    });
    assert.equal(sayNoPin.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (prevPin === undefined) delete process.env.ORACLE_PIN;
    else process.env.ORACLE_PIN = prevPin;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});
