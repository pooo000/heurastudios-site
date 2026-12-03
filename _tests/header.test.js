// The header: Log in and Book a demo, at the right, that fit every width (Ryan, Nov 18, 2026: "remove the request access
// button and replace it with login and a sign up button at the top"; before, one button, Request access since Oct 24;
// Nov 26: "remove sign up and like have book a demo", the button now the demo booking page, sign-up the hero's Start
// training).
// And no prices on the public pages (Ryan, Oct 19, 20:47: "remove the pricing thing on the main page, only have it on
// the actual product page after the login"): the plans are on the Plan page in Heura Studios.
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
  return { page, errors, close: () => ctx.close() };
}

test('no prices on the public pages: the plans are in Heura Studios, after logging in', async () => {
  for (const path of ['/', '/tools/', '/datasets/', '/privacy/', '/terms/', '/waitlist/']) {
    const { page, errors, close } = await open(path);
    assert.equal(await page.locator('#pricing, .ov-plans').count(), 0, path);
    assert.equal(await page.locator('a[href$="#pricing"]').count(), 0, path);
    assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /\$[\d,]+( a month|\/mo)|US\$|\bPro\b.*\bMax\b|\bStudio plan\b/, path);
    assert.deepEqual(errors, [], path);
    await close();
  }
});

// The header: the logo, the sections, then Log in (the app's) and Book a demo (the booking page, since Nov 26), at the
// right. Datasets since Nov 18 (Ryan: "have it as a seperate tab at the top"), between Tools and Blog.
const APP = 'https://app.heurastudios.com';
const DEMO = 'https://cal.com/ryan-tian-12q9bf/heura-studios-demo';
for (const path of ['/', '/tools/', '/datasets/', '/blog/', '/privacy/', '/terms/', '/waitlist/']) {
  test(`${path}: the header fits from 320px to 1280px, Log in and then Book a demo at the right`, async () => {
    for (const width of [320, 360, 375, 390, 414, 420, 439, 440, 479, 480, 549, 550, 600, 619, 620, 759, 760, 834, 869, 870, 880, 960, 1024, 1280]) {
      const { page, close } = await open(path, { viewport: { width, height: 700 } });
      const row = await page.evaluate(() => {
        const r = document.querySelector('.ov-top-row, .ph-top-row');   // (the home page's header: the photo look's, Dec 2)
        const cs = getComputedStyle(r);
        const inner = [r.getBoundingClientRect().left + parseFloat(cs.paddingLeft), r.getBoundingClientRect().right - parseFloat(cs.paddingRight)];
        const shown = [...r.children].filter(e => getComputedStyle(e).display !== 'none').map(e => {
          const b = e.getBoundingClientRect();
          return { what: e.className, left: b.left, right: b.right };
        });
        return { inner, shown };
      });
      const where = `${path} at ${width}px`;
      for (const k of row.shown) assert.ok(k.left >= row.inner[0] - 0.5 && k.right <= row.inner[1] + 0.5, `${where}: ${k.what} spills out of the header`);
      for (let i = 1; i < row.shown.length; i++) assert.ok(row.shown[i].left >= row.shown[i - 1].right, `${where}: ${row.shown[i].what} overlaps ${row.shown[i - 1].what}`);
      const header = page.locator('header');
      const login = header.getByRole('link', { name: 'Log in', exact: true });
      const demo = header.getByRole('link', { name: 'Book a demo', exact: true });
      assert.equal(await login.count(), 1, where);
      assert.equal(await demo.count(), 1, where);
      assert.equal(await login.getAttribute('href'), `${APP}/login`, where);
      assert.equal(await demo.getAttribute('href'), DEMO, where);
      assert.equal(await header.getByText('Request access').count(), 0, `${where}: no Request access`);
      assert.equal(await header.getByText('Sign up').count(), 0, `${where}: no Sign up`);
      const last = row.shown[row.shown.length - 1];
      assert.ok(/\b(ov|ph)-top-acts\b/.test(last.what) && Math.abs(last.right - row.inner[1]) <= 1, `${where}: they sit at the right`);
      const [l, u] = [await login.boundingBox(), await demo.boundingBox()];
      assert.ok(l.x + l.width <= u.x + 0.5, `${where}: Log in comes before Book a demo`);
      assert.ok(Math.abs(u.x + u.width - row.inner[1]) <= 1, `${where}: Book a demo is the last thing in the header`);
      assert.ok(l.height >= 44 && (await demo.evaluate(a => a.className)).includes('ov-btn-primary'), `${where}: Log in is a tap target; Book a demo the button`);
      assert.ok(await demo.evaluate(a => a.scrollWidth <= a.clientWidth), `${where}: Book a demo's words fit in it`);
      for (const b of [l, u]) assert.ok(b.x >= row.inner[0] - 0.5 && b.x + b.width <= row.inner[1] + 0.5, `${where}: in the header`);
      const nav = await header.locator('nav a').evaluateAll(as => as.filter(a => a.getBoundingClientRect().width > 0).map(a => a.textContent.trim()));
      // (Nov 24: Asteria waitlist, the fourth; under 870px it's alone, and a phone has no room for it. Nov 26: 30px
      // more of each, since Book a demo is longer than Sign up was)
      assert.deepEqual(nav, width >= 870 ? ['Tools', 'Datasets', 'Blog', 'Asteria waitlist'] : width >= 550 ? ['Asteria waitlist'] : [], where);
      await close();
    }
  });
}
