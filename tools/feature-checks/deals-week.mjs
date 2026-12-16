// deals-week.mjs - the week's deals: what is known before the first paint (the weekday, the sale days), the whole week on the
// home page and on /deals/ (today large, the next six days in one row of equal cards, which is swiped below 1024px),
// the strip with today's deal on every other page, the two slides in the menu's banner, and the new day at midnight.
// What a visitor should see is worked out here from src/content/weekly-deals.json and the switches in features.json, so this
// file still holds when the real deals arrive, when the other view is picked and when a part is switched off. The other view,
// and the control that shows both, are checked by deals-days.mjs.
import fs from 'node:fs';
import path from 'node:path';
import '../../src/theme/features.mjs'; // before the part: the two import each other
import { prePaint, homeDeals, strip } from '../../src/theme/feat-deals.mjs';
import { loadAll } from '../../src/lib/data.mjs';
import { another, scratch } from './switches.mjs';

export const title = 'deals-week';
const data = loadAll(), { weekly, menu } = data, setting = data.features.deals;
const sale = weekly.storewide, KEY = 'highgrade-blaze-v4-deals-view';
const RED = 'rgb(188, 36, 38)', BLACK = 'rgb(10, 10, 10)', WHITE = 'rgb(255, 255, 255)';

// ---------- the calendar, worked out again. A date is '2026-12-16' ----------
const plus = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (s) => new Date(s + 'T00:00:00Z').getUTCDay();
const isSale = (s) => sale.rule.some((r) => r.weekday === dow(s) && r.nth === Math.ceil(Number(s.slice(8)) / 7));
const days = (s, n) => Array.from({ length: n }, (_, i) => plus(s, i));
const salesFrom = (s) => days(s, 7).filter(isSale).map(dow); // the weekdays whose next date is a sale day
const words = (s, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(new Date(s + 'T00:00:00Z'));
const inWords = (s) => words(s, { weekday: 'long', month: 'long', day: 'numeric' }), short = (s) => words(s, { month: 'short', day: 'numeric' }); // Dec 16
const nextSale = (s) => inWords(days(s, 400).find(isSale));
// a day in the middle of a week with one sale ahead, a sale day, a day with no sale in the week that starts with it, and a
// day in December with its next sale in January. The last two need not exist for every rule
const SOON = days('2026-12-16', 60).find((s) => dow(s) > 2 && !isSale(s) && salesFrom(s).length === 1), SALE = days(SOON, 60).find(isSale);
const FAR = days(SALE, 60).find((s) => !salesFrom(s).length), EVE = days('2026-12-25', 7).find((s) => salesFrom(s).length && days(s, 7).find(isSale) > '2026-12-31');

// ---------- what the page should say ----------
const dayOf = (n) => weekly.days.find((d) => d.weekday === n);
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1), lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const STORE = upper(sale.line.replace(/^\d+% off /, ''));
const few = (xs) => (xs.length > 2 ? `${xs[0]}, ${xs[1]} and ${xs.length - 2} more` : xs.join(' and '));
const longLine = (s) => (isSale(s) ? `Today: ${sale.line}` : `${dayOf(dow(s)).day}: ${dayOf(dow(s)).percent}% off ${few(dayOf(dow(s)).brands)}`);
const shortLine = (s) => (isSale(s) ? longLine(s) : `${dayOf(dow(s)).short}: ${dayOf(dow(s)).percent}% off ${dayOf(dow(s)).brands.length} brands`);
const view = setting.view === 'week' ? 'week' : 'days';
// the card of the date s: the lead card is today's. Two products beside today's deal, one on every other card
const card = (s, lead, remind) => {
  const d = dayOf(dow(s)), red = isSale(s), n = red ? sale.percent : d.percent;
  return { day: dow(s), name: d.day, today: lead ? 'Today' : '', date: short(s), current: lead ? 'date' : null, heard: `${n}% off`, number: `${n} % OFF`, brands: red ? [] : d.brands, store: red ? [sale.title, STORE] : [],
    pictures: ((red ? sale.products : d.products) || []).slice(0, lead ? 2 : 1), does: [...(lead ? ['/shop/'] : []), ...(remind ? ['m-remind ' + dow(s)] : [])], says: [...(lead ? ["Shop today's deals"] : []), ...(remind ? [`Remind me of ${d.day}'s deal`] : [])],
    ground: red ? RED : lead ? BLACK : WHITE, colour: red || lead ? WHITE : RED };
};
const weekOf = (s, remind) => days(s, 7).map((x, i) => card(x, !i, remind));
// the line below the week: the next sale, and on a sale day, when the red card says it all, the one after it
const after = (s) => nextSale(isSale(s) ? plus(s, 1) : s), titled = (s) => (isSale(s) ? 'Next ' + lower(sale.title) : sale.title);
const below = (s) => `${titled(s)}: ${sale.line}, ${after(s)}`;

