// The home page (Oct 24, 2026: the post-training positioning). Since Dec 2, 2026 (Ryan: "rebuild the new heurastudios
// landing site based on the new corantic site look", then "keep the training agents without"), the redesign canvas's
// look, as Heura Studios: the mountains photograph behind a header of its own and the hero (a New pill for the latest
// post, the headline it's had since Nov 16, Book a demo and Start training), the recording of one run
// in Heura Studios floating over the lake with a Pause button (on a phone, a recording of the Studio at a phone's size),
// since Dec 4 "Trusted by engineering teams at" and Intel's logo under it, then Examples (examples.test.js),
// Specifications and the inquiry form as islands on the grey (Ryan, Nov 18: "if you want to ask a question, you don't
// have to email the founder itself ... you just inquire"), and a footer near black over the photograph. Every word in
// Roboto Mono Light. Quiet on purpose: the recording (and, since Dec 4, the two Examples' loops: examples.test.js) are
// the only things that move, and each stops with Pause, with Reduce Motion, and off screen. No text under 11px, no
// "we". (photo.test.js: the photograph, the islands on the grey, the footer.)
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launch, readPng } = require('./helpers');

const SCRIPT = 'https://script.google.com/macros/s/AKfycbzZfe89ETbdFbdA9Yvv-BJn_RDsXYpnbazX_mfaa4_vJPWOwQsnIa13JanuQATVI6C8/exec';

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

