// The name is Corantic since Dec 2, 2026 (Ryan: "make a copy of everything on heura site and like replace all heura
// studios with corantic"); it was Heura Studios from Oct 13, 2026 (every logo, tab title, page text and both legal
// documents). The footer no longer says "Made by Ostravanne.", its copyright line is the company's (since Nov 26)
// and it doesn't name Ostravanne at all. The models keep the Heura name (Heura Arche, Heura Asteria).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startServer, launch, buildSite, ROOT } = require('./helpers');

const OLD = /Heura Studios?\b/;   // both old names: Heura Studio, then Heura Studios
const PAGES = ['/', '/tools/', '/datasets/', '/waitlist/', '/privacy/', '/terms/'];
const SERVED = ['index.html', 'waitlist/index.html', 'privacy/index.html', 'terms/index.html', 'site.css', 'site.js',
  'legal.css', 'waitlist/waitlist.js', 'home.css', 'home.js', 'form.js', 'qol.js', '_includes/head.html', '_includes/header.html',
  '_includes/footer.html', '_includes/logo.html', '_data/tools.yml', 'tools/index.html', 'tools.css', 'tools.js', 'recording.js',
  'datasets/index.html', 'datasets.css', 'datasets.js', '_data/datasets.json', '_data/datasets_page.yml'];

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

test('no served page, script or style uses the old name', () => {
  for (const file of SERVED) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const m = text.match(OLD);
    assert.equal(m, null, `${file}: …${m && text.slice(Math.max(0, m.index - 60), m.index + 20)}…`);
  }
});

// Every page the site publishes, blog posts and the Asteria and OpenAI pages too. The dated legal versions are records of
// what people agreed to, so they keep their words (their note says Heura Studios is now Corantic).
test('every built page names Corantic, never Heura Studios, but the dated legal versions', () => {
  const root = buildSite(), found = [];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(html|xml|txt|js|css)$/.test(e.name)) {
        const rel = path.relative(root, full);
        if (/^(terms|privacy)\/20\d\d-/.test(rel)) continue;
        const m = fs.readFileSync(full, 'utf8').match(OLD);
        if (m) found.push(rel);
      }
    }
  };
  walk(root);
  assert.deepEqual(found, []);
});

test('every page: the logo reads Corantic in the header and the footer, and the tab title ends with it', async () => {
  for (const p of PAGES) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();
    await page.goto(server.url + p);
    assert.deepEqual(await page.locator('.ov-logo').allTextContents(), ['Corantic', 'Corantic'], p);
    assert.match(await page.title(), /Corantic$/, p);
    const meta = await page.locator('meta[name="description"], meta[property^="og:"]').evaluateAll(
      els => els.map(e => e.getAttribute('content')).join(' | '));
    assert.doesNotMatch(meta, OLD, p);
    await ctx.close();
  }
});

test('the footer no longer says Made by Ostravanne; its copyright is Corantic', async () => {
  for (const p of PAGES) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(server.url + p);
    const foot = await page.locator('footer').innerText();
    assert.doesNotMatch(foot, /Made by Ostravanne/, p);
    assert.doesNotMatch(foot, /Ostravanne/, p);
    assert.deepEqual(await page.locator('.ov-foot-bottom > p').allInnerTexts(), ['© 2026 Corantic'], p);
    assert.equal(foot.match(/©/g).length, 1, `${p}: one copyright line`);
    assert.equal(await page.locator('.ov-foot-by').count(), 0, p);
    await ctx.close();
  }
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'site.css'), 'utf8'), /\.ov-foot-by/, 'its style went with it');
});
