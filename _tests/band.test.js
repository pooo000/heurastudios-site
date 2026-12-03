// The band (Dec 3, 2026, Ryan: "use the design skill and redesign the tools page and blog page and legal pages", then
// "remove the floating islands for these", then "the datasets and the waitlist are still not redesigned bro lock in"):
// every page but the home page (photo.test.js has its hero) opens on the mountains photograph, the header and the page's
// title over it, as the home page's hero does; the photograph fades out at the band's foot. Under the band, no islands:
// the page's own color from edge to edge, on every screen, its column lined up with the band's words.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launch, readPng } = require('./helpers');

const BANDS = ['/tools/', '/datasets/', '/blog/', '/blog/sleep-training/', '/blog/heura-eval-004/', '/privacy/', '/terms/',
  '/privacy/2026-10-15/', '/terms/2026-11-18/', '/asteria/', '/waitlist/', '/openai-fine-tuning/'];
const PAGE = { light: 255, dark: 0 };   // the page's own color, a channel

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open(path, width = 1280, height = 900, scheme = 'light', options = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: 'reduce', ...options });
  const page = await ctx.newPage();
  const errors = [], fetched = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.url().includes('/img/backdrops/')) fetched.push(new URL(r.url()).pathname); });
  await page.goto(server.url + path);
  return { page, errors, fetched, close: () => ctx.close() };
}

// the band's photograph, loaded and drawn -> its path
async function photo(page) {
  return page.evaluate(async () => {
    const m = getComputedStyle(document.querySelector('.ph-band .ph-photo')).backgroundImage.match(/url\("?([^")]*)"?\)/);
    const img = new Image(); img.src = m[1]; await img.decode();
    await document.fonts.ready;
    return new URL(m[1], location.href).pathname;
  });
}

// How many different grey levels (a channel) a band of a screenshot holds: a photograph has many, a flat color one
function levels(shot, x0, x1, y0 = 0, y1 = shot.height - 1) {
  const seen = new Set();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) seen.add(shot.rgb(x, y)[1]);
  return seen.size;
}

// A color's relative luminance: a computed rgb() string, or a pixel [r, g, b]
function relative(rgb) {
  return rgb.map(v => v / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
}
const luminance = css => relative(css.match(/[\d.]+/g).slice(0, 3).map(Number));

test('each has the photo look’s header and footer, the root marked for it, and opens with the band: the page’s title over the photograph', async () => {
  for (const path of BANDS) {
    const { page, errors, close } = await open(path);
    const at = path;
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('ov-photo')), true, at);
    assert.equal(await page.locator('header.ph-top').count(), 1, at);
    assert.equal(await page.locator('footer.ph-foot').count(), 1, at);
    assert.equal(await page.locator('.ov-top, .ov-foot, .ov-pipe').count(), 0, `${at}: not the capsule header or the pipeline footer`);
    assert.equal(await page.locator('link[rel="stylesheet"][href="/photo.css"]').count(), 1, at);
    const first = await page.evaluate(() => document.querySelector('main').firstElementChild.className);
    assert.equal(first, 'ph-band', `${at}: the band first`);
    assert.equal(await page.locator('.ph-band h1').count(), 1, `${at}: the title in it`);
    assert.equal(await page.locator('h1').count(), 1, `${at}: one title`);
    assert.deepEqual(errors, [], at);
    await close();
  }
});

test('the photograph: behind the header and the title from the top of the page, edge to edge, fading out at the band’s foot; one copy fetched, nothing fixed behind the page', async () => {
  for (const path of ['/tools/', '/datasets/', '/blog/', '/blog/sleep-training/', '/privacy/', '/asteria/']) {
    for (const [width, height] of [[1600, 1000], [1024, 768], [768, 1024], [390, 844]]) {
      for (const scheme of ['light', 'dark']) {
        const { page, fetched, close } = await open(path, width, height, scheme);
        const url = await photo(page);
        const at = `${path} ${width} ${scheme}`;
        assert.equal(url, width >= 1024 ? '/img/backdrops/mountains.webp' : '/img/backdrops/mountains-1280.webp', at);
        const box = await page.evaluate(() => {
          const r = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
          const cs = getComputedStyle(document.querySelector('.ph-band .ph-photo'));
          return { photo: r('.ph-band .ph-photo'), band: r('.ph-band'), header: r('.ph-top'), title: r('.ph-band h1'),
            mask: cs.maskImage || cs.webkitMaskImage, fixed: getComputedStyle(document.body, '::before').content };
        });
        assert.ok(box.photo.top <= 0 && box.photo.left <= 0 && box.photo.right >= width, `${at}: from the top, edge to edge`);
        assert.ok(box.header.bottom <= box.title.top && box.title.bottom <= box.photo.bottom, `${at}: the header, then the title, over it`);
        assert.ok(Math.abs(box.photo.bottom - box.band.bottom) < 1, `${at}: down to the band's foot`);
        assert.match(box.mask, /linear-gradient/, `${at}: fading out`);
        assert.equal(box.fixed, 'none', `${at}: nothing fixed behind the page`);
        const shot = readPng(await page.screenshot({ clip: { x: 0, y: 0, width, height: Math.round(Math.min(height, box.title.top)) } }));
        assert.ok(levels(shot, 0, Math.min(40, width - 1)) > 8, `${at}: a photograph at the top left (${levels(shot, 0, 40)})`);
        assert.deepEqual([...new Set(fetched)], [url], `${at}: fetched ${fetched}`);
        await close();
      }
    }
  }
});

