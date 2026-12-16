// feat-deals.mjs - the week's deals (src/content/weekly-deals.json, sample data): the band above the home hero, which
// holds both views (one day at a time from feat-deals-days.mjs, the whole week from here), the whole week on /deals/,
// today's deal in a strip on every other page, and two slides for the menu's banner. deals.js marks today (Los Angeles)
// and the next store-wide sale; without it the page shows Monday to Sunday.
// What the parts build on: <html data-dow="0-6"> (the weekday in Los Angeles), data-storewide (today is a store-wide sale
// day), data-sale-dow="6" (the weekdays whose next date is one, with spaces between them) and, on the home page,
// data-deals-view="days|week". prePaint sets them in <head>. After midnight in Los Angeles deals.js moves them on to the new
// day and fires "hg-day" on document.
import { icon } from './shell.mjs';
import { SHOP, DEALS, plural } from './menu.mjs';
import { esc, escA, gimg, linkAttrs } from './util.mjs';
import { on } from './features.mjs';
import { daysView } from './feat-deals-days.mjs';

const VIEW_KEY = 'highgrade-blaze-v4-deals-view';
const rule = (ctx) => ctx.weekly.storewide.rule;
const ruleAttr = (ctx) => `data-rule="${escA(JSON.stringify(rule(ctx)))}"`;
const off = (d) => `${d.percent}% off`;
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// "50% off the entire store" without its number: the number is set apart wherever the sale is named
const wholeStore = ({ storewide: s }) => (s.line.startsWith(off(s) + ' ') ? s.line.slice(off(s).length + 1) : s.line);

// ---------- before the first paint ----------
// The day, as dates.js reads it (?today=YYYY-MM-DD in the address shows any day), and which of the next seven dates are
// store-wide sale days. On the home page also the view: the address, then this visit's choice, then the setting. Once the
// preview control is out (features.json) the setting alone decides
export function prePaint(ctx, path) {
  if (!on(ctx, 'deals') && !on(ctx, 'dealStrip')) return '';
  const day = `(function(d){try{
var q=/[?&]today=(\\d{4})-(\\d{2})-(\\d{2})(?:&|$)/.exec(location.search),p=q?[q[1],q[2],q[3]]:[],rule=${JSON.stringify(rule(ctx).map((r) => [r.nth, r.weekday]))},sale=[],i,t,w;
if(!q)new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(new Date()).forEach(function(x){var k=['year','month','day'].indexOf(x.type);if(k>-1)p[k]=x.value});
for(i=6;i>=0;i--){t=new Date(Date.UTC(+p[0],p[1]-1,+p[2]+i));w=t.getUTCDay();if(rule.some(function(r){return r[1]===w&&r[0]===Math.ceil(t.getUTCDate()/7)}))sale.unshift(w)}
d.setAttribute('data-dow',w);
if(sale[0]===w)d.setAttribute('data-storewide','');
if(sale.length)d.setAttribute('data-sale-dow',sale.join(' '));
}catch(e){}})(document.documentElement);`;
  if (path !== '/' || !on(ctx, 'deals')) return day;
  const { view, switcher } = ctx.features.deals;
  const set = view === 'week' ? 'week' : 'days';
  if (!switcher) return `${day}\ndocument.documentElement.setAttribute('data-deals-view','${set}');`;
  return `${day}
(function(d){var q=/[?&]deals=(days|week)(?:&|$)/.exec(location.search),v=q&&q[1];
try{if(v)sessionStorage.setItem('${VIEW_KEY}',v);else v=sessionStorage.getItem('${VIEW_KEY}')}catch(e){}
d.setAttribute('data-deals-view',v==='days'||v==='week'?v:'${set}')})(document.documentElement);`;
}

// ---------- the whole week ----------
// Every day is written out with its own deal; a weekday that can be a store-wide sale day (storewide.rule) carries the sale
// as well. Which day is today and which shows its sale is CSS, from the attributes of <html>
const BELL = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5"/><path d="M10 19.5a2.2 2.2 0 0 0 4 0"/></svg>';
const CALENDAR = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 2.8v3.7M16 2.8v3.7"/></svg>';
const percent = (n) => `<p class="dw__pct"><span>${n}%</span> <span>OFF</span></p>`;
function dayHtml(ctx, d) {
  const s = ctx.weekly.storewide;
  const canBeSale = rule(ctx).some((r) => r.weekday === d.weekday);
  return `<li class="dw__day" data-day="${d.weekday}">
<h3 class="dw__name">${esc(d.day)}</h3>
<p class="dw__tag"><span class="dw__today">Today</span>${canBeSale ? `<span class="dw__saletag">${esc(s.title)}</span>` : ''}</p>
<div class="dw__deal">${percent(d.percent)}<ul class="dw__brands" role="list">${d.brands.map((b) => `<li>${esc(b)}</li>`).join(' ')}</ul></div>
${canBeSale ? `<div class="dw__sale">${percent(s.percent)}<p class="dw__store">${esc(upper(wholeStore(ctx.weekly)))}</p></div>\n` : ''}${on(ctx, 'leadMagnets') ? `<button class="dw__remind" type="button" data-open="m-remind" data-remind-day="${d.weekday}">${BELL}<span>Remind me<span class="sr-only"> of ${esc(d.day)}'s deal</span></span></button>\n` : ''}</li>`;
}
function weekView(ctx, { home = false } = {}) {
  const { storewide: s, days } = ctx.weekly;
  return `<div class="dw" data-week ${ruleAttr(ctx)}>
<h2 class="display dw__h">This week's <span class="accent">deals</span></h2>
<ol class="dw__days" role="list" data-week-days>
${days.map((d) => dayHtml(ctx, d)).join('\n')}
</ol>
<div class="dw__foot">
<p class="dw__next">${CALENDAR}<span><strong>${esc(s.title)}:</strong> <span class="dk">${esc(off(s))}</span> ${esc(wholeStore(ctx.weekly))}, <strong data-next-sale>${esc(lower(s.when))}</strong></span></p>
<p class="btn-row dw__go"><a class="btn btn--sun"${linkAttrs(SHOP)}>Shop today's deals${icon('arrow')}</a>${home ? `<a class="btn btn--ghost"${linkAttrs(DEALS)}>All deals</a>` : ''}</p>
</div>
</div>`;
}
const note = (ctx) => (ctx.weekly.note ? `<p class="s-note">${esc(ctx.weekly.note)}</p>` : ''); // emptied when the real deals are in
export const weekBand = (ctx) => `<section class="s-week band band--beam" id="this-week" aria-label="The whole week's deals">
<div class="wrap wrap--wide">${weekView(ctx)}${note(ctx)}</div>
</section>`;