// ---------- in the page ----------
const known = `(({ dow, storewide, saleDow, dealsView }) => ({ dow, storewide, saleDow, dealsView }))(document.documentElement.dataset)`;
const should = (s, more) => ({ dow: String(dow(s)), ...(isSale(s) ? { storewide: '' } : {}), ...(salesFrom(s).length ? { saleDow: salesFrom(s).join(' ') } : {}), ...more });
// larger text, the way the accessibility panel sets it; without that panel the root size alone
const SIZES = ['normal text', 'larger text', 'the largest text'];
const grow = (i) => `(() => { const h = document.documentElement; if (${i}) h.setAttribute('data-a11y-text', '${i}'); else h.removeAttribute('data-a11y-text'); h.style.fontSize = ['', '112.5%', '125%'][${i}]; })()`;
// What a visitor sees of the week. Words and pictures are measured by their ink: the box of a NATS word is four times as high
// as its letters, and a product picture has air around the product
const TOOLS = `window.dw = (() => {
  const seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible';
  const say = (e) => e.textContent.replace(/\\s+/g, ' ').trim();
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const week = () => [...document.querySelectorAll('[data-week]')].find(seen);
  const lead = () => week().querySelector('.dw__lead'), rest = () => week().querySelector('.dw__rest');
  const cards = () => [...week().querySelectorAll('.dw__day')].filter(seen);
  const name = (i) => i.getAttribute('src').split('/').pop().replace(/-480\\.webp$/, '');
  const list = () => cards().map((c) => {
    const all = (q) => [...c.querySelectorAll(q)].filter(seen), own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(' ').replace(/\\s+/g, ' ').trim();
    return { day: +c.dataset.day, name: all('.dw__name').map(say).join(), today: all('.dw__today').map(say).join(), date: all('[data-date]').map(say).join(), current: c.getAttribute('aria-current'), heard: all('.dw__pct .sr-only').map(say).join(),
      number: all('.dw__pct [aria-hidden=true]').flatMap((e) => (e.children.length ? [...e.children].map(say) : [say(e)])).join(' '), brands: all('.dw__brands li').map(say), store: [...all('.dw__saletag').map(say), ...all('.dw__store').map(own)], pictures: all('img').map(name),
      does: all('a, button').map((b) => (b.dataset.open ? b.dataset.open + ' ' + b.dataset.remindDay : b.getAttribute('href'))), says: all('a, button').map(say), ground: getComputedStyle(c).backgroundColor, colour: getComputedStyle(c.querySelector('.dw__pct')).color };
  });
  // every word that shows, with the edges of its letters; lines: over how many lines it goes
  const pen = document.createElement('canvas').getContext('2d');
  const text = (within) => {
    const out = [], walk = document.createTreeWalker(within, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement;
      if (!n.data.trim() || !seen(e) || e.closest('.sr-only, script')) continue;
      const s = getComputedStyle(e);
      pen.font = [s.fontStyle, s.fontWeight, s.fontSize, s.fontFamily].join(' '); pen.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
      for (const m of n.data.matchAll(/\\S+/g)) {
        const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length);
        const rows = [...g.getClientRects()].filter((r) => r.width > 0), k = pen.measureText(s.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0]), up = k.fontBoundingBoxAscent;
        rows.forEach((r) => out.push({ e, w: m[0], px: parseFloat(s.fontSize), bold: +s.fontWeight >= 700, colour: s.color, lines: new Set(rows.map((x) => Math.round(x.top))).size, top: Math.round(r.top), wide: k.width, l: rows.length > 1 ? r.left : r.left - k.actualBoundingBoxLeft, r: rows.length > 1 ? r.right : r.left + k.actualBoundingBoxRight, t: r.top + up - k.actualBoundingBoxAscent, b: r.top + up + k.actualBoundingBoxDescent }));
      }
    }
    return out;
  };
  const parts = new Map(); // of a picture: the part that is not see-through, in shares of its size
  const ink = (i) => {
    if (!i.naturalWidth) return box(i); // load() has said so
    if (!parts.has(i.currentSrc)) {
      const c = document.createElement('canvas'), w = c.width = 240, h = c.height = Math.round(240 * i.naturalHeight / i.naturalWidth), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data; let l = w, r = 0, t = h, b = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 127) { l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
      parts.set(i.currentSrc, [l / w, t / h, r / w, b / h]);
    }
    const [l, t, r, b] = parts.get(i.currentSrc), x = box(i);
    return { l: x.l + l * x.w, t: x.t + t * x.h, r: x.l + r * x.w, b: x.t + b * x.h };
  };
  const pictures = () => cards().flatMap((c) => [...c.querySelectorAll('img')].filter(seen).map((i) => ({ c, i })));
  const hit = (a, b, by = 0.5) => a.l < b.r - by && a.r > b.l + by && a.t < b.b - by && a.b > b.t + by;
  const within = (a, b, by = 0) => a.l >= b.l + by && a.r <= b.r - by && a.t >= b.t + by && a.b <= b.b - by;
  return { seen, say, box, week, lead, rest, cards, list, text, ink, pictures, hit, within,
    // the pictures that show, there: a picture loads when its card comes onto the screen, so every card has its turn
    async load() {
      const there = (p) => p.complete && p.naturalWidth > 0, y = scrollY;
      for (const { c, i: p } of pictures()) if (!there(p)) { c.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' }); for (let i = 0; i < 80 && !there(p); i++) await new Promise((f) => setTimeout(f, 50)); }
      rest().scrollTo({ left: 0, behavior: 'instant' }); scrollTo({ top: y, behavior: 'instant' });
      return pictures().filter(({ i }) => !there(i)).map(({ i }) => name(i) + ' does not load');
    },
    // the week's shape: today's card as wide as the content, the six in one row, equal, from its left edge to its right edge,
    // where it is swiped once it stands at its end. \`all\`: the six fit, and nothing is swiped
    shape(all) {
      const out = [], near = (a, b) => Math.abs(a - b) <= 1, top = box(week().querySelector('.dw__top')), next = box(week().querySelector('.dw__next')), r = rest(), R = box(r);
      const L = box(lead().firstElementChild), b = [...r.children].map(box), swiped = r.scrollWidth > r.clientWidth + 1;
      if (lead().children.length !== 1 || b.length !== 6) return ['not one card and six, but ' + lead().children.length + ' and ' + b.length];
      if (!near(L.l, top.l) || !near(L.r, top.r) || !near(L.l, next.l) || !near(L.r, next.r)) out.push("today's card is not as wide as what stands above and below it");
      for (const [k, what] of [['t', 'tops'], ['h', 'heights'], ['w', 'widths']]) if (Math.max(...b.map((x) => x[k])) - Math.min(...b.map((x) => x[k])) > 0.6) out.push('the six have different ' + what + ': ' + b.map((x) => Math.round(x[k])).join(' '));
      if (b.some((x, i) => i && x.l - b[i - 1].r < 8)) out.push('cards less than 8px apart');
      if (b[0].t - L.b < 8 || next.t - b[0].b < 8) out.push('less than 8px above or below the six');
      if (b.some((x) => x.t < R.t - 0.5 || x.b > R.b + 0.5)) out.push('the row cuts its cards off at the top or bottom');
      if (swiped !== !all) out.push(swiped ? 'the six do not fit: the row is ' + r.scrollWidth + ' wide in ' + r.clientWidth : 'the row is not swiped');
      if (!near(b[0].l, L.l)) out.push("the row does not start at today's left edge");
      if (swiped) {
        if (R.l > 0.5 || R.r < innerWidth - 0.5) out.push("the row does not run to the screen's edges");
        const peek = b.map((x) => (Math.min(x.r, innerWidth) - Math.max(x.l, 0)) / x.w).find((x) => x < 0.995) || 0;
        if (innerWidth < 1024 && (peek < 0.12 || peek > 0.92)) out.push('nothing shows that the row goes on: ' + Math.round(peek * 100) + '% of the next card is in view');
        if (b[0].w > innerWidth - 2 * L.l + 1) out.push('a card is wider than the content');
        const was = r.scrollLeft; r.scrollTo({ left: r.scrollWidth, behavior: 'instant' }); const end = box(r.lastElementChild); r.scrollTo({ left: was, behavior: 'instant' });
        if (!near(end.r, L.r)) out.push('swiped to its end, the last card ends at ' + Math.round(end.r) + ' instead of ' + Math.round(L.r));
      } else if (!near(b[5].r, L.r)) out.push("the row does not end at today's right edge");
      return out;
    },
    // what is cut, torn, too small, or lies on something else. \`long\`: names that may break where their place is narrower
    loose(long) {
      const out = [], all = text(week().parentElement), touch = innerWidth < 1024, press = [...week().querySelectorAll('a, button')].filter(seen);
      for (const c of cards()) {
        const C = box(c), who = c.querySelector('.dw__name').textContent, own = all.filter((w) => c.contains(w.e)), img = [...c.querySelectorAll('img')].filter(seen).map((i) => [i, ink(i)]), btn = press.filter((b) => c.contains(b));
        for (const w of own) if (!within(w, C, 4)) out.push(who + ': "' + w.w + '" reaches the edge of its card (' + [w.l - C.l, w.t - C.t, C.r - w.r, C.b - w.b].map(Math.round).join(' ') + ')');
        for (const [i, p] of img) {
          if (!within(p, C, 4)) out.push(who + ': the picture ' + name(i) + ' reaches the edge of its card');
          if (Math.abs(i.clientWidth * i.naturalHeight / i.naturalWidth - i.clientHeight) > 1.5 && getComputedStyle(i).objectFit !== 'contain') out.push(who + ': the picture ' + name(i) + ' is out of shape');
          for (const w of own) if (hit(w, p, -4)) out.push(who + ': "' + w.w + '" touches the picture ' + name(i));
          for (const b of btn) if (hit(box(b), p, 1)) out.push(who + ': a button lies on the picture ' + name(i));
        }
        if (img.length > 1 && hit(img[0][1], img[1][1], 1)) out.push(who + ': the two pictures lie on each other');
        const first = own.find((w) => w.e.closest('.dw__brands, .dw__store')), digits = own.find((w) => w.e.matches('.dw__n'));
        if (first && first.t > digits.t && first.l < digits.r && first.t - digits.b < 8) out.push(who + ': "' + first.w + '" stands ' + Math.round(first.t - digits.b) + 'px under the number');
        for (const b of btn) { if (!within(box(b), C, -0.5)) out.push(who + ': "' + say(b) + '" sticks out of its card'); for (const o of btn) if (o !== b && hit(box(o), box(b))) out.push(who + ': its buttons lie on each other'); }
      }
      all.forEach((w, i) => {
        for (const o of all.slice(i + 1)) if (hit(w, o)) out.push('"' + w.w + '" and "' + o.w + '" lie on each other');
        for (const b of press) if (!b.contains(w.e) && hit(w, box(b))) out.push('"' + w.w + '" lies on "' + say(b) + '"');
        const up = w.e.closest('li, p, h2, h3, a, button');
        if (w.lines > 1 && !/-/.test(w.w) && !(long && w.wide > up.clientWidth - 2 * parseFloat(getComputedStyle(up).paddingLeft) - 1)) out.push('"' + w.w + '" is torn');
        if (w.px < 12.99) out.push('"' + w.w + '" has ' + w.px.toFixed(1) + 'px');
        if (!w.e.closest('.dw__rest') && (w.l < 0 || w.r > innerWidth)) out.push('"' + w.w + '" runs off the screen');
      });
      for (const b of press) {
        const B = box(b); if (B.h < (touch ? 43.5 : 39.5)) out.push('"' + say(b) + '" is ' + Math.round(B.h) + 'px high');
        if (new Set(all.filter((w) => b.contains(w.e)).map((w) => w.top)).size > 1) out.push('"' + say(b) + '" stands in two lines');
      }
      for (const e of week().querySelectorAll('*')) if (seen(e) && !e.contains(rest()) && !e.matches('.dw__pics, .dw__head') && !e.closest('.sr-only') && getComputedStyle(e).display !== 'inline' && e.clientWidth && e.scrollWidth > e.clientWidth + 1) out.push((e.className || e.tagName) + ' is wider than its place');
      if (document.documentElement.scrollWidth > innerWidth || document.body.scrollWidth > innerWidth) out.push('the page scrolls sideways');
      return [...new Set(out)];
    },
    // buttons and links that do not answer a press near their edges: something lies over them, if only an empty box
    covered: () => [...week().querySelectorAll('a, button')].filter(seen).flatMap((e) => {
      e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      const r = box(e), x = (r.l + r.r) / 2, y = (r.t + r.b) / 2;
      return [['top', x, r.t + 1], ['bottom', x, r.b - 1], ['left', r.l + 2, y], ['right', r.r - 2, y]].filter(([, X, Y]) => !e.contains(document.elementFromPoint(X, Y))).map(([side, X, Y]) => { const o = document.elementFromPoint(X, Y); return side + ' of "' + say(e) + '" lies under ' + (o ? o.className || o.tagName : 'nothing'); });
    }),
    // a day without products, on today's card and on another one
    bare() { for (const c of [cards()[0], cards()[1]]) c.querySelectorAll('.dw__pics').forEach((e) => e.remove()); },
    // seven brands on today's card and on another one: 24 letters in one word, 24 in three
    stretch() { for (const c of [cards()[0], cards().slice(1).find((x) => !x.classList.contains('is-sale'))]) { const l = [...c.querySelectorAll('.dw__brands')][0]; l.innerHTML = ['Supercalifragilisticexpi', 'Golden Coast Cultivators', ...Array(5).fill('Evergreen Collective')].map((b) => '<li>' + b + '</li>').join(' '); } },
  };
})(); true`;
// the same tab on another address, without some of the scripts or with none at all. The tools come along
async function again(page, url, { block, none, settle = 500 } = {}) {
  await page.send('Network.enable');
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Network.setBlockedURLs', { urls: block || [] });
  await page.send('Emulation.setScriptExecutionDisabled', { value: !!none });
  await page.pg.goto(url, { settle });
  await page.eval(TOOLS);
}
// a page with the week on show. The home page shows it when it is the view that was picked, or asked for by the address
const HOME = setting.switcher || view === 'week', PAGES = [...(HOME ? ['/'] : []), '/deals/'];
const at = (p, s) => `${p}?today=${s}${p === '/' && setting.switcher ? '&deals=week' : ''}`;
async function open(t, p, s, o = {}) { const page = await t.visit(at(p, s), o); await page.eval(TOOLS); return page; }

