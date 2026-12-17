/* The language switch (Dec 14, 2026, Leo: "a little tab to change it from English to Chinese and back"; French added
   Dec 16, 2026): the little EN / 中文 / FR tab at the bottom-left corner turns every page into Simplified Chinese or
   French and back, and the choice is remembered (localStorage "ov-lang", or ?lang=zh / ?lang=fr / ?lang=en in a link).

   How: the pages stay written in English. In another language, this walks the page and swaps each piece of English for
   its translation from that language's dictionary (_data/zh.yml and _data/fr.yml, served as /i18n-zh.js and /i18n-fr.js
   into window.HEURA_I18N.zh and .fr):
     text      a piece of text, matched with its spaces collapsed ("Book a demo")
     html      a sentence with links or bold in it, matched on its inner HTML with spaces collapsed
     attrs     placeholder, aria-label, title, alt and button values, matched like text
     patterns  text with a number in it ("90,303 rows"): a regular expression and its replacement for the language
               ($1 is what its first bracket caught); thousands, if the dictionary has it, replaces the comma in
               a number that was caught ("1,000" -> "1 000" in French)
   Text the scripts add later (form messages, the Datasets page's cards) is translated as it appears. Anything with no
   translation stays in English, so a new sentence never breaks the page; it just waits for its line in zh.yml and fr.yml.
   Left in English on purpose: anything inside data-i18n="off" (the legal documents, blog posts, the dataset previews,
   the tab itself), code, pre, svg, and form fields' typed values. Back to English puts every original back. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var KEY = 'ov-lang';
  // The languages: the lang attribute each puts on <html>. English is the page as written.
  var LANGS = { en: 'en', zh: 'zh-Hans', fr: 'fr' };
  var DICTS = window.HEURA_I18N || {};
  var compiled = {};

  // A language's dictionary, ready to use (its patterns turned into regular expressions), or null if it didn't load.
  function dictionary(code) {
    if (compiled[code]) return compiled[code];
    var z = DICTS[code];
    if (!z) return null;
    return (compiled[code] = {
      text: z.text || {}, html: z.html || {}, attrs: z.attrs || {}, thousands: z.thousands || '',
      patterns: (z.patterns || []).map(function (p) { return [new RegExp(p.match), p[code]]; })
    });
  }
  var cur = { text: {}, html: {}, attrs: {}, thousands: '', patterns: [] };   // the language the page is in now
  var ATTR_NAMES = ['placeholder', 'aria-label', 'title', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, SVG: 1, svg: 1, KBD: 1 };
  var INLINE = { A: 1, B: 1, STRONG: 1, I: 1, EM: 1, SPAN: 1, BR: 1, SMALL: 1, SUP: 1, SUB: 1, ABBR: 1, MARK: 1, S: 1,
    U: 1, TIME: 1, CODE: 1, KBD: 1 };

  // What was changed, to put it back: text nodes, attributes and rich elements.
  var textOrig = new Map(), attrOrig = new Map(), htmlOrig = new Map();
  var titleOrig = null, observer = null, lang = 'en';

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }

  // A pattern's replacement with its $1, $2... filled in; a number with commas gets the language's thousands separator.
  function fill(tpl, m) {
    return tpl.replace(/\$(\d)/g, function (_, n) {
      var v = m[+n] == null ? '' : m[+n];
      return cur.thousands && /^\d{1,3}(,\d{3})+$/.test(v) ? v.replace(/,/g, cur.thousands) : v;
    });
  }

  function lookup(s) {
    var k = norm(s);
    if (!k) return null;
    if (Object.prototype.hasOwnProperty.call(cur.text, k)) return cur.text[k];
    for (var i = 0; i < cur.patterns.length; i++) {
      var m = cur.patterns[i][0].exec(k);
      if (m) return fill(cur.patterns[i][1], m);
    }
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
    if (textOrig.has(node) && textOrig.get(node).to === now) return;   // already ours
    var to = lookup(now);
    if (to == null) { if (textOrig.has(node)) textOrig.delete(node); return; }
    var lead = /^\s*/.exec(now)[0], trail = /\s*$/.exec(now)[0];
    var out = (lead ? ' ' : '') + to + (trail ? ' ' : '');
    textOrig.set(node, { en: now, to: out });
    node.nodeValue = out;
  }

  function doAttrs(el) {
    var names = ATTR_NAMES.slice();
    if (el.nodeName === 'INPUT' && /^(submit|button|reset)$/i.test(el.type)) names.push('value');
    for (var i = 0; i < names.length; i++) {
      var a = names[i], v = el.getAttribute(a);
      if (v == null) continue;
      var saved = attrOrig.get(el) || {};
      if (saved[a] && saved[a].to === v) continue;
      var k = norm(v), to = Object.prototype.hasOwnProperty.call(cur.attrs, k) ? cur.attrs[k] : lookup(v);
      if (to == null) continue;
      saved[a] = { en: v, to: to };
      attrOrig.set(el, saved);
      el.setAttribute(a, to);
    }
  }

  function walk(el) {
    if (el.nodeType === 3) { if (!off(el.parentNode)) doText(el); return; }
    if (el.nodeType !== 1 || off(el)) return;
    doAttrs(el);
    if (rich(el)) {
      var h = norm(el.innerHTML);
      if (htmlOrig.has(el) && htmlOrig.get(el).to === h) return;
      if (Object.prototype.hasOwnProperty.call(cur.html, h)) {
        var en = el.innerHTML;
        el.innerHTML = cur.html[h];
        htmlOrig.set(el, { en: en, to: norm(el.innerHTML) });   // (as the browser wrote it back: a no-break space is &nbsp;)
        el.querySelectorAll('*').forEach(doAttrs);
        return;
      }
    }
    for (var c = el.firstChild; c; c = c.nextSibling) walk(c);
  }

  function title() {
    if (titleOrig == null) titleOrig = d.title;
    var to = lookup(titleOrig);
    if (to != null) d.title = to;
  }

  function toLang(code) {
    lang = code;
    cur = dictionary(code);
    root.setAttribute('lang', LANGS[code]);
    walk(d.body);
    title();
    if (!observer && 'MutationObserver' in window) {
      observer = new MutationObserver(function (records) {
        if (lang === 'en') return;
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
    htmlOrig.forEach(function (v, el) { if (el.isConnected && norm(el.innerHTML) === v.to) el.innerHTML = v.en; });
    textOrig.forEach(function (v, node) { if (node.nodeValue === v.to) node.nodeValue = v.en; });
    attrOrig.forEach(function (saved, el) {
      Object.keys(saved).forEach(function (a) { if (el.getAttribute(a) === saved[a].to) el.setAttribute(a, saved[a].en); });
    });
    htmlOrig.clear(); textOrig.clear(); attrOrig.clear();
    if (titleOrig != null) d.title = titleOrig;
    root.setAttribute('lang', 'en');
  }

  function notice() {
    // Pages whose main text stays in English (the legal documents, blog posts) say so in the language: Chinese's note is
    // data-i18n-note, another language's is data-i18n-note-<code> (data-i18n-note-fr).
    var main = d.querySelector('[data-i18n="off"][data-i18n-note]');
    var note = d.querySelector('.ov-lang-note');
    if (note) note.remove();
    if (lang === 'en' || !main) return;
    var text = main.getAttribute(lang === 'zh' ? 'data-i18n-note' : 'data-i18n-note-' + lang);
    if (!text) return;
    note = d.createElement('p');
    note.className = 'ov-lang-note';
    note.setAttribute('data-i18n', 'off');
    note.setAttribute('lang', LANGS[lang]);
    note.textContent = text;
    main.parentNode.insertBefore(note, main);
  }

  // The tab has a button for each language (data-code); the one for the language the page is in is pressed.
  function tabs() {
    d.querySelectorAll('.ov-lang').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-code') === lang ? 'true' : 'false');
    });
  }

  function set(next, save) {
    if (!LANGS[next] || (next !== 'en' && !dictionary(next))) next = 'en';   // a language whose dictionary didn't load
    if (next === lang) { tabs(); return; }
    if (lang !== 'en') toEn();
    if (next !== 'en') toLang(next);
    notice();
    tabs();
    if (save) { try { localStorage.setItem(KEY, next); } catch (e) {} }
  }

  var start = root.getAttribute('data-lang');
  try {
    set(start, false);
    if (lang === 'en') { root.setAttribute('lang', 'en'); root.removeAttribute('data-lang'); }   // (the head script had guessed)
  } finally { root.classList.remove('ov-i18n-wait'); }

  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ov-lang');
    if (!b) return;
    e.preventDefault();
    set(b.getAttribute('data-code'), true);
  });

  window.HeuraI18n = { set: function (l) { set(l, true); }, lang: function () { return lang; }, lookup: lookup, norm: norm };
})();
