// The language switch (i18n.js, _data/zh.yml, _data/fr.yml; Dec 14, 2026, Leo: "a little tab to change it from english to
// chinese and back"; French added Dec 16, 2026): the little EN / 中文 / FR tab at the bottom-left corner turns a page into
// Simplified Chinese or French and back, the choice is remembered, and what the scripts write later (form messages, the
// Datasets page's count) comes out in the language too.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { startServer, launch, buildSite } = require('./helpers');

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

// What each language puts on <html>, and the header's Book a demo and Log in in it.
const LANGS = {
  zh: { html: 'zh-Hans', label: '中文', aria: '切换到简体中文', book: '预约演示', login: '登录' },
  fr: { html: 'fr', label: 'FR', aria: 'Passer au français', book: 'Réserver une démo', login: 'Connexion' },
};
const CODES = Object.keys(LANGS);
const PAGES = ['/', '/tools/', '/datasets/', '/asteria/', '/openai-fine-tuning/', '/blog/', '/waitlist/', '/privacy/', '/terms/'];
const btn = (page, code) => page.locator(`.ov-lang[data-code="${code}"]`);
const words = page => page.evaluate(() => document.body.innerText);
const htmlLang = page => page.evaluate(() => document.documentElement.lang);
const NBSP = '\u00a0';

test('every page: the tab switches to each language and back, and English comes back word for word', async () => {
  for (const path of PAGES) {
    const { page, errors, close } = await open(path);
    assert.equal(await page.locator('.ov-lang').count(), 3, `${path}: three buttons, EN, 中文 and FR`);
    assert.equal(await page.locator('.ov-langs').count(), 1, `${path}: in one tab`);
    assert.equal(await btn(page, 'en').getAttribute('aria-pressed'), 'true', `${path}: English pressed`);
    for (const code of CODES) {
      assert.equal(await btn(page, code).getAttribute('aria-pressed'), 'false', `${path}: ${code} not pressed`);
      assert.equal(await btn(page, code).getAttribute('aria-label'), LANGS[code].aria, path);
      assert.equal((await btn(page, code).textContent()).trim(), LANGS[code].label, path);
    }
    assert.equal(await htmlLang(page), 'en', path);
    const english = await words(page), title = await page.title();

    for (const code of CODES) {
      const L = LANGS[code];
      await btn(page, code).click();
      assert.equal(await htmlLang(page), L.html, `${path}: ${code}`);
      assert.equal(await btn(page, code).getAttribute('aria-pressed'), 'true', `${path}: ${code} pressed`);
      assert.equal(await btn(page, 'en').getAttribute('aria-pressed'), 'false', `${path}: EN not pressed in ${code}`);
      const header = page.locator('header');
      assert.equal(await header.getByRole('link', { name: L.book, exact: true }).count(), 1, `${path}: Book a demo in ${code}`);
      assert.equal(await header.getByRole('link', { name: L.login, exact: true }).count(), 1, `${path}: Log in in ${code}`);
      if (path !== '/blog/') assert.notEqual(await page.title(), title, `${path}: the title too, in ${code}`);   // ("Blog – Heura Studios" reads the same in French)
      if (code === 'zh') assert.match(await page.title(), /[一-鿿]/, `${path}: the title in Chinese`);
      assert.notEqual(await words(page), english, `${path}: ${code}`);
      assert.deepEqual(errors, [], `${path}: ${code}`);
    }

    // from French straight to Chinese (nothing of French is left), then back to English
    await btn(page, 'fr').click();
    const french = await words(page);
    await btn(page, 'zh').click();
    assert.equal(await htmlLang(page), 'zh-Hans', path);
    assert.notEqual(await words(page), french, `${path}: Chinese after French`);
    assert.equal(await btn(page, 'fr').getAttribute('aria-pressed'), 'false', path);
    await btn(page, 'en').click();
    assert.equal(await htmlLang(page), 'en', path);
    assert.equal(await btn(page, 'en').getAttribute('aria-pressed'), 'true', path);
    assert.equal(await words(page), english, `${path}: back to the same English`);
    assert.equal(await page.title(), title, path);
    assert.deepEqual(errors, [], path);
    await close();
  }
});