export async function run(t) {
  const deals = t.on('deals'), bar = t.on('dealStrip');
  if (deals || bar) await beforePaint(t, deals);
  if (deals) {
    await homePage(t);
    await refused(t);
    await order(t);
    await week(t);
    await fits(t);
    await between(t);
    await noReminder(t);
    await looks(t);
    await without(t);
    await banner(t);
  }
  if (bar) await dealStrip(t, deals);
  if (deals || bar) { await newDay(t, deals, bar); await stripFits(t, bar); }
  const ctx = (d, s) => ({ weekly, site: { theme: 'bw' }, features: { deals: { on: d }, dealStrip: { on: s } } });
  t.check('with both features off nothing runs in <head>', [prePaint(ctx(false, false), '/'), prePaint(ctx(false, false), '/faq/')], ['', '']);
  t.ok('with only the strip on, the home page gets no view', !prePaint(ctx(false, true), '/').includes('deals-view') && prePaint(ctx(false, true), '/faq/').includes('data-dow'));
  t.ok('and the strip leads to the Deals page, not to a week that is not there', /href="\/deals\/"/.test(strip(ctx(false, true))) && /href="\/deals\/#this-week"/.test(strip(ctx(true, true))));
  const real = (d) => strip({ ...ctx(true, true), weekly: { ...weekly, ...d } });
  t.ok('with the real deals in (sample: false) no tag is left, and one brand is "1 brand"', !/deal-strip__tag/.test(real({ sample: false })) && />1 brand</.test(real({ days: weekly.days.map((d) => ({ ...d, brands: ['One'] })) })));
}

// ---------- before the first paint ----------
async function beforePaint(t, deals) {
  const home = deals ? { dealsView: view } : {};
  for (const [url, s, more, what] of [['/', SOON, home, 'a day with a sale ahead, on the home page'], ['/faq/', SALE, {}, 'a sale day, on another page'], ...(FAR ? [['/faq/', FAR, {}, 'a day with no sale in sight']] : [])]) {
    const p = await t.visit(`${url}?today=${s}`);
    t.check(`${what}: <html> says which day it is`, await p.eval(known), should(s, more));
    await p.close();
  }
  const p = await t.visit('/faq/'), la = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long' }).format(new Date());
  await p.send('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Kiritimati' }); // 21 hours or more ahead
  await again(p, t.base + '/faq/');
  t.check('today is the day in Los Angeles, wherever the visitor is', await p.eval('document.documentElement.dataset.dow'), String(weekly.days.find((d) => d.day === la).weekday));
  await p.close();
  if (!deals) return;
  // the week is in its place before any script file has come, and nothing moves when they do
  const places = "dw.cards().map((c) => [+c.dataset.day, dw.say(c.querySelector('.dw__when')), ...Object.values(dw.box(c)).map(Math.round)]).concat([['below', Math.round(dw.box(dw.week().querySelector('.dw__next')).t)]])";
  for (const [url, width] of PAGES.flatMap((u) => [[u, 1440], [u, 375]])) {
    const q = await open(t, url, SALE, { width }), full = await q.eval(places);
    await again(q, t.base + at(url, SALE), { block: ['*/dates.js', '*/deals.js', '*/deals-days.js'] });
    t.check(`${url} at ${width}: the week's order, its dates and every place are there without a script file, so nothing jumps when they arrive`, [await q.eval(known), await q.eval(places)], [should(SALE, url === '/' ? home : {}), full]);
    await q.close();
  }
}

// ---------- the home page: which view, and what ships for it ----------
async function homePage(t) {
  const html = t.read('index.html'), both = !!setting.switcher, carousel = both || view !== 'week', p = await t.visit(`/?today=${SOON}`);
  const shown = `[...document.querySelectorAll('[data-deals] > [data-deals-view]')].filter((e) => e.getClientRects().length).map((e) => e.dataset.dealsView)`;
  t.check('the rule of the sale days is on the section', await p.eval("JSON.parse(document.querySelector('[data-deals]').dataset.rule)"), sale.rule);
  t.check('one view shows, the one from the settings', await p.eval(shown), [view]);
  t.check('the note about the sample stands there once, as long as there is one', await p.eval("[...document.querySelectorAll('#deals .s-note')].filter((e) => e.getClientRects().length).map((e) => e.textContent)"), weekly.note ? [weekly.note] : []);
  t.check('the day-by-day view, its stylesheet and its script are there only when they are needed', ['data-deals-days', 'feat-deals-days.css', 'deals-days.js'].map((x) => html.includes(x)), [carousel, carousel, carousel]);
  t.check('the preview control and the name its choice is kept under only with the switcher', ['data-deals-switch', KEY].map((x) => html.includes(x)), [both, both]);
  if (!both) {
    const other = view === 'week' ? 'days' : 'week';
    await p.eval(`sessionStorage.setItem('${KEY}', '${other}')`);
    await again(p, `${t.base}/?deals=${other}`);
    t.check('neither an old link nor a choice of this visit brings the other view back', [await p.eval(shown), await p.eval('document.documentElement.dataset.dealsView')], [[view], view]);
  }
  await again(p, t.base + '/', { none: true });
  t.check('without scripts the whole week shows, and no control that needs one', [await p.eval(shown), await p.eval("[...document.querySelectorAll('[data-deals-to]')].some((e) => e.getClientRects().length > 0)")], [['week'], false]);
  await p.close();
  const ctx = (d) => ({ ...data, features: { ...data.features, deals: { on: true, ...d } } });
  t.ok('each setting prints its own view, and the week behind both', [['days', false], ['week', false], ['week', true], ['days', true]].every(([v, switcher]) => {
    const h = homeDeals(ctx({ view: v, switcher })), head = prePaint(ctx({ view: v, switcher }), '/');
    return h.includes('data-week-days') && h.includes('data-deals-days') === (switcher || v === 'days') && /data-deals-(switch|to)/.test(h) === switcher && head.includes(`'${v}'`) && /sessionStorage|deals=/.test(head) === switcher;
  }));
}

