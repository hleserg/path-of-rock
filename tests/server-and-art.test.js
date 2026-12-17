const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let artPrompt;
let serverMod;

test.before(async () => {
  artPrompt = await import(pathToFileURL(path.join(__dirname, '..', 'server', 'art-prompt.mjs')).href);
  serverMod = await import(pathToFileURL(path.join(__dirname, '..', 'server', 'index.mjs')).href);
});

test('getReferenceFiles returns clean refs for all 4 styles without seriy-holder-concept.png', () => {
  for (const style of ['scratch', 'grim', 'relic', 'vision']) {
    const refs = artPrompt.getReferenceFiles(style);
    assert.ok(Array.isArray(refs) && refs.length >= 1, `Expected refs for style=${style}`);
    assert.ok(
      !refs.includes('seriy-holder-concept.png'),
      `Style ${style} must NOT include seriy-holder-concept.png`
    );
  }
  assert.deepEqual(artPrompt.getReferenceFiles('relic'), ['ground-bg.png']);
  assert.ok(artPrompt.getReferenceFiles('grim').includes('kaban-and-seriy.png'));
  assert.ok(artPrompt.getReferenceFiles('grim').includes('stone-flat.png'));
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
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (prevPin === undefined) delete process.env.ORACLE_PIN;
    else process.env.ORACLE_PIN = prevPin;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});