// ---------- the home page: both views, and while the client picks one, the control that shows both ----------
const switchHtml = (ctx) => (ctx.features.deals.switcher ? `<div class="wrap wrap--wide dv-bar"><div class="dv" role="group" aria-labelledby="dv-k" data-deals-switch data-key="${escA(VIEW_KEY)}">
<span class="dv__k" id="dv-k">Two versions: pick one</span>
<button class="dv__b" type="button" aria-pressed="false" data-deals-to="days">Day by day</button>
<button class="dv__b" type="button" aria-pressed="false" data-deals-to="week">Whole week</button>
</div></div>
` : '');
export const homeDeals = (ctx) => `<section class="h-week band band--beam" id="deals" aria-label="This week's deals" data-deals ${ruleAttr(ctx)}>
${switchHtml(ctx)}<div class="wrap wrap--wide" data-deals-view="days">${daysView(ctx)}</div>
<div class="wrap wrap--wide" data-deals-view="week">${weekView(ctx, { home: true })}</div>
<div class="wrap wrap--wide">${note(ctx)}</div>
</section>`;

// ---------- the strip: today's deal in one line under the header, the whole line one link ----------
// All seven days are in it and CSS shows today's, so the line is right from the first paint. White in the black-and-white
// look: it borrows the white tokens (.band--paper in paper.css) without being a section
// While the week is a sample, a number never stands without saying so: the long line names "Sample" brands, the short one
// and the sale's have a tag
const few = (xs) => (xs.length > 2 ? `${xs[0]}, ${xs[1]} and ${xs.length - 2} more` : xs.join(' and '));
export function strip(ctx) {
  const { days, storewide: s, range, sample } = ctx.weekly;
  const pill = (t) => `<span class="dk">${esc(t)}</span>`;
  const line = (d) => `<span class="deal-strip__t deal-strip__day" data-day="${d.weekday}"><b><span class="deal-strip__l">${esc(d.day)}</span><span class="deal-strip__s">${esc(d.short)}</span>:</b> ${pill(off(d))} <span class="deal-strip__l deal-strip__names">${esc(few(d.brands))}</span><span class="deal-strip__s">${plural(d.brands.length, 'brand')}</span></span>`;
  return `<div class="deal-strip${sample ? ' deal-strip--sample' : ''}${ctx.site.theme === 'bw' ? ' band--paper' : ''}" data-deal-strip role="region" aria-label="Today's deal" ${ruleAttr(ctx)}>
<a class="deal-strip__a"${linkAttrs(on(ctx, 'deals') ? DEALS + '#this-week' : DEALS)}>${days.map(line).join('')}<span class="deal-strip__t deal-strip__sale"><b>Today:</b> ${pill(off(s))} ${esc(wholeStore(ctx.weekly))}</span><span class="deal-strip__t deal-strip__any">A new deal every day, ${esc(range)}</span>${sample ? ' <span class="deal-strip__tag">Sample</span>' : ''}${icon('arrow')}</a>
</div>`;
}

// ---------- the menu's banner: two slides in the shape of slides() in shop.mjs, coloured in feat-deals.css ----------
// banner() in menu.mjs prints plain words only, so the sale's "Sample" tag is a class here and a word in the stylesheet
export function bannerSlides(ctx) {
  const { range, storewide: s, sample } = ctx.weekly;
  const week = DEALS + '#this-week', dates = on(ctx, 'events');
  const art = (id, eager) => gimg(id, { alt: '', cls: 'm-slide__img', sizes: '(max-width: 760px) 300px, 600px', eager });
  const often = { 1: 'once', 2: 'twice' }[rule(ctx).length] || rule(ctx).length + ' times';
  return [
    { cls: 'week', href: week, big: range.toUpperCase(), what: 'A new deal every day', cta: 'See the deals', art: art('g-concentrate', true) },
    { cls: sample ? 'sample m-slide--storewide' : 'storewide', href: dates ? '/events/' : week, big: off(s).toUpperCase(), what: `${upper(wholeStore(ctx.weekly))}, ${often} a month`, cta: dates ? 'See the dates' : 'See the week', art: art('g-jars', false) },
  ];
}
