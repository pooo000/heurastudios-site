// The language switch (i18n.js, _data/zh.yml; Dec 14, 2026, Leo: "a little tab to change it from english to chinese
// and back"): the little 中文 / EN tab at the bottom-left corner turns a page into Simplified Chinese and back, the choice is remembered, and
// what the scripts write later (form messages, the Datasets page's count) comes out in Chinese too.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, launch } = require('./helpers');

let server, browser;
test.before(async () => { server = await startServer(); browser = await launch(); });
test.after(async () => { await browser.close(); await server.close(); });

async function open(path, options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce', ...options });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(server.url + path);
  return { ctx, page, errors, close: () => ctx.close() };
}

const PAGES = ['/', '/tools/', '/datasets/', '/asteria/', '/openai-fine-tuning/', '/blog/', '/waitlist/', '/privacy/', '/terms/'];
const tab = page => page.locator('.ov-lang');
const words = page => page.evaluate(() => document.body.innerText);

test('every page: the tab switches to Chinese and back, and English comes back word for word', async () => {
  for (const path of PAGES) {
    const { page, errors, close } = await open(path);
    assert.equal(await tab(page).count(), 1, `${path}: one tab`);
    assert.equal(await tab(page).getAttribute('aria-label'), '切换到简体中文', path);
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', path);
    const english = await words(page), title = await page.title();

    await tab(page).click();
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'zh-Hans', path);
    assert.equal((await tab(page).textContent()).trim(), 'EN', path);
    assert.equal(await tab(page).getAttribute('aria-pressed'), 'true', path);
    const header = page.locator('header');
    assert.equal(await header.getByRole('link', { name: '预约演示', exact: true }).count(), 1, `${path}: Book a demo in Chinese`);
    assert.equal(await header.getByRole('link', { name: '登录', exact: true }).count(), 1, `${path}: Log in in Chinese`);
    assert.match(await page.title(), /[一-鿿]/, `${path}: the title too`);
    assert.notEqual(await words(page), english, path);

    await tab(page).click();
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', path);
    assert.equal(await words(page), english, `${path}: back to the same English`);
    assert.equal(await page.title(), title, path);
    assert.deepEqual(errors, [], path);
    await close();
  }
});

test('the choice is remembered on the next page, and ?lang= in a link sets it', async () => {
  const { ctx, page, errors, close } = await open('/');
  await tab(page).click();
  await page.goto(server.url + '/tools/');
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'zh-Hans');
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains('ov-i18n-wait')), false, 'shown once translated');
  assert.equal(await page.locator('h1, h2').first().evaluate(e => /[一-鿿]/.test(e.textContent)), true);
  await page.goto(server.url + '/datasets/?lang=en');
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  await page.goto(server.url + '/blog/');
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', '?lang=en was saved');
  const fresh = await ctx.newPage();
  await fresh.goto(server.url + '/?lang=zh');
  assert.equal(await fresh.evaluate(() => document.documentElement.lang), 'zh-Hans');
  assert.deepEqual(errors, []);
  await close();
});

test('in Chinese, no English sentence is left on the main pages (each needs its line in _data/zh.yml)', async () => {
  for (const path of ['/', '/tools/', '/datasets/', '/asteria/', '/openai-fine-tuning/', '/blog/', '/waitlist/']) {
    const { page, close } = await open(path + '?lang=zh');
    const left = await page.evaluate(() => {
      const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) {
        const t = n.nodeValue.replace(/\s+/g, ' ').trim();
        if (!/([A-Za-z]{2,}[ ,.’']+){3}[A-Za-z]{2,}/.test(t) || /[一-鿿]/.test(t)) continue;   // 4+ English words
        const el = n.parentElement;
        if (el.closest('[data-i18n="off"], code, pre, script, style, noscript, [hidden], dialog:not([open])')) continue;
        if (!el.getClientRects().length) continue;
        out.push(t);
      }
      return out;
    });
    assert.deepEqual(left, [], `${path}: still in English`);
    await close();
  }
});

test('in Chinese, the forms answer in Chinese', async () => {
  const { page, errors, close } = await open('/?lang=zh');
  await page.locator('#hm-form [type="submit"], form [type="submit"]').first().click();
  await page.waitForTimeout(100);
  assert.match(await page.locator('#hm-error').textContent(), /[一-鿿]/, 'the inquiry form\'s message');
  assert.deepEqual(errors, []);
  await close();
});

test('the Datasets page in Chinese: the count is in Chinese, and search finds Chinese and English words', async () => {
  const { page, errors, close } = await open('/datasets/?lang=zh');
  const search = page.locator('#ds-search');
  await search.fill('python');
  const shown = await page.locator('.ds-card:not([hidden]) .ds-card-title').allTextContents();
  assert.ok(shown.length > 0 && shown.every(t => /python/i.test(t) || t.length), 'python finds the Python sets');
  assert.ok(shown.some(t => /Python/.test(t)));
  assert.match(await page.locator('#ds-shown').textContent(), /个数据集/);
  await search.fill('电路');
  const circuit = await page.locator('.ds-card:not([hidden]) .ds-card-title').allTextContents();
  assert.ok(circuit.some(t => t.includes('电路设计与分析')), 'a Chinese word finds its set');
  await search.fill('circuit');
  assert.ok((await page.locator('.ds-card:not([hidden]) .ds-card-title').allTextContents()).some(t => t.includes('电路设计与分析')),
    'and so does the English word');
  assert.deepEqual(errors, []);
  await close();
});

test('the legal pages and blog posts keep their English text, and say so in Chinese', async () => {
  for (const path of ['/privacy/', '/terms/']) {
    const { page, close } = await open(path + '?lang=zh');
    assert.equal(await page.locator('.ov-lang-note').count(), 1, path);
    assert.match(await page.locator('.lg-text').innerText(), /[A-Za-z]{4,}/, `${path}: the document is in English`);
    await tab(page).click();
    assert.equal(await page.locator('.ov-lang-note').count(), 0, `${path}: no note in English`);
    await close();
  }
});

test('the tab stays at the bottom-left corner, on screen at every size, and leaves the header as it was', async () => {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
    for (const lang of ['en', 'zh']) {
      const { page, close } = await open(`/?lang=${lang}`, { viewport: { width, height } });
      const where = `${width}px ${lang}`;
      assert.equal((await tab(page).innerText()).trim(), lang === 'zh' ? 'EN' : '中文', where);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const box = await tab(page).boundingBox();
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, `${where}: on screen`);
      assert.ok(box.x < width / 2 && box.y > height / 2, `${where}: bottom-left`);
      assert.ok(box.height >= 40 && box.width >= 44, `${where}: big enough to tap`);
      assert.equal(await page.locator('header .ov-lang').count(), 0, `${where}: not in the header`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${where}: no sideways scroll`);
      await close();
    }
  }
});