test('under the band, no islands: the page’s own color from edge to edge, on every screen', async () => {
  for (const path of ['/tools/', '/datasets/', '/blog/', '/blog/heura-eval-004/', '/terms/', '/asteria/', '/waitlist/', '/openai-fine-tuning/']) {
    for (const [width, height] of [[1600, 1000], [1280, 900], [1024, 768], [390, 844]]) {
      for (const scheme of ['light', 'dark']) {
        const { page, close } = await open(path, width, height, scheme);
        const at = `${path} ${width} ${scheme}`;
        const body = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        assert.equal(body, scheme === 'dark' ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)', `${at}: the page's color behind it all`);
        const flat = await page.evaluate(() => [...document.querySelectorAll('.ph-body, .ph-body > *, .ph-body > * > :is(section, article, div)')]
          .filter(e => !e.matches('.tl-frame, .ov-chat')).map(e => {   // (a recording's frame; the waitlist's picture of a website)
            const cs = getComputedStyle(e);
            return [cs.borderTopLeftRadius, cs.boxShadow];
          }));
        assert.ok(flat.every(([r, shadow]) => r === '0px' && shadow === 'none'), `${at}: nothing rounded or lifted (${JSON.stringify(flat)})`);
        // the margins beside the column, from just under the band down a screen and down the middle of the page: the
        // page's color, top to bottom (an island would leave the grey there)
        const sides = await page.evaluate(() => {
          const col = document.querySelector('.ph-body > *').getBoundingClientRect();
          return { left: Math.floor(col.left + parseFloat(getComputedStyle(document.querySelector('.ph-body > *')).paddingLeft)),
            top: document.querySelector('.ph-band').getBoundingClientRect().bottom + scrollY, end: document.querySelector('.ph-foot').getBoundingClientRect().top + scrollY };
        });
        for (const y of [sides.top + 4, Math.round((sides.top + sides.end) / 2)]) {
          await page.evaluate((y) => scrollTo(0, y), y);
          await page.waitForTimeout(80);
          const top = await page.evaluate((y) => y - scrollY, y);
          const tall = Math.min(height - top, 300, sides.end - y - 4);
          const shot = readPng(await page.screenshot({ clip: { x: 0, y: Math.round(top), width, height: Math.round(tall) } }));
          for (const x of [1, Math.max(2, sides.left - 6), width - 2]) {
            for (let yy = 0; yy < shot.height; yy += 3) {
              assert.ok(shot.rgb(x, yy).every(v => Math.abs(v - PAGE[scheme]) <= 1), `${at}: the page's color at x ${x}, ${y + yy}px down`);
            }
          }
        }
        await close();
      }
    }
  }
});

test('the band’s words line up with the column under them', async () => {
  const under = { '/tools/': '.tl-group-name', '/datasets/': '.ds-kicker', '/blog/': '.bl-list time',
    '/blog/sleep-training/': '.bl-post > p', '/privacy/': '.lg-toc, .lg-fold', '/asteria/': '.as-summary',
    '/waitlist/': '.wl-panel', '/openai-fine-tuning/': '.mg-dates' };
  for (const [path, sel] of Object.entries(under)) {
    for (const width of [1600, 1280, 1024, 768, 390]) {
      const { page, close } = await open(path, width);
      const x = await page.evaluate((sel) => [document.querySelector('.ph-band h1'),
        [...document.querySelectorAll(sel)].find(e => e.getBoundingClientRect().width > 0)].map(e => e.getBoundingClientRect().left), sel);
      assert.ok(Math.abs(x[0] - x[1]) < 1, `${path} at ${width}px: the title at ${x[0]}, the column at ${x[1]}`);
      await close();
    }
  }
});

