// Every word in Roboto Mono (Ryan, Nov 14, 2026: "change the font for EVERYTHING into roboto mono"; before it, from
// Oct 19, Cantarell, and before that Archivo for the text and Newsreader for the headlines and leads): Roboto Mono from
// Google Fonts at 400 and 700, upright and italic (the posts use italics). --sans and --serif both name it, so every
// rule gets it whichever one it picks. Code in a post is monospace too. Since Dec 2, 2026 the home page (the photo look,
// from the redesign canvas) sets every word in Light, 300, and says an error or a "sent" at 400; the stylesheet asks for
// 300 too, and a browser only fetches a weight a page uses. Since Dec 3 every page has the photo look: Light, with 400
// where something stands out (a bold word, a card's or a field's name, a table's first column); the blog's own words
// stay DM Sans, 400 and 700.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startServer, launch, buildSite, ROOT } = require('./helpers');

const FAMILY = 'Roboto Mono:ital,wght@0,300;0,400;0,700;1,400;1,700';
// the blog's reading column is DM Sans (Ryan, Dec 1, 2026: "something more readable ... round and nice but also formal
// enough"); the header and footer around it, and code in a post, stay as they were
const READ = 'DM Sans:ital,wght@0,400;0,700;1,400;1,700';
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

// the repo's files that make the site: pages, layouts, posts, styles, scripts and the config (not these tests)
function files(rel = '') {
  const out = [];
  for (const name of fs.readdirSync(path.join(ROOT, rel))) {
    if (name === '.git' || name === '_tests' || name === 'node_modules') continue;
    const r = path.join(rel, name);
    if (fs.statSync(path.join(ROOT, r)).isDirectory()) out.push(...files(r));
    else if (/\.(html|css|js|md|yml)$/.test(name)) out.push(r);
  }
  return out;
}

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