// ---------- what the build does not take: each mistake tried in a copy of the data ----------
async function refused(t) {
  const brand = (x) => menu.brands.find((b) => (b.slug || b.id) === x.brand).name, names = (d) => menu.products.filter((x) => d.brands.includes(brand(x)));
  const mine = weekly.days.find((d) => new Set(names(d).map((x) => x.id)).size > 2), at = weekly.days.indexOf(mine), [one, two, three] = names(mine).map((x) => x.id), stranger = menu.products.find((x) => !mine.brands.includes(brand(x)));
  const site = scratch(t), got = [], want = [], day = (change) => (w) => change(w.days[at], w);
  try {
    for (const [what, change, says] of [
      ['as it is', () => {}, ''],
      ['a product that is not on the menu', day((d) => { d.products = ['no-such-product']; }), 'no product "no-such-product"'],
      ["a product of a brand that is not in the day's deal", day((d) => { d.products = [stranger.id]; }), `"${stranger.id}" is from ${brand(stranger)}`],
      ['three products on a day', day((d) => { d.products = [one, two, three]; }), mine.day],
      ['the same product twice', day((d) => { d.products = [one, one]; }), mine.day],
      ['three products for the sale', (w) => { w.storewide.products = [one, two, three]; }, 'storewide'],
      ['0%', day((d) => { d.percent = 0; }), mine.day], ['100%', day((d) => { d.percent = 100; }), mine.day], ['no percentage', day((d) => { delete d.percent; }), mine.day], ['a sale of 0%', (w) => { w.storewide.percent = 0; }, 'storewide'],
      ['a day without brands', day((d) => { d.brands = []; d.products = []; }), mine.day],
      ['a weekday missing', (w) => { w.days.splice(at, 1); }, 'weekday'], ['a weekday twice', day((d, w) => { w.days[(at + 1) % 7].weekday = d.weekday; }), 'weekday'],
      ['a day without products', day((d) => { d.products = []; }), ''], ['a week without any', (w) => { for (const d of w.days) delete d.products; delete w.storewide.products; }, ''],
    ]) {
      site.edit('weekly-deals.json', change);
      const said = site.build();
      got.push([what, says ? said.includes('weekly-deals.json') && said.includes(says) || said || 'it builds' : said]); want.push([what, says ? true : '']);
    }
  } finally { site.end(); }
  t.check('the build stops at a mistake in the week and says where it is; a day may have no products', got, want);
}

// ---------- the order and the dates ----------
// [weekday, date, today?, sale?] of the seven cards, in the order of the page, which is the order on the screen
const ORDER = `dw.cards().map((c) => [+c.dataset.day, dw.say(c.querySelector('[data-date]')), (c.parentElement === dw.lead()) + '', c.matches('.is-today') + '', c.matches('.is-sale') + '', c.getAttribute('aria-current')])`;
const inOrder = (s) => days(s, 7).map((x, i) => [dow(x), short(x), !i + '', !i + '', isSale(x) + '', i ? null : 'date']);
async function order(t) {
  const page = await t.visit('/deals/'), got = [], want = [];
  const dates = [[SOON, 'a sale ahead'], [SALE, 'a sale day'], [plus(SALE, 1), 'the day after'], ...(FAR ? [[FAR, 'no sale ahead']] : []), ['2026-12-28', 'into the new year'], ['2026-12-31', "New Year's Eve"], ['2027-02-25', 'the end of February'], ['2028-02-26', 'a leap year'], ['2027-03-12', 'the clocks change'], ['2026-11-30', 'the last of the month']];
  for (const [s, what] of dates) { await again(page, `${t.base}/deals/?today=${s}`, { settle: 60 }); got.push([what, await page.eval(ORDER)]); want.push([what, inOrder(s)]); }
  t.check(`today first, then the next six days, each with its own date: ${dates.map(([, what]) => what).join(', ')}`, got, want);
  // a visitor far from Los Angeles, with a browser in another language: the store's day, in the store's words
  const zones = [['Pacific/Kiritimati', 'de-DE'], ['Pacific/Pago_Pago', 'en-GB'], ['Asia/Manila', 'ar-EG']], la = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
  for (const [timezoneId, locale] of zones) {
    await page.send('Emulation.setTimezoneOverride', { timezoneId }); await page.send('Emulation.setLocaleOverride', { locale });
    const said = [];
    for (const s of ['2026-12-31', '2028-02-26']) { await again(page, `${t.base}/deals/?today=${s}`, { settle: 60 }); said.push(await page.eval(ORDER)); }
    await again(page, t.base + '/deals/', { settle: 60 });
    const now = la();
    t.check(`the same in ${timezoneId} with a browser in ${locale}, and without a date in the address it is today in Los Angeles`, [...said, await page.eval(ORDER)], [inOrder('2026-12-31'), inOrder('2028-02-26'), inOrder(now)]);
  }
  await page.send('Emulation.setTimezoneOverride', { timezoneId: '' }); await page.send('Emulation.setLocaleOverride', {});
  await page.close();
}

// ---------- the whole week: words, colours, pictures, links, the reminder ----------
async function week(t) {
  const remind = t.on('leadMagnets'), events = t.on('events');
  for (const [p, width, s] of PAGES.flatMap((u) => [[u, 1440, SOON], [u, 375, SOON], [u, 1440, SALE], [u, 375, SALE], ...(FAR && u === '/deals/' ? [[u, 1440, FAR]] : [])])) {
    const here = ` (${p} at ${width} on ${s})`, page = await open(t, p, s, { width }), sel = p === '/' ? '#deals' : '#this-week';
    t.check('every day with its deal, its products and its buttons; today black, a sale day red, the others white' + here, await page.eval('dw.list()'), weekOf(s, remind));
    t.check('above and below it: the heading, the next store-wide sale with its date, and the links' + here, await page.eval(`(() => { const w = dw.week(), all = (q) => [...w.querySelectorAll(q)].filter(dw.seen); return [all('h2').map(dw.say), document.querySelectorAll('h1').length, w.querySelector('.dw__next > span').innerText.replace(/\\s+/g, ' ').trim(), all('.dw__top a, .dw__next a').map((a) => [dw.say(a), a.getAttribute('href')])]; })()`),
      [["This week's deals"], 1, below(s), [...(p === '/' ? [['All deals', '/deals/']] : []), ...(events ? [['See the dates', '/events/']] : [])]]);
    t.check('one note about the sample' + here, await page.eval(`[...document.querySelectorAll('${sel} .s-note')].filter(dw.seen).map(dw.say)`), weekly.note ? [weekly.note] : []);
    t.check('the pictures are only for the eye' + here, await page.eval("dw.pictures().filter(({ i }) => i.alt !== '' || !i.closest('[aria-hidden=\"true\"]')).length"), 0);
    if (s === SOON && remind) { // pressed with a mouse or a finger, one after the other, wherever the row stands
      const got = [], want = [];
      for (const x of days(s, 7)) {
        await page.click(`${sel} [data-remind-day="${dow(x)}"]`);
        got.push(await page.eval("(() => { const d = document.getElementById('m-remind'), s = [...d.querySelectorAll('.su-day')].filter(dw.seen); return [d.open, s.length, ...(s.length ? ['[data-remind-day-name]', '[data-remind-percent]', '[data-remind-brands], [data-remind-all]'].map((q) => dw.say(s[0].querySelector(q))) : [])]; })()"));
        want.push(isSale(x) ? [true, 1, inWords(x), `${sale.percent}% OFF`, STORE] : [true, 1, dayOf(dow(x)).day, `${dayOf(dow(x)).percent}% OFF`, dayOf(dow(x)).brands.join(' ')]);
        await page.key('Escape'); await t.sleep(250);
      }
      t.check('"Remind me" opens the reminder for its own day' + here, got, want);
    }
    await page.close();
  }
  // the keyboard goes through it in the order of the days, and the card it is in comes whole into view
  for (const width of [1440, 768, 430, 375]) {
    const page = await open(t, '/deals/', SOON, { width, height: 900 });
    await page.eval("(() => { const f = [...document.querySelectorAll('a[href], button')].filter((e) => dw.seen(e) && e.tabIndex >= 0 && !e.closest('dialog')); f[f.indexOf(dw.week().querySelector('a, button')) - 1].focus(); })()");
    const steps = 1 + (remind ? 7 : 0) + (events ? 1 : 0), got = [];
    for (let i = 0; i < steps; i++) { await page.key('Tab'); await t.sleep(150); got.push(await page.eval("(() => { const e = document.activeElement, c = e.closest('.dw__day') || e, b = dw.box(c), ring = getComputedStyle(e); return [dw.say(e), b.l >= -0.5 && b.r <= innerWidth + 0.5, ring.outlineStyle !== 'none' && parseFloat(ring.outlineWidth) >= 2]; })()")); }
    t.check(`the Tab key goes from day to day, each card whole on the screen, with a ring (at ${width})`, got, [...days(SOON, 7).flatMap((x, i) => card(x, !i, remind).says), ...(events ? ['See the dates'] : [])].map((x) => [x, true, true]));
    await page.close();
  }
  // a finger swipes the row, and only the row
  const page = await open(t, '/deals/', SOON, { width: 375 });
  const [x, y] = await page.eval("(() => { dw.rest().scrollIntoView({ block: 'center', behavior: 'instant' }); const r = dw.box(dw.rest()); return [r.l + r.w * 0.7, (r.t + r.b) / 2]; })()");
  await page.send('Input.synthesizeScrollGesture', { x, y, xDistance: -230, yDistance: 0, gestureSourceType: 'touch', speed: 900 }); await t.sleep(700);
  t.check('a finger swipes the row to the next card, which then starts at the left edge, and the page stays', await page.eval("[dw.rest().scrollLeft > 100, dw.cards().slice(1).some((c) => Math.abs(dw.box(c).l - dw.box(dw.lead()).l) <= 1.5), scrollX]"), [true, true, 0]);
  await page.close();
  for (const width of [1440, 375]) {
    const linked = await t.visit(`/deals/?today=${SOON}#this-week`, { width, settle: 1200 }), edges = "[document.querySelector('#this-week').getBoundingClientRect().top, document.querySelector('.site-header').getBoundingClientRect().bottom]";
    t.ok(`a link to the week puts it right under the header at ${width}`, await linked.eval(`(([a, b]) => Math.abs(a - b) <= 2)(${edges})`), await linked.eval(edges));
    await linked.close();
  }
}

