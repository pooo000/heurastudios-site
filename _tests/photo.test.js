// The photo look (Ryan, Dec 2, 2026: "rebuild the new heurastudios landing site based on the new corantic site look";
// the home page, look: photo): the redesign canvas's, as Heura Studios. (Since Dec 3 the Tools page, the blog and the
// legal pages have it too, opening with a band in place of the hero: band.test.js.)
// - The mountains photograph behind the header and the hero, on every screen, fading out at its foot so the recording
//   floats over the lake; nothing fixed behind the page. A phone or a tablet gets a smaller copy (1280 x 720).
// - Under the hero, the sections: on a computer islands on the grey (the Studio canvas's, #f3f3f3, #0c0c0c in dark), as
//   the canvas has them; on a phone or a tablet as they are, the page's color from edge to edge.
// - The header: the logo, the sections, Log in and Book a demo in one line over the photograph, no capsule, scrolling
//   away with the page.
// - The footer: full width, near black over the same photograph, always dark: the logo and its line, Product, Legal and
//   Contact, QOL suggestions in one row, the copyright and the Appearance setting.
// - Past the top (the browser's bounce) the photograph's veiled sky; past the end, the footer's near black.
// (home.test.js: the hero's words, buttons and recording; qol.test.js: the suggestions box; bounce.test.js: the bounce.)
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launch, readPng } = require('./helpers');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

const CANVAS = { light: 243, dark: 12 };   // the grey the islands sit on, a channel (#f3f3f3, #0c0c0c)
const PAGE = { light: 255, dark: 0 };      // the page's own color

async function open(width, height = 900, scheme = 'light', options = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: 'reduce', ...options });
  const page = await ctx.newPage();
  const errors = [], fetched = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.url().includes('/img/backdrops/')) fetched.push(new URL(r.url()).pathname); });
  await page.goto(server.url + '/');
  return { page, errors, fetched, close: () => ctx.close() };
}

// the photograph, loaded and drawn
async function photo(page) {
  return page.evaluate(async () => {
    const m = getComputedStyle(document.querySelector('.ph-photo')).backgroundImage.match(/url\("?([^")]*)"?\)/);
    const img = new Image(); img.src = m[1]; await img.decode();
    return new URL(m[1], location.href).pathname;
  });
}

// How many different grey levels (a channel) a band of a screenshot holds: a photograph has many, a flat color one
function levels(shot, x0, x1, y0 = 0, y1 = shot.height - 1) {
  const seen = new Set();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) seen.add(shot.rgb(x, y)[1]);
  return seen.size;
}
// The share of pixels in column x (rows y0 to y1) that are a color (a channel, to within 2)
function share(shot, x, color, y0 = 0, y1 = shot.height - 1) {
  let n = 0;
  for (let y = y0; y <= y1; y++) if (shot.rgb(x, y).every(v => Math.abs(v - color) <= 2)) n++;
  return n / (y1 - y0 + 1);
}

test('the home page has the photo look: its own header and footer, and the root marked for it; so do the Tools page, the blog and the legal pages (band.test.js), and no other page', async () => {
  const { page, errors, close } = await open(1280);
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('ov-photo')), true);
  assert.equal(await page.locator('header.ph-top').count(), 1);
  assert.equal(await page.locator('footer.ph-foot').count(), 1);
  assert.equal(await page.locator('.ov-top, .ov-foot, .ov-pipe').count(), 0, 'not the capsule header or the pipeline footer');
  assert.equal(await page.locator('link[rel="stylesheet"][href="/photo.css"]').count(), 1);
  assert.deepEqual(errors, []);
  for (const path of ['/datasets/', '/asteria/', '/waitlist/', '/openai-fine-tuning/']) {
    await page.goto(server.url + path);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('ov-photo')), false, path);
    assert.equal(await page.locator('.ph-top, .ph-foot, link[href="/photo.css"]').count(), 0, path);
    assert.equal(await page.locator('header.ov-top').count(), 1, path);
  }
  await close();
});

