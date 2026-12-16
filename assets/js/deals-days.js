/* deals-days.js - the week's deals one day at a time (feat-deals-days.mjs), loaded after dates.js and deals.js. Today comes
   first; then the days go by on their own, one every data-every milliseconds, in order and round again, until the visitor
   takes over. Today and the sale days are attributes of <html> that are there before the first paint (feat-deals.mjs);
   this file adds the dates in words and moves the days, and follows when a new day begins ("hg-day" from deals.js).
   No string literal in this file starts with a slash. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  var el = doc.querySelector('[data-deals-days]');
  if (!el) return;
  var $ = function (sel) { return el.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(el.querySelectorAll(sel)); };
  var stage = $('[data-dd-stage]');
  var slides = $$('[role="tabpanel"]');
  var tabs = $$('[role="tab"]');
  var shop = $('[data-dd-label]');
  var remind = $('[data-remind-day]');
  var pause = $('[data-dd-pause]');
  var dayOf = function (x) { return parseInt(x.getAttribute('data-day'), 10); };

  /* ---------------- what the calendar says: read at the start, and again when a new day begins ---------------- */
  var dates = window.hgDates;
  var holder = el.closest('[data-rule]');
  var today;
  function calendar() {
    var now = dates ? dates.today() : null;
    today = root.hasAttribute('data-dow') ? parseInt(root.getAttribute('data-dow'), 10) : now ? now.weekday : dayOf(slides[0]);
    var sales = (root.getAttribute('data-sale-dow') || '').split(' ');
    tabs.forEach(function (t) {
      var d = dayOf(t), sale = sales.indexOf(String(d)) > -1 && t.getAttribute('data-sale');
      t.setAttribute('aria-label', t.getAttribute('data-name') + (d === today ? ', today' : '') + ', ' + (sale || t.getAttribute('data-deal')));
    });
    if (!now) return;
    slides.forEach(function (s) {
      var ahead = (dayOf(s) - today + 7) % 7;
      s.querySelector('[data-dd-date]').textContent = ahead ? dates.label(dates.addDays(now, ahead), true).split(', ')[1] : ''; /* "Dec 17" */
    });
    var next = holder && dates.next(JSON.parse(holder.getAttribute('data-rule')), now);
    if (next) $('[data-dd-when]').textContent = dates.same(next, now) ? 'today' : dates.label(next);
  }

  /* ---------------- one day on show. dir: 1 when it comes in from the right, -1 from the left ---------------- */
  var at = -1;
  var tidy = 0;
  function show(i, dir) {
    var was = at;
    at = (i + slides.length) % slides.length;
    if (at === was) return;
    el.style.setProperty('--dir', dir);
    slides.forEach(function (s, k) {
      s.classList.toggle('is-shown', k === at);
      s.classList.toggle('is-in', k === at && was > -1);
      s.classList.toggle('is-out', k === was);
    });
    /* on their way for just over a second (feat-deals-days.css, 5); left on, the two would set off again with the view */
    clearTimeout(tidy);
    tidy = setTimeout(function () { slides.forEach(function (s) { s.classList.remove('is-in', 'is-out'); }); }, 1400);
    tabs.forEach(function (t, k) {
      t.setAttribute('aria-selected', k === at ? 'true' : 'false');
      t.tabIndex = k === at ? 0 : -1;
    });
    speak();
  }
  /* the two buttons speak of the day on show: only today's deal can be shopped now */
  function speak() {
    var day = dayOf(slides[at]);
    shop.textContent = day === today ? "Shop today's deals" : 'Browse the menu';
    if (remind) remind.setAttribute('data-remind-day', day);
  }
  var placeOfToday = function () { return Math.max(0, slides.map(dayOf).indexOf(today)); };
  /* today's deal, there at once */
  function start() { at = -1; show(placeOfToday(), 1); }
  calendar();
  start();
  el.classList.add('is-on');

  /* ---------------- the days go by. They wait while the pointer is in here, while the section is off the screen or covered,
     and start a day's time afresh afterwards. A touch, a click, the keyboard coming in or the pause button stops them, and
     then only the button starts them again. They never start when no motion is wanted ---------------- */
  var every = parseInt(el.getAttribute('data-every'), 10) || 7000;
  el.style.setProperty('--every', every + 'ms');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var still = function () { return calm.matches || root.hasAttribute('data-a11y-motion'); };
  var stopped = false;
  var over = false;
  var away = 'IntersectionObserver' in window;
  var timer = 0;
  var hushed = 0;
  function sync(afresh) {
    var run = !(stopped || still() || over || away || doc.hidden || root.classList.contains('gate-open'));
    if (run !== !!timer || afresh) {
      clearTimeout(timer);
      timer = 0;
      el.classList.remove('is-moving');
      if (run) {
        void el.offsetWidth; /* the line on the day's button starts from its beginning */
        el.classList.add('is-moving');
        timer = setTimeout(function () {
          if (!doc.querySelector('dialog[open]') && !root.classList.contains('nav-open')) { show(due ? placeOfToday() : at + 1, 1); due = false; }
          sync(true);
        }, every);
      }
    }
    pause.hidden = still();
    pause.setAttribute('aria-label', stopped ? 'Play' : 'Pause');
    pause.classList.toggle('is-off', stopped);
    stage.setAttribute('aria-live', run || hushed ? 'off' : 'polite'); /* read out only what the visitor asked for */
  }
  var stop = function () { stopped = true; sync(); };
  var takeOver = function (e) { if (!e.target.closest('[data-dd-pause]')) stop(); };
  el.addEventListener('pointerdown', takeOver);
  el.addEventListener('click', takeOver);
  el.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) stop(); }); /* not the focus a click leaves */
  pause.addEventListener('click', function () {
    stopped = !stopped;
    if (!stopped) { over = false; picked = false; } /* play means now, with the pointer still on the button ... */
    sync(true);
  });
  pause.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { over = true; sync(); } }); /* ... but not under it elsewhere in here */
  el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { over = true; sync(); } });
  el.addEventListener('pointerleave', function () { over = false; turn(); sync(); });
  doc.addEventListener('hg-age-ok', function () { sync(); });
  doc.addEventListener('hg-motion', function () { sync(); });
  if (calm.addEventListener) calm.addEventListener('change', function () { sync(); });
  if (away) {
    new IntersectionObserver(function (entries) {
      away = entries[entries.length - 1].intersectionRatio < 0.3;
      sync();
    }, { threshold: [0, 0.3] }).observe(stage);
  }

  /* ---------------- the visitor's ways to a day: its button, the arrow keys, previous and next, a swipe ---------------- */
  var picked = false;
  var pick = function (i, dir) { picked = true; due = false; show(i, dir); };
  var go = function (i) { pick(i, i < at ? -1 : 1); };
  tabs.forEach(function (t, k) { t.addEventListener('click', function () { go(k); }); });
  $('[role="tablist"]').addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return; /* the browser's own: back, forward ... */
    var to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
    tabs[at].focus();
    stop();
  });
  $('[data-dd-prev]').addEventListener('click', function () { pick(at - 1, -1); });
  $('[data-dd-next]').addEventListener('click', function () { pick(at + 1, 1); });
  /* who has zoomed in moves the view with a finger, not the day */
  var lens = window.visualViewport;
  var zoomed = function () { return !!lens && lens.scale > 1.01; };
  var fit = function () { el.classList.toggle('is-zoomed', zoomed()); };
  if (lens) { lens.addEventListener('resize', fit); fit(); }
  var from = null;
  stage.addEventListener('pointerdown', function (e) { from = e.pointerType === 'mouse' || !e.isPrimary || zoomed() ? null : { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointercancel', function () { from = null; });
  stage.addEventListener('pointerup', function (e) {
    if (!from) return;
    var x = e.clientX - from.x, y = e.clientY - from.y;
    from = null;
    if (Math.abs(x) > 40 && Math.abs(x) > 1.5 * Math.abs(y)) pick(at + (x < 0 ? 1 : -1), x < 0 ? 1 : -1);
  });

  /* ---------------- a new day begins while the page is open ("hg-day" from deals.js). Every word is right at once. The new
     day's deal comes without disturbing anyone: at once when the visitor comes back to the tab or nobody is at the section,
     with the next change while the days go by, else when the pointer or the keyboard has left. A day the visitor picked
     stays, unless that was today. Nothing of it is read out ---------------- */
  var due = false;
  var asleep = doc.hidden;
  function turn() {
    if (!due || timer || (!asleep && (over || el.querySelector(':focus-visible')))) return;
    due = false;
    hush();
    start();
    sync(true);
  }
  function hush() {
    clearTimeout(hushed);
    hushed = setTimeout(function () { hushed = 0; sync(); }, 1500);
    stage.setAttribute('aria-live', 'off');
  }
  doc.addEventListener('hg-day', function () {
    due = !picked || dayOf(slides[at]) === today;
    hush();
    calendar();
    speak();
    turn();
  });
  el.addEventListener('focusout', function () { setTimeout(turn, 0); });
  doc.addEventListener('visibilitychange', function () { asleep = doc.hidden; sync(); });
  sync();
})();