// ---------- every width, larger text, long names ----------
async function fits(t) {
  for (const width of [320, 375, 430, 768, 1024, 1320, 1440, 1920]) {
    const found = [];
    for (const [p, s] of PAGES.flatMap((u) => [[u, SOON], [u, SALE]])) {
      const page = await open(t, p, s, { width, settle: 300 }), where = `${p} on ${s}`;
      for (const long of [false, true]) {
        if (long) await page.eval('dw.stretch()');
        for (const i of [0, 2]) {
          await page.eval(grow(i)); await t.sleep(120);
          // all six fit from 1024px up; with larger text they keep their room, and at 1024 the row is swiped then
          const fit = width >= 1024 && !(i && width < 1200), as = `${where}, ${long ? 'seven long names, ' : ''}${SIZES[i]}: `;
          found.push(...[...(await page.eval('dw.load()')), ...(await page.eval(`dw.shape(${fit})`)), ...(await page.eval(`dw.loose(${long})`)), ...(long ? [] : await page.eval('dw.covered()'))].map((x) => as + x));
          if (long) { const n = await page.eval("[dw.cards()[0], dw.cards().find((c) => c.parentElement === dw.rest() && !c.matches('.is-sale'))].map((c) => [...c.querySelectorAll('.dw__brands li')].filter(dw.seen).length)"); if (n[1] !== 7 || (n[0] !== 7 && !isSale(s))) found.push(as + 'not all seven names show: ' + n); }
          await page.eval("scrollTo({ top: 0, behavior: 'instant' })");
        }
      }
      await page.close();
    }
    t.ok(`at ${width}: today as wide as the page, six equal cards in one row, every picture whole, nothing cut, torn or on top of something else, also with the largest text and long names`, !found.length, found.slice(0, 14).join('\n       ') + (found.length > 14 ? `\n       and ${found.length - 14} more` : ''));
  }
}

// ---------- between those widths, the date in narrow cards, the second line of a name, a day without products ----------
async function between(t) {
  const page = await open(t, '/deals/', SOON, { settle: 300 }), found = [], bare = [], where = [], to = async (width) => { await page.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 800 }); await t.sleep(120); };
  for (const width of [344, 360, 390, 412, 440, 479, 480, 540, 599, 600, 640, 699, 700, 820, 899, 900, 960, 1023, 1100, 1179, 1180, 1199, 1200, 1280, 1600, 2560]) {
    await to(width);
    found.push(...[...(await page.eval('dw.load()')), ...(await page.eval(`dw.shape(${width >= 1024})`)), ...(await page.eval('dw.loose()'))].map((x) => `${width}: ${x}`));
  }
  t.ok('from 344 to 2560 the same, and below 1024 a part of the next card shows that the row goes on', !found.length, found.slice(0, 14).join('\n       '));
  for (const width of [1023, 1024, 1179, 1180]) { await to(width); where.push(await page.eval("[...new Set(dw.cards().slice(1).map((c) => { const w = dw.text(c), name = w.find((x) => x.e.matches('.dw__name')), date = w.find((x) => x.e.matches('[data-date]')); return date.t > name.b ? 'under' : 'beside'; }))].join()")); }
  t.check('the date stands beside the day, and under it in the narrow cards from 1024 to 1179', where, ['beside', 'under', 'under', 'beside']);
  await to(1024); await page.eval('dw.stretch()');
  t.ok('the second line of a long name is set in, so it is seen to be one name', await page.eval("(() => { const w = dw.text(dw.rest()).filter((x) => /^(Golden|Cultivators)$/.test(x.w)); return w[1].top > w[0].top && w[1].l - w[0].l >= 6; })()"));
  await page.close();
  for (const s of [SOON, SALE]) {
    const q = await open(t, '/deals/', s, { settle: 300 });
    await q.eval('dw.bare()');
    for (const width of [375, 768, 1024, 1440]) { await q.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 800 }); await t.sleep(150); bare.push(...[...(await q.eval('dw.load()')), ...(await q.eval(`dw.shape(${width >= 1024})`)), ...(await q.eval('dw.loose()'))].map((x) => `${width} on ${s}: ${x}`)); }
    await q.close();
  }
  t.check('a day without products keeps its shape', bare, []);
}

// ---------- without the reminder, and with the sale under another name ----------
async function noReminder(t) {
  const site = await another(t, (edit) => { edit('features.json', (f) => { f.leadMagnets.on = false; }); edit('weekly-deals.json', (w) => { w.storewide.title = 'Member sale'; }); });
  try {
    for (const width of [1440, 375]) {
      const page = await t.visit('/404.html', { width, settle: 0 }), at = ` (at ${width})`;
      await page.pg.goto(`${site.base}/deals/?today=${SOON}`); await page.eval(TOOLS);
      t.check('without the reminder: the row can be reached with the keyboard and has a name, and the small cards have no empty foot' + at, await page.eval("[dw.rest().tabIndex, dw.rest().getAttribute('aria-label'), dw.cards().slice(1).every((c) => { const f = c.querySelector('.dw__go'); return dw.box(f).h < 1 && parseFloat(getComputedStyle(f).borderTopWidth) === 0; })]"), [0, 'The next six days', true]);
      t.check('and nothing else changes' + at, [...(await page.eval('dw.load()')), ...(await page.eval(`dw.shape(${width >= 1024})`)), ...(await page.eval('dw.loose()'))], []);
      await page.eval("dw.lead().querySelector('.dw__shop').focus()"); await page.key('Tab');
      const ring = await page.eval("[document.activeElement === dw.rest(), getComputedStyle(dw.rest()).outlineStyle !== 'none']");
      for (let i = 0; i < 4; i++) await page.key('ArrowRight'); await t.sleep(400);
      t.check('the arrow keys swipe it' + at, [...ring, await page.eval('dw.rest().scrollLeft > 0')], [true, true, width < 1024]);
      const said = [];
      for (const s of [SOON, SALE]) { await page.pg.goto(`${site.base}/deals/?today=${s}`, { settle: 200 }); said.push(await page.eval("document.querySelector('[data-sale-k]').textContent")); }
      t.check('a store-wide sale with another name keeps it' + at, said, ['Member sale:', 'Next member sale:']);
      await page.close();
    }
  } finally { site.end(); }
}

