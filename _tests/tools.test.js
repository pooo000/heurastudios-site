// The Tools page (Ryan, Oct 29, 2026: "make tools a seperate page", "have every single feature have a video demo
// thingy", then "dont put how to use. like just have the tool thingy and like have the video below"; Dec 2: today's
// notebook instead of the old pipeline's tools, "feature fine tuning, pruning etc"; Dec 3: "use the design skill and
// redesign the tools page", in the photo look, then "remove the floating islands for these"). The notebook's tools in
// four groups, each with what it takes and what it gives and, below that, its recording, made from the real Studio
// (_tools/record-tools-notebook.py): light and dark, playing while it's on screen. Over the mountains, under the title,
// the notebook's contents: the four groups with their tools, each a link down to it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startServer, launch, ROOT } = require('./helpers');

const TOOLS = [
  ['Write', [['script.md', 'script', 'who the model is, in plain sentences',
    'its brief and its first tests, each sentence read as identity, voice, a rule or a fact'],
    ['Examples and fixes', 'examples', 'questions with the exact answers you want, and the fixes you make in chat', 'the training data'],
    ['Files and rules', 'rules', 'documents, facts and instructions', 'reference it reads on every answer'],
    ['Datasets', 'datasets', 'any of 100 ready-made sets across ten subjects', 'training examples in one step, or a CSV']]],
  ['Check', [['Tests', 'tests', 'questions, each with what a passing answer must say',
    'a score before and after every run; the held-out ones decide what ships'],
    ['Chat, keep and fix', 'chat', 'your questions', 'the live version’s answers; keep one, or fix it into a lesson with one key']]],
  ['Train', [['Fine-tuning', 'fine-tuning', 'the lessons, plus a replay mix of Heura Arche’s own data',
    'a new version: rounds of LoRA training until every lesson is right'],
    ['Release gate', 'release-gate', 'every run’s version', 'the live version, unless the held-out tests say the new one is worse'],
    ['Base models', 'base-models', 'Heura Arche, an open model from Hugging Face, or an adapter trained elsewhere', 'the model a run starts from'],
    ['Pruning', 'pruning', 'a trained model and a size, from 100M to 400M parameters',
      'a small copy that runs on its own, packed in 8 bits and scored on the same tests'],
    ['Outside engines', 'outside-engines', 'Claude, GPT, Gemini or your own model server',
      'their answers scored on your tests, and GPT fine-tuned on OpenAI']]],
  ['Ship', [['Downloads', 'downloads', 'any trained version',
    'a LoRA adapter for transformers and peft, or a runtime package that runs offline'],
    ['Website agent', 'website-agent', 'one script tag on your site', 'the live version, answering from the corner of the page'],
    ['Pipeline', 'pipeline', 'the notebook’s parts, as nodes',
      'every tool the model is built from, the wires between them, and what changes when you unplug one']]],
];
const NEW = ['Pruning'];
const ALL = TOOLS.flatMap(([, rows]) => rows);

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open(options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.url + '/tools/');
  return { page, errors, close: () => ctx.close() };
}

