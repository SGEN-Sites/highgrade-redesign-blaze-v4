/* access.js - the accessibility button and its panel (feat-access.mjs). menu.js opens and closes the panel like every other;
   this file keeps the choices, stops what the site's scripts move, and gives the button its place.
   The choices become attributes of <html> through window.hgAccess, the same small script that sets them in <head>
   before the first paint; feat-access.css draws them. Document event "hg-motion": the motion choice changed (the attribute
   data-a11y-motion is already there or gone). No dependencies, no string that starts with a slash. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); };
  var kept = window.hgAccess;
  var btn = doc.querySelector('.a11y-btn');
  var panel = doc.getElementById('m-access');
  if (!kept || !btn || !panel) return;

  /* ---------------- the choices ---------------- */
  var now = kept.get();
  var still = function () { return root.hasAttribute('data-a11y-motion'); };
  function show() { /* the controls say what is on */
    $$('input[type="radio"]', panel).forEach(function (r) { r.checked = +r.value === now.text; });
    $$('[data-a11y-set]', panel).forEach(function (b) { b.setAttribute('aria-checked', now[b.getAttribute('data-a11y-set')] ? 'true' : 'false'); });
  }
  function apply(next) {
    now = next;
    var was = still();
    kept.put(now);
    show();
    if (still() !== was) { hold(); tell(doc, 'hg-motion'); }
  }
  function choose(name, value) {
    var next = {}, on = {};
    ['text', 'contrast', 'links', 'motion'].forEach(function (k) {
      next[k] = k === name ? value : now[k];
      if (next[k]) on[k] = next[k];
    });
    save(on);
    apply(next);
  }
  function save(on) {
    try {
      if (Object.keys(on).length) window.localStorage.setItem(kept.key, JSON.stringify(on));
      else window.localStorage.removeItem(kept.key);
    } catch (err) { /* storage blocked: the choice holds for this page */ }
  }
  var said = panel.querySelector('[data-a11y-said]');
  panel.addEventListener('change', function (e) { if (e.target.name === 'a11y-text') { said.textContent = ''; choose('text', +e.target.value); } });
  panel.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a11y-set], [data-a11y-reset]');
    if (!b) return;
    said.textContent = '';
    if (b.hasAttribute('data-a11y-set')) { choose(b.getAttribute('data-a11y-set'), b.getAttribute('aria-checked') !== 'true'); return; }
    save({});
    apply({ text: 0, contrast: false, links: false, motion: false });
    said.textContent = said.getAttribute('data-words');
  });
  /* the same choices in another tab, and on a page the Back button brings back as it was left */
  window.addEventListener('storage', function (e) { if (e.key === kept.key || e.key === null) apply(kept.get()); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) apply(kept.get()); });

  /* ---------------- stop motion ----------------
     The stylesheet ends every animation and transition. What the site's scripts move is stopped with what those scripts
     react to: the film by its own pause button, the offers that turn by themselves by the pointer they wait for, the
     light and the cards that follow the pointer by not hearing of it, gliding scrolls by jumping. */
  var turning = $$('[data-rotator]');
  var tell = function (el, name) { el.dispatchEvent(new Event(name)); };
  function hold() { /* or let go again */
    $$('.motion-toggle').forEach(function (b) {
      var paused = b.getAttribute('aria-pressed') === 'true';
      if (still() ? !paused : paused && b.hgHeld) b.click();
      b.hgHeld = still() && !paused; /* a film the visitor had paused stays paused */
    });
    turning.forEach(function (el) { tell(el, still() ? 'pointerenter' : 'pointerleave'); });
  }
  turning.forEach(function (el) {
    ['pointerleave', 'focusout'].forEach(function (name) { el.addEventListener(name, function () { if (still()) tell(el, 'pointerenter'); }); });
  });
  $$('[data-spot], [data-tilt]').forEach(function (el) {
    el.addEventListener('pointermove', function (e) { if (still()) e.stopImmediatePropagation(); }, true);
  });
  ['scrollBy', 'scrollTo', 'scrollIntoView'].forEach(function (name) {
    var own = Element.prototype[name];
    Element.prototype[name] = function (to) {
      if (still() && to && to.behavior === 'smooth') return own.call(this, Object.assign({}, to, { behavior: 'instant' }));
      return own.apply(this, arguments);
    };
  });

  /* ---------------- where the button stands ----------------
     It stands still: scrolling never moves it. Its corner is the bottom left one, on the menu's phone pages above their
     floating buttons (feat-access.css). Below 1024px it may open up to 160px higher, when the corner would cover something
     people press, large words (a name, a price, a percentage, the hours) or the line under a sign-up field that says what
     it leads to, in the view the page opens with: decided once, before it is shown. Later it makes way only for the cookie
     bar and the keyboard focus, and never while something is pressed or within a second after a touch. (The message pill
     is centred and at most half a screen wide: it never reaches this column.) */
  var SIZE = 48, RING = 2, GAP = 8, RISE = 160;
  var place = 0, over = false, view = '', pressed = false, touched = 0, timer = 0, due = 0;
  var site = doc.querySelector('.site'), header = doc.querySelector('[data-header]'), bar = doc.querySelector('.cookie-bar__card');
  var box = function (el) { return el.getBoundingClientRect(); };
  var PRESSED = 'a[href], button, input, select, textarea, summary, label';
  var WORDS = PRESSED + ', h1, h2, h3, [data-contact-consent], .a-form__terms, .m-sample, .dw__saletag'; /* words that count at any size */

  /* what should not be covered in the button's column between two heights, as [top, bottom, how much it matters]. 0: never.
     1, if nowhere is free: the blank end of a field or button at least four times as wide as this one, which can still be
     pressed and read. 2, after that: the note on sample prices */
  function taken(left, top, bottom) {
    var list = [], range = doc.createRange(), large = 1.3 * parseFloat(getComputedStyle(root).fontSize);
    var here = function (r) { return r.width > 0 && r.left < left + SIZE + RING && r.right > left - RING && r.top < bottom + 40 && r.bottom > top; };
    var note = function (el, r, words) {
      var s = getComputedStyle(el), size = parseFloat(s.fontSize), late = el.closest('[data-reveal]');
      if (s.visibility !== 'visible' || el.offsetWidth < 3 || el.closest('[inert]') || (words && size < large && !el.closest(WORDS))) return;
      var drop = late ? parseFloat((getComputedStyle(late).translate || '').split(' ')[1]) || 0 : 0; /* a block still sliding in ends a little higher */
      var mid = (r.top + r.bottom) / 2 - drop, half = words ? 0.4 * size : r.height / 2; /* the headline font's line box is twice as tall as its letters */
      list.push([mid - half, mid + half, words ? (el.closest('.m-sample') ? 2 : 0) : (r.width >= 4 * SIZE ? 1 : 0)]);
    };
    $$(PRESSED, site).forEach(function (el) {
      var around = el.offsetParent;
      if (here(box(el))) note(el, box(el));
      else if (around && here(box(around)) && getComputedStyle(el).position === 'static' && getComputedStyle(el, '::after').position === 'absolute') note(el, box(around)); /* a link stretched over its card */
    });
    for (var walk = doc.createTreeWalker(site, NodeFilter.SHOW_TEXT); walk.nextNode();) {
      if (!walk.currentNode.data.trim()) continue;
      range.selectNodeContents(walk.currentNode);
      Array.prototype.filter.call(range.getClientRects(), here).forEach(function (r) { note(walk.currentNode.parentElement, r, true); });
    }
    return list;
  }
  function findPlace() {
    var left = btn.offsetLeft, top = btn.offsetTop, roof = box(header).bottom + GAP, rise = 0;
    var b = box(bar), barred = root.classList.contains('cookie-bar-open') && b.left < left + SIZE + GAP;
    over = barred && b.top - GAP - SIZE < roof; /* no room between the header and the cookie bar: its corner, on top of the bar */
    place = Math.min(barred && !over ? window.innerHeight - b.top : 0, top - roof);
    if (root.clientWidth < 1024 && !over) {
      var list = taken(left, top - place - RISE, top - place + SIZE), steps = [0, -8];
      for (var up = 2; up <= RISE; up += 2) steps.push(up);
      var first = function (give) { /* the nearest step that covers nothing, or nothing that matters more than this */
        return steps.filter(function (s) {
          var y = top - place - s;
          return y >= roof && !list.some(function (t) { return (!t[2] || t[2] > give) && t[0] < y + SIZE + RING && t[1] > y - RING; });
        })[0];
      };
      rise = [0, 1, 2].map(first).filter(function (s) { return s !== undefined; })[0] || 0; /* nowhere: its corner */
    }
    place += rise;
    doc.body.style.setProperty('--a11y-rise', rise + 'px'); /* the end of the page keeps that much more room */
  }
  function stand() {
    clearTimeout(timer);
    var wait = pressed ? 250 : touched + 1000 - Date.now();
    if (view && wait > 0) { timer = setTimeout(stand, wait); return; }
    var is = [root.clientWidth, root.classList.contains('gate-open'), root.classList.contains('cookie-bar-open') && bar.offsetHeight].join();
    if (is !== view) { view = is; findPlace(); }
    var left = btn.offsetLeft, top = btn.offsetTop, up = place, at = site.querySelector(':focus-visible'), r = at && box(at);
    if (r && (r.width < 2 * SIZE || r.height < 2 * SIZE) /* a large card shows its ring anyway */
      && r.left < left + SIZE + GAP && r.right > left - GAP && r.top < top - up + SIZE + GAP && r.bottom > top - up - GAP) up = top + SIZE + GAP - r.top;
    btn.classList.toggle('is-over', over);
    btn.style.setProperty('--a11y-up', Math.min(up, top - box(header).bottom - GAP) + 'px');
  }
  [['touchstart', true], ['mousedown', true], ['touchend', false], ['touchcancel', false], ['mouseup', false]].forEach(function (a) {
    window.addEventListener(a[0], function () { pressed = a[1]; if (/^touch/.test(a[0])) touched = Date.now(); }, { capture: true, passive: true });
  });
  var settle = function () { clearTimeout(due); due = setTimeout(function () { due = 0; stand(); }, 150); }; /* once the page has followed the focus */
  doc.addEventListener('focusin', settle);
  doc.addEventListener('focusout', settle);
  window.addEventListener('scroll', function () { if (due) settle(); }, { passive: true });
  function open() { /* the page's scripts have run and its fonts are in: everything is where it will be */
    btn.hidden = false;
    stand();
    window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { btn.classList.add('is-placed'); }); });
    window.addEventListener('resize', stand, { passive: true });
    if (window.MutationObserver) new MutationObserver(stand).observe(root, { attributes: true, attributeFilter: ['class', 'style'] }); /* the cookie bar and the 21+ question come and go */
  }
  doc.addEventListener('DOMContentLoaded', function () {
    var wait = new Promise(function (done) { setTimeout(done, 1000); });
    Promise.race([doc.fonts ? doc.fonts.ready : wait, wait]).then(open);
  });

  /* the second stop of the Tab key, right after the skip link. While the 21+ question is open the Tab key goes round
     its buttons (site.js) and this one */
  var skip = doc.querySelector('.skip');
  if (skip) skip.parentNode.insertBefore(btn, skip.nextSibling);
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab' || !root.classList.contains('gate-open') || doc.querySelector('dialog[open]')) return;
    var ring = $$('[data-age-gate] button').concat(btn);
    var at = ring.indexOf(doc.activeElement);
    e.preventDefault();
    e.stopPropagation();
    ring[(at + (e.shiftKey ? ring.length - 1 : 1) + (at < 0 && e.shiftKey ? 1 : 0)) % ring.length].focus();
  }, true);

  /* the device itself asks for less motion: the site stands still already, and the switch says so */
  var calm = panel.querySelector('[data-calm]');
  if (calm && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) calm.textContent = calm.getAttribute('data-calm');

  show();
  if (still()) hold();
  kept.ready = true; /* from here on "Play motion" plays */
})();