test('the choice is remembered on the next page, and ?lang= in a link sets it', async () => {
  for (const code of CODES) {
    const { ctx, page, errors, close } = await open('/');
    await btn(page, code).click();
    await page.goto(server.url + '/tools/');
    assert.equal(await htmlLang(page), LANGS[code].html, code);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('ov-i18n-wait')), false, 'shown once translated');
    assert.equal(await btn(page, code).getAttribute('aria-pressed'), 'true', code);
    assert.notEqual(await page.locator('h1, h2').first().textContent(), 'Tools', `${code}: the heading is translated`);
    await page.goto(server.url + '/datasets/?lang=en');
    assert.equal(await htmlLang(page), 'en');
    await page.goto(server.url + '/blog/');
    assert.equal(await htmlLang(page), 'en', '?lang=en was saved');
    const fresh = await ctx.newPage();
    await fresh.goto(server.url + `/?lang=${code}`);
    assert.equal(await htmlLang(fresh), LANGS[code].html);
    assert.deepEqual(errors, []);
    await close();
  }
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

// French is written in the same letters, so a sentence left in English is found by comparing with the English page: any
// piece of text of four words or more that reads the same in French is one with no line in _data/fr.yml.
const SENTENCES = () => {
  const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim();
    if (t.split(' ').length < 4 || t.startsWith('©') || !/[a-z]/.test(t)) continue;   // (the copyright line, and codes like "CC BY 2.0 FR", read the same in every language)
    const el = n.parentElement;
    if (el.closest('[data-i18n="off"], code, pre, script, style, noscript, [hidden], dialog:not([open])')) continue;
    if (!el.getClientRects().length) continue;
    out.push(t);
  }
  return out;
};

test('in French, no English sentence is left on the main pages (each needs its line in _data/fr.yml)', async () => {
  for (const path of ['/', '/tools/', '/datasets/', '/asteria/', '/openai-fine-tuning/', '/blog/', '/waitlist/']) {
    const en = await open(path);
    const english = new Set(await en.page.evaluate(SENTENCES));
    await en.close();
    const { page, close } = await open(path + '?lang=fr');
    const left = (await page.evaluate(SENTENCES)).filter(t => english.has(t));
    assert.deepEqual(left, [], `${path}: still in English`);
    await close();
  }
});

test('French and Chinese have a line for the same English, and French keeps every link', () => {
  const load = file => {
    const window = {};
    vm.runInNewContext(fs.readFileSync(path.join(buildSite(), file), 'utf8'), { window });
    return window.HEURA_I18N;
  };
  const zh = load('i18n-zh.js').zh, fr = load('i18n-fr.js').fr;
  for (const section of ['text', 'html']) {
    assert.deepEqual(Object.keys(fr[section]), Object.keys(zh[section]), `${section}: the same English in both`);
  }
  assert.deepEqual(Array.from(fr.patterns, p => p.match).filter(m => !/\(0\|1\)/.test(m)), Array.from(zh.patterns, p => p.match),
    'French has the same patterns as Chinese (and a singular one before some)');
  for (const [en, to] of Object.entries(fr.html)) {   // a link keeps its address; bold and code stay where they were
    assert.deepEqual(to.match(/<[^>]+>/g), en.match(/<[^>]+>/g), `the markup of "${en.slice(0, 50)}"`);
  }
  for (const [en, to] of Object.entries(fr.text)) {   // numbers don't change: 1,000 may read 1 000 and 3.35 may read 3,35
    const digits = s => (s.match(/\d+/g) || []).join('');
    assert.equal(digits(to.replace(/\u00a0/g, '')), digits(en.replace(/,/g, '')).replace(/(\d)\.(\d)/g, '$1$2'),
      `the numbers of "${en.slice(0, 50)}"`);
  }
  assert.equal(fr.thousands, NBSP);
});

