/* dates.js - the store's calendar, shared by deals.js and calendar.js (loaded before both). "Today" is the day in Los
   Angeles, wherever the visitor is. ?today=YYYY-MM-DD in the address shows the site as it looks on that day, so a sale
   day can be previewed. A date is { y, m, d, weekday } with m 1-12 and weekday 0 Sunday ... 6 Saturday; a rule is a
   list of { nth, weekday }: the nth such weekday of every month. */
(function () {
  'use strict';
  var ZONE = 'America/Los_Angeles';
  var make = function (y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), weekday: t.getUTCDay() }; };
  var num = function (a) { return a.y * 10000 + a.m * 100 + a.d; };
  function today() {
    var q = /[?&]today=(\d{4})-(\d{2})-(\d{2})(?:&|$)/.exec(window.location.search);
    if (q) return make(+q[1], +q[2], +q[3]);
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: ZONE, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return make(+p.year, +p.month, +p.day);
  }
  var addDays = function (a, n) { return make(a.y, a.m, a.d + n); };
  var monthLength = function (y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  /* the days of month m that a rule names, in order */
  function daysOf(rule, y, m) {
    var first = make(y, m, 1).weekday, last = monthLength(y, m), out = [];
    (rule || []).forEach(function (r) { var d = 1 + ((r.weekday - first + 7) % 7) + (r.nth - 1) * 7; if (d <= last) out.push(d); });
    return out.sort(function (a, b) { return a - b; }).map(function (d) { return make(y, m, d); });
  }
  /* the first day a rule names on or after `from` */
  function next(rule, from) {
    for (var i = 0; i < 13; i++) {
      var t = make(from.y, from.m + i, 1), hit = daysOf(rule, t.y, t.m).filter(function (a) { return num(a) >= num(from); })[0];
      if (hit) return hit;
    }
    return null;
  }
  /* "Saturday, January 2"; short: "Sat, Jan 2" */
  function label(a, short) {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: short ? 'short' : 'long', month: short ? 'short' : 'long', day: 'numeric' }).format(new Date(Date.UTC(a.y, a.m - 1, a.d)));
  }
  window.hgDates = { today: today, make: make, addDays: addDays, monthLength: monthLength, daysOf: daysOf, next: next, label: label, same: function (a, b) { return !!a && !!b && num(a) === num(b); } };
})();
