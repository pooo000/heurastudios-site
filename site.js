// Every page: the Appearance setting in the footer, the header's bottom rule once the page scrolls, and the root's
// background in the page's lower half (the footer's canvas, for a bounce past the end).
// (The theme itself is applied before the first paint by the inline script in _includes/head.html.)
(function () {
  'use strict';
  var root = document.documentElement;
  var KEY = 'ov-theme';   // localStorage: "light" or "dark". "System" saves nothing and follows the OS.
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var radios = document.querySelectorAll('input[name="ov-appearance"]');
  var fadeTimer = 0;

  // ---- appearance

  function saved() {
    try {
      var value = window.localStorage.getItem(KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (e) {
      return null;
    }
  }

  function save(value) {
    try {
      if (value) window.localStorage.setItem(KEY, value);
      else window.localStorage.removeItem(KEY);
    } catch (e) {
      // private mode / blocked storage: the choice still holds on this page
    }
  }

  function system() {
    return media && media.matches ? 'dark' : 'light';
  }

  // fade: cross-fade the colors (the .ov-theming class in site.css). Never on the first paint.
  function apply(theme, fade) {
    if (root.getAttribute('data-theme') === theme) return;
    if (fade) {
      root.classList.add('ov-theming');
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(function () { root.classList.remove('ov-theming'); }, 400);
    }
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', meta.getAttribute('data-' + theme) || (theme === 'dark' ? '#000000' : '#ffffff'));
  }

  function check(choice) {
    for (var i = 0; i < radios.length; i++) radios[i].checked = radios[i].value === choice;
  }

  for (var i = 0; i < radios.length; i++) {
    radios[i].addEventListener('change', function (event) {
      var choice = event.target.value;
      if (choice === 'light' || choice === 'dark') {
        save(choice);
        apply(choice, true);
      } else {
        save(null);
        apply(system(), true);
      }
    });
  }

  // the OS switched light/dark while the page is open (only matters on "System")
  if (media) {
    var followSystem = function () { if (!saved()) apply(system(), true); };
    if (media.addEventListener) media.addEventListener('change', followSystem);
    else if (media.addListener) media.addListener(followSystem);
  }

  // a choice made in another tab
  window.addEventListener('storage', function (event) {
    if (event.key !== KEY && event.key !== null) return;
    check(saved() || 'system');
    apply(saved() || system(), true);
  });

  if (!root.getAttribute('data-theme')) apply(saved() || system(), false);
  check(saved() || 'system');

  // ---- the header's bottom rule, once the page has scrolled; and in the page's lower half, the footer's canvas under
  //      the page, for a bounce past its end to uncover (site.css, "pulled on past the page's end")

  var header = document.querySelector('.ov-top');
  var queued = false;
  function update() {
    queued = false;
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-scrolled', y > 2);
    root.classList.toggle('ov-lower-half', y > (root.scrollHeight - root.clientHeight) / 2);
  }
  function queue() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
})();

// A silent looping video (a post's video with autoplay and no controls). A phone can refuse to autoplay it, as an
// iPhone in Low Power Mode does; then its controls come up, so a tap still plays it.
(() => {
  document.querySelectorAll('video[autoplay]').forEach((video) => {
    const started = video.play && video.play();
    if (started && started.catch) started.catch(() => { video.controls = true; });
  });
})();

// Dec 2, 2026, 8:34 to 12:55 PT, a Cloudflare rule sent heurastudios.com to corantic.com with a permanent redirect
// (301), and a browser keeps a 301: one that saw it still went to corantic.com from the logo, or from heurastudios.com
// typed in, after the rule was turned off (Ryan: "when i click the logo it goes to corantic"). Fetching a page with
// cache: 'reload' replaces a kept redirect with the page itself, so once per browser, after this page has loaded, the
// pages the logo and the header lead to are fetched that way (not Datasets: it's 600 KB, and few saw it then). Until
// Feb 2027; by then the browsers that kept it have been back.
(function () {
  var KEY = 'ov-fresh';
  if (!window.fetch || Date.now() > Date.UTC(2027, 1, 1)) return;
  try {
    if (window.localStorage.getItem(KEY) === '1') return;
  } catch (e) {
    return;   // (no storage: it would run on every page)
  }
  window.addEventListener('load', function () {
    var pages = ['/', '/tools/', '/blog/', '/asteria/'];
    Promise.all(pages.map(function (path) {
      return fetch(path, { cache: 'reload', credentials: 'same-origin' }).catch(function () { /* offline: next time */ throw 0; });
    })).then(function () {
      try { window.localStorage.setItem(KEY, '1'); } catch (e) { /* blocked storage */ }
    }, function () { /* one failed: try again on the next page */ });
  });
})();