// ---------- contrast, in black and white and in the dark look ----------
// the words are taken off the page, and what is left is photographed: a word is held against the pixels that were behind it
async function faint(page) {
  const list = await page.eval("dw.text(dw.week().parentElement).filter((w) => w.l >= 0 && w.r <= innerWidth).map((w) => ({ w: w.w, big: w.px >= 24 || (w.px >= 18.66 && w.bold), colour: w.colour, l: w.l, t: w.t + scrollY, r: w.r, b: w.b + scrollY }))");
  const clip = await page.eval("(() => { const r = dw.week().parentElement.getBoundingClientRect(); return { x: 0, y: Math.floor(r.top + scrollY), width: innerWidth, height: Math.ceil(r.height), scale: 1 }; })()");
  await page.eval("document.head.insertAdjacentHTML('beforeend', '<style id=\"dw-bare\">[data-week], [data-week] *, .s-note { color: transparent !important; transition: none !important; } .a11y-btn, .cookie-bar { display: none !important; }</style>')");
  const { data: png } = await page.send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
  await page.eval("document.getElementById('dw-bare').remove()");
  return page.eval(`(async () => {
    const i = new Image(); i.src = 'data:image/png;base64,${png}'; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
    const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }, out = [];
    for (const w of ${JSON.stringify(list)}) {
      const [r, gg, b] = w.colour.match(/[\\d.]+/g).map(Number), x = Math.floor(w.l), y = Math.floor(w.t - ${clip.y}), W = Math.max(1, Math.ceil(w.r) - x), H = Math.max(1, Math.ceil(w.b - ${clip.y}) - y), d = g.getImageData(x, y, W, H).data, mine = lum(r, gg, b), all = [];
      for (let k = 0; k < d.length; k += 4) { const o = lum(d[k], d[k + 1], d[k + 2]); all.push((Math.max(mine, o) + 0.05) / (Math.min(mine, o) + 0.05)); }
      const least = all.sort((p, q) => p - q)[Math.floor(all.length * 0.02)]; // the edge of a neighbour is not the ground
      if (least < (w.big ? 3 : 4.5)) out.push('"' + w.w + '" ' + least.toFixed(2) + ':1');
    }
    return { words: ${list.length}, bad: out };
  })()`);
}
// the ring of the keyboard, and the edge of a button that has one, against the ground they lie on
const RINGS = `(() => {
  const rgb = (c) => c.match(/[\\d.]+/g).map(Number), lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const ground = (e) => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.length < 4 || c[3] === 1) return c; } return [255, 255, 255]; };
  return [...dw.week().querySelectorAll('a, button')].filter(dw.seen).flatMap((e) => {
    e.focus({ preventScroll: true });
    const s = getComputedStyle(e), out = [], inside = parseFloat(s.outlineOffset) < 0, say = dw.say(e), r = ratio(rgb(s.outlineColor), ground(inside ? e : e.parentElement));
    if (s.outlineStyle === 'none' || parseFloat(s.outlineWidth) < 2) out.push('"' + say + '" has no ring'); else if (r < 3) out.push('the ring of "' + say + '" ' + r.toFixed(2) + ':1');
    if (parseFloat(s.borderTopWidth) && s.borderTopStyle !== 'none' && e.matches('.dw__remind, .btn')) { const k = Math.max(ratio(rgb(s.borderTopColor), ground(e.parentElement)), ratio(ground(e), ground(e.parentElement))); if (k < 3) out.push('the edge of "' + say + '" ' + k.toFixed(2) + ':1'); }
    return out;
  });
})()`;
async function looks(t) {
  const dark = await another(t, (json) => json('site.json', (s) => { s.theme = 'dark'; }));
  try {
    const views = [[PAGES[0], 1440, SOON], ['/deals/', 1440, SALE], ['/deals/', 375, SOON], [PAGES[0], 375, SALE]], more = t.on('access') ? [[PAGES[0], 1440, SOON, true], ['/deals/', 1440, SALE, true]] : [];
    for (const [look, base] of [['black and white', t.base], ['the dark look', dark.base]]) for (const [p, width, s, high] of [...views, ...more]) {
      const page = await t.visit('/404.html', { width, settle: 0, local: high ? { 'highgrade-blaze-v4-accessibility': '{"contrast":true}' } : {} }), here = `${look}${high ? ' with higher contrast' : ''}, ${p} at ${width} on ${s}`;
      await page.pg.goto(base + at(p, s)); await page.eval(TOOLS); await page.eval('dw.load()');
      if (base === dark.base) t.ok(`${here}: it is the dark look`, await page.eval("!document.querySelector('main .band--paper') && !document.querySelector('link[href*=\"paper.css\"]')"));
      const { words: n, bad } = await faint(page);
      t.ok(`${here}: every word has a contrast of 4.5:1, or 3:1 when large`, n > 40 && !bad.length, `${n} words: ${bad.join(', ')}`);
      if (width === 1440) {
        await page.key('Tab'); // the ring is for the keyboard
        t.check(`${here}: the keyboard's ring and the edge of a button stand out at 3:1`, await page.eval(RINGS), []);
      }
      if (base === t.base && s === SOON && width === 1440 && !high) { // control: a word that is too faint is found
        await page.eval("dw.cards().find((c) => c.parentElement === dw.rest() && !c.matches('.is-sale')).querySelector('.dw__brands li').style.color = '#8f8f8f'");
        t.ok('control: one grey name is reported', (await faint(page)).bad.length > 0);
      }
      await page.close();
    }
  } finally { dark.end(); }
}

// ---------- without scripts, and on paper ----------
async function without(t) {
  const plain = MONDAY_FIRST.map((n) => { const d = dayOf(n); return { ...card(SOON, false, false), day: n, name: d.day, date: '', heard: `${d.percent}% off`, number: `${d.percent} % OFF`, brands: d.brands, store: [], pictures: (d.products || []).slice(0, 1), ground: WHITE, colour: RED }; });
  for (const p of PAGES) for (const width of [1440, 768, 375]) {
    const page = await t.visit('/404.html', { width, settle: 0 }), here = ` (${p} at ${width})`, wide = width === 1440;
    await again(page, t.base + at(p, SOON), { none: true });
    t.check('without scripts: seven cards alike, Monday to Sunday, no date, no day marked, no button that needs one' + here, await page.eval('dw.list()'), plain);
    t.check(`all of one size in one row${wide ? ', from the left edge to the right one' : ''}, and no empty card before them` + here, await page.eval(`(() => { const b = dw.cards().map(dw.box), w = dw.box(dw.week()), same = (k) => Math.max(...b.map((x) => x[k])) - Math.min(...b.map((x) => x[k])) <= 0.6; return [same('w'), same('h'), same('t'), dw.seen(dw.lead()), document.documentElement.scrollWidth <= innerWidth, Math.abs(b[0].l - w.l) <= 1, !${wide} || Math.abs(b[6].r - w.r) <= 1]; })()`), [true, true, true, false, true, true, true]);
    t.check('nothing cut, torn or on top of something else' + here, await page.eval('dw.loose()'), []);
    t.check('and the sale days in words' + here, await page.eval("dw.week().querySelector('.dw__next > span').innerText.replace(/\\s+/g, ' ').trim()"), `${sale.title}: ${sale.line}, ${lower(sale.when)}`);
    await page.close();
  }
  let page = await t.visit('/404.html', { settle: 0 });
  await again(page, `${t.base}/deals/?today=${SOON}`, { block: ['*/dates.js', '*/deals.js'], settle: 2500 });
  t.ok('if the script file never comes, the words of the rule show after a moment', (await page.eval("dw.week().querySelector('.dw__next > span').innerText.replace(/\\s+/g, ' ').trim()")).endsWith(lower(sale.when)));
  await page.close();
  if (!t.read('index.html').includes('/assets/css/paper.css')) return; // the dark look prints as version 2 does
  // a sheet of letter paper is 720px wide between its margins. A printer leaves every ground away that is not asked for, so
  // a word counts against the ground that is printed
  for (const [p, s] of PAGES.flatMap((u) => [[u, SOON], [u, SALE]])) {
    page = await open(t, p, s, { width: 720, height: 960 }); const here = ` (${p} on ${s})`;
    await page.send('Emulation.setEmulatedMedia', { media: 'print' }); await page.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 960, deviceScaleFactor: 1, mobile: false }); await t.sleep(250);
    await page.eval('dw.load()');
    t.check('on paper: the same seven days' + here, (await page.eval('dw.list()')).map(({ day, date, heard, brands, store }) => [day, date, heard, brands, store]), weekOf(s).map(({ day, date, heard, brands, store }) => [day, date, heard, brands, store]));
    t.check('every card whole on the sheet, in full rows, none cut by the end of it, every word readable' + here, await page.eval(`(() => {
      const out = [], L = dw.box(dw.lead()), b = [...dw.rest().children].map((c) => [c, dw.box(c)]), rows = new Map();
      for (const [c, x] of b) { rows.set(Math.round(x.t), [...(rows.get(Math.round(x.t)) || []), x]); if (x.l < -0.5 || x.r > innerWidth + 0.5) out.push(dw.say(c.querySelector('.dw__name')) + ' is off the sheet'); }
      for (const r of rows.values()) if (Math.abs(r[0].l - L.l) > 1 || Math.abs(r[r.length - 1].r - L.r) > 1) out.push('a row is not full');
      for (const c of dw.cards()) if (getComputedStyle(c).breakInside !== 'avoid') out.push('a card can be cut in two');
      const rgb = (c) => c.match(/[\\d.]+/g).map(Number), lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const ground = (e) => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x), c = rgb(s.backgroundColor); if ((c.length < 4 || c[3] === 1) && s.printColorAdjust === 'exact') return c; } return [255, 255, 255]; };
      for (const w of dw.text(dw.week())) { const a = lum(rgb(w.colour)), g = lum(ground(w.e)), k = (Math.max(a, g) + 0.05) / (Math.min(a, g) + 0.05); if (k < (w.px >= 24 ? 3 : 4.5)) out.push('"' + w.w + '" ' + k.toFixed(2) + ':1 on paper'); }
      return [...new Set([...out, ...dw.loose().filter((x) => !/px high|has 1\\d\\.\\dpx/.test(x))])];
    })()`), []);
    await page.close();
  }
}
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