// A computed color: rgb()/rgba() in 0 to 255, or color(srgb …) in 0 to 1 (what color-mix() computes to).
function luminance(css) {
  const scale = /^color\(srgb/.test(css) ? 1 : 255;
  const [r, g, b] = css.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / scale)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
// a pixel's relative luminance ([r, g, b] in 0 to 255)
const relative = (px) => {
  const [r, g, b] = px.map(v => v / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// The script behind the form, stood in for: answers what reply says and keeps what it was sent.
async function standIn(page, reply = { ok: true }, status = 200) {
  const sent = [];
  await page.route(SCRIPT, route => {
    sent.push(new URLSearchParams(route.request().postData() || ''));
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(reply) });
  });
  return sent;
}

async function fill(page, values) {
  const form = page.locator('#hm-form');
  for (const [label, value] of Object.entries(values)) await form.getByLabel(label, { exact: true }).fill(value);
}

// The hero (Dec 2): the redesign canvas's, centred over the photograph. A New pill for the latest post (Arche and the
// FPV drone, Dec 1), then the headline the hero has had since Nov 16 (Ryan: "can you change the heading into Training
// agents without Machine Learning specialists"; Dec 2: "keep the training agents without", then "change the header just
// to training agents without machine learning specialist"), on its own, in two lines. The ways in (Ryan, Nov 26: "have
// book a demo and like start training for the sign up thing but have them in the top text thing"): Book a demo (the
// booking page) and Start training (the app's sign-up); the header has Log in and Book a demo. The page's title and
// description stay as they were.
const DEMO = 'https://cal.com/ryan-tian-12q9bf/heura-studios-demo';
test('the hero: the New pill, the headline on its own, Book a demo and Start training; the header has Log in and Book a demo', async () => {
  const { page, errors, close } = await open('/');
  assert.equal(await page.title(), 'Post-training for AI-native companies – Heura Studios');
  assert.equal((await page.locator('h1').innerText()).replace(/\s+/g, ' '), 'Training agents without Machine Learning specialists');
  assert.equal(await page.locator('h1').count(), 1);
  assert.equal(await page.locator('h1 br').count(), 1, 'two lines');
  assert.deepEqual(await page.locator('.ph-hero-in > *').evaluateAll(es => es.map(e => e.className.split(' ')[0])),
    ['ph-pill', 'ph-title', 'ph-acts', 'hm-film'], 'nothing else: no name over it, no line under it');
  assert.doesNotMatch(await page.locator('.ph-hero').innerText(), /Meet Heura Studios/);
  const pill = page.locator('.ph-hero a.ph-pill');
  // (the latest post: the cobot's since Dec 5, the drone's before)
  assert.equal((await pill.innerText()).replace(/\s+/g, ' ').trim(), 'New A cobot sorts 102 of 102 parts');
  assert.equal(await pill.getAttribute('href'), '/blog/arche-in-hardware-industrial-cobots/');
  assert.deepEqual(await page.locator('.ph-acts > a').evaluateAll(as => as.map(a => [a.textContent.trim(), a.getAttribute('href'), a.classList.contains('ov-btn-primary')])),
    [['Book a demo', DEMO, true], ['Start training', 'https://app.heurastudios.com/signup', false]]);
  const [pb, h1, acts] = await Promise.all(['.ph-pill', 'h1', '.ph-acts'].map(s => page.locator(s).boundingBox()));
  assert.ok(pb.y + pb.height <= h1.y && h1.y + h1.height <= acts.y, 'the pill, the headline, then the buttons');
  assert.equal(await page.locator('header').getByRole('link', { name: 'Book a demo', exact: true }).count(), 1);
  assert.equal(await page.getByRole('link', { name: 'Sign up', exact: true }).count(), 0, 'no Sign up on the home page');
  assert.equal(await page.locator('header').getByRole('link', { name: 'Log in', exact: true }).count(), 1);
  for (const gone of ['.hm-hero', '.hm-top', '.ov-lead', '.ov-top']) assert.equal(await page.locator(gone).count(), 0, `no ${gone}`);
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  assert.match(description, /^Post-training for AI-native companies\. Fine-tune the base on your team’s examples\. Test every version on your eval set\./);
  assert.doesNotMatch(description, /Grounding/);
  assert.deepEqual(errors, []);
  await close();
});

test('the New pill goes to a post that exists, the latest one', async () => {
  const { page, close } = await open('/');
  const href = await page.locator('.ph-pill').getAttribute('href');
  await page.goto(server.url + '/blog/');
  const posts = await page.locator('main a[href^="/blog/"]').evaluateAll(as => as.map(a => a.getAttribute('href')));
  assert.ok(posts.includes(href), `${href} in ${posts}`);
  assert.equal(posts.find(h => h !== '/blog/'), href, 'the newest post, first on the blog');
  await close();
});

// The headline's two lines: "Training agents without", then "Machine Learning specialists", from 768px up; on a phone
// the first stays whole and the second breaks between its words, so no phrase is split. (Between, the second may take
// one line or two.)
test('the headline: “Training agents without” on one line at every width, “Machine Learning specialists” on the next', async () => {
  for (const width of [320, 360, 375, 390, 414, 600, 768, 834, 1024, 1280, 1440, 1600]) {
    const { page, close } = await open('/', { viewport: { width, height: 860 } });
    await page.evaluate(() => document.fonts.ready);
    const lines = await page.evaluate(() => [...document.querySelector('h1').childNodes].filter(n => n.nodeType === 3 && n.textContent.trim())
      .map(n => {
        const r = document.createRange();
        r.selectNodeContents(n);
        const rects = [...r.getClientRects()].filter(q => q.width > 1);
        return { text: n.textContent.trim(), lines: rects.length, top: rects[0].top };
      }));
    const where = `${width}px`;
    assert.deepEqual(lines.map(l => l.text), ['Training agents without', 'Machine Learning specialists'], where);
    assert.equal(lines[0].lines, 1, `${where}: the first line whole`);
    if (width >= 768 || width <= 414) assert.equal(lines[1].lines, width >= 768 ? 1 : 2, `${where}: the second`);
    else assert.ok(lines[1].lines <= 2, `${where}: the second`);
    assert.ok(lines[1].top > lines[0].top, `${where}: under it`);
    const size = await page.locator('h1').evaluate(h => parseFloat(getComputedStyle(h).fontSize));
    assert.ok(size <= 72 && size >= (width >= 1024 ? 50 : 20), `${where}: ${size}px`);
    await close();
  }
});

// Where they sit: centred under the headline, side by side, Book a demo first, inside the page's margins, 44px to tap;
// on a phone they share the row (as since Nov 26), down to 320px (there without the arrow).
test('the hero’s Book a demo and Start training: side by side under the headline, centred, at every width', async () => {
  for (const width of [320, 360, 375, 390, 414, 600, 834, 900, 1024, 1280, 1600]) {
    const { page, close } = await open('/', { viewport: { width, height: 860 }, reducedMotion: 'reduce' });
    const where = `${width}px`;
    const [sub, demo, start] = await Promise.all(['h1', '.ph-acts > .ov-btn-primary', '.ph-acts > .ph-btn-glass']
      .map(s => page.locator(s).boundingBox()));
    const wrap = await page.locator('.ph-hero-in').evaluate(e => {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return [r.left + parseFloat(cs.paddingLeft), r.right - parseFloat(cs.paddingRight)];
    });
    for (const [name, b] of [['Book a demo', demo], ['Start training', start]]) {
      assert.ok(b.x >= wrap[0] - 0.5 && b.x + b.width <= wrap[1] + 0.5, `${where}: ${name} inside the margins`);
      assert.ok(b.height >= 44, `${where}: ${name} is a tap target`);
      assert.ok(b.y >= sub.y + sub.height, `${where}: ${name} under the headline`);
    }
    assert.ok(demo.x + demo.width <= start.x + 0.5 && Math.abs(demo.y - start.y) <= 1, `${where}: Book a demo, then Start training, side by side`);
    const middle = (demo.x + start.x + start.width) / 2;
    assert.ok(Math.abs(middle - width / 2) <= 1.5, `${where}: centred (${middle})`);
    for (const sel of ['.ph-acts > .ov-btn-primary', '.ph-acts > .ph-btn-glass']) {
      assert.ok(await page.locator(sel).evaluate(a => a.scrollWidth <= a.clientWidth), `${where}: ${sel}'s words fit in it`);
    }
    assert.equal(await page.locator('.ph-acts .ph-arrow').isVisible(), width >= 360, `${where}: the arrow`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${where}: nothing scrolls sideways`);
    await close();
  }
});

// Trusted by (Ryan, Dec 4, 2026: "insert it here in this empty space but like make it like the third image", the third
// a row of companies' logos under a small line): between the recording and the sections (Examples, then
// Specifications), on what the islands sit on, not an island. "Trusted by engineering teams at" small in the secondary
// ink (the type's checked here, its contrast in the secondary text test), then the logos in a row, centred, no links.
// Intel's: the file Intel sent (Dec 4), 34px tall, in its own proportions, with at least the height of its "n" clear
// above it; as sent on a light page, reversed to white on a dark one, whether the system's or the Appearance setting's.
test('Trusted by engineering teams at: Intel’s logo between the recording and Examples, centred, like a row of logos', async () => {
  const RATIO = 258 / 102;   // img/trusted/intel.webp and intel-white.webp
  for (const scheme of ['light', 'dark']) {
    for (const width of [320, 360, 390, 414, 768, 1024, 1280, 1600]) {
      const { page, close } = await open('/', { viewport: { width, height: 860 }, colorScheme: scheme });
      await page.evaluate(() => document.fonts.ready);
      const where = `${scheme} ${width}px`;
      await page.locator('.hm-trust').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => [...document.querySelectorAll('.hm-trust-logo')]
        .some(i => getComputedStyle(i).display !== 'none' && i.complete && i.naturalWidth > 0));
      const got = await page.evaluate(() => {
        const strip = document.querySelectorAll('main > .hm-trust');
        const el = strip[0];
        const range = document.createRange();
        range.selectNodeContents(el.querySelector('.hm-trust-label'));
        const cs = getComputedStyle(el.querySelector('.hm-trust-label'));
        return {
          count: strip.length,
          before: el.previousElementSibling.className, after: el.nextElementSibling.id,
          label: el.querySelector('.hm-trust-label').textContent.trim(),
          labelBoxes: [...range.getClientRects()].filter(q => q.width > 1).map(q => q.toJSON()),
          labelStyle: { family: cs.fontFamily, weight: cs.fontWeight, size: parseFloat(cs.fontSize), color: cs.color },
          caption: getComputedStyle(document.querySelector('.hm-caption')).color,
          list: el.querySelector('ul').getAttribute('aria-labelledby'),
          links: el.querySelectorAll('a').length,
          items: [...el.querySelectorAll('.hm-trust-names > li')].map(li => [...li.querySelectorAll('img')]
            .filter(i => getComputedStyle(i).display !== 'none')
            .map(i => ({ alt: i.alt, src: new URL(i.src).pathname, loaded: i.complete && i.naturalWidth > 0, box: i.getBoundingClientRect().toJSON() }))),
          film: document.querySelector('.hm-film').getBoundingClientRect().toJSON(),
          next: el.nextElementSibling.getBoundingClientRect().toJSON(),
          isle: { bg: getComputedStyle(el).backgroundColor, radius: getComputedStyle(el).borderTopLeftRadius },
          sideways: document.documentElement.scrollWidth > innerWidth,
        };
      });
      assert.equal(got.count, 1, where);
      assert.deepEqual([got.before, got.after], ['ph-hero', 'examples'], `${where}: after the hero, before Examples (then Specifications)`);
      assert.equal(got.label, 'Trusted by engineering teams at', where);
      assert.equal(got.labelBoxes.length, 1, `${where}: the line on one line`);
      assert.match(got.labelStyle.family, /^"?Roboto Mono/, `${where}: the page's own type`);
      assert.equal(got.labelStyle.weight, '300', `${where}: Light`);
      assert.equal(got.labelStyle.size, 13, where);
      assert.equal(got.labelStyle.color, got.caption, `${where}: the line in the secondary ink, as the caption`);
      assert.equal(got.list, 'hm-trust-label', `${where}: the logos are the line's list`);
      assert.equal(got.links, 0, `${where}: no links`);
      assert.equal(got.items.length, 1, `${where}: one company`);
      assert.equal(got.items[0].length, 1, `${where}: one logo shown for it`);
      const logo = got.items[0][0];
      const file = scheme === 'dark' ? '/img/trusted/intel-white.webp' : '/img/trusted/intel.webp';
      assert.deepEqual([logo.alt, logo.src, logo.loaded], ['Intel', file, true], `${where}: Intel's logo, ${scheme === 'dark' ? 'reversed to white' : 'as sent'}`);
      assert.ok(Math.abs(logo.box.height - 34) < 0.5, `${where}: 34px tall (${logo.box.height})`);
      assert.ok(Math.abs(logo.box.width / logo.box.height - RATIO) < 0.02, `${where}: its own proportions`);
      const label = got.labelBoxes[0];
      assert.ok(got.film.bottom + 40 <= label.top, `${where}: under the recording, with room`);
      assert.ok(label.bottom + 23 <= logo.box.top, `${where}: the height of Intel's "n" clear over the logo`);
      assert.ok(logo.box.bottom + 40 <= got.next.top, `${where}: over Examples, with room`);
      for (const [what, r] of [['the line', label], ['the logo', logo.box]]) {
        assert.ok(Math.abs(r.left + r.width / 2 - width / 2) <= 1.5, `${where}: ${what} centred`);
      }
      assert.deepEqual([got.isle.bg, got.isle.radius], ['rgba(0, 0, 0, 0)', '0px'], `${where}: not an island`);
      assert.equal(got.sideways, false, `${where}: nothing scrolls sideways`);
      await close();
    }
  }
  // the Appearance setting, against the system's: Dark on a light system shows the white logo, Light on a dark one the logo as sent
  for (const [system, theme, file] of [['light', 'dark', '/img/trusted/intel-white.webp'], ['dark', 'light', '/img/trusted/intel.webp']]) {
    const { page, close } = await open('/', { viewport: { width: 1280, height: 860 }, colorScheme: system });
    await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
    const shown = await page.locator('.hm-trust-logo').evaluateAll(is => is.filter(i => getComputedStyle(i).display !== 'none').map(i => new URL(i.src).pathname));
    assert.deepEqual(shown, [file], `${theme} chosen on a ${system} system`);
    await close();
  }
});

// The words over the photograph: the pill, the headline, the header's, centred or in their row; and readable on
// it, measured against the photograph itself (its pixels, with the words hidden; the pill's and Start training's frosted
// fill stays, as the words sit on it): 4.5:1, or 3:1 for large type (24px, or 18.66px bold). Light: the ink on the light
// veil; dark: the light ink on the dark veil.
for (const scheme of ['light', 'dark']) {
  test(`the words over the photograph read on it (${scheme})`, async () => {
    for (const [width, height] of [[1600, 1000], [1280, 860], [1024, 768], [768, 1024], [390, 844], [320, 700]]) {
      const { page, close } = await open('/', { viewport: { width, height }, colorScheme: scheme, reducedMotion: 'reduce' });
      await page.evaluate(async () => {
        const m = getComputedStyle(document.querySelector('.ph-photo')).backgroundImage.match(/url\("?([^")]*)"?\)/);
        const img = new Image(); img.src = m[1]; await img.decode();
        await document.fonts.ready;
      });
      const words = await page.evaluate(() => [...document.querySelectorAll('.ph-top a, .ph-hero-in > .ph-pill, .ph-title, .ph-acts > .ph-btn-glass')]
        .filter(el => el.getBoundingClientRect().width > 0 && !el.matches('.ov-btn-primary'))
        .map(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const r = [...range.getClientRects()].filter(q => q.width > 1);
          const s = getComputedStyle(el);
          return { what: el.textContent.trim().slice(0, 24), color: s.color, size: parseFloat(s.fontSize), weight: Number(s.fontWeight),
            boxes: r.map(q => ({ x: Math.max(0, Math.floor(q.x)), y: Math.max(0, Math.floor(q.y)), w: Math.ceil(q.width), h: Math.ceil(q.height) })) };
        }));
      assert.ok(words.length >= 4, `${width}: words found`);
      // the photograph alone behind them
      await page.addStyleTag({ content: '.ph-top *, .ph-hero-in > :not(.hm-film), .ph-acts > * { color: transparent !important; } .ph-pill-tag, .ph-arrow { visibility: hidden !important; } .ph-top svg { visibility: hidden !important; }' });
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
        // the worst of the photograph behind the words, leaving out its odd few pixels (the 3% least in their favor):
        // for dark words its darkest, for light words its lightest
        const bg = fg < 0.5 ? lum[Math.floor(lum.length * 0.03)] : lum[Math.floor(lum.length * 0.97)];
        const contrast = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
        assert.ok(contrast >= (large ? 3 : 4.5), `${width} ${scheme}: “${w.what}” at ${contrast.toFixed(2)}:1 (${w.size}px)`);
      }
      await close();
    }
  });
}