test('in French: numbers, plurals and spaces before ? : ; ! and inside « » follow French', async () => {
  const { page, errors, close } = await open('/?lang=fr');
  const look = s => page.evaluate(t => window.HeuraI18n.lookup(t), s);
  assert.equal(await look('1 example'), '1 exemple');
  assert.equal(await look('0 examples'), '0 exemple');
  assert.equal(await look('2 examples'), '2 exemples');
  assert.equal(await look('1,000 examples'), `1${NBSP}000 exemples`);
  assert.equal(await look('90,303 examples'), `90${NBSP}303 exemples`);
  assert.equal(await look('1 dataset'), '1 jeu de données');
  assert.equal(await look('100 datasets'), '100 jeux de données');
  assert.equal(await look('12 of 100 datasets'), '12 sur 100 jeux de données');
  assert.equal(await look('1 day left.'), 'Il reste 1 jour.');
  assert.equal(await look('21 days left.'), 'Il reste 21 jours.');
  assert.equal(await look('Play the drone recording'), `Lire l’enregistrement «${NBSP}drone${NBSP}»`);
  assert.equal(await look('Download part 2 of 3 (1,000 rows)'), `Télécharger la partie 2 sur 3 (1${NBSP}000 lignes)`);
  assert.equal(await look('Download the CSV (1 row)'), 'Télécharger le CSV (1 ligne)');
  assert.equal(await look('A founder will reply to ann@acme.com.'), 'Un fondateur vous répondra à ann@acme.com.');
  assert.equal(await look('Dark'), 'Sombre');
  assert.equal(await look('No such sentence anywhere.'), null);
  // (no space before a punctuation mark may break onto the next line)
  for (const to of await page.evaluate(() => Object.values(window.HEURA_I18N.fr.text))) {
    assert.doesNotMatch(to, /\S [:;!?»]/, to);   // never a plain space before one
  }
  assert.deepEqual(errors, []);
  await close();
});

test('in Chinese, the forms answer in Chinese', async () => {
  const { page, errors, close } = await open('/?lang=zh');
  await page.locator('#hm-form [type="submit"], form [type="submit"]').first().click();
  await page.waitForTimeout(100);
  assert.match(await page.locator('#hm-error').textContent(), /[一-鿿]/, 'the inquiry form\'s message');
  assert.deepEqual(errors, []);
  await close();
});

