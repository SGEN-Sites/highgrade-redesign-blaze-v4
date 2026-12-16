// feat-events.mjs - the month calendar on /events/ (vendor days from src/content/events.json, store-wide sale days from
// weekly-deals.json; sample data) and the partner doctor's place on the medical card page.
// An event is a rule, the nth weekday of every month. The page says the rules in words; calendar.js reads the same events
// from the JSON in the page and draws the month and the list of the next ones. Until then the calendar is there unseen, as
// tall as it will be, so nothing below it jumps; without scripts only the words are there.
import { icon } from './shell.mjs';
import { esc } from './util.mjs';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const NTH = ['first', 'second', 'third', 'fourth', 'fifth'];
const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// [{ nth: 1, weekday: 6 }, { nth: 3, weekday: 6 }] -> "First and third Saturday of the month". A rule no calendar can follow
// stops the build
function ruleWords(rule, title) {
  if (!Array.isArray(rule) || !rule.length || rule.some((r) => !NTH[r.nth - 1] || !DAYS[r.weekday])) {
    throw new Error(`events: "${title}" needs a rule like [{ "nth": 2, "weekday": 5 }] (nth 1 to 5; weekday 0 Sunday to 6 Saturday)`);
  }
  const days = [...new Set(rule.map((r) => r.weekday))];
  const s = and(days.map((w) => `${and(rule.filter((r) => r.weekday === w).map((r) => NTH[r.nth - 1]))} ${DAYS[w]}`));
  return `${s[0].toUpperCase()}${s.slice(1)} of the month`;
}

const need = (o, keys, what) => { for (const k of keys) if (!o[k]) throw new Error(`events: ${what} has no "${k}"`); };

// the sale first: on a date with two events it leads. mark: the two lines on a day of the month; "Vendor day: Sample Farms"
// splits into both, any other title stands alone. A sale day has a time only when the data gives one
function eventsOf(ctx) {
  const sale = ctx.weekly.storewide;
  if (sale) need(sale, ['title', 'percent', 'line'], 'the store-wide sale in weekly-deals.json');
  const vendorMark = (title) => { const i = title.indexOf(': '); return i > 0 ? [title.slice(0, i), title.slice(i + 2)] : ['', title]; };
  return [
    ...(sale ? [{ kind: 'sale', title: sale.title, time: sale.time || '', line: sale.line, mark: [`${sale.percent}% off`, 'Entire store'], rule: sale.rule }] : []),
    ...(ctx.eventsData.vendorDays || []).map((v) => {
      need(v, ['title', 'time', 'line'], `the vendor day "${v.id || v.title}" in events.json`);
      return { kind: 'vendor', title: v.title, time: v.time, line: v.line, mark: vendorMark(v.title), rule: v.rule };
    }),
  ];
}

const timeLine = (e) => (e.time ? `<p class="p-next__time">${esc(e.time)}</p>` : '');
const inWords = (e) => `<li class="p-words__row"><p class="p-words__when">${esc(ruleWords(e.rule, e.title))}</p><div><h3 class="p-next__title">${esc(e.title)}</h3>${timeLine(e)}<p class="p-next__line">${esc(e.line)}</p></div></li>`;
// the list before it is drawn: a month's events in their order, as often as it takes to fill six rows
function places(events) {
  const month = events.flatMap((e) => e.rule.map((r) => [r.nth, e])).sort((a, b) => a[0] - b[0]);
  return Array.from({ length: 6 }, (_, i) => month[i % month.length][1]).map((e) => `<li class="p-next__row"><span class="p-next__date"></span><div><h4 class="p-next__title">${esc(e.title)}</h4>${timeLine(e)}<p class="p-next__line">${esc(e.line)}</p></div></li>`).join('');
}
const go = (by, label, ico) => `<button class="p-cal__btn" type="button" data-cal-go="${by}">${icon(ico)}<span class="sr-only">${label}</span></button>`;
const weekday = (w) => `<th scope="col"><span aria-hidden="true">${DAYS[w].slice(0, 3)}</span><span class="sr-only">${DAYS[w]}</span></th>`;

function month(events) {
  const sale = events.find((e) => e.kind === 'sale'), vendors = events.some((e) => e.kind === 'vendor');
  const key = [...(sale ? [['sale', esc(sale.title)]] : []), ...(vendors ? [['vendor', 'Vendor day']] : []), ['today', 'Today']];
  return `<div class="p-events">
<ul class="p-words" role="list" data-cal-words>${events.map(inWords).join('\n')}</ul>
<div class="p-cal" data-calendar>
<div class="p-cal__card glass glass--strong glass--lit" data-reveal>
<div class="p-cal__top"><h3 class="p-cal__month" id="cal-month" aria-live="polite" data-cal-month></h3><div class="p-cal__nav">${go(-1, 'Previous month', 'left')}${go(1, 'Next month', 'right')}</div></div>
<table class="p-cal__table" aria-labelledby="cal-month">
<thead><tr>${[1, 2, 3, 4, 5, 6, 0].map(weekday).join('')}</tr></thead>
<tbody data-cal-days></tbody>
</table>
<ul class="p-cal__key" role="list">${key.map(([kind, label]) => `<li class="p-cal__key-${kind}">${label}</li>`).join('')}</ul>
</div>
<div class="p-next" data-reveal style="--i:1">
<h3 class="p-next__h" data-cal-from>Next events</h3>
<ol class="p-next__list" role="list" data-cal-list>${places(events)}</ol>
</div>
<p class="sr-only" role="status" data-cal-said></p>
<script type="application/json" data-cal-events>${JSON.stringify(events).replace(/</g, '\\u003c')}</script>
</div>
</div>`;
}

export function calendarBand(ctx) {
  const events = eventsOf(ctx), { eventsData: data, weekly } = ctx;
  // both files can be a sample on their own: while one still is, the section says so, at its top and under the list
  const sample = data.sample || (weekly.sample && weekly.storewide);
  const note = data.note || (weekly.sample && weekly.storewide ? weekly.note : '');
  return `<section class="band band--lit p-band p-band--calendar" aria-labelledby="events-list">
<div class="band__clip" aria-hidden="true"><span class="p-pool p-pool--left"></span><span class="grain"></span></div>
<div class="wrap">
<header class="p-head" data-reveal><p class="kicker">Calendar</p>${sample ? '<span class="p-tag">Sample events</span>' : ''}<h2 class="display p-head__title" id="events-list">Upcoming <span class="accent">events</span></h2></header>
${events.length ? month(events) : '<p class="p-empty__line">No events are posted yet.</p>'}
${note ? `<p class="p-cal__note">${icon('info')}<span>${esc(note)}</span></p>` : ''}
</div>
</section>`;
}

const STETHOSCOPE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 3H4v6a5 5 0 0 0 10 0V3h-2"/><path d="M9 14v2a5 5 0 0 0 10 0v-2.5"/><circle cx="19" cy="11" r="2.5"/></svg>';
export const doctorSpot = (ctx) => `<div class="p-doctor glass glass--strong glass--sun" data-reveal>
<span class="p-doctor__ico">${STETHOSCOPE}</span>
<div class="p-doctor__body">
<p class="p-tag">To be announced</p>
<h3 class="p-doctor__title">Our partner <span class="accent">doctor</span></h3>
<p class="p-doctor__line">The recommendation comes from a licensed physician, not the store. ${esc(ctx.site.name).replace(/ /g, '&nbsp;')} will name the doctor it recommends here.</p>
<p class="p-doctor__line">Customers may get a discount. Details to come.</p>
</div>
</div>`;