// ---------- midnight in Los Angeles, with the page on show and in a tab left behind ----------
async function newDay(t, deals, bar) {
  // what each part says about the day: on the page, and how it should read on the day s
  const strip = bar ? [", strip: document.querySelector('[data-deal-strip] a').innerText.replace(/\\s+/g, ' ').trim()", (s) => ({ strip: longLine(s) + (isSale(s) && weekly.sample ? ' Sample' : '') })] : ['', () => ({})];
  const whole = [`, week: ${ORDER}, next: ['[data-sale-k]', '[data-next-sale]'].map((q) => document.querySelector(q).textContent)`, (s) => ({ week: inOrder(s), next: [titled(s) + ':', after(s)] })];
  const eve = plus(SALE, -1), KIRIBATI = 'Pacific/Kiritimati', SAMOA = 'Pacific/Pago_Pago';
  const home = HOME ? [[setting.switcher ? '/?deals=week' : '/', 'the week on the home page', whole, 'week', eve, SAMOA]] : [];
  for (const [url, what, [read, say], shownAs, from, zone] of [...(deals ? [['/deals/', 'the week', [whole[0] + strip[0], (s) => ({ ...whole[1](s), ...strip[1](s) })], '', eve, ''], ['/deals/', "the week on New Year's Eve, for a visitor who is a day ahead,", whole, '', '2026-12-31', KIRIBATI], ...home] : []), ...(bar ? [['/faq/', 'the strip', strip, '', eve, '']] : [])]) {
    const page = await t.visit(url), state = `({ html: ${known}${read}, told: window.__told })`, first = plus(from, 1), [y, m, d] = first.split('-').map(Number);
    if (zone) await page.send('Emulation.setTimezoneOverride', { timezoneId: zone });
    const expect = (s, told) => ({ html: should(s, shownAs ? { dealsView: shownAs } : {}), ...say(s), told });
    // the clock of this page: 23:50 in Los Angeles on the day before (07:50 UTC in winter). It runs 60 times as fast, timers
    // as well, the test can put it forward, and the tab is hidden when the test says so
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const R = Date, fast = 60, start = performance.now(), now = () => window.__at + (performance.now() - start) * fast;
      Object.assign(window, { __at: R.UTC(${y}, ${m - 1}, ${d}, 7, 50), __away: false, __told: 0 });
      window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } };
      for (const n of ['setTimeout', 'setInterval']) { const real = window[n].bind(window); window[n] = (f, ms, ...a) => real(f, (ms || 0) / fast, ...a); }
      Object.defineProperty(document, 'hidden', { get: () => window.__away });
      document.addEventListener('hg-day', () => { window.__told++; }); }` });
    const later = async (minutes) => { await page.eval(`window.__at += ${minutes * 60000}`); await t.sleep(1800); return page.eval(state); };
    const tab = (away) => page.eval(`window.__away = ${away}; document.dispatchEvent(new Event('visibilitychange'))`);

    await again(page, t.base + url);
    t.check(`${what} turns with the day while the page is on show: the day before, the new day, the day after, told once each time`, [await page.eval(state), await later(10), await later(24 * 60)], [expect(from, 0), expect(first, 1), expect(plus(first, 1), 2)]);

    await again(page, t.base + url);
    // the keyboard on the button of tomorrow's card stays with that card, which becomes today's; on a button of today's card
    // it goes on to the same button of the new day
    const held = deals && t.on('leadMagnets') && url !== '/faq/', hold = (q) => page.eval(`dw.week().querySelector('${q}').focus()`);
    const holds = () => page.eval("(() => { const e = document.activeElement, c = e.closest('.dw__day'); return [c ? +c.dataset.day : null, e.matches('.dw__shop') ? 'shop' : e.matches('.dw__remind') ? 'remind' : e.tagName]; })()");
    if (held) await hold(`.dw__rest [data-remind-day="${dow(first)}"]`);
    await tab(true);
    const away = await later(10);
    await tab(false);
    await page.eval("window.dispatchEvent(new Event('pageshow'))");
    await t.sleep(400);
    t.check(`${what} rests in a hidden tab and has the new day when the visitor comes back, told once`, [away, await page.eval(state)], [expect(from, 0), expect(first, 1)]);
    if (held) {
      const stood = [await holds()];
      for (const q of ['.is-today .dw__remind', '.is-today .dw__shop', '.dw__rest > :last-child .dw__remind']) { await hold(q); await later(24 * 60); stood.push(await holds()); }
      t.check(`${what}: the keyboard stays with its card, or with today's, while the days move on`, stood, [[dow(first), 'remind'], [dow(plus(first, 1)), 'remind'], [dow(plus(first, 2)), 'shop'], [dow(plus(first, 1)), 'remind']]);
      // someone who reads along on a phone: the page stays where it is, but for the few pixels a card is taller or shorter
      await page.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
      await page.eval("document.activeElement.blur(); dw.week().scrollIntoView({ block: 'start', behavior: 'instant' })"); await t.sleep(300);
      const y = await page.eval('scrollY'); await later(24 * 60);
      t.ok(`${what}: the page does not jump under a reader`, y > 0 && Math.abs(await page.eval('scrollY') - y) <= 40, `from ${y} to ${await page.eval('scrollY')}`);
    }
    await page.close();
  }
}