test('the photograph: the mountains behind the header and the hero, from the top of the page to a little under the buttons, fading out', async () => {
  for (const [width, height] of [[1600, 1000], [1280, 860], [1024, 768], [768, 1024], [390, 844], [320, 700]]) {
    for (const scheme of ['light', 'dark']) {
      const { page, fetched, close } = await open(width, height, scheme);
      const url = await photo(page);
      const at = `${width} ${scheme}`;
      assert.equal(url, width >= 1024 ? '/img/backdrops/mountains.webp' : '/img/backdrops/mountains-1280.webp', at);
      const box = await page.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
        const cs = getComputedStyle(document.querySelector('.ph-photo'));
        return { photo: r('.ph-photo'), hero: r('.ph-hero'), header: r('.ph-top'), acts: r('.ph-acts'), frame: r('.hm-frame'),
          mask: cs.maskImage || cs.webkitMaskImage, fixed: getComputedStyle(document.body, '::before').content };
      });
      assert.ok(box.photo.top <= 0 && box.header.top >= box.photo.top && box.photo.left <= 0 && box.photo.right >= width, `${at}: behind the header, edge to edge`);
      assert.ok(box.photo.bottom > box.acts.bottom && box.photo.bottom < box.frame.bottom, `${at}: down to a little under the buttons, the recording over its foot`);
      assert.ok(Math.abs(box.hero.bottom - 260 - box.photo.bottom) < 1, `${at}: it ends 260px above the hero's foot`);
      assert.match(box.mask, /linear-gradient/, `${at}: fading out`);
      assert.equal(box.fixed, 'none', `${at}: nothing fixed behind the page`);
      // a photograph's tones beside the hero's words, at the top of the page
      const shot = readPng(await page.screenshot({ clip: { x: 0, y: 0, width, height: Math.min(300, Math.round(box.acts.top)) } }));
      assert.ok(levels(shot, 0, Math.min(40, width - 1)) > 8, `${at}: a photograph at the top left (${levels(shot, 0, 40)})`);
      // only the one copy fetched
      assert.deepEqual([...new Set(fetched)], [url], `${at}: fetched ${fetched}`);
      await close();
    }
  }
});

test('in dark the photograph is veiled dark, in light lightly: the words read on it (home.test.js measures them)', async () => {
  const bright = {};
  for (const scheme of ['light', 'dark']) {
    const { page, close } = await open(1600, 1000, scheme);
    await photo(page);
    await page.addStyleTag({ content: '.ph-top, .ph-hero-in { visibility: hidden !important; }' });
    const shot = readPng(await page.screenshot({ clip: { x: 0, y: 0, width: 1600, height: 400 } }));
    let sum = 0, n = 0;
    for (let y = 0; y < shot.height; y += 4) for (let x = 0; x < shot.width; x += 4) { sum += shot.rgb(x, y)[1]; n++; }
    bright[scheme] = sum / n;
    await close();
  }
  assert.ok(bright.dark < bright.light * 0.5, `dark ${bright.dark.toFixed(0)}, light ${bright.light.toFixed(0)}`);
});

test('the header sits on the photograph, with no capsule and no strip, and scrolls away with the page', async () => {
  for (const [width, scheme] of [[1280, 'light'], [1280, 'dark'], [390, 'light']]) {
    const { page, close } = await open(width, 860, scheme);
    const look = await page.evaluate(() => {
      const top = document.querySelector('.ph-top'), row = document.querySelector('.ph-top-row');
      const s = getComputedStyle(top), r = getComputedStyle(row);
      return { position: s.position, bg: [s.backgroundColor, r.backgroundColor], border: [r.borderTopWidth, s.borderBottomWidth],
        radius: r.borderTopLeftRadius, height: top.getBoundingClientRect().height, ink: s.color,
        bodyInk: getComputedStyle(document.body).color };
    });
    const at = `${width} ${scheme}`;
    assert.equal(look.position, 'absolute', `${at}: not sticky`);
    assert.deepEqual(look.bg, ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)'], `${at}: see-through`);
    assert.deepEqual(look.border, ['0px', '0px'], `${at}: no outline, no rule`);
    assert.equal(look.radius, '0px', `${at}: no capsule`);
    assert.equal(look.height, 76, `${at}: one 76px line`);
    assert.equal(look.ink, look.bodyInk, `${at}: in the ink`);
    await page.evaluate(() => scrollTo(0, 600));
    await page.waitForTimeout(100);
    assert.ok((await page.locator('header').boundingBox()).y <= -500, `${at}: scrolled away`);
    await close();
  }
});

