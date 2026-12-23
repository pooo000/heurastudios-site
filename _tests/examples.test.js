// (Since Dec 23, 2026 this is /training/, the home page until then. The home page now: local.test.js.)
// The home page's Examples (Ryan, Dec 4, 2026: "go with examples and insert the fpv drone stuff and do another example
// with a robotic arm that identifies like moving objects and sorts different colors of like a factory item just run it
// on a sim"): between the hero and Specifications, two machines running models trained in Heura Studios, both in a
// simulator. Each is a silent loop repainted black, with what it is, three numbers and a Pause of its own; they play as
// the recording does (on screen, Pause and Play, Reduce Motion), and on a phone they show the camera half at 4:3.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launch } = require('./helpers');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open(path, options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.url + path);
  return { page, errors, ctx, close: () => ctx.close() };
}

const PHONE = { width: 390, height: 844 };
const LOOPS = [
  { id: 'example-drone', title: 'FPV drone', file: 'fpv-drone', name: 'the drone video' },
  { id: 'example-arm', title: 'Robot arm', file: 'robot-arm', name: 'the robot arm video' },
];
const paused = (page, id) => page.locator(`#${id} .hm-ex-video`).evaluate(v => v.paused);
const playing = (page, id) => page.waitForFunction(i => !document.querySelector(`#${i} .hm-ex-video`).paused, id);

test('Examples sit between the hero and Specifications: the drone and the arm, each with what it is and three numbers', async () => {
  const { page, errors, close } = await open('/training/');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('main > section')].map(s => s.id)),
    ['examples', 'specs', 'inquire']);
  const section = page.locator('#examples');
  assert.equal(await section.locator('h2').innerText(), 'Examples');
  assert.equal(await section.locator('.ov-section-lead').innerText(),
    'Two machines running models trained in Heura Studios, both in a simulator.');
  assert.deepEqual(await section.locator('h3').allInnerTexts(), LOOPS.map(l => l.title));
  for (const loop of LOOPS) {
    const ex = page.locator(`#${loop.id}`);
    assert.equal(await ex.getAttribute('aria-labelledby'), await ex.locator('h3').getAttribute('id'));
    const stats = await ex.locator('.hm-ex-stats > div').evaluateAll(ds => ds.map(d => [d.querySelector('dd').innerText.trim(), d.querySelector('dt').innerText.trim()]));
    assert.equal(stats.length, 3, `${loop.title}: three numbers`);
    for (const [number, what] of stats) assert.ok(/\d/.test(number) && what.length > 5, `${loop.title}: "${number}" "${what}"`);
    assert.ok((await ex.locator('.hm-ex-line').innerText()).length > 60, `${loop.title}: what it is`);
    assert.ok((await ex.locator('.hm-ex-video').getAttribute('aria-label')).length > 80, `${loop.title}: the video described`);
  }
  assert.deepEqual(await page.locator('#example-drone .hm-ex-stats > div').evaluateAll(ds => ds.map(d => d.querySelector('dd').innerText)),
    ['120 km/h', '6 of 10', '14.5 min']);
  // each machine's story is its post: the drone's
  const link = page.locator('#example-drone .hm-ex-link');
  assert.equal(await link.innerText(), 'Read how it flies');
  assert.equal(await link.getAttribute('href'), '/blog/arche-in-hardware-fpv-drones/');
  const post = await page.request.get(server.url + '/blog/arche-in-hardware-fpv-drones/');
  assert.equal(post.status(), 200);
  assert.match(await post.text(), /Arche in Hardware: FPV drones/);
  // and the arm's, its own post (Dec 5)
  const armLink = page.locator('#example-arm .hm-ex-link');
  assert.equal(await armLink.innerText(), 'Read how it sorts');
  assert.equal(await armLink.getAttribute('href'), '/blog/arche-in-hardware-industrial-cobots/');
  const armPost = await page.request.get(server.url + '/blog/arche-in-hardware-industrial-cobots/');
  assert.equal(armPost.status(), 200);
  assert.match(await armPost.text(), /Arche in Hardware: industrial cobots/);
  const html = await page.content();
  assert.doesNotMatch(html, /ARM_(LINE|STAT)/, 'nothing left to fill in');
  assert.deepEqual(errors, []);
  await close();
});