// ---------- the strip with today's deal ----------
async function dealStrip(t, deals) {
  const pages = [];
  (function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.html')) pages.push(path.relative(t.dir, f)); } })(t.dir);
  const bars = (f) => (t.read(f).match(/<div class="deal-strip[^>]* data-deal-strip/g) || []).length;
  t.check('every page but the home page has one strip', [pages.length > 50, pages.filter((f) => bars(f) !== (f === 'index.html' ? 0 : 1))], [true, []]);
  const look = `(() => { const s = document.querySelector('[data-deal-strip]'), a = s.querySelectorAll('a'), r = s.getBoundingClientRect(), l = a[0].getBoundingClientRect(), h = document.querySelector('.site-header').getBoundingClientRect();
    const g = document.createRange(); g.selectNodeContents(a[0]); const rows = [...g.getClientRects()].filter((x) => x.width > 1);
    return { links: [...a].map((x) => x.getAttribute('href')), words: a[0].innerText.replace(/\\s+/g, ' ').trim(), h: r.height, tap: Math.round(l.height), whole: Math.abs(l.width - r.width) <= 1, under: Math.abs(r.top - h.bottom) <= 1,
      oneLine: rows.every((x) => x.top >= r.top && x.bottom <= r.bottom), inside: rows.every((x) => x.left >= 0 && x.right <= innerWidth), cut: [...a[0].querySelectorAll('*')].filter((e) => e.offsetWidth > 2 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').length,
      ground: getComputedStyle(s).backgroundColor }; })()`;
  // "Sample" always stands beside a sample number whose line names no brand
  const tag = weekly.sample ? ' Sample' : '', to = deals ? '/deals/#this-week' : '/deals/', more = plus(SOON, 1);
  for (const [url, width, s, words] of [
    ['/faq/', 1440, SOON, longLine(SOON)],
    ['/shop/', 1024, more, longLine(more)],
    ['/rewards/', 768, SOON, longLine(SOON)],
    ['/shop/flower/crescendo/', 375, SOON, shortLine(SOON) + tag],
    ['/contact/', 320, more, shortLine(more) + tag],
    ['/faq/', 1440, SALE, longLine(SALE) + tag],
    ['/events/', 375, SALE, longLine(SALE) + tag],
    ['/404.html', 320, SALE, longLine(SALE) + tag],
  ]) {
    const page = await t.visit(`${url}?today=${s}`, { width }), x = await page.eval(look);
    t.check(`${url} at ${width} on ${s}: the day's deal in one line, the whole line one link`, { links: x.links, words: x.words, whole: x.whole, under: x.under, oneLine: x.oneLine, inside: x.inside, cut: x.cut }, { links: [to], words, whole: true, under: true, oneLine: true, inside: true, cut: 0 });
    t.ok(`${url} at ${width} on ${s}: 44 to 48px high, white`, x.h >= 44 && x.h <= 48 && x.tap >= 44 && x.ground === WHITE, JSON.stringify(x));
    await page.close();
  }
  const page = await t.visit(`/faq/?today=${SOON}`), full = await page.eval(look);
  await again(page, `${t.base}/faq/?today=${SOON}`, { block: ['*/dates.js', '*/deals.js'] });
  t.check('it needs no script file, so nothing flashes or moves when they arrive', await page.eval(look), full);
  await again(page, t.base + '/faq/', { none: true });
  const plain = await page.eval(look);
  t.check('without scripts it says what holds every day, which is no sample', [plain.words, plain.h], [`A new deal every day, ${weekly.range}`, full.h]);
  await page.close();

  // phones, at every text size: where the line gets tight the arrow goes first, then the word "Today:" (it is still read out),
  // never the number and never its tag
  const tight = `(() => { const s = document.querySelector('[data-deal-strip]'), a = s.querySelector('a'), r = a.getBoundingClientRect(), pad = parseFloat(getComputedStyle(a).paddingLeft);
    const on = (e) => { const b = e && e.getBoundingClientRect(); return !!b && b.width > 2 && b.height > 2; }, line = [...a.querySelectorAll('.deal-strip__t')].find(on);
    const parts = [...a.children].filter(on).map((e) => e.getBoundingClientRect()), whole = line.scrollWidth <= line.clientWidth + 1 && parts.every((b, i) => b.left >= r.left + pad - 0.5 && b.right <= r.right - pad + 0.5 && b.top >= r.top && b.bottom <= r.bottom && (!i || b.left >= parts[i - 1].right));
    return { words: a.innerText.replace(/\\s+/g, ' ').trim(), number: on(line.querySelector('.dk')), tag: on(a.querySelector('.deal-strip__tag')), whole, high: s.offsetHeight <= 48, order: on(line.querySelector('b')) || !on(a.querySelector('.ico')), day: on(line.querySelector('b')) }; })()`;
  for (const [s, what] of [[more, 'an ordinary day'], [SALE, 'a sale day']]) {
    const found = [];
    for (const width of [320, 360, 375, 390, 412, 430]) {
      const p = await t.visit(`/faq/?today=${s}`, { width, settle: 400 });
      for (const i of [0, 1, 2]) {
        await p.eval(grow(i)); await t.sleep(120);
        const x = await p.eval(tight), words = (isSale(s) ? longLine(s) : shortLine(s)) + tag;
        if (!(x.words === words && x.number && x.tag === !!tag && x.whole && x.high && x.order && (x.day || isSale(s)))) found.push(`${width}, ${SIZES[i]}: ${JSON.stringify(x)}`);
      }
      await p.close();
    }
    t.check(`on phones from 320 to 430 the number never stands without its tag, at any text size, on ${what}`, found, []);
  }
}

// ---------- the banner on the menu ----------
async function banner(t) {
  const often = { 1: 'once', 2: 'twice' }[sale.rule.length] || `${sale.rule.length} times`;
  const slide = (big, what, href, tag) => ({ big, what, href, tag, art: true, inside: true, apart: true, clear: true });
  const want = { dots: true, two: [slide(weekly.range.toUpperCase(), 'A new deal every day', '/deals/#this-week', 'none'), slide(`${sale.percent}% OFF`, `${STORE}, ${often} a month`, t.on('events') ? '/events/' : '/deals/#this-week', weekly.sample ? '"Sample"' : 'none')] };
  for (const width of [1440, 1024, 768, 375, 320]) {
    const page = await t.visit(`/shop/?today=${SOON}`, { width });
    for (const i of [0, 1, 2]) {
      await page.eval(grow(i)); await t.sleep(150);
      // clear: the words end before the slanted edge of the first slide's picture, at the height of each; on the second
      // before its picture has faded in, or above the jars, whose lids begin at 29% of its height
      const s = await page.eval(`(() => {
        const r = (e) => e.getBoundingClientRect(), all = [...document.querySelectorAll('[data-banner-track] > li')], track = r(document.querySelector('[data-banner-track]')), dots = [...document.querySelectorAll('[data-slide-to]')].map(r);
        const hit = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
        return { dots: all.length === dots.length && dots.every((d) => (d.top + d.bottom) / 2 > track.bottom && d.bottom <= r(document.querySelector('.m-cats')).top + 0.5), two: all.slice(0, 2).map((li) => {
          const $ = (q) => li.querySelector(q), words = ['.m-slide__big', '.m-slide__what', '.m-slide__go'].map((q) => r($(q))), [big, what, go] = words, box = r(li), img = $('.m-slide__art img'), p = r(img), st = getComputedStyle(img), slant = /polygon\\(([\\d.]+)%/.exec(st.clipPath), faded = /([\\d.]+)%\\)$/.exec(st.maskImage);
          return { big: $('.m-slide__big').textContent, what: $('.m-slide__what').textContent, href: $('a').getAttribute('href'), tag: getComputedStyle($('.m-slide__big'), '::after').content, art: !!img, inside: words.every((x) => x.left >= box.left && x.right <= box.right && x.top >= box.top && x.bottom <= box.bottom), apart: !hit(big, go) && !hit(what, go) && what.top >= big.top,
            clear: words.every((x) => (slant ? x.right <= p.left + (slant[1] / 100) * p.width * (1 - (x.bottom - p.top) / p.height) : x.right <= p.left + (faded[1] / 100) * p.width || x.bottom <= p.top + 0.29 * p.height - 6)) };
        }) }; })()`);
      t.check(`/shop/ at ${width}, ${SIZES[i]}: the banner starts with today's deals and the store-wide sale, every word in its place, the dots below it`, s, want);
    }
    if (width === 1440 && weekly.sample) {
      await page.send('Accessibility.enable');
      const { root } = await page.send('DOM.getDocument'), { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.m-slide--storewide a' });
      const { nodes } = await page.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
      t.ok('a screen reader hears "Sample" right after the sale\'s number', new RegExp(`${sale.percent}% OFF\\s+Sample`).test(nodes[0].name.value), nodes[0].name.value);
    }
    await page.close();
  }
}

// ---------- the strip at every width, with larger text and long names ----------
async function stripFits(t, bar) {
  if (!bar) return;
  // content that ends past an edge of the screen, words smaller than 13px, a strip that is cut or too high
  const look = `(() => { const out = [], s = document.querySelector('[data-deal-strip]'); for (const e of [s, ...s.querySelectorAll('*')]) { const r = e.getBoundingClientRect(); if (r.width && r.height && !e.closest('.sr-only') && (r.right > innerWidth + 0.5 || r.left < -0.5)) out.push((e.className || e.tagName) + ' ' + Math.round(r.left) + '-' + Math.round(r.right)); if (e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.99) out.push('"' + e.textContent.trim() + '" is under 13px'); }
    if (document.documentElement.scrollWidth > innerWidth) out.push('the page is ' + document.documentElement.scrollWidth + ' wide'); if (s.offsetHeight > 48 || [...s.querySelectorAll('*')].some((e) => e.offsetWidth > 2 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible')) out.push('the strip is cut or too high'); return out; })()`;
  for (const width of [320, 375, 700, 768, 1024, 1200, 1440]) {
    const found = [];
    for (const url of ['/deals/', '/shop/', '/faq/']) {
      const page = await t.visit(`${url}?today=${plus(SOON, 1)}`, { width, settle: 300 });
      for (const long of [false, true]) {
        if (long) await page.eval("document.querySelectorAll('.deal-strip__names').forEach((e) => { e.textContent = 'Sample Cultivation Company, Sample Evergreen Collective and 3 more'; })");
        for (const i of [0, 1, 2]) { await page.eval(grow(i)); await t.sleep(120); found.push(...(await page.eval(look)).map((x) => `${url}, ${long ? 'long names, ' : ''}${SIZES[i]}: ${x}`)); }
      }
      await page.close();
    }
    t.check(`at ${width} the strip fits the screen, with normal and with larger text`, found, []);
  }
}
