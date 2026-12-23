// The home page since Dec 23, 2026: private AI on the customer's own computer. (home.test.js: the training page, which was
// the home page until then; photo.test.js: the photograph, the islands and the footer.)
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launch } = require('./helpers');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open(path = '/', options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce', ...options });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.url + path);
  return { page, errors, close: () => ctx.close() };
}

test('the home page leads with local, private AI, and Book a demo goes to its form', async () => {
  const { page, errors, close } = await open();
  assert.equal(await page.title(), 'Private AI that runs on your own computer – Heura Studios');
  assert.equal((await page.locator('h1').innerText()).replace(/\s+/g, ' '), 'Private AI that runs on your own computer');
  assert.deepEqual(await page.locator('.ph-acts > a').evaluateAll(as => as.map(a => a.getAttribute('href'))), ['/#inquire', '#local']);
  await page.locator('.ph-acts > a').first().click();
  await page.waitForFunction(() => document.getElementById('hm-inquire-title').getBoundingClientRect().top < innerHeight / 2);
  assert.deepEqual(errors, []);
  await close();
});

// The claims are about the on-site setup only: the online app is hosted by Heura, and the page has to say so.
test('the page says the online app is different, that answers can be wrong, and that the picture is an illustration', async () => {
  const { page, close } = await open();
  assert.match(await page.locator('#local').innerText(), /app\.heurastudios\.com is stored on our hardware in Canada/);
  assert.match(await page.locator('#setup').innerText(), /it can be wrong/);
  assert.match(await page.locator('.lo-caption').innerText(), /not a screenshot/);
  await close();
});

test('nothing scrolls sideways or spills out of its section, in every language', async () => {
  for (const lang of ['en', 'zh', 'fr']) for (const width of [320, 390, 768, 1024, 1280, 1600]) {
    const { page, close } = await open(`/?lang=${lang}`, { viewport: { width, height: 860 } });
    const out = await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth,
      [...document.querySelectorAll('main dd, main p, main h1, main h2, main h3, main li')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim().slice(0, 40))]);
    assert.deepEqual(out, [true, []], `${lang} ${width}`);
    await close();
  }
});

test('the form still sends an inquiry, from the home page', async () => {
  const { page, close } = await open();
  const sent = [];
  await page.route('https://script.google.com/**', r => { sent.push(new URLSearchParams(r.request().postData() || '')); return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  await page.fill('#hm-name', 'Ann'); await page.fill('#hm-email', 'ann@acme.co'); await page.fill('#hm-message', 'Can it read our leases?');
  await page.click('.hm-submit');
  await page.locator('#hm-done').waitFor();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].get('kind'), 'inquiry');
  assert.equal(sent[0].get('from'), '/');
  await close();
});