test('on a computer the sections are islands on the grey, not on a photograph: rounded, the page’s color, the grey beside and between them', async () => {
  const width = 1600, r = 32;
  for (const scheme of ['light', 'dark']) {
    const { page, close } = await open(width, 1000, scheme);
    // (the islands' shadows off, so what's between and beside them is only what they sit on)
    await page.addStyleTag({ content: 'main > section * { visibility: hidden !important; } main > section { box-shadow: none !important; }' });
    const isles = await page.evaluate(() => [...document.querySelectorAll('main > section')].map(e => {
      const b = e.getBoundingClientRect(); return { x: b.x, y: b.y + scrollY, w: b.width, h: b.height, radius: getComputedStyle(e).borderTopLeftRadius };
    }));
    const at = scheme;
    assert.equal(isles.length, 2, `${at}: Specifications and Inquiries`);
    for (const isle of isles) {
      assert.ok(Math.abs(isle.w - 1280) < 1 && Math.abs(isle.x - (width - 1280) / 2) < 1, `${at}: 1280px wide, in the middle (${isle.x}, ${isle.w})`);
      assert.equal(isle.radius, `${r}px`, `${at}: rounded`);
    }
    // between the two, and beside them: the flat grey (no photograph's tones)
    await page.evaluate((y) => scrollTo(0, y), Math.round(isles[0].y + isles[0].h) - 400);
    await page.waitForTimeout(100);
    const top = await page.evaluate(() => document.querySelector('main > section').getBoundingClientRect().bottom);
    const next = await page.evaluate(() => document.querySelectorAll('main > section')[1].getBoundingClientRect().top);
    const shot = readPng(await page.screenshot({ clip: { x: 0, y: Math.round(top) + 2, width, height: Math.round(next - top) - 4 } }));
    assert.ok(next - top >= 20, `${at}: a gap between them`);
    for (const x of [10, 100, width / 2, width - 101, width - 11]) assert.equal(share(shot, x, CANVAS[scheme]), 1, `${at}: the grey between them at x ${x}`);
    const beside = readPng(await page.screenshot({ clip: { x: 0, y: 100, width: 150, height: 300 } }));
    assert.ok(levels(beside, 0, 149) <= 2, `${at}: the grey beside them, flat (${levels(beside, 0, 149)})`);
    assert.equal(share(beside, 10, CANVAS[scheme]), 1, `${at}: the grey beside them`);
    // inside an island, the page's color
    const isle = await page.evaluate(() => document.querySelectorAll('main > section')[1].getBoundingClientRect().toJSON());
    const inside = readPng(await page.screenshot({ clip: { x: Math.round(isle.x) + r, y: Math.round(isle.y) + r, width: 200, height: 60 } }));
    assert.equal(share(inside, 100, PAGE[scheme]), 1, `${at}: the island is the page's color`);
    await close();
  }
});

test('a phone or a tablet (under 1024px): no islands, the page’s color from edge to edge under the hero', async () => {
  for (const [width, height] of [[390, 844], [768, 1024], [1000, 800]]) {
    for (const scheme of ['light', 'dark']) {
      const { page, close } = await open(width, height, scheme);
      const corners = await page.evaluate(() => [...document.querySelectorAll('main > section'), document.querySelector('.ph-foot')]
        .map(e => getComputedStyle(e).borderTopLeftRadius));
      assert.ok(corners.every(c => c === '0px'), `${width} ${scheme}: no islands (${corners})`);
      await page.addStyleTag({ content: 'main > section * { visibility: hidden !important; }' });
      await page.locator('#specs').scrollIntoViewIfNeeded();
      const b = await page.locator('#specs').boundingBox();
      const shot = readPng(await page.screenshot({ clip: { x: 0, y: Math.max(0, Math.round(b.y)), width, height: 200 } }));
      for (const x of [2, Math.round(width / 2), width - 3]) assert.equal(share(shot, x, PAGE[scheme]), 1, `${width} ${scheme}: the page's color at x ${x}`);
      await close();
    }
  }
});