test('the header and the footer go to sections that exist', async () => {
  const { page, close } = await open('/');
  const header = await page.locator('header a').evaluateAll(as => as.map(a => [a.textContent.trim(), a.getAttribute('href')]));
  // (Oct 29: Tools is a page of its own, /tools/, each tool with its recording; Nov 18: Log in and Sign up, the app's)
  assert.deepEqual(header, [['Heura Studios', '/'], ['Tools', '/tools/'], ['Datasets', '/datasets/'], ['Blog', '/blog/'],
    ['Asteria waitlist', '/asteria/'], ['Log in', 'https://app.heurastudios.com/login'], ['Book a demo', DEMO]]);
  assert.deepEqual(await page.locator('footer nav').first().locator('a').allTextContents(),
    ['Tools', 'Datasets', 'Start training', 'Blog']);
  assert.equal(await page.locator('footer nav').first().getByRole('link', { name: 'Tools' }).getAttribute('href'), '/tools/');
  assert.equal(await page.locator('footer nav').first().getByRole('link', { name: 'Start training' }).getAttribute('href'),
    'https://app.heurastudios.com/signup');
  assert.equal(await page.locator('main #inquire').count(), 1);
  assert.equal(await page.locator('main #tools').count(), 0, 'the tools are on their own page now');
  assert.equal(await page.getByRole('link', { name: 'Get started' }).count(), 0);
  await close();
});