test('every page and layout asks Google Fonts for Roboto Mono (300, 400 and 700) and DM Sans (the blog column), upright and italic, and for nothing else', () => {
  // every page as Jekyll builds it (the <head> is _includes/head.html)
  const site = buildSite();
  const built = (rel = '') => fs.readdirSync(path.join(site, rel)).flatMap(name => {
    const r = path.join(rel, name);
    return fs.statSync(path.join(site, r)).isDirectory() ? built(r) : r.endsWith('.html') ? [r] : [];
  });
  const pages = built();
  for (const f of ['index.html', 'datasets/index.html', 'waitlist/index.html', 'privacy/index.html', 'terms/index.html', 'blog/index.html']) {
    assert.ok(pages.includes(path.normalize(f)), `${f} is built`);
  }
  for (const f of pages) {
    const html = fs.readFileSync(path.join(site, f), 'utf8');
    const links = [...html.matchAll(/<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com\/[^"]*)">/g)]
      .map(m => new URL(m[1]));
    assert.equal(links.length, 1, `${f}: one Google Fonts stylesheet`);
    assert.deepEqual(links[0].searchParams.getAll('family'), [FAMILY, READ], f);
    assert.equal(links[0].searchParams.get('display'), 'swap', `${f}: the words show while the font loads`);
    assert.match(html, /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">/, f);
    assert.match(html, /<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>/, f);
  }
});

test('no page, layout, post, style or script names Archivo or Newsreader, or the width and optical-size axes they had', () => {
  for (const f of files()) {
    const text = read(f);
    for (const old of [/Archivo/i, /Newsreader/i, /\bwdth\b/, /\bopsz\b/, /font-stretch/, /font-variation-settings/,
      /font-optical-sizing/]) {
      const m = text.match(old);
      assert.equal(m, null, `${f}: …${m && text.slice(Math.max(0, m.index - 60), m.index + 30)}…`);
    }
  }
});

test('--sans and --serif in site.css are both Roboto Mono, with the same fallbacks', () => {
  const css = read('site.css');
  const token = name => (css.match(new RegExp(`--${name}:\\s*([^;]+);`)) || [])[1] || '';
  assert.match(token('sans'), /^"Roboto Mono", /, '--sans');
  assert.match(token('serif'), /^"Roboto Mono", /, '--serif');
  assert.equal(token('serif'), token('sans'), 'a headline that can’t get Roboto Mono falls back to what the text does');
  assert.match(token('sans'), /, monospace$/);
  assert.match(token('read'), /^"DM Sans", .*, sans-serif$/, '--read, the blog column\'s font');
});

test('every weight the styles ask for is one the page loads, 300, 400 or 700, so what the CSS says is what shows', () => {
  const sheets = files().filter(f => f.endsWith('.css'));
  assert.ok(sheets.length >= 4, sheets.join(', '));
  for (const f of sheets) {
    for (const [, value] of read(f).matchAll(/font-weight:\s*([^;}\s]+)/g)) {
      assert.ok(['300', '400', '700', 'inherit'].includes(value), `${f}: font-weight: ${value}`);
    }
  }
  // (Light, 300, is every page's since Dec 3, 2026: the photo look's, set once on the body in photo.css)
});

// every element with words of its own, and every field: its font and its weight as the page computes them (the weights
// a page may use in Roboto Mono: 400 and 700, or in the photo look, 300 and 400; the blog's own words, in DM Sans: 400
// and 700)
const PHOTO = ['300', '400'], READ_WEIGHTS = ['400', '700'];
async function checkWords(url, p, weights = ['400', '700']) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  try {
    const page = await ctx.newPage();
    await page.goto(url + p);
    const words = await page.evaluate(() => [...document.querySelectorAll('body *')]
      .filter(el => el.matches('input:not([type=hidden])') || [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
      .map(el => {
        const s = getComputedStyle(el);
        return { what: `${el.tagName.toLowerCase()} “${(el.value || el.textContent).trim().slice(0, 30)}”`,
          family: s.fontFamily.replace(/"/g, ''), weight: s.fontWeight, style: s.fontStyle, code: Boolean(el.closest('code, pre')),
          blog: Boolean(el.closest('.bl-main')) };
      }));
    assert.ok(words.length > 20, `${p}: words found`);
    for (const w of words) {
      if (w.code) { assert.match(w.family, /monospace$/, `${p}: ${w.what}`); continue; }
      assert.match(w.family, w.blog ? /^DM Sans, / : /^Roboto Mono, /, `${p}: ${w.what}`);
      assert.ok((w.blog ? READ_WEIGHTS : weights).includes(w.weight), `${p}: ${w.what} at ${w.weight}`);
    }
    return words;
  } finally {
    await ctx.close();
  }
}

test('every word on every page is set in Roboto Mono, in the photo look’s Light (300) and 400 where something stands out', async () => {
  // (a card's or a form's names, a table's heads, an error: 400)
  for (const p of ['/datasets/', '/waitlist/', '/asteria/', '/openai-fine-tuning/']) await checkWords(server.url, p, PHOTO);
  const home = await checkWords(server.url, '/', PHOTO);
  const heavier = home.filter(w => w.weight !== '300').map(w => w.what);
  assert.deepEqual(heavier, ['h3 “Inquiry sent”', 'p “Suggestion sent”'], 'Light but for what says a form went');
  const tools = await checkWords(server.url, '/tools/', PHOTO);
  assert.deepEqual(tools.filter(w => w.weight !== '300').map(w => w.what), ['p “Suggestion sent”'], '/tools/: Light');
  for (const p of ['/privacy/', '/terms/', '/terms/2026-10-15/']) {
    const words = await checkWords(server.url, p, PHOTO);
    // (Light, but a bold word in the text and a table's first column at 400)
    const heavier = words.filter(w => w.weight !== '300' && w.what !== 'p “Suggestion sent”');
    assert.ok(heavier.every(w => /^(strong|td) /.test(w.what)), `${p}: ${heavier.map(w => w.what)}`);
  }
});

test('and on the blog as Jekyll builds it, its own words in DM Sans, a post’s italics included', async () => {
  const built = await startServer(buildSite());
  try {
    for (const p of ['/blog/', '/blog/heura-eval-004/', '/blog/sleep-training/', '/blog/what-teams-train/',
      '/blog/arche-in-hardware-fpv-drones/', '/blog/arche-in-hardware-industrial-cobots/']) {
      await checkWords(built.url, p, PHOTO);
    }
    const words = await checkWords(built.url, '/blog/why-heura-studios-fits-small-business/', PHOTO);
    const italic = words.filter(w => w.what.startsWith('em '));
    assert.ok(italic.length >= 3 && italic.every(w => w.style === 'italic'), JSON.stringify(italic));
  } finally {
    await built.close();
  }
});
