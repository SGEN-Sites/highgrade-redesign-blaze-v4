/* calendar.js - the month calendar on the events page. The page holds its events as JSON, each one a rule (the nth
   weekday of every month) that dates.js, loaded before this, turns into dates. Drawn here: the month as a table, Monday
   first, with the days of its neighbours that fill the first and the last week; and beside it the next events in words.
   Whatever is marked in the month is in that list too, so a day you press lights up its place there. Without this
   script the page says the same events as sentences. */
(function () {
  'use strict';
  var doc = document;
  var D = window.hgDates;
  var root = doc.querySelector('[data-calendar]');
  if (!root || !D) return;
  var AHEAD = 5;   /* months you can look ahead */
  var LEAST = 6;   /* events in the list, more when the month shown has more */
  var $ = function (sel) { return root.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); };
  var events = JSON.parse($('[data-cal-events]').textContent);
  var table = $('table'), days = $('[data-cal-days]'), list = $('[data-cal-list]'), said = $('[data-cal-said]');
  var today = D.today();
  var at = 0;      /* the month shown: 0 is this one */
  var shown = [];  /* what the list holds: { day, e } */

  var num = function (a) { return a.y * 10000 + a.m * 100 + a.d; };
  var iso = function (a) { return a.y + '-' + ('0' + a.m).slice(-2) + '-' + ('0' + a.d).slice(-2); };
  var el = function (tag, cls, text) { var x = doc.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; };
  var quiet = function (x) { x.setAttribute('aria-hidden', 'true'); return x; };
  var monthName = function (a, year) { return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: year ? 'numeric' : undefined }).format(new Date(Date.UTC(a.y, a.m - 1, 1))); };
  /* a long word may break in its middle, with a hyphen, where a day is too narrow for it (browsers hyphenate no names) */
  var soft = function (s) { return s.replace(/[A-Za-z]{11,}/g, function (w) { var i = Math.ceil(w.length / 2); return w.slice(0, i) + '\u00ad' + w.slice(i); }); };
  var timeOf = function (a, cls, text) { var x = el('time', cls, text); x.setAttribute('datetime', iso(a)); return x; };
  /* new words only where they differ: a heading that is read out when it changes stays quiet when it has not */
  var say = function (x, words) { if (x.textContent !== words) x.textContent = words; };

  /* the events from day a on, in order: all of them up to day z, and at least n */
  function coming(a, z, n) {
    var out = [];
    for (var i = 0; i < 24; i++) {
      var m = D.make(a.y, a.m + i, 1), here = [];
      if (num(m) > num(z) && out.length >= n) break;
      events.forEach(function (e) { D.daysOf(e.rule, m.y, m.m).forEach(function (d) { here.push({ day: d, e: e }); }); });
      here.sort(function (p, q) { return p.day.d - q.day.d; });
      here.forEach(function (x) { if (num(x.day) >= num(a) && (num(x.day) <= num(z) || out.length < n)) out.push(x); });
    }
    return out;
  }

  /* one day: its number; with an event a tile that says it, a button when it is still to come. For screen readers a day of
     a neighbouring month says its month too, and an event gone by that it is past */
  function cell(a, month, marks) {
    var now = D.same(a, today), past = num(a) < num(today), other = a.m !== month.m;
    var td = el('td', 'p-cal__day' + (other ? ' p-cal__day--other' : '') + (past ? ' p-cal__day--past' : ''));
    var box = td, time = timeOf(a, 'p-cal__n', String(a.d));
    if (other) time.insertBefore(el('span', 'sr-only', monthName(a) + ' '), time.firstChild);
    if (marks || now) {
      box = el(marks && !past ? 'button' : 'div', 'p-cal__tile' + (marks ? ' p-cal__tile--' + marks[0].kind : '') + (marks && marks.length > 1 ? ' p-cal__tile--more' : '') + (now ? ' p-cal__tile--today' : ''));
      td.appendChild(box);
    }
    /* on an event day that is today, the number and "Today" share the first line of the tile */
    var head = marks && now ? box.appendChild(el('span', 'p-cal__head')) : box;
    head.appendChild(time);
    if (now) { td.setAttribute('aria-current', 'date'); head.appendChild(el('span', 'p-cal__today', 'Today')); }
    (marks || []).forEach(function (e) {
      var w = el('span', 'p-cal__ev p-cal__ev--' + e.kind);
      if (e.mark[0]) { w.appendChild(el('span', 'p-cal__ev-a', e.mark[0])); w.appendChild(doc.createTextNode(' ')); }
      w.appendChild(el('span', 'p-cal__ev-b', soft(e.mark[1])));
      box.appendChild(w);
    });
    if (marks && past) box.appendChild(el('span', 'sr-only', ', past'));
    if (box.tagName === 'BUTTON') {
      box.type = 'button';
      box.setAttribute('data-day', iso(a));
      box.setAttribute('aria-pressed', 'false');
      box.setAttribute('aria-label', D.label(a) + (now ? ', today: ' : ': ') + marks.map(function (e) { return [e.title, e.kind === 'sale' ? e.line : '', e.time].filter(Boolean).join(', '); }).join('; '));
    }
    return td;
  }

  /* one event of the list: its date as a tile, its title, its time if it has one, its line */
  function row(x) {
    var s = D.label(x.day, true).split(/[ ,]+/);   /* "Sat, Dec 19" */
    var li = el('li', 'p-next__row p-next__row--' + x.e.kind), date = timeOf(x.day, 'p-next__date'), text = el('div', 'p-next__text'), time = el('p', 'p-next__time');
    li.setAttribute('data-day', iso(x.day));
    date.appendChild(el('span', 'sr-only', D.label(x.day)));
    [['p-next__wd', s[0]], ['p-next__n', s[2]], ['p-next__m', s[1]]].forEach(function (p) { date.appendChild(quiet(el('span', p[0], p[1]))); });
    if (D.same(x.day, today)) time.appendChild(el('span', 'p-next__now', 'Today'));
    if (x.e.time) time.appendChild(doc.createTextNode(x.e.time));
    text.appendChild(el('h4', 'p-next__title', x.e.title));
    if (time.firstChild) text.appendChild(time);
    text.appendChild(el('p', 'p-next__line', x.e.line));
    li.appendChild(date);
    li.appendChild(text);
    return li;
  }

  function draw() {
    var month = D.make(today.y, today.m + at, 1);
    var before = (month.weekday + 6) % 7;          /* days of the month before in the first week */
    var weeks = Math.ceil((before + D.monthLength(month.y, month.m)) / 7);
    var from = D.addDays(month, -before), to = D.addDays(from, weeks * 7 - 1), marks = {};
    coming(from, to, 0).forEach(function (x) { var k = num(x.day); (marks[k] = marks[k] || []).push(x.e); });
    shown = coming(num(from) > num(today) ? from : today, to, LEAST);

    days.textContent = '';
    for (var w = 0; w < weeks; w++) {
      var tr = el('tr');
      for (var i = 0; i < 7; i++) { var a = D.addDays(from, w * 7 + i); tr.appendChild(cell(a, month, marks[num(a)])); }
      days.appendChild(tr);
    }
    table.setAttribute('data-weeks', String(weeks));
    list.textContent = '';
    shown.forEach(function (x) { list.appendChild(row(x)); });
    said.textContent = '';
    say($('[data-cal-month]'), monthName(month, true));
    /* an event in the first week may still belong to the month before */
    say($('[data-cal-from]'), at ? 'From ' + monthName(shown.length && num(shown[0].day) < num(month) ? shown[0].day : month) + ' on' : 'Next events');
    /* at either end a button stays where it is and says it is off: a disabled one would drop the keyboard's focus */
    $$('[data-cal-go]').forEach(function (b) {
      var next = at + Number(b.getAttribute('data-cal-go'));
      b.setAttribute('aria-disabled', String(next < 0 || next > AHEAD));
    });
  }

  /* light up the events of a day, and its button ('' lets go) */
  function light(day) {
    $$('[data-cal-days] button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-day') === day)); });
    return $$('[data-cal-list] > li').filter(function (r) {
      var on = r.getAttribute('data-day') === day;
      r.classList.toggle('is-on', on);
      return on;
    });
  }
  /* a day is pressed: its events light up, are read out, and come into view */
  function press(day) {
    var lit = light(day);
    said.textContent = shown.filter(function (x) { return iso(x.day) === day; }).map(function (x, i) { return (i ? '' : D.label(x.day) + ': ') + x.e.title + (x.e.time ? ', ' + x.e.time : '') + '. ' + x.e.line.replace(/\.$/, '') + '.'; }).join(' ');
    if (!lit.length) return;
    (lit[0].getBoundingClientRect().top < 0 ? lit[0] : lit[lit.length - 1]).scrollIntoView({ block: 'nearest', behavior: doc.documentElement.hasAttribute('data-a11y-motion') ? 'instant' : 'auto' });
  }

  $$('[data-cal-go]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.getAttribute('aria-disabled') === 'true') return;
      at += Number(b.getAttribute('data-cal-go'));
      draw();
    });
  });
  days.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) press(b.getAttribute('aria-pressed') === 'true' ? '' : b.getAttribute('data-day'));
  });

  /* a tab left open past midnight in Los Angeles: the new day is there when the visitor comes back, and within a minute
     while the page stays on show (one timer set for midnight would sleep when the computer does). The month on show, the
     lit day and the keyboard's place stay. deals.js has a clock like this, but it ships only with the deals */
  function newDay() {
    var now = D.today();
    if (doc.hidden || D.same(now, today)) return;
    var on = $('[data-cal-days] [aria-pressed="true"]');
    var lit = on ? on.getAttribute('data-day') : '';
    var held = days.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-day') : '';
    at = Math.max(0, at + (today.y - now.y) * 12 + today.m - now.m);
    today = now;
    draw();
    if (lit) light(lit);
    if (held) ($('[data-cal-days] button[data-day="' + held + '"]') || $('[data-cal-go="1"]')).focus({ preventScroll: true });
  }
  doc.addEventListener('visibilitychange', newDay);
  window.addEventListener('pageshow', newDay);
  window.setInterval(newDay, 60000);

  draw();
  var words = doc.querySelector('[data-cal-words]');
  if (words) words.hidden = true;
  root.classList.add('is-drawn');
})();