test('Log in is in the header, once: not in the hero, the inquiry form or the footer', async () => {
  const { page, close } = await open('/');
  const logins = page.locator('a[href^="https://app.heurastudios.com/login"]');
  assert.equal(await logins.count(), 1);
  assert.equal(await page.locator('header').getByRole('link', { name: 'Log in', exact: true }).count(), 1);
  for (const where of ['.ph-hero', '#inquire', 'footer']) {
    assert.equal(await page.locator(where).getByRole('link', { name: /log in|sign in/i }).count(), 0, where);
  }
  await close();
});

// Links to the old Request access form (/#request: old emails, old posts) still land on the form that took its place.
// The header scrolls away with the page (Dec 2), so the heading stops 32px under the top of the screen.
test('an old link to /#request lands on the inquiry form, 32px under the top', async () => {
  const { page, close } = await open('/#request');
  await page.waitForFunction(() => Math.abs(document.getElementById('hm-inquire-title').getBoundingClientRect().top - 32) <= 2,
    null, { timeout: 5000 });
  const form = await page.locator('#hm-inquire-title').boundingBox();
  assert.ok(form.y + form.height <= 860, `the heading in view (${form.y})`);
  assert.ok((await page.locator('header').boundingBox()).y + 76 <= 0, 'the header scrolled away with the page');
  assert.equal(await page.locator('#request').evaluate(el => el.closest('section').id), 'inquire');
  await close();
});

test('the recording plays muted and looping, without controls, and Pause stops it', async () => {
  const { page, errors, close } = await open('/');
  const video = page.locator('.hm-video');
  await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
  assert.deepEqual(await video.evaluate(v => [v.muted, v.loop, v.controls, v.playsInline]), [true, true, false, true]);
  assert.match(await video.evaluate(v => v.currentSrc), /\/img\/notebook-run-dark\.(webm|mp4)$/);
  assert.equal(await page.locator('#' + await video.getAttribute('aria-describedby')).innerText(),
    'A sample model in Heura Studios: its script.md, then Train v1, checked on its six test questions before and after, and live on a tie. Heura Arche’s answers and its training are simulated here, so the run takes seconds.');
  const toggle = page.getByRole('button', { name: 'Pause the recording' });
  await toggle.click();
  assert.equal(await video.evaluate(v => v.paused), true);
  await page.getByRole('button', { name: 'Play the recording' }).click();
  await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
  assert.deepEqual(errors, []);
  await close();
});

test('the recording rests off screen and plays again when it comes back', async () => {
  const { page, close } = await open('/');
  await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
  await page.locator('#inquire').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.hm-video').paused);
  await page.locator('.hm-video').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
  await close();
});

// The recording is the Studio in its dark appearance on light and dark pages alike (Dec 2, the redesign canvas's: it
// floats over the photograph in a frame of the Studio's page color), so changing the appearance changes nothing about
// it: no reload, no other files. The Studio's dark is GitHub Dark High Contrast since Dec 5 (Ryan, Dec 5: "can you do
// new recordings for heurastudios, like the dark version? cuz we changed the actual color of it"); Rosé Pine before.
test('it plays the dark recording on a light page and a dark one, and changing the appearance leaves it be', async () => {
  for (const scheme of ['light', 'dark']) {
    const { page, close } = await open('/', { colorScheme: scheme });
    const src = () => page.locator('.hm-video').evaluate(v => v.currentSrc);
    await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
    assert.match(await src(), /\/notebook-run-dark\.(webm|mp4)$/, scheme);
    assert.match(await page.locator('.hm-video').getAttribute('poster'), /\/notebook-run-dark\.webp$/, scheme);
    await page.evaluate(() => {
      window.loads = 0;
      const load = HTMLMediaElement.prototype.load;
      HTMLMediaElement.prototype.load = function () { window.loads++; return load.call(this); };
    });
    await page.getByRole('radiogroup', { name: 'Appearance' }).getByRole('radio', { name: scheme === 'dark' ? 'Light' : 'Dark' }).check();
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.loads), 0, `${scheme}: not reloaded`);
    assert.match(await src(), /\/notebook-run-dark\.(webm|mp4)$/, `${scheme}: the same recording`);
    await page.locator('.hm-video').scrollIntoViewIfNeeded();   // (the setting is in the footer: the recording rested)
    await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
    await close();
  }
});