test('every loop and poster is there: an .mp4 first and a .webm, a phone one of each, and a .webp to show until it plays', async () => {
  const { page, close } = await open('/training/', { javaScriptEnabled: false });
  for (const loop of LOOPS) {
    const sources = await page.locator(`#${loop.id} .hm-ex-video source`).evaluateAll(ss => ss.map(s => [s.getAttribute('media'), s.type, s.getAttribute('src')]));
    const base = `/img/examples/${loop.file}`;
    assert.deepEqual(sources, [
      ['(max-width: 599px)', 'video/mp4', `${base}-phone.mp4`],
      ['(max-width: 599px)', 'video/webm', `${base}-phone.webm`],
      [null, 'video/mp4', `${base}.mp4`],
      [null, 'video/webm', `${base}.webm`],
    ]);
    for (const [, type, src] of sources) {
      const res = await page.request.get(server.url + src);
      assert.equal(res.status(), 200, src);
      assert.equal(res.headers()['content-type'], type, src);
      const size = (await res.body()).length;
      assert.ok(size > 200000 && size < 3500000, `${src}: ${size} bytes, a loop that's light enough for the home page`);
    }
    for (const poster of [`${base}.webp`, `${base}-phone.webp`]) {
      const res = await page.request.get(server.url + poster);
      assert.equal(res.status(), 200, poster);
      assert.equal(res.headers()['content-type'], 'image/webp', poster);
    }
    assert.match(await page.locator(`#${loop.id} .hm-ex-frame`).evaluate(f => getComputedStyle(f).backgroundImage), new RegExp(`${base}\\.webp`));
    // without JavaScript: the browser's own controls, and nothing plays by itself
    assert.deepEqual(await page.locator(`#${loop.id} .hm-ex-video`).evaluate(v => [v.controls, v.autoplay, v.muted, v.loop]), [true, false, true, true]);
    assert.equal(await page.locator(`#${loop.id} .hm-ex-toggle`).isVisible(), false, 'no Pause without JavaScript');
  }
  await close();
});

test('each loop plays muted and looping once it is on screen, without controls, and its own Pause stops it alone', async () => {
  const { page, errors, close } = await open('/training/');
  for (const loop of LOOPS) {
    await page.locator(`#${loop.id} .hm-ex-video`).scrollIntoViewIfNeeded();
    await playing(page, loop.id);
    const video = page.locator(`#${loop.id} .hm-ex-video`);
    assert.deepEqual(await video.evaluate(v => [v.muted, v.loop, v.controls, v.playsInline]), [true, true, false, true]);
    assert.match(await video.evaluate(v => v.currentSrc), new RegExp(`/img/examples/${loop.file}\\.(webm|mp4)$`));
    assert.deepEqual(await video.evaluate(v => [v.videoWidth, v.videoHeight]), [1680, 720], `${loop.title}: as recorded`);
    assert.ok(await video.evaluate(v => v.duration) >= 10, `${loop.title}: a loop of 10 s or more`);
    await page.getByRole('button', { name: `Pause ${loop.name}` }).click();
    assert.equal(await paused(page, loop.id), true);
    await page.waitForTimeout(300);
    assert.equal(await paused(page, loop.id), true, 'it stays paused while on screen');
    await page.getByRole('button', { name: `Play ${loop.name}` }).click();
    await playing(page, loop.id);
  }
  // the drone's Pause doesn't touch the arm's loop
  await page.locator('#example-drone .hm-ex-video').scrollIntoViewIfNeeded();
  await playing(page, 'example-drone');
  await page.getByRole('button', { name: 'Pause the drone video' }).click();
  assert.equal(await page.getByRole('button', { name: 'Pause the robot arm video' }).count(), 1);
  assert.deepEqual(errors, []);
  await close();
});