// A computed color: rgb()/rgba() in 0 to 255, or color(srgb …) in 0 to 1 (what color-mix() computes to).
function luminance(css) {
  const scale = /^color\(srgb/.test(css) ? 1 : 255;
  const [r, g, b] = css.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => v / scale)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

test('Tools is a page of its own: the heading, the lead, the small print, and every tool in its group with what it takes and gives', async () => {
  const { page, errors, close } = await open();
  assert.equal(await page.title(), 'Tools – Heura Studios');
  assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), 'Tools');
  assert.equal(await page.locator('.tl-intro .ov-lead').innerText(),
    'Every tool in a notebook, from the first line of script.md to a small copy that runs on its own.');
  assert.equal(await page.locator('.tl-intro .tl-note').innerText(),
    'Recorded in the Studio with Quarry, a demo model that writes SQL. Its runs are simulated, so they take seconds.');
  assert.equal(await page.locator('.hm-key, .is-owner').count(), 0, 'no owner key: the old pipeline’s split is gone');
  assert.deepEqual(await page.locator('main h2').allInnerTexts(), TOOLS.map(([group]) => group));
  for (const [group, rows] of TOOLS) {
    const items = page.getByRole('list', { name: group, exact: true }).getByRole('listitem');
    assert.equal(await items.count(), rows.length, group);
    for (const [i, [name, clip, takes, gives]] of rows.entries()) {
      const item = items.nth(i);
      // read in order, with its labels: "Grounding Takes documents Gives context, retrieved at answer time"
      const said = (await item.evaluate(li => [li.querySelector('h3'), ...li.querySelectorAll('dt, dd')]
        .map(e => e.textContent).join(' '))).replace(/\s+/g, ' ').trim();
      assert.equal(said, `${name}${NEW.includes(name) ? ' New' : ''} Takes ${takes} Gives ${gives}`, name);
      assert.deepEqual(await item.evaluate(li => [...li.children].map(c => c.tagName)), ['H3', 'DL', 'FIGURE'],
        `${name}: the tool, then its recording, and nothing else`);
      assert.equal(await item.getAttribute('id'), clip, `${name}: a link to it, /tools/#${clip}`);
      assert.equal(await item.locator('.hm-tile svg[viewBox="0 0 20 20"]').count(), 1, `${name}: its schematic icon`);
      assert.equal(await item.locator('.tl-new').count(), NEW.includes(name) ? 1 : 0, `${name}: new`);
    }
  }
  // every tile is the same plain tile with a hairline edge; no boxes round the tools, no dots by the groups' names
  const tiles = await page.locator('.tl-tool .hm-tile').evaluateAll(ts => ts.map(t => {
    const cs = getComputedStyle(t);
    return { bg: cs.backgroundColor, edge: cs.borderTopWidth };
  }));
  assert.equal(new Set(tiles.map(t => t.bg)).size, 1, 'one plain tile for every tool');
  assert.ok(tiles.every(t => t.edge === '1px'), 'a hairline edge');
  const boxes = await page.locator('.tl-tool, .tl-group').evaluateAll(es => es.map(e => {
    const cs = getComputedStyle(e);
    return [cs.backgroundColor, cs.borderTopLeftRadius, cs.boxShadow];
  }));
  assert.ok(boxes.every(([bg, r, shadow]) => bg === 'rgba(0, 0, 0, 0)' && r === '0px' && shadow === 'none'), `unboxed: ${boxes}`);
  assert.equal(await page.locator('.hm-dot').count(), 0, 'no dots');
  // no Soon (Interviews works now), and no how-to: the tool, then its recording
  const words = await page.locator('main').innerText();
  assert.doesNotMatch(words, /\bSoon\b|How to|How it works|Step \d/i);
  assert.deepEqual(errors, []);
  await close();
});

// The notebook's contents, over the mountains under the title: the four groups side by side, each a link to its section
// with its tools under it, each a link to its tool; two and two on a tablet; on a phone the four groups' names alone.
test('the contents: every group and every tool, in order, each a link to it; on a phone the groups alone', async () => {
  const { page, close } = await open();
  const nav = page.getByRole('navigation', { name: 'Every tool' });
  const groups = await nav.locator('.tl-index-name').evaluateAll(as => as.map(a => [a.textContent.trim(), a.getAttribute('href')]));
  assert.deepEqual(groups, TOOLS.map(([group]) => [group, `#${group.toLowerCase()}`]));
  for (const [group] of TOOLS) {
    assert.equal(await page.locator(`section#${group.toLowerCase()}`).getByRole('heading', { level: 2 }).innerText(), group);
  }
  const tools = await nav.locator('li a').evaluateAll(as => as.map(a => [a.textContent.trim(), a.getAttribute('href')]));
  assert.deepEqual(tools, ALL.map(([name, clip]) => [name, `#${clip}`]));
  assert.deepEqual(await nav.locator('.tl-new').evaluateAll(ns => ns.map(n => n.closest('li').querySelector('a').textContent)), NEW);
  // in the band, over the photograph; the four side by side on a computer
  const at = await page.evaluate(() => {
    const r = s => document.querySelector(s).getBoundingClientRect();
    return { nav: r('.tl-index'), band: r('.ph-band'), first: r('.tl-index-group:first-child'), last: r('.tl-index-group:last-child') };
  });
  assert.ok(at.nav.bottom <= at.band.bottom && at.nav.top >= at.band.top, 'in the band');
  assert.ok(Math.abs(at.first.top - at.last.top) < 1 && at.last.left > at.first.right, 'side by side');
  // a group's link lands on its section, a tool's on the tool
  await nav.getByRole('link', { name: 'Pruning', exact: true }).click();
  await page.waitForFunction(() => Math.abs(document.getElementById('pruning').getBoundingClientRect().top - 24) < 2);
  await close();
  for (const [width, shown] of [[768, 14], [390, 0]]) {
    const small = await open({ viewport: { width, height: 900 } });
    const names = await small.page.locator('.tl-index-name').evaluateAll(as => as.filter(a => a.getBoundingClientRect().width > 0).length);
    const links = await small.page.locator('.tl-index li a').evaluateAll(as => as.filter(a => a.getBoundingClientRect().width > 0).length);
    assert.deepEqual([names, links], [4, shown], `${width}px`);
    const taps = await small.page.locator('.tl-index-name').evaluateAll(as => as.map(a => a.getBoundingClientRect().height));
    assert.ok(width > 600 || taps.every(h => h >= 40), `${width}px: the groups' names to tap (${taps})`);
    assert.ok(await small.page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, `${width}px: nothing sideways`);
    await small.close();
  }
});