// The page's appearance doesn't matter to it, so either page fetches the dark recording and its poster only, and
// loads it once (the HTML names those files).
for (const scheme of ['light', 'dark']) {
  test(`a ${scheme} page fetches only the dark recording and poster, and loads it once`, async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: scheme });
    const page = await ctx.newPage();
    const fetched = [];
    page.on('request', r => { if (/\/img\/notebook-run/.test(r.url())) fetched.push(new URL(r.url()).pathname); });
    await page.addInitScript(() => {
      window.loads = 0;
      const load = HTMLMediaElement.prototype.load;
      HTMLMediaElement.prototype.load = function () { window.loads++; return load.call(this); };
    });
    await page.goto(server.url + '/');
    await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
    assert.ok(fetched.length > 0);
    for (const path of fetched) assert.match(path, /^\/img\/notebook-run-dark\./, `${scheme}: fetched ${path}`);
    assert.match(await page.locator('.hm-frame').evaluate(f => getComputedStyle(f).backgroundImage), /\/notebook-run-dark\.webp/);
    assert.equal(await page.locator('.hm-frame').evaluate(f => getComputedStyle(f).backgroundColor), 'rgb(10, 12, 16)', 'the frame is the Studio’s dark page color, GitHub Dark High Contrast’s canvas');
    assert.equal(await page.evaluate(() => window.loads), 0, 'no load(): the files never change');
    await ctx.close();
  });
}

// The frame's color is the recording's own: the Studio's page color in the look the files were recorded in, so the
// frame doesn't flash another color before the first frame is there, and a recording from an older dark look (Rosé
// Pine's #191724, until Dec 6) can't sit in the new look's frame, or the other way round.
test('the frame is the color of the recording’s own page: the four corners of both first frames', async () => {
  const { page, close } = await open('/');
  const frame = (await page.locator('.hm-frame').evaluate(f => getComputedStyle(f).backgroundColor)).match(/\d+/g).map(Number);
  for (const file of ['/img/notebook-run-dark.webp', '/img/notebook-run-phone-dark.webp']) {
    const corners = await page.evaluate(async src => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const at = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data).slice(0, 3);
      return [at(6, 6), at(c.width - 7, 6), at(6, c.height - 7), at(c.width - 7, c.height - 7)];
    }, file);
    for (const px of corners) {
      assert.ok(px.every((v, i) => Math.abs(v - frame[i]) <= 3), `${file}: a corner is rgb(${px}), the frame rgb(${frame})`);
    }
  }
  await close();
});

// On a dark page the recording is as dark as the page under it (the Studio's #0a0c10 on the site's #0c0c0c; Rosé
// Pine's purple stood out by itself), so there the frame is edged with the Studio's own hairline, #525964, the color
// of the lines inside the recording. On a light page its soft dark edge and the shadow are enough, as before. It
// follows the Appearance setting.
test('on a dark page the frame is edged with the Studio’s hairline, on a light page with its soft one', async () => {
  const soft = 'rgba(0, 0, 0, 0.25)', hairline = 'rgb(82, 89, 100)';
  const ring = page => page.locator('.hm-frame').evaluate(f => getComputedStyle(f).boxShadow);
  for (const [scheme, edge, other, otherEdge] of [['light', soft, 'Dark', hairline], ['dark', hairline, 'Light', soft]]) {
    const { page, close } = await open('/', { colorScheme: scheme });
    assert.ok((await ring(page)).startsWith(`${edge} 0px 0px 0px 1px`), `${scheme}: ${await ring(page)}`);
    await page.getByRole('radiogroup', { name: 'Appearance' }).getByRole('radio', { name: other }).check();
    assert.ok((await ring(page)).startsWith(`${otherEdge} 0px 0px 0px 1px`), `${scheme}, set to ${other}: ${await ring(page)}`);
    await close();
  }
});

