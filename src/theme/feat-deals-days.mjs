// feat-deals-days.mjs - the week's deals one day at a time: the "days" view of the band above the home hero. Today is
// first, every day shows all of its brands, and the days move on by themselves until the visitor takes over.
// All seven days are in the page, one on top of the other. Which one is today, and which have a store-wide sale as their
// next date, are attributes of <html> (feat-deals.mjs) that the stylesheet reads, so the right day is there at the first
// paint; deals-days.js moves them. A weekday that can have a sale carries both: its own deal and the sale.
import { esc, escA, linkAttrs } from './util.mjs';
import { icon } from './shell.mjs';
import { on } from './features.mjs';

// The big line ("WED 50% OFF") runs from edge to edge at every width and needs no script for it: its size is the width of
// the page divided by its own width in em. NATS, the headline face, sets these letters side by side without kerning, so the
// widths add up: [width, the white before the ink]
const DIGIT = [[0.497, 0.042], [0.275, 0.021], [0.425, 0.036], [0.418, 0.028], [0.412, 0.027], [0.418, 0.036], [0.447, 0.043], [0.408, 0.033], [0.459, 0.041], [0.446, 0.037]];
const DAY = { Mon: [1.919, 0.07], Tue: [1.463, 0.023], Wed: [1.793, 0.008], Thu: [1.552, 0.023], Fri: [1.187, 0.07], Sat: [1.426, 0.029], Sun: [1.612, 0.029] };
const PERCENT_OFF = 2.213; // "% OFF" up to the edge of the last F
const GAP = 0.3;           // between the day and the percentage, where the two come closest
const round = (n) => Math.round(n * 1000) / 1000;
const dayOf = (d) => DAY[d.short] || [0.6 * d.short.length, 0.03];
const percentOf = (p) => { const g = [...String(p)].map((c) => DIGIT[Number(c)]); return [g.reduce((w, x) => w + x[0], 0) + PERCENT_OFF, g[0][1]]; };

// No word of a brand's name is wider than its tile: the stylesheet sizes the day's names by the widest word among them, in em
const LETTER = { A: 0.535, B: 0.509, C: 0.531, D: 0.564, E: 0.472, F: 0.436, G: 0.546, H: 0.561, I: 0.225, J: 0.398, K: 0.508, L: 0.408, M: 0.709, N: 0.603, O: 0.606, P: 0.494, Q: 0.606, R: 0.526, S: 0.455, T: 0.436, U: 0.555, V: 0.505, W: 0.757, X: 0.486, Y: 0.451, Z: 0.488, "'": 0.167, '.': 0.202, ',': 0.203, '-': 0.343 };
const wordOf = (brands) => Math.max(...brands.flatMap((b) => b.toUpperCase().split(/\s+|(?<=-)/)).map((w) => [...w].reduce((n, c) => n + (LETTER[c] || 0.61), 0)));

// tablets show the brands in rows of at most four, filled edge to edge: how many of twelve columns each one takes
function spans(n) {
  const rows = Math.ceil(n / 4), more = n % rows || rows;
  return Array.from({ length: rows }, (_, r) => (r < more ? Math.ceil(n / rows) : Math.floor(n / rows))).flatMap((k) => Array(k).fill(12 / k));
}

const PAUSE = '<svg class="ico dd__pause" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6v12M15 6v12"/></svg>';
const PLAY = '<svg class="ico dd__play" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 5.8v12.4L18.5 12Z"/></svg>';