test('in French, the forms answer in French', async () => {
  const en = await open('/');
  await en.page.locator('#hm-form [type="submit"], form [type="submit"]').first().click();
  await en.page.waitForTimeout(100);
  const english = (await en.page.locator('#hm-error').textContent()).trim();
  await en.close();
  const { page, errors, close } = await open('/?lang=fr');
  await page.locator('#hm-form [type="submit"], form [type="submit"]').first().click();
  await page.waitForTimeout(100);
  const message = (await page.locator('#hm-error').textContent()).trim();
  assert.ok(message && message !== english, `the inquiry form's message, in French (was "${message}")`);
  assert.match(message, /Saisissez|Écrivez|Vérifiez/);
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

test('the Datasets page in French: the count is in French, and search finds French and English words', async () => {
  const { page, errors, close } = await open('/datasets/?lang=fr');
  const search = page.locator('#ds-search');
  const titles = () => page.locator('.ds-card:not([hidden]) .ds-card-title').allTextContents();
  assert.match(await page.locator('#ds-shown').textContent(), /jeux de données/);
  await search.fill('python');
  assert.ok((await titles()).some(t => /Python/.test(t)), 'python finds the Python sets');
  await search.fill('circuits');
  assert.ok((await titles()).some(t => t.includes('Conception et analyse de circuits')), 'a French word finds its set');
  await search.fill('circuit design');
  assert.ok((await titles()).some(t => t.includes('Conception et analyse de circuits')), 'and so does the English title');
  assert.deepEqual(errors, []);
  await close();
});

test('the legal pages and blog posts keep their English text, and say so in Chinese and in French', async () => {
  for (const [code, note] of [['zh', /仅提供英文版本/], ['fr', /qu’en anglais/]]) {
    for (const path of ['/privacy/', '/terms/', '/blog/sleep-training/']) {
      const { page, close } = await open(path + `?lang=${code}`);
      assert.equal(await page.locator('.ov-lang-note').count(), 1, `${path} ${code}`);
      assert.match(await page.locator('.ov-lang-note').textContent(), note, `${path} ${code}`);
      assert.equal(await page.locator('.ov-lang-note').getAttribute('lang'), LANGS[code].html, `${path} ${code}`);
      if (path !== '/blog/sleep-training/') assert.match(await page.locator('.lg-text').innerText(), /[A-Za-z]{4,}/, `${path}: the document is in English`);
      const other = code === 'zh' ? 'fr' : 'zh';
      await btn(page, other).click();   // one note, in the language now
      assert.equal(await page.locator('.ov-lang-note').count(), 1, `${path}: still one note`);
      assert.match(await page.locator('.ov-lang-note').textContent(), other === 'zh' ? /仅提供英文版本/ : /qu’en anglais/, `${path}: the new language's`);
      await btn(page, 'en').click();
      assert.equal(await page.locator('.ov-lang-note').count(), 0, `${path}: no note in English`);
      await close();
    }
  }
});

test('the tab stays at the bottom-left corner, on screen at every size, and leaves the header as it was', async () => {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
    for (const lang of ['en', 'zh', 'fr']) {
      const { page, close } = await open(`/?lang=${lang}`, { viewport: { width, height } });
      const where = `${width}px ${lang}`;
      const pressed = await page.locator('.ov-lang[aria-pressed="true"]').evaluateAll(b => b.map(x => x.getAttribute('data-code')));
      assert.deepEqual(pressed, [lang], `${where}: the page's language is the pressed one`);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const box = await page.locator('.ov-langs').boundingBox();
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, `${where}: on screen`);
      assert.ok(box.x < width / 2 && box.y > height / 2, `${where}: bottom-left`);
      for (const code of ['en', 'zh', 'fr']) {
        const b = await btn(page, code).boundingBox();
        assert.ok(b.height >= 40 && b.width >= 44, `${where}: ${code} big enough to tap`);
        assert.ok(b.x >= box.x - 1 && b.x + b.width <= box.x + box.width + 1, `${where}: ${code} inside the tab`);
      }
      assert.equal(await page.locator('header .ov-lang, header .ov-langs').count(), 0, `${where}: not in the header`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${where}: no sideways scroll`);
      await close();
    }
  }
});

test('French fits: no sideways scroll, and nothing runs out of its box, on the main pages at phone and desktop sizes', async () => {
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1440, 900]]) {
    for (const path of ['/', '/tools/', '/datasets/', '/asteria/', '/openai-fine-tuning/', '/blog/']) {
      const { page, close } = await open(`${path}?lang=fr`, { viewport: { width, height } });
      const where = `${path} at ${width}px`;
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${where}: no sideways scroll`);
      const over = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll('h1, h2, h3, p, li, a, button, label, th, td, dt, dd, span')) {
          if (el.closest('[data-i18n="off"], svg, [hidden]') || !el.getClientRects().length) continue;
          let scrolls = false;   // (a row or a table that scrolls on its own, as the datasets' chips and Asteria's table do in English too)
          for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) { scrolls = true; break; }
          if (scrolls) continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'inline' || cs.overflow !== 'visible') continue;
          if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) out.push(`${el.tagName}.${el.className}: ${el.textContent.trim().slice(0, 40)}`);
        }
        return out;
      });
      assert.deepEqual(over, [], `${where}: text wider than its box`);
      await close();
    }
  }
});