// Ryan, Oct 24, 13:54: "like even the iphone thing too". On a phone the desktop recording was a stamp: phones get a
// recording of the Studio at a phone's size (taps, drawn at 3x), in a frame of its shape. The .mp4 comes
// first: every iPhone decodes H.264 itself, and it's the smaller file.
const PHONE = { width: 390, height: 844 };
for (const scheme of ['light', 'dark']) {
  test(`on a phone (${scheme}) it plays the dark phone recording, in a frame of its shape, and fetches nothing else`, async () => {
    const ctx = await browser.newContext({ viewport: PHONE, colorScheme: scheme, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const fetched = [];
    page.on('request', r => { if (/\/img\/notebook-run/.test(r.url())) fetched.push(new URL(r.url()).pathname); });
    await page.goto(server.url + '/');
    await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
    const own = /\/img\/notebook-run-phone-dark\./;
    assert.match(await page.locator('.hm-video').evaluate(v => v.currentSrc), own);
    assert.match(await page.locator('.hm-video').getAttribute('poster'), own);
    assert.match(await page.locator('.hm-frame').evaluate(f => getComputedStyle(f).backgroundImage), own);
    const [w, h] = await page.locator('.hm-frame').evaluate(f => [f.clientWidth, f.clientHeight]);
    assert.ok(Math.abs(w / h - 390 / 600) < 0.01, `the frame has the phone recording's shape (${w} x ${h})`);
    assert.ok(fetched.length > 0);
    for (const path of fetched) assert.match(path, own, `${scheme}: fetched ${path}`);
    await ctx.close();
  });
}

test('the recording is offered as an .mp4 first, the phone one to phones, even without JavaScript', async () => {
  const { page, close } = await open('/', { javaScriptEnabled: false });
  const sources = await page.locator('.hm-video source').evaluateAll(ss => ss.map(s => [s.getAttribute('media'), s.type,
    s.getAttribute('src')]));
  assert.deepEqual(sources, [
    ['(max-width: 599px)', 'video/mp4', '/img/notebook-run-phone-dark.mp4'],
    ['(max-width: 599px)', 'video/webm', '/img/notebook-run-phone-dark.webm'],
    [null, 'video/mp4', '/img/notebook-run-dark.mp4'],
    [null, 'video/webm', '/img/notebook-run-dark.webm'],
  ]);
  await close();
  for (const scheme of ['light', 'dark']) {   // and the frame shows the phone poster on a phone
    const phone = await open('/', { javaScriptEnabled: false, colorScheme: scheme, viewport: PHONE });
    assert.match(await phone.page.locator('.hm-frame').evaluate(f => getComputedStyle(f).backgroundImage),
      /notebook-run-phone-dark\.webp/, scheme);
    await phone.close();
  }
});

test('turning a phone to a wider screen changes to the desktop recording, and back', async () => {
  const ctx = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(server.url + '/');
  await page.waitForFunction(() => /notebook-run-phone-dark\./.test(document.querySelector('.hm-video').currentSrc));
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.waitForFunction(() => /\/notebook-run-dark\.(mp4|webm)$/.test(document.querySelector('.hm-video').currentSrc));
  assert.match(await page.locator('.hm-video').getAttribute('poster'), /\/notebook-run-dark\.webp$/);
  await page.setViewportSize(PHONE);
  await page.waitForFunction(() => /notebook-run-phone-dark\./.test(document.querySelector('.hm-video').currentSrc));
  await ctx.close();
});

test('without JavaScript the frame still shows the dark poster, whatever the system’s appearance', async () => {
  for (const scheme of ['light', 'dark']) {
    const { page, close } = await open('/', { javaScriptEnabled: false, colorScheme: scheme });
    assert.match(await page.locator('.hm-frame').evaluate(f => getComputedStyle(f).backgroundImage), /\/notebook-run-dark\.webp/, scheme);
    await close();
  }
});

test('Pause sits beside the caption, or below it on a phone, and is never part of the caption', async () => {
  for (const width of [360, 390, 1280]) {
    const { page, close } = await open('/', { viewport: { width, height: 860 } });
    const caption = page.locator('figure.hm-film > figcaption');
    assert.equal(await caption.count(), 1, `${width}: the figure's caption`);
    assert.equal(await caption.locator('button').count(), 0, `${width}: Pause isn't in it`);
    const [cap, pause, frame] = await page.evaluate(() => ['figure.hm-film > figcaption', '.hm-toggle', '.hm-frame']
      .map(s => document.querySelector(s).getBoundingClientRect().toJSON()));
    if (width < 600) {
      assert.ok(cap.width >= frame.width - 1, `${width}: the caption is as wide as the recording (${cap.width} of ${frame.width})`);
      assert.ok(pause.top >= cap.bottom, `${width}: Pause below the caption`);
    } else {
      assert.ok(pause.left >= cap.right && pause.top < cap.bottom, `${width}: Pause beside the caption`);
    }
    await close();
  }
});

test('with Reduce Motion the recording waits on its first frame until Play', async () => {
  const { page, close } = await open('/', { reducedMotion: 'reduce' });
  await page.waitForTimeout(800);
  const video = page.locator('.hm-video');
  assert.equal(await video.evaluate(v => v.paused), true);
  assert.equal(await video.evaluate(v => v.currentTime), 0);
  await page.getByRole('button', { name: 'Play the recording' }).click();
  await page.waitForFunction(() => !document.querySelector('.hm-video').paused);
  await page.getByRole('button', { name: 'Pause the recording' }).click();
  assert.equal(await video.evaluate(v => v.paused), true);
  await close();
});

test('without JavaScript the recording shows its first frame with the browser’s controls, and nothing plays', async () => {
  const { page, close } = await open('/', { javaScriptEnabled: false });
  const video = page.locator('.hm-video');
  assert.deepEqual(await video.evaluate(v => [v.controls, v.autoplay, v.paused, v.preload]), [true, false, true, 'none']);
  assert.equal(await page.locator('.hm-toggle').isVisible(), false);
  await close();
});

// The Tools section (Ryan, Oct 24) is the Tools page now (Oct 29): _tests/tools.test.js.

// Ryan, 11:06: "remove the title what it does and what it doesnt like make it sound better". A spec sheet in its place:
// one row per part, saying exactly what each is (supervised fine-tuning, 2B, OpenAI-compatible), so nothing it can't do
// is claimed and nothing needs a "doesn't" list.
test('Specifications: one row per part, in place of what it does and doesn’t', async () => {
  const { page, close } = await open('/');
  const specs = page.locator('#specs');
  assert.equal(await specs.locator('h2').innerText(), 'Specifications');
  assert.deepEqual(await specs.locator('dt').allInnerTexts(),
    ['Base model', 'Training', 'Training data', 'Evaluation', 'Promotion', 'Serving', 'Export', 'Access']);
  const row = async (term) => (await specs.locator('dl > div', { has: page.locator('dt', { hasText: new RegExp(`^${term}$`) }) })
    .locator('dd').innerText()).replace(/\s+/g, ' ');
  assert.match(await row('Base model'), /^Heura Arche, 2B, built on Qwen3-VL-2B-Instruct\. Or a model you bring: Claude, GPT, Gemini, or any model behind an OpenAI-compatible server\.$/);
  assert.match(await row('Training'), /^Supervised fine-tuning: LoRA adapters on Heura Arche, or OpenAI’s fine-tuning API for its fine-tunable models\.$/);
  assert.match(await row('Training data'), /plus a replay mix of Heura’s own data so the base keeps its general skills\. Answers written by Claude, GPT or Gemini never enter a training set\.$/);
  assert.match(await row('Evaluation'), /^Every run is scored on the eval set before and after it trains\.$/);
  assert.match(await row('Promotion'), /^A checkpoint that scores lower than the live one is held back\. Only the owner can promote it by hand\.$/);
  assert.match(await row('Serving'), /\/v1\/chat\/completions and \/v1\/models/);
  assert.match(await row('Export'), /Apache-2\.0 licence and a NOTICE for Qwen\.$/);
  assert.match(await row('Access'), /^The owner keeps the base model, the eval set, promotion, keys and exports\.$/);
  const text = await page.evaluate(() => document.body.innerText);
  for (const gone of ['What it does', 'It doesn’t', 'doesn’t yet']) assert.ok(!text.includes(gone), gone);
  assert.ok(!text.includes('Operators bring the signal.'), 'said where the tools are: the Tools page (tools.test.js)');
  // (Ryan, Oct 26: the line under Request access was "just yap"; the inquiry form keeps it that way: the heading alone)
  assert.equal(await page.locator('#inquire .ov-section-lead').count(), 0);
  for (const gone of ['contract with Ostravanne', 'A founder checks every request']) assert.ok(!text.includes(gone), gone);
  await close();
});

test('Inquiries asks for a name, an email and a question, and a company and a role if they like', async () => {
  const { page, close } = await open('/');
  assert.equal(await page.locator('#inquire h2').innerText(), 'Inquiries');
  const form = page.locator('#hm-form');
  assert.equal(await form.getAttribute('action'), SCRIPT);
  assert.equal(await form.getAttribute('method'), 'post');
  for (const [label, required] of [['Name', true], ['Email', true], ['Company', false], ['Role', false], ['Question', true]]) {
    assert.equal(await form.getByLabel(label, { exact: true }).evaluate(i => i.required), required, label);
  }
  assert.equal(await form.getByLabel('Question', { exact: true }).evaluate(t => [t.tagName, t.maxLength].join(' ')), 'TEXTAREA 2000');
  assert.equal(await form.locator('input[name="kind"]').inputValue(), 'inquiry');
  assert.equal(await form.getByRole('button').innerText(), 'Send inquiry');
  assert.match(await form.locator('.hm-fine').innerText(), /^A founder replies by email\. These details are used only to reply to you\./);
  // under the heading, nothing (no Log in: it's in the header now)
  assert.deepEqual(await page.locator('#inquire .ov-head > *').evaluateAll(es => es.map(e => e.className || e.tagName)),
    ['ov-h2']);
  await close();
});

test('sending an inquiry posts every field and says a founder will reply', async () => {
  const { page, errors, close } = await open('/');
  const sent = await standIn(page);
  await fill(page, { 'Name': ' Ann Lee ', 'Email': 'ann@acme.co', 'Company': 'Acme', 'Role': 'Head of ML',
    'Question': 'Can we train on our own support tickets?\nAnd export the result?' });
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  const done = page.locator('#hm-done');
  await done.waitFor();
  assert.match(await done.innerText(), /Inquiry sent\s+A founder will reply to ann@acme\.co\./);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'hm-done');
  assert.equal(await page.locator('#hm-form').isVisible(), false);
  const got = Object.fromEntries(sent[0]);
  assert.deepEqual([got.name, got.email, got.company, got.role, got.message, got.kind, got.from, got.js, got.website],
    ['Ann Lee', 'ann@acme.co', 'Acme', 'Head of ML', 'Can we train on our own support tickets?\nAnd export the result?',
      'inquiry', '/', '1', '']);
  assert.doesNotMatch(await done.innerText(), /\bwe\b/i, 'the page never says "we", and nor does what it says after sending');
  assert.deepEqual(errors, []);
  await close();
});

test('an inquiry without a company or a role goes too', async () => {
  const { page, close } = await open('/');
  const sent = await standIn(page);
  await fill(page, { 'Name': 'Bo', 'Email': 'bo@example.com', 'Question': 'What does the Studio plan include?' });
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  await page.locator('#hm-done').waitFor();
  const got = Object.fromEntries(sent[0]);
  assert.deepEqual([got.company, got.role], ['', '']);
  await close();
});

test('an inquiry says where the person came from: the page’s utm tags, like the waitlist’s joins', async () => {
  const { page, close } = await open('/?utm_source=launch&utm_medium=email');
  const sent = await standIn(page);
  await fill(page, { 'Name': 'Ann', 'Email': 'ann@acme.co', 'Question': 'Hi' });
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  await page.locator('#hm-done').waitFor();
  assert.equal(Object.fromEntries(sent[0]).from, '/?utm_source=launch&utm_medium=email');
  await close();
});

test('a missing name, an email that does not look like one, or a missing question is caught before anything is sent', async () => {
  const { page, close } = await open('/');
  const sent = await standIn(page);
  const send = () => page.getByRole('button', { name: 'Send inquiry' }).click();
  const form = page.locator('#hm-form');
  await send();
  assert.equal(await page.locator('#hm-error').innerText(), 'Enter your name.');
  assert.equal(await form.getByLabel('Name', { exact: true }).getAttribute('aria-invalid'), 'true');
  await fill(page, { 'Name': 'Ann', 'Email': 'ann@acme' });
  await send();
  assert.equal(await page.locator('#hm-error').innerText(), 'Enter your email, like you@company.com.');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'hm-email');
  await fill(page, { 'Email': 'ann@acme.co', 'Question': '   ' });
  await send();
  assert.equal(await page.locator('#hm-error').innerText(), 'Write your question.');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'hm-message');
  assert.equal(sent.length, 0);
  await close();
});