export function daysView(ctx) {
  const { days, storewide: sale, sample } = ctx.weekly;
  const canBeSale = (d) => sale.rule.some((r) => r.weekday === d.weekday);
  const widest = Math.max(...days.map((d) => { const [w, l] = dayOf(d); return w - l + GAP + Math.max(...[d.percent, ...(canBeSale(d) ? [sale.percent] : [])].map((p) => percentOf(p)[0])); }));
  const big = (p, kind) => { const [w, l] = percentOf(p); return `<span class="dd__big dd__big--${kind}" style="--n:${round(w - l)};--l:${l}">${p}% off</span>`; };
  const brands = (d) => { const of = spans(d.brands.length); return `<ul class="dd__brands" role="list" aria-label="${escA(d.day)}'s brands" style="--count:${of.length};--least:${Math.min(...of)};--word:${round(wordOf(d.brands) * 1.01)}">${d.brands.map((b, i) => `<li class="dd__brand" style="--i:${i};--span:${of[i]}">${esc(b)}</li>`).join('')}</ul>`; };
  const slide = (d) => `<div class="dd__slide" role="tabpanel" id="dd-${d.weekday}" aria-labelledby="dd-t${d.weekday}" data-day="${d.weekday}">
<p class="kicker dd__k"><span class="dd__today">Today</span><span class="dd__when"><span class="dd__weekday">${esc(d.day)}<span class="dd__comma">, </span></span><span data-dd-date></span></span></p>
<h3 class="dd__line"><span class="dd__day" style="--l:${dayOf(d)[1]}"><span class="dd__day-s" aria-hidden="true">${esc(d.short)}</span><span class="dd__day-f">${esc(d.day)}</span></span> ${big(d.percent, 'deal')}${canBeSale(d) ? ' ' + big(sale.percent, 'sale') : ''}</h3>
${brands(d)}${canBeSale(d) ? `
<p class="dd__all"><span class="dd__all-k">${esc(sale.title)}${sample ? ' <span class="dd__sample">Sample</span>' : ''}</span> <span class="dd__all-t">The entire store</span></p>` : ''}
</div>`;
  const tab = (d) => `<button class="dd__tab" type="button" role="tab" id="dd-t${d.weekday}" aria-controls="dd-${d.weekday}" aria-selected="false" tabindex="-1" data-day="${d.weekday}" data-name="${escA(d.day)}" data-deal="${d.percent}% off"${canBeSale(d) ? ` data-sale="${sale.percent}% sale, the entire store"` : ''} aria-label="${escA(d.day)}, ${d.percent}% off"><span class="dd__d"><span class="dd__d-s">${esc(d.short)}</span><span class="dd__today">Today</span></span><span class="dd__p dd__p--deal">${d.percent}%<span class="dd__unit"> off</span></span>${canBeSale(d) ? `<span class="dd__p dd__p--sale"><span class="dd__unit">${sale.percent}% </span>Sale</span>` : ''}</button>`;

  return `<div class="dd" role="group" aria-roledescription="carousel" aria-label="Deals by day" data-deals-days data-every="7000" style="--line:${round(widest)}">
<h2 class="sr-only">The week's deals, one day at a time</h2>
<div class="dd__ctl"><button class="dd__go" type="button" data-dd-pause aria-label="Pause">${PAUSE}${PLAY}</button><button class="dd__go" type="button" data-dd-prev aria-label="Previous day">${icon('left')}</button><button class="dd__go" type="button" data-dd-next aria-label="Next day">${icon('right')}</button></div>
<div class="dd__stage" data-dd-stage>
${days.map(slide).join('\n')}
</div>
<div class="dd__act"><a class="btn btn--sun"${linkAttrs('/shop/')} data-dd-shop><span class="dd__label"><span class="dd__words"><span data-dd-label>Shop today's deals</span>${icon('arrow')}</span></span></a>${on(ctx, 'leadMagnets') ? `<button class="btn btn--glass" type="button" data-open="m-remind" data-remind-day="">Remind me of this deal</button>` : ''}</div>
<p class="dd__sale" data-dd-sale><strong>${esc(sale.title)}:</strong> ${esc(sale.line).replace(/^\d+%/, '<strong class="dd__red">$&</strong>')}, <span data-dd-when>${esc(sale.when.charAt(0).toLowerCase() + sale.when.slice(1))}</span></p>
<div class="dd__tabs" role="tablist" aria-label="Day of the week">
${days.map(tab).join('\n')}
</div>
</div>`;
}
