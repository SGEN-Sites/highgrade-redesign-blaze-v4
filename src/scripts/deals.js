/* deals.js - the week's deals (feat-deals.mjs), loaded after dates.js. The weekday, a sale day and the chosen view are
   attributes of <html> that a line in <head> has set before the first paint, and CSS shows the rest; this file adds what
   needs a click, a date in words or the order of the days. Every page with the strip loads it.
   No string literal in this file starts with a slash: every URL is read from the page. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  var $ = function (sel, el) { return (el || doc).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); };
  var day = function (el) { return +el.getAttribute('data-day'); };

  /* ---------------- the preview control: day by day or the whole week. The choice goes into the address, so the link
     can be shared, and stays for this visit. ---------------- */
  var control = $('[data-deals-switch]');
  if (control) {
    var buttons = $$('[data-deals-to]', control);
    var show = function (view) {
      root.setAttribute('data-deals-view', view);
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-deals-to') === view ? 'true' : 'false'); });
    };
    show(root.getAttribute('data-deals-view') || 'week');
    control.addEventListener('click', function (e) {
      var b = e.target.closest('[data-deals-to]');
      if (!b) return;
      var view = b.getAttribute('data-deals-to');
      show(view);
      try { window.sessionStorage.setItem(control.getAttribute('data-key'), view); } catch (err) { /* storage blocked: the address still says it */ }
      var url = new URL(window.location.href);
      url.searchParams.set('deals', view);
      window.history.replaceState(window.history.state, '', url);
    });
  }

  var D = window.hgDates;
  if (!D) return;

  /* ---------------- the whole week: today for screen readers, the date of the next store-wide sale ---------------- */
  var lists = $$('[data-week-days]');
  var holder = $('[data-rule]');
  var rule = holder ? JSON.parse(holder.getAttribute('data-rule')) : [];
  var today = D.today();
  var narrow = window.matchMedia('(max-width: 1023.98px)');
  function paintWeek() {
    var next = D.next(rule, today);
    $$('[data-next-sale]').forEach(function (el) {
      if (next) el.textContent = D.same(next, today) ? 'today' : D.label(next);
      el.setAttribute('data-set', '');
    });
    lists.forEach(function (list) {
      /* side by side the week runs from Monday to Sunday; as rows it starts with today. CSS has put the rows in that
         order already: this is the same order for the keyboard and for screen readers */
      var first = narrow.matches ? today.weekday : 1;
      var at = function (el) { return (day(el) - first + 7) % 7; };
      var now = $$('.dw__day', list);
      var had = list.contains(doc.activeElement) ? doc.activeElement : null;
      if (now.some(function (el, i) { return at(el) !== i; })) {
        now.sort(function (a, b) { return at(a) - at(b); }).forEach(function (el) { list.appendChild(el); });
        if (had) had.focus({ preventScroll: true });
      }
      list.toggleAttribute('data-from-today', narrow.matches);
      now.forEach(function (el) { if (day(el) === today.weekday) el.setAttribute('aria-current', 'date'); else el.removeAttribute('aria-current'); });
    });
  }
  paintWeek();
  if (lists.length) { if (narrow.addEventListener) narrow.addEventListener('change', paintWeek); else narrow.addListener(paintWeek); }

  /* ---------------- midnight in Los Angeles: a page on show has the new day within a minute, a tab left open the moment
     the visitor comes back to it (one timer set for midnight would sleep when the computer does). Nothing runs while the
     tab is hidden. "hg-day" on document tells the others, once the attributes of <html> say it ---------------- */
  function newDay() {
    var now = D.today();
    if (D.same(now, today)) return;
    today = now;
    var isSale = function (a) { return D.daysOf(rule, a.y, a.m).some(function (x) { return D.same(x, a); }); };
    var sale = [0, 1, 2, 3, 4, 5, 6].map(function (n) { return D.addDays(today, n); }).filter(isSale).map(function (a) { return a.weekday; });
    root.setAttribute('data-dow', today.weekday);
    root.toggleAttribute('data-storewide', isSale(today));
    if (sale.length) root.setAttribute('data-sale-dow', sale.join(' ')); else root.removeAttribute('data-sale-dow');
    paintWeek();
    doc.dispatchEvent(new CustomEvent('hg-day', { detail: today }));
  }
  var minutes = 0;
  function watch() {
    window.clearInterval(minutes);
    if (doc.hidden) return;
    newDay();
    minutes = window.setInterval(newDay, 60000);
  }
  doc.addEventListener('visibilitychange', watch);
  window.addEventListener('pageshow', watch);
  watch();
})();