test('an error is announced and tied to its field, which keeps its red edge while focused', async () => {
  const { page, close } = await open('/');
  const sent = await standIn(page);
  const error = page.locator('#hm-error');
  // in the accessibility tree before there's anything to say, so the first message is announced like the rest
  assert.notEqual(await error.evaluate(e => getComputedStyle(e).display), 'none');
  assert.equal(await error.getAttribute('role'), 'alert');
  await fill(page, { 'Name': 'Ann', 'Email': 'ann@acme.co' });
  const send = () => page.getByRole('button', { name: 'Send inquiry' }).click();
  await send();
  const question = page.locator('#hm-message');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'hm-message');
  assert.equal(await question.getAttribute('aria-invalid'), 'true');
  assert.equal(await question.getAttribute('aria-describedby'), 'hm-error');
  await page.waitForFunction(() => getComputedStyle(document.activeElement).borderTopColor === 'rgb(180, 35, 24)',
    null, { timeout: 2000 });   // red while focused (after the border's short transition)
  await fill(page, { 'Question': 'Hi', 'Email': 'ann' });   // now the email is the one to fix
  await send();
  assert.equal(await question.getAttribute('aria-describedby'), null);
  assert.equal(await question.getAttribute('aria-invalid'), null);
  assert.equal(await page.locator('#hm-email').getAttribute('aria-describedby'), 'hm-error');
  assert.equal(sent.length, 0);
  await close();
});

