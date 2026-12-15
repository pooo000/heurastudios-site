/* The language switch (Dec 14, 2026, Leo: "a little tab to change it from English to Chinese and back"): the little
   中文 / EN tab at the bottom-left corner turns every page into Simplified Chinese and back, and the choice is
   remembered (localStorage "ov-lang",
   or ?lang=zh / ?lang=en in a link).

   How: the pages stay written in English. In Chinese, this walks the page and swaps each piece of English for its
   translation from the dictionary (_data/zh.yml, served as /i18n-zh.js as window.HEURA_ZH):
     text      a piece of text, matched with its spaces collapsed ("Book a demo")
     html      a sentence with links or bold in it, matched on its inner HTML with spaces collapsed
     attrs     placeholder, aria-label, title, alt and button values, matched like text
     patterns  text with a number in it ("90,303 rows"): a regular expression and its replacement
   Text the scripts add later (form messages, the Datasets page's cards) is translated as it appears. Anything with no
   translation stays in English, so a new sentence never breaks the page; it just waits for its line in zh.yml.
   Left in English on purpose: anything inside data-i18n="off" (the legal documents, blog posts, the dataset previews,
   the tab itself), code, pre, svg, and form fields' typed values. Back to English puts every original back. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var KEY = 'ov-lang';
  var ZH = window.HEURA_ZH || { text: {}, html: {}, attrs: {}, patterns: [] };
  var TEXT = ZH.text || {}, HTML = ZH.html || {}, ATTRS = ZH.attrs || {};
  var PATTERNS = (ZH.patterns || []).map(function (p) { return [new RegExp(p.match), p.zh]; });
  var ATTR_NAMES = ['placeholder', 'aria-label', 'title', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, SVG: 1, svg: 1, KBD: 1 };
  var INLINE = { A: 1, B: 1, STRONG: 1, I: 1, EM: 1, SPAN: 1, BR: 1, SMALL: 1, SUP: 1, SUB: 1, ABBR: 1, MARK: 1, S: 1,
    U: 1, TIME: 1, CODE: 1, KBD: 1 };

  // What was changed, to put it back: text nodes, attributes and rich elements.
  var textOrig = new Map(), attrOrig = new Map(), htmlOrig = new Map();
  var titleOrig = null, observer = null, lang = 'en';

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  function lookup(s) {
    var k = norm(s);
    if (!k) return null;
    if (Object.prototype.hasOwnProperty.call(TEXT, k)) return TEXT[k];
    for (var i = 0; i < PATTERNS.length; i++) if (PATTERNS[i][0].test(k)) return k.replace(PATTERNS[i][0], PATTERNS[i][1]);
    return null;
  }

  function off(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentNode) {
      if (SKIP[n.nodeName] || n.getAttribute('data-i18n') === 'off' || n.getAttribute('translate') === 'no') return true;
    }
    return false;
  }

  // A sentence with inline markup in it (a link, bold): only inline elements below it, and some text of its own.
  function rich(el) {
    var hasText = false, hasEl = false;
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 && /\S/.test(c.nodeValue)) hasText = true;
      else if (c.nodeType === 1) {
        if (!INLINE[c.nodeName] || c.querySelector(':not(' + Object.keys(INLINE).join('):not(') + ')')) return false;
        hasEl = true;
      }
    }
    return hasText && hasEl;
  }

  function doText(node) {
    var now = node.nodeValue;
    if (textOrig.has(node) && textOrig.get(node).zh === now) return;   // already ours
    var zh = lookup(now);
    if (zh == null) { if (textOrig.has(node)) textOrig.delete(node); return; }
    var lead = /^\s*/.exec(now)[0], trail = /\s*$/.exec(now)[0];
    var out = (lead ? ' ' : '') + zh + (trail ? ' ' : '');
    textOrig.set(node, { en: now, zh: out });
    node.nodeValue = out;
  }

  function doAttrs(el) {
    var names = ATTR_NAMES.slice();
    if (el.nodeName === 'INPUT' && /^(submit|button|reset)$/i.test(el.type)) names.push('value');
    for (var i = 0; i < names.length; i++) {
      var a = names[i], v = el.getAttribute(a);
      if (v == null) continue;
      var saved = attrOrig.get(el) || {};
      if (saved[a] && saved[a].zh === v) continue;
      var k = norm(v), zh = Object.prototype.hasOwnProperty.call(ATTRS, k) ? ATTRS[k] : lookup(v);
      if (zh == null) continue;
      saved[a] = { en: v, zh: zh };
      attrOrig.set(el, saved);
      el.setAttribute(a, zh);
    }
  }

  function walk(el) {
    if (el.nodeType === 3) { if (!off(el.parentNode)) doText(el); return; }
    if (el.nodeType !== 1 || off(el)) return;
    doAttrs(el);
    if (rich(el)) {
      var h = norm(el.innerHTML);
      if (htmlOrig.has(el) && htmlOrig.get(el).zh === h) return;
      if (Object.prototype.hasOwnProperty.call(HTML, h)) {
        htmlOrig.set(el, { en: el.innerHTML, zh: norm(HTML[h]) });
        el.innerHTML = HTML[h];
        el.querySelectorAll('*').forEach(doAttrs);
        return;
      }
    }
    for (var c = el.firstChild; c; c = c.nextSibling) walk(c);
  }

  function title() {
    if (titleOrig == null) titleOrig = d.title;
    var zh = lookup(titleOrig);
    if (zh != null) d.title = zh;
  }

  function toZh() {
    lang = 'zh';
    root.setAttribute('lang', 'zh-Hans');
    walk(d.body);
    title();
    if (!observer && 'MutationObserver' in window) {
      observer = new MutationObserver(function (records) {
        if (lang !== 'zh') return;
        records.forEach(function (r) {
          if (r.type === 'childList') r.addedNodes.forEach(walk);
          else if (r.type === 'characterData') walk(r.target);
          else if (r.type === 'attributes' && !off(r.target)) doAttrs(r.target);
        });
        observer.takeRecords();
      });
    }
    if (observer) {
      observer.takeRecords();
      observer.observe(d.body, { childList: true, characterData: true, subtree: true, attributes: true,
        attributeFilter: ATTR_NAMES.concat('value') });
    }
  }

  function toEn() {
    lang = 'en';
    if (observer) observer.disconnect();
    htmlOrig.forEach(function (v, el) { if (el.isConnected && norm(el.innerHTML) === v.zh) el.innerHTML = v.en; });
    textOrig.forEach(function (v, node) { if (node.nodeValue === v.zh) node.nodeValue = v.en; });
    attrOrig.forEach(function (saved, el) {
      Object.keys(saved).forEach(function (a) { if (el.getAttribute(a) === saved[a].zh) el.setAttribute(a, saved[a].en); });
    });
    htmlOrig.clear(); textOrig.clear(); attrOrig.clear();
    if (titleOrig != null) d.title = titleOrig;
    root.setAttribute('lang', 'en');
  }

  function notice() {
    // Pages whose main text stays in English (the legal documents, blog posts) say so in Chinese.
    var main = d.querySelector('[data-i18n="off"][data-i18n-note]');
    var note = d.querySelector('.ov-lang-note');
    if (lang === 'zh' && main && !note) {
      note = d.createElement('p');
      note.className = 'ov-lang-note';
      note.setAttribute('data-i18n', 'off');
      note.textContent = main.getAttribute('data-i18n-note');
      main.parentNode.insertBefore(note, main);
    } else if (lang === 'en' && note) note.remove();
  }

  function tabs() {
    d.querySelectorAll('.ov-lang').forEach(function (b) {
      b.textContent = lang === 'zh' ? 'EN' : '中文';
      b.setAttribute('lang', lang === 'zh' ? 'en' : 'zh-Hans');
      b.setAttribute('aria-label', lang === 'zh' ? 'Switch to English' : '切换到简体中文');
      b.setAttribute('aria-pressed', lang === 'zh' ? 'true' : 'false');
    });
  }

  function set(next, save) {
    if (next === lang) { tabs(); return; }
    if (next === 'zh') toZh(); else toEn();
    notice();
    tabs();
    if (save) { try { localStorage.setItem(KEY, next); } catch (e) {} }
  }

  var start = root.getAttribute('data-lang') === 'zh' ? 'zh' : 'en';
  try { set(start, false); } finally { root.classList.remove('ov-i18n-wait'); }

  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ov-lang');
    if (!b) return;
    e.preventDefault();
    set(lang === 'zh' ? 'en' : 'zh', true);
  });

  window.HeuraI18n = { set: function (l) { set(l, true); }, lang: function () { return lang; }, lookup: lookup, norm: norm };
})();