test('the footer: full width, near black over the photograph, always dark; the logo and its line, Product, Legal and Contact, QOL suggestions, the copyright and Appearance', async () => {
  for (const [width, height] of [[1600, 1000], [1280, 860], [900, 900], [390, 844], [320, 700]]) {
    for (const scheme of ['light', 'dark']) {
      const { page, close } = await open(width, height, scheme);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await page.evaluate(async () => {
        const m = getComputedStyle(document.querySelector('.ph-foot')).backgroundImage.match(/url\("?([^")]*)"?\)/);
        const img = new Image(); img.src = m[1]; await img.decode();
      });
      const at = `${width} ${scheme}`;
      const f = await page.evaluate(() => {
        const foot = document.querySelector('.ph-foot'), b = foot.getBoundingClientRect(), cs = getComputedStyle(foot);
        return { x: b.x, w: b.width, top: b.top, bottom: b.bottom, color: cs.color, image: cs.backgroundImage,
          end: document.documentElement.scrollHeight - (scrollY + b.bottom) };
      });
      assert.ok(Math.abs(f.x) < 0.5 && Math.abs(f.w - width) < 0.5, `${at}: edge to edge (${f.x}, ${f.w})`);
      assert.ok(Math.abs(f.end) < 1, `${at}: the page ends with it`);
      assert.equal(f.color, 'rgb(245, 245, 245)', `${at}: light words`);
      assert.match(f.image, new RegExp(`mountains${width >= 1024 ? '' : '-1280'}\\.webp`), `${at}: over the photograph`);
      // near black, with a photograph's tones under the veil (the words hidden)
      await page.addStyleTag({ content: '.ph-foot * { visibility: hidden !important; }' });
      await page.waitForTimeout(100);
      const shot = readPng(await page.screenshot({ clip: { x: 0, y: Math.round(f.top) + 2, width, height: Math.round(Math.min(height, f.bottom) - f.top) - 4 } }));
      let most = 0;
      for (let y = 0; y < shot.height; y += 3) for (let x = 0; x < shot.width; x += 3) most = Math.max(most, ...shot.rgb(x, y));
      assert.ok(most <= 64, `${at}: near black (its lightest ${most})`);
      assert.ok(levels(shot, 0, width - 1) > 6, `${at}: a photograph's tones under the veil (${levels(shot, 0, width - 1)})`);
      await close();
    }
  }
  const { page, close } = await open(1280);
  const foot = page.locator('footer');
  assert.deepEqual(await foot.locator('.ov-logo').allTextContents(), ['Heura Studios']);
  assert.equal(await foot.locator('.ph-foot-line').innerText(), 'Training agents without Machine Learning specialists.');
  assert.deepEqual(await foot.getByRole('navigation').evaluateAll(ns => ns.map(n => [n.getAttribute('aria-label'),
    [...n.querySelectorAll('a')].map(a => a.textContent.trim())])),
  [['Product', ['Tools', 'Datasets', 'Start training', 'Blog']], ['Legal', ['Privacy Policy', 'Terms of Service']]]);
  assert.equal(await foot.getByRole('link', { name: 'Email the founders' }).count(), 1);
  assert.equal(await foot.getByRole('form', { name: 'QOL suggestions' }).count(), 1);
  assert.deepEqual(await foot.locator('.ov-foot-bottom > p').allInnerTexts(), ['© 2026 Heura Studios']);
  assert.equal(await foot.getByRole('radiogroup', { name: 'Appearance' }).count(), 1);
  // the order: the logo row, the suggestions under it, then the copyright and Appearance
  const [row, qol, bottom] = await Promise.all(['.ph-foot-row', '.ph-qol', '.ov-foot-bottom'].map(s => foot.locator(s).boundingBox()));
  assert.ok(row.y + row.height <= qol.y && qol.y + qol.height <= bottom.y);
  await close();
});