for (const [what, reply, status] of [['the script is down', { ok: true }, 500], ['the script is busy', { ok: false, error: 'busy' }, 200]]) {
  test(`when ${what}, the form stays, keeps what was typed and says to try again`, async () => {
    const { page, close } = await open('/');
    await standIn(page, reply, status);
    await fill(page, { 'Name': 'Ann', 'Email': 'ann@acme.co', 'Question': 'What does it cost?' });
    const button = page.getByRole('button', { name: 'Send inquiry' });
    await button.click();
    await page.waitForFunction(() => /try again/i.test(document.getElementById('hm-error').textContent));
    assert.equal(await page.locator('#hm-form').isVisible(), true);
    assert.equal(await button.isEnabled(), true);
    assert.equal(await page.locator('#hm-message').inputValue(), 'What does it cost?');
    await close();
  });
}

for (const [error, field, said] of [['company', 'hm-company', /company’s name/], ['message', 'hm-message', /up to 2,000 characters/],
  ['email', 'hm-email', /email address/]]) {
  test(`the script refusing the ${error} points at that field`, async () => {
    const { page, close } = await open('/');
    await standIn(page, { ok: false, error });
    await fill(page, { 'Name': 'Ann', 'Email': 'ann@acme.co', 'Company': 'Acme', 'Question': 'Hi' });
    await page.getByRole('button', { name: 'Send inquiry' }).click();
    await page.waitForFunction(() => document.getElementById('hm-error').textContent !== '');
    assert.equal(await page.evaluate(() => document.activeElement.id), field);
    assert.match(await page.locator('#hm-error').innerText(), said);
    await close();
  });
}

for (const width of [320, 390, 1440]) {
  test(`at ${width}px nothing scrolls sideways and no text is smaller than 11px`, async () => {
    const { page, close } = await open('/', { viewport: { width, height: 800 } });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    const tooSmall = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('body *')) {
        const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
        if (!text) continue;
        const shown = el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true });
        if (shown && parseFloat(getComputedStyle(el).fontSize) < 11) out.push(text);
      }
      return out;
    });
    assert.deepEqual(tooSmall, []);
    await close();
  });
}

// The hero is centred (Dec 2): the pill, the headline and the buttons share the screen's middle; the sections under it
// keep their headings on one left edge, as before.
for (const width of [1280, 834, 375]) {
  test(`at ${width}px the hero is centred, and the section headings start on one left edge`, async () => {
    const { page, close } = await open('/', { viewport: { width, height: 860 } });
    const got = await page.evaluate(() => {
      const mid = el => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
      const left = el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return Math.round(range.getClientRects()[0].left);
      };
      const acts = document.querySelector('.ph-acts').children;
      return {
        middles: ['.ph-pill', '.ph-title'].map(s => mid(document.querySelector(s)))
          .concat((acts[0].getBoundingClientRect().left + acts[acts.length - 1].getBoundingClientRect().right) / 2),
        lines: ['.ph-pill', '.ph-title'].map(s => getComputedStyle(document.querySelector(s).parentElement).textAlign),
        heads: [...document.querySelectorAll('main section h2:not(.ov-sr)')].map(left),
      };
    });
    for (const m of got.middles) assert.ok(Math.abs(m - width / 2) <= 1.5, `${got.middles}`);
    assert.deepEqual(got.lines, ['center', 'center']);
    assert.ok(got.heads.length >= 2 && got.heads.every(x => Math.abs(x - got.heads[0]) <= 4), `${got.heads}`);
    await close();
  });
}

for (const scheme of ['light', 'dark']) {
  test(`secondary text reads at 4.5:1 or more (${scheme})`, async () => {
    const { page, close } = await open('/', { colorScheme: scheme });
    const pairs = await page.evaluate(() => ['.hm-caption', '.hm-trust-label', '.hm-specs dd', '.hm-fine'].map(sel => {
      const el = document.querySelector(sel);
      let bg = 'rgba(0, 0, 0, 0)';
      for (let e = el; e && /rgba\(.*, 0\)$/.test(bg); e = e.parentElement) bg = getComputedStyle(e).backgroundColor;
      return [sel, getComputedStyle(el).color, /rgba\(.*, 0\)$/.test(bg) ? getComputedStyle(document.documentElement).backgroundColor : bg];
    }));
    for (const [sel, fg, bg] of pairs) assert.ok(ratio(fg, bg) >= 4.5, `${sel}: ${fg} on ${bg}`);
    await close();
  });
}

test('the appearance setting offers System, Light and Dark; Dark sticks across pages, System gives it back', async () => {
  const { page, ctx, close } = await open('/', { colorScheme: 'light' });
  const group = page.getByRole('radiogroup', { name: 'Appearance' });
  assert.deepEqual(await group.getByRole('radio').evaluateAll(rs => rs.map(r => r.labels[0].textContent.trim())), ['System', 'Light', 'Dark']);
  await group.getByRole('radio', { name: 'Dark' }).check();
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
  const other = await ctx.newPage();
  await other.goto(server.url + '/waitlist/');
  assert.equal(await other.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
  await group.getByRole('radio', { name: 'System' }).check();
  assert.equal(await page.evaluate(() => localStorage.getItem('ov-theme')), null);
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'light');
  await close();
});

test('the page never says "we", nor the words the voice leaves out', async () => {
  const { page, close } = await open('/');
  const text = await page.evaluate(() => document.body.innerText);
  assert.doesNotMatch(text, /\bwe\b|\bwe'll\b|\bwe're\b|\bwe’ll\b|\bwe’re\b/i);
  assert.doesNotMatch(text, /no code|build your own AI|cheaper than|AI-powered|seamless|unlock|supercharge|!/i);
  await close();
});

test('nothing but the recording moves, and nothing rises into place', async () => {
  const { page, close } = await open('/');
  await page.waitForTimeout(1200);
  assert.deepEqual(await page.evaluate(() => document.getAnimations().map(a => a.animationName || a.transitionProperty || 'x')), []);
  assert.equal(await page.locator('[data-reveal], [data-parallax]').count(), 0);
  await close();
});