test('each tool has its recording under it: light and dark, named for screen readers, and the files are all there', async () => {
  const { page, close } = await open();
  const films = await page.locator('.tl-tool').evaluateAll(lis => lis.map(li => {
    const v = li.querySelector('video.tl-video'), io = li.querySelector('.tl-io'), frame = li.querySelector('.tl-frame');
    return {
      light: v.getAttribute('data-light'), dark: v.getAttribute('data-dark'), label: v.getAttribute('aria-label'),
      sources: [...v.querySelectorAll('source')].map(s => [s.getAttribute('src'), s.type]),
      muted: v.muted, loop: v.loop, inline: v.playsInline, preload: v.getAttribute('preload'),
      below: frame.getBoundingClientRect().top >= io.getBoundingClientRect().bottom,
    };
  }));
  assert.equal(films.length, ALL.length, 'one recording for every tool');
  for (const [i, [name, clip]] of ALL.entries()) {
    const f = films[i];
    assert.equal(f.light, `/img/tools/${clip}`, name);
    assert.equal(f.dark, `/img/tools/${clip}-dark`, name);
    assert.deepEqual(f.sources, [[`/img/tools/${clip}.mp4`, 'video/mp4'], [`/img/tools/${clip}.webm`, 'video/webm']], name);
    assert.match(f.label, new RegExp(`^${name} in Heura Studios: \\w`), name);
    assert.ok(f.muted && f.loop && f.inline && f.preload !== 'auto', `${name}: muted, looping, inline, not preloaded`);
    assert.ok(f.below, `${name}: under what it takes and gives`);
    for (const file of [`${clip}.mp4`, `${clip}.webm`, `${clip}.webp`, `${clip}-dark.mp4`, `${clip}-dark.webm`, `${clip}-dark.webp`]) {
      const p = path.join(ROOT, 'img', 'tools', file);
      // (a first frame can be mostly plain: Chat's opens on an empty conversation, under 8 KB)
      const least = file.endsWith('.webp') ? 5000 : 10000;
      assert.ok(fs.existsSync(p) && fs.statSync(p).size > least, `${name}: img/tools/${file}`);
    }
  }
  await close();
});

test('a recording plays while it is on screen, stops when it scrolls away, and Pause and Play are the visitor’s', async () => {
  const { page, close } = await open();
  const film = page.locator('#fine-tuning .tl-film');
  await film.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const v = document.querySelector('#fine-tuning video');
    return !v.paused && v.currentTime > 0.3;
  }, null, { timeout: 15000 });
  assert.match(await page.locator('#fine-tuning video').evaluate(v => v.currentSrc), /\/img\/tools\/fine-tuning\.(mp4|webm)$/);
  assert.equal(await page.locator('#script video').evaluate(v => v.paused), true, 'one off the screen waits');
  const toggle = page.locator('#fine-tuning .tl-toggle');
  assert.equal(await toggle.getAttribute('aria-label'), 'Pause the Fine-tuning recording');
  await toggle.click();
  assert.equal(await page.locator('#fine-tuning video').evaluate(v => v.paused), true);
  assert.equal(await toggle.innerText(), 'Play');
  await toggle.click();
  await page.waitForFunction(() => !document.querySelector('#fine-tuning video').paused);
  await page.locator('#script').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('#fine-tuning video').paused, null, { timeout: 5000 });
  await close();
});