// The words over the photograph (the title, what's under it, the Tools contents, an old version's note, the report to
// download), measured against the photograph itself (its pixels, the words hidden; a frosted fill stays, as the words
// sit on it): 4.5:1, or 3:1 for large type (24px, or 18.66px bold). Light: the ink on the light veil; dark: the light
// ink on the dark veil. (home.test.js measures the home page's hero the same way.)
for (const scheme of ['light', 'dark']) {
  test(`the words over the photograph read on it (${scheme})`, async () => {
    for (const path of ['/tools/', '/datasets/', '/blog/', '/blog/heura-eval-004/', '/privacy/', '/terms/2026-11-18/', '/asteria/',
      '/waitlist/', '/openai-fine-tuning/']) {
      for (const [width, height] of [[1600, 1000], [1280, 860], [1024, 768], [768, 1024], [390, 844], [320, 700]]) {
        const { page, close } = await open(path, width, height, scheme);
        await photo(page);
        const words = await page.evaluate(() => [...document.querySelectorAll('.ph-band-in *')]
          .filter(el => el.getBoundingClientRect().width > 0 && !el.closest('.tl-new')
            && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
          .map(el => {
            const range = document.createRange();
            const r = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).flatMap(n => {
              range.selectNodeContents(n); return [...range.getClientRects()];
            }).filter(q => q.width > 1);
            const s = getComputedStyle(el);
            return { what: el.textContent.trim().slice(0, 28), color: s.color, size: parseFloat(s.fontSize), weight: Number(s.fontWeight),
              boxes: r.map(q => ({ x: Math.max(0, Math.floor(q.x)), y: Math.max(0, Math.floor(q.y)), w: Math.ceil(q.width), h: Math.ceil(q.height) })) };
          }).filter(w => w.boxes.length && w.boxes.every(b => b.y < innerHeight)));
        assert.ok(words.length >= 2, `${path} ${width}: words found`);
        await page.addStyleTag({ content: '.ph-band-in * { color: transparent !important; text-decoration-color: transparent !important; } .tl-new { visibility: hidden !important; }' });
        await page.waitForTimeout(150);
        const shot = readPng(await page.screenshot());
        for (const w of words) {
          const large = w.size >= 24 || (w.size >= 18.66 && w.weight >= 700);
          const lum = [];
          for (const b of w.boxes) {
            for (let y = b.y; y < Math.min(height, b.y + b.h); y += 2) {
              for (let x = b.x; x < Math.min(width, b.x + b.w); x += 2) lum.push(relative(shot.rgb(x, y)));
            }
          }
          lum.sort((a, b) => a - b);
          const fg = luminance(w.color);
          // the worst of the photograph behind the words, leaving out its odd few pixels (the 3% least in their favor)
          const bg = fg < 0.5 ? lum[Math.floor(lum.length * 0.03)] : lum[Math.floor(lum.length * 0.97)];
          const contrast = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
          assert.ok(contrast >= (large ? 3 : 4.5), `${path} ${width} ${scheme}: “${w.what}” at ${contrast.toFixed(2)}:1 (${w.size}px)`);
        }
        await close();
      }
    }
  });
}

test('the header and the footer say which page you’re on, underlined', async () => {
  for (const [path, header, footer] of [['/tools/', 'Tools', 'Tools'], ['/datasets/', 'Datasets', 'Datasets'], ['/blog/', 'Blog', 'Blog'],
    ['/privacy/', null, 'Privacy Policy'], ['/terms/', null, 'Terms of Service'], ['/asteria/', 'Asteria waitlist', null],
    ['/blog/sleep-training/', null, null], ['/waitlist/', null, null], ['/openai-fine-tuning/', null, null]]) {
    const { page, close } = await open(path);
    const marked = async (where) => page.locator(`${where} a[aria-current="page"]`).evaluateAll(as => as.map(a =>
      [a.textContent.trim(), getComputedStyle(a).textDecorationLine]));
    assert.deepEqual(await marked('header'), header ? [[header, 'underline']] : [], `${path}: header`);
    assert.deepEqual(await marked('footer'), footer ? [[footer, 'underline']] : [], `${path}: footer`);
    await close();
  }
});

test('past the top of the page, the photograph’s veiled sky; past the end, the footer’s near black (the root’s color)', async () => {
  for (const [width, scheme, top] of [[1440, 'light', 'rgb(220, 221, 222)'], [390, 'light', 'rgb(236, 236, 237)'],
    [1440, 'dark', 'rgb(81, 81, 82)']]) {
    for (const path of ['/tools/', '/terms/']) {
      const { page, close } = await open(path, width, 844, scheme);
      const root = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
      assert.equal(await root(), top, `${path} ${width} ${scheme}: at the top`);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForFunction(() => document.documentElement.classList.contains('ov-lower-half'));
      assert.equal(await root(), 'rgb(12, 12, 12)', `${path} ${width} ${scheme}: past the end`);
      await close();
    }
  }
});

test('without JavaScript the band, the title and the footer show', async () => {
  for (const path of ['/tools/', '/blog/', '/privacy/']) {
    const { page, close } = await open(path, 1280, 860, 'light', { javaScriptEnabled: false });
    assert.equal(await page.locator('.ph-band .ph-photo').isVisible(), true, path);
    assert.equal(await page.locator('.ph-band h1').isVisible(), true, path);
    assert.equal(await page.locator('.ph-foot').isVisible(), true, path);
    await close();
  }
});

// (from margins.test.js, retired with the old look on Dec 3)
test('nothing scrolls sideways, on any page at any width, and no title wires anywhere', async () => {
  for (const width of [320, 390, 1024, 1100, 1280, 1600, 2560]) {
    for (const path of ['/', ...BANDS]) {
      const { page, close } = await open(path, width, 900);
      const at = `${path} at ${width}px`;
      assert.equal(await page.locator('.ov-wires').count(), 0, `${at}: no title wires`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, `${at}: sideways`);
      await close();
    }
  }
});
