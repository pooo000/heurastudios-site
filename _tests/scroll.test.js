// The heavy scroll (Ryan, Dec 3, 2026: "add the heavy scroll effect for the entire site", as corantic.com has it): on a computer a mouse wheel
// or a trackpad moves the page with weight, gliding on after the hand stops and easing to rest (scroll.js, with Lenis:
// lenis-1.3.27.min.js). Everything else scrolls as the browser does, and the heavy scroll picks up from where it left
// the page. Phones, Reduce Motion and no JavaScript keep the browser's own scroll.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launch } = require('./helpers');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

const COMPUTER = { viewport: { width: 1280, height: 860 } };
async function open(path, options = COMPUTER) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.url + path);
  return { page, errors, close: () => ctx.close() };
}
const scrollY = (page) => page.evaluate(() => window.scrollY);
const on = (page) => page.evaluate(() => !!window.ovLenis && document.documentElement.classList.contains('lenis'));
// the page's scroll position at every frame for `ms` milliseconds: [time since the first, position]
const frames = (page, ms) => page.evaluate((ms) => new Promise((done) => {
  const out = [], t0 = performance.now();
  (function next() {
    const t = performance.now() - t0;
    out.push([t, window.scrollY]);
    if (t < ms) requestAnimationFrame(next); else done(out);
  })();
}), ms);
const at = (seen, ms) => seen.find(([t]) => t >= ms)[1];
async function settle(page) {   // until the page has stopped moving, and a few frames more (a hand isn't faster)
  await page.waitForFunction(() => !window.ovLenis || !window.ovLenis.isScrolling, null, { timeout: 5000 });
  await page.waitForTimeout(100);
}

test('on a computer a wheel notch moves the page with weight: it glides on and eases to rest where the wheel sent it', async () => {
  for (const path of ['/', '/tools/', '/datasets/', '/blog/', '/privacy/']) {
    const { page, errors, close } = await open(path);
    await page.waitForFunction(() => !!window.ovLenis);
    assert.ok(await on(page), `${path}: on`);
    await page.mouse.move(640, 430);
    await page.mouse.wheel(0, 500);
    const seen = await frames(page, 1800);
    const moved = (ms) => at(seen, ms) / 500;
    // the browser's own wheel scroll is there in about a tenth of a second; this one is a third of the way at a tenth,
    // most of the way at half a second, and comes to rest well after
    assert.ok(moved(100) > 0.15 && moved(100) < 0.6, `${path}: a third of the way at 0.1s (${moved(100)})`);
    assert.ok(moved(300) > 0.5 && moved(300) < 0.92, `${path}: most of the way at 0.3s (${moved(300)})`);
    assert.ok(moved(700) > 0.85 && moved(700) < 0.995, `${path}: still easing in at 0.7s (${moved(700)})`);
    for (let i = 1; i < seen.length; i++) assert.ok(seen[i][1] >= seen[i - 1][1] - 0.5, `${path}: only ever forward`);
    assert.ok(new Set(seen.map(([, y]) => Math.round(y))).size >= 20, `${path}: in many small steps`);
    await settle(page);
    assert.equal(Math.round(await scrollY(page)), 500, `${path}: at rest where the wheel sent it`);
    assert.deepEqual(errors, [], path);
    await close();
  }
});

test('it picks up from wherever the keyboard, a jump or the scrollbar left the page', async () => {
  const { page, close } = await open('/');
  await page.waitForFunction(() => !!window.ovLenis);
  await page.mouse.move(640, 430);
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await page.keyboard.press('End');   // (the browser's own, smooth)
  await page.waitForFunction((max) => Math.abs(scrollY - max) < 1, max, { timeout: 5000 });
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(100);
  await settle(page);
  assert.equal(Math.round(await scrollY(page)), max - 300, 'up 300 from the end');
  await page.evaluate(() => scrollTo({ top: 1200, behavior: 'instant' }));   // a jump, as the scrollbar or a link makes
  await page.waitForTimeout(100);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(100);
  await settle(page);
  assert.equal(Math.round(await scrollY(page)), 1400, 'on 200 from the jump');
  await close();
});