test('in the dark appearance each shows its dark first frame and plays its dark files', async () => {
  const { page, close } = await open({ colorScheme: 'dark' });
  const posters = await page.locator('.tl-video').evaluateAll(vs => vs.map(v => v.poster));
  for (const [i, [name, clip]] of ALL.entries()) assert.match(posters[i], new RegExp(`/img/tools/${clip}-dark\\.webp$`), name);
  const frame = await page.locator('#website-agent .tl-frame').evaluate(f => getComputedStyle(f).backgroundImage);
  assert.match(frame, /website-agent-dark\.webp/);
  await page.locator('#website-agent .tl-film').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => !document.querySelector('#website-agent video').paused, null, { timeout: 15000 });
  assert.match(await page.locator('#website-agent video').evaluate(v => v.currentSrc), /\/img\/tools\/website-agent-dark\.(mp4|webm)$/);
  await close();
});

test('with Reduce Motion nothing plays until Play; without JavaScript the browser’s own controls show', async () => {
  const still = await open({ reducedMotion: 'reduce' });
  await still.page.locator('#rules .tl-film').scrollIntoViewIfNeeded();
  await still.page.waitForTimeout(800);
  assert.equal(await still.page.locator('#rules video').evaluate(v => v.paused), true);
  assert.equal(await still.page.locator('#rules .tl-toggle').innerText(), 'Play');
  await still.page.locator('#rules .tl-toggle').click();
  await still.page.waitForFunction(() => !document.querySelector('#rules video').paused, null, { timeout: 15000 });
  await still.close();

  const plain = await open({ javaScriptEnabled: false });
  const v = await plain.page.locator('.tl-video').evaluateAll(vs => vs.map(x => [x.hasAttribute('controls'), x.paused]));
  assert.ok(v.length === ALL.length && v.every(([controls, paused]) => controls && paused), 'controls, and nothing playing');
  assert.equal(await plain.page.locator('.tl-toggle:visible').count(), 0);
  await plain.close();
});

test('the header and the footer link here, and say it is the page you are on', async () => {
  const { page, close } = await open();
  for (const where of ['header', 'footer']) {
    const link = page.locator(where).getByRole('link', { name: 'Tools', exact: true });
    assert.equal(await link.getAttribute('href'), '/tools/', where);
    assert.equal(await link.getAttribute('aria-current'), 'page', where);
  }
  await close();
});

test('on a phone the cards stack and nothing scrolls sideways; the quiet words read at 4.5:1 or more', async () => {
  const { page, close } = await open({ viewport: { width: 390, height: 844 } });
  const boxes = await page.locator('.tl-tool').evaluateAll(lis => lis.slice(0, 3).map(li => li.getBoundingClientRect().toJSON()));
  assert.ok(boxes[1].top >= boxes[0].bottom && boxes[2].top >= boxes[1].bottom, 'one card under another');
  assert.ok(boxes.every(b => b.left >= 0 && b.right <= 390), 'inside the screen');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'nothing sideways');
  await close();
  for (const scheme of ['light', 'dark']) {
    const { page, close } = await open({ colorScheme: scheme });
    const pairs = await page.evaluate(() => ['.tl-io dt', '.tl-io dd', '.tl-note', '.tl-intro .ov-lead', '.tl-new'].map(sel => {
      const el = document.querySelector(sel);
      let bg = 'rgba(0, 0, 0, 0)';
      for (let e = el; e && /rgba\(.*, 0\)$/.test(bg); e = e.parentElement) bg = getComputedStyle(e).backgroundColor;
      return [sel, getComputedStyle(el).color, /rgba\(.*, 0\)$/.test(bg) ? getComputedStyle(document.documentElement).backgroundColor : bg];
    }));
    for (const [sel, fg, bg] of pairs) assert.ok(ratio(fg, bg) >= 4.5, `${scheme} ${sel}: ${fg} on ${bg}`);
    await close();
  }
});
