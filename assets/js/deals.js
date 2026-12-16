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

  /* ---------------- the whole week: its order, today and the dates were set before the first paint (hgWeek in <head>);
     here the date of the next store-wide sale ---------------- */
  var lists = $$('[data-week-days]');
  var holder = $('[data-rule]');
  var rule = holder ? JSON.parse(holder.getAttribute('data-rule')) : [];
  var today = D.today();
  /* on a sale day the red card says it all: the line below the week names the one after it */
  function paintSale() {
    var next = D.next(rule, today), later = D.same(next, today);
    if (later) next = D.next(rule, D.addDays(today, 1));
    $$('[data-sale-k]').forEach(function (el) {
      var title = el.getAttribute('data-sale-k');
      el.textContent = (later ? 'Next ' + title.charAt(0).toLowerCase() + title.slice(1) : title) + ':';
    });
    $$('[data-next-sale]').forEach(function (el) {
      if (next) el.textContent = D.label(next);
      el.setAttribute('data-set', '');
    });
  }
  /* on a new day the week moves on by one: whoever stands in it with the keyboard stays with that card, or with today's */
  var moving = false;
  function paintWeek() {
    var had = doc.activeElement;
    moving = true;
    lists.forEach(function (list) {
      var held = list.contains(had), lead = held && had.closest('.is-today');
      window.hgWeek(list);
      if (held) (lead ? list.querySelector('.is-today ' + (had.matches('.dw__shop') ? '.dw__shop' : '.dw__remind')) : had).focus({ preventScroll: true });
    });
    moving = false;
    paintSale();
  }
  paintSale();
  /* the row of the next six days is swiped where they do not fit: the keyboard brings a whole card into view */
  lists.forEach(function (list) {
    list.addEventListener('focusin', function (e) {
      var card = e.target.closest('.dw__rest > [data-day]');
      if (card && !moving && e.target.matches(':focus-visible')) card.scrollIntoView({ block: 'nearest', inline: 'start' });
    });
  });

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
    root.setAttribute('data-today', [today.y, today.m, today.d].join('-'));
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