test('the loops rest off screen and play again when they come back; the recording keeps its own', async () => {
  const { page, close } = await open('/training/');
  await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
  assert.equal(await paused(page, 'example-drone'), true, 'below the fold, still');
  assert.equal(await paused(page, 'example-arm'), true, 'below the fold, still');
  await page.locator('#example-arm .hm-ex-video').scrollIntoViewIfNeeded();
  await playing(page, 'example-arm');
  await page.locator('#inquire').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('#example-arm .hm-ex-video').paused);
  await page.locator('#example-arm .hm-ex-video').scrollIntoViewIfNeeded();
  await playing(page, 'example-arm');
  await close();
});

test('with Reduce Motion the loops wait on their first frame until Play', async () => {
  const { page, close } = await open('/training/', { reducedMotion: 'reduce' });
  for (const loop of LOOPS) {
    await page.locator(`#${loop.id} .hm-ex-video`).scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    const video = page.locator(`#${loop.id} .hm-ex-video`);
    assert.deepEqual(await video.evaluate(v => [v.paused, v.currentTime]), [true, 0], loop.title);
    await page.getByRole('button', { name: `Play ${loop.name}` }).click();
    await playing(page, loop.id);
  }
  await close();
});

test('on a phone each loop is the camera half at 4:3, its own poster first, and nothing of the wide one is fetched', async () => {
  const ctx = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const fetched = [];
  page.on('request', r => { if (/\/img\/examples\//.test(r.url())) fetched.push(new URL(r.url()).pathname); });
  await page.goto(server.url + '/training/');
  for (const loop of LOOPS) {
    await page.locator(`#${loop.id} .hm-ex-video`).scrollIntoViewIfNeeded();
    await playing(page, loop.id);
    const own = new RegExp(`/img/examples/${loop.file}-phone\\.`);
    assert.match(await page.locator(`#${loop.id} .hm-ex-video`).evaluate(v => v.currentSrc), own);
    assert.match(await page.locator(`#${loop.id} .hm-ex-video`).getAttribute('poster'), own);
    assert.match(await page.locator(`#${loop.id} .hm-ex-frame`).evaluate(f => getComputedStyle(f).backgroundImage), own);
    const [w, h] = await page.locator(`#${loop.id} .hm-ex-frame`).evaluate(f => [f.clientWidth, f.clientHeight]);
    assert.ok(Math.abs(w / h - 4 / 3) < 0.01, `${loop.title}: 4:3 (${w} x ${h})`);
    assert.deepEqual(await page.locator(`#${loop.id} .hm-ex-video`).evaluate(v => [v.videoWidth, v.videoHeight]), [640, 480]);
  }
  for (const path of fetched) assert.match(path, /-phone\./, `fetched ${path}`);
  await ctx.close();
});

test('on a computer the words, the numbers and Pause share a row under each loop; on a phone they stack, Pause last', async () => {
  for (const [width, row] of [[1280, true], [1600, true], [900, false], [390, false]]) {
    const { page, close } = await open('/training/', { viewport: { width, height: 900 } });
    for (const loop of LOOPS) {
      const [frame, words, stats, pause] = await page.evaluate(id => ['.hm-ex-frame', '.hm-ex-words', '.hm-ex-stats', '.hm-ex-toggle']
        .map(s => document.querySelector(`#${id} ${s}`).getBoundingClientRect().toJSON()), loop.id);
      const at = `${width} ${loop.title}`;
      assert.ok(words.top >= frame.bottom, `${at}: under the loop`);
      assert.ok(Math.abs(words.left - frame.left) < 1, `${at}: lined up with the loop`);
      assert.ok(pause.right <= frame.right + 1, `${at}: Pause within the loop's width`);
      if (row) {
        assert.ok(stats.left >= words.right && Math.abs(stats.top - words.top) < 2, `${at}: the numbers beside the words`);
        assert.ok(pause.left >= stats.right, `${at}: Pause at the end of the row`);
      } else {
        assert.ok(stats.top >= words.bottom, `${at}: the numbers under the words`);
      }
      if (width < 600) assert.ok(pause.top >= stats.bottom, `${at}: Pause last`);
    }
    await close();
  }
});