test('a phone, Reduce Motion and no JavaScript keep the browser’s own scroll; turning Reduce Motion on and off turns it off and on', async () => {
  for (const [what, options] of [['a phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
    ['Reduce Motion', { ...COMPUTER, reducedMotion: 'reduce' }], ['no JavaScript', { ...COMPUTER, javaScriptEnabled: false }]]) {
    const { page, errors, close } = await open('/', options);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('lenis')), false, what);
    if (what !== 'no JavaScript') assert.equal(await page.evaluate(() => !!window.ovLenis), false, what);
    if (what === 'Reduce Motion') {   // the wheel scrolls the page at once
      await page.mouse.move(640, 430);
      await page.mouse.wheel(0, 500);
      await page.waitForFunction(() => Math.round(scrollY) === 500, null, { timeout: 1000 });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.waitForFunction(() => !!window.ovLenis);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => !window.ovLenis && !document.documentElement.classList.contains('lenis'));
    }
    assert.deepEqual(errors, [], what);
    await close();
  }
});

test('a box that can still scroll takes the wheel itself, the page holding still: the suggestion once it has grown', async () => {
  const { page, close } = await open('/');
  await page.waitForFunction(() => !!window.ovLenis);
  const text = page.locator('#ov-qol-text');
  await text.fill(Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join('\n'));
  await text.evaluate((t) => { t.scrollTop = t.scrollHeight; });
  // the page at its end, the suggestion on the screen (the page could still go up)
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(150);
  const box = await text.boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= 860, `on the screen (${box.y})`);
  const [pageBefore, boxBefore] = [await scrollY(page), await text.evaluate((t) => t.scrollTop)];
  assert.ok(boxBefore > 100, `it has grown and scrolled (${boxBefore})`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(400);
  assert.ok(await text.evaluate((t) => t.scrollTop) < boxBefore, 'the suggestion scrolled');
  assert.equal(await scrollY(page), pageBefore, 'the page held still');
  await close();
});

test('while a dataset’s preview is open the heavy scroll rests: the wheel scrolls the preview, the page holds still; closed, it glides again', async () => {
  const { page, close } = await open('/datasets/');
  await page.waitForFunction(() => !!window.ovLenis);
  await page.locator('.ds-topic a.ds-open[href="#git"]').click();
  await page.waitForFunction(() => document.documentElement.classList.contains('lenis-stopped'));
  const pageBefore = await scrollY(page);
  const dialog = page.locator('dialog#git');
  const box = await dialog.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height / 2, 300));
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(400);
  assert.ok(await dialog.evaluate((d) => d.scrollTop) > 0, 'the preview scrolled');
  assert.equal(await scrollY(page), pageBefore, 'the page held still');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.documentElement.classList.contains('lenis-stopped'));
  await page.mouse.move(640, 430);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(100);
  await settle(page);
  assert.equal(Math.round(await scrollY(page)), Math.round(pageBefore) + 300, 'and on from where it was');
  await close();
});

test('the heavy scroll is Lenis 1.3.27, kept in the repo, loaded on every page after the site’s own script', async () => {
  for (const path of ['/', '/tools/', '/datasets/', '/blog/', '/blog/arche-in-hardware-fpv-drones/', '/privacy/', '/terms/', '/waitlist/', '/asteria/']) {
    const { page, close } = await open(path);
    const srcs = await page.locator('head script[src]').evaluateAll((ss) => ss.map((s) => [s.getAttribute('src'), s.defer]));
    const at = (src) => srcs.findIndex(([s]) => s === src);
    assert.ok(at('/site.js') >= 0 && at('/site.js') < at('/lenis-1.3.27.min.js') && at('/lenis-1.3.27.min.js') < at('/scroll.js'), `${path}: ${srcs}`);
    assert.ok(srcs.every(([s, defer]) => !s.startsWith('/') || defer), `${path}: deferred`);
    assert.deepEqual(await page.evaluate(() => [typeof window.Lenis, window.lenisVersion]), ['function', '1.3.27'], path);
    await close();
  }
});
