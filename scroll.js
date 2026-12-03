// The heavy scroll (Ryan, Dec 3, 2026: "add the heavy scroll effect for the entire site", as corantic.com has had it
// since Dec 2). On a computer, a mouse wheel or a trackpad moves the page with weight: it glides on after the hand
// stops and eases to rest, in about two-thirds of a second (the browser's own takes about a sixth). It's Lenis
// (lenis-1.3.27.min.js, MIT), with lerp 0.07: each frame closes 7% of the way to where the wheel sent the page (Lenis's
// own default is 10%, lighter).
//
// Everything else scrolls as the browser does, and the heavy scroll picks up from wherever it left the page: the
// keyboard, the scrollbar, a link to a part of a page, find in page, touch (a phone or a tablet keeps its own momentum,
// so there it's never on), and a box that scrolls on its own while it can (the suggestion once it's grown, a dataset's
// preview, a wide table). While a dialog is open (a dataset's preview) it rests. Off with Reduce Motion (and back on
// when that's turned off), and with no JavaScript. window.ovLenis is the instance while it's on (the tests read it).
(function () {
  var w = window;
  if (!w.Lenis || !w.matchMedia) return;
  var still = w.matchMedia('(prefers-reduced-motion: reduce)');
  var fine = w.matchMedia('(any-pointer: fine)');   // a mouse or a trackpad (a phone has neither)
  var lenis = null;

  function dialogOpen() { return !!document.querySelector('dialog[open]'); }

  function on() {
    if (lenis) return;
    lenis = new w.Lenis({
      lerp: 0.07,                  // the weight
      smoothWheel: true,
      syncTouch: false,            // touch keeps the device's own momentum
      allowNestedScroll: true,     // a box that can still scroll that way takes the wheel itself
      prevent: function (node) { return node.nodeName === 'DIALOG'; },   // (and so does an open dialog, backdrop and all)
      stopInertiaOnNavigate: true, // a link to another page stops the glide
      autoRaf: true,
    });
    if (dialogOpen()) lenis.stop();
    w.ovLenis = lenis;
  }

  function off() {
    if (!lenis) return;
    lenis.destroy();
    lenis = null;
    w.ovLenis = null;
  }

  function update() {
    if (still.matches || !fine.matches) off();
    else on();
  }

  // a dialog opened or closed (showModal, close): rest while one is open
  new MutationObserver(function () {
    if (!lenis) return;
    if (dialogOpen()) lenis.stop();
    else lenis.start();
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });

  [still, fine].forEach(function (m) {
    if (m.addEventListener) m.addEventListener('change', update);
    else if (m.addListener) m.addListener(update);
  });
  update();
})();