test('on a computer the footer’s logo is at the left and its links at the right, in three columns; on a phone, Product beside Legal and Contact', async () => {
  const wide = await open(1440);
  await wide.page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const w = await wide.page.evaluate(() => {
    const r = s => document.querySelector(s).getBoundingClientRect().toJSON();
    return { brand: r('.ph-foot-brand'), cols: [...document.querySelectorAll('.ph-foot-col')].map(c => c.getBoundingClientRect().toJSON()),
      wrap: r('.ph-foot .ov-wrap'), pad: parseFloat(getComputedStyle(document.querySelector('.ph-foot .ov-wrap')).paddingRight) };
  });
  assert.ok(w.cols.every(c => c.left > w.brand.right), 'links right of the logo');
  for (let i = 1; i < 3; i++) assert.ok(w.cols[i].left > w.cols[i - 1].right && Math.abs(w.cols[i].top - w.cols[0].top) < 1, `column ${i + 1} beside`);
  assert.ok(Math.abs(w.cols[2].right - (w.wrap.right - w.pad)) < 1, 'the last at the right edge');
  await wide.close();
  for (const width of [320, 390, 768]) {
    const phone = await open(width, 844);
    await phone.page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const p = await phone.page.evaluate(() => [...document.querySelectorAll('.ph-foot-col')].map(c => c.getBoundingClientRect().toJSON()));
    const links = await phone.page.locator('.ph-foot-col a').evaluateAll(as => as.map(a => a.getBoundingClientRect().height));
    assert.ok(p[1].left > p[0].right && Math.abs(p[1].top - p[0].top) < 1, `${width}: Legal beside Product`);
    assert.ok(Math.abs(p[2].left - p[1].left) < 1 && Math.abs(p[2].top - p[1].bottom) < 1, `${width}: Contact right under Legal`);
    assert.ok(links.every(h => h >= 44), `${width}: 44px to tap`);
    assert.ok(await phone.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: nothing scrolls sideways`);
    await phone.close();
  }
});

test('past the top of the page, the photograph’s veiled sky; past the end, the footer’s near black (the root’s color)', async () => {
  for (const [width, scheme, top] of [[1440, 'light', 'rgb(220, 221, 222)'], [390, 'light', 'rgb(236, 236, 237)'],
    [1440, 'dark', 'rgb(81, 81, 82)'], [390, 'dark', 'rgb(81, 81, 82)']]) {
    const { page, close } = await open(width, 844, scheme);
    const root = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    assert.equal(await root(), top, `${width} ${scheme}: at the top`);
    // the photograph's sky at the very top of the page is about that color (the browser shows the root's above it)
    await photo(page);
    await page.addStyleTag({ content: '.ph-top { visibility: hidden !important; }' });
    const shot = readPng(await page.screenshot({ clip: { x: 0, y: 0, width, height: 6 } }));
    const want = top.match(/\d+/g).map(Number);
    let off = 0, n = 0;
    for (let x = 0; x < width; x += 5) { off += Math.abs(shot.rgb(x, 1)[1] - want[1]); n++; }
    assert.ok(off / n <= 14, `${width} ${scheme}: the sky at the top is near it (${(off / n).toFixed(1)} off)`);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForFunction(() => document.documentElement.classList.contains('ov-lower-half'));
    assert.equal(await root(), 'rgb(12, 12, 12)', `${width} ${scheme}: past the end`);
    await close();
  }
});

test('without JavaScript: the photograph, the hero and the footer show, and the system’s appearance is followed', async () => {
  for (const scheme of ['light', 'dark']) {
    const { page, close } = await open(1280, 860, scheme, { javaScriptEnabled: false });
    assert.equal(await page.locator('.ph-photo').isVisible(), true);
    assert.equal((await page.locator('h1').innerText()).replace(/\s+/g, ' '), 'Training agents without Machine Learning specialists');
    assert.equal(await page.locator('.ph-foot').isVisible(), true);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor),
      scheme === 'dark' ? 'rgb(81, 81, 82)' : 'rgb(220, 221, 222)', scheme);
    assert.equal(await page.locator('h1').evaluate(h => getComputedStyle(h).color), scheme === 'dark' ? 'rgb(245, 245, 245)' : 'rgb(0, 0, 0)');
    await close();
  }
});
