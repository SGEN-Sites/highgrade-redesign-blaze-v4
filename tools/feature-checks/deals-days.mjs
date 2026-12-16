// deals-days.mjs - the week's deals one day at a time, above the home hero (feat-deals-days.mjs, deals-days.js), and the
// preview control that shows this view and the whole week (deals.switcher in features.json). Both ship only when they are
// needed. While the whole week is the view that was picked, nothing of them may be in the build, and the checks below run on
// a copy of the site that shows both views, so this one still works for whoever turns it on again.
// What a visitor should see is worked out here from src/content/weekly-deals.json and the switches in features.json, so this
// file still holds when the real deals arrive, when a view is picked and when a part is switched off. The day is fixed with
// ?today=. The seven seconds run twenty times as fast, except the first time.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { daysView } from '../../src/theme/feat-deals-days.mjs';
import { another } from './switches.mjs';

export const title = 'deals-days';
const json = (f) => JSON.parse(fs.readFileSync(new URL('../../src/content/' + f, import.meta.url), 'utf8'));
const weekly = json('weekly-deals.json'), { view, switcher } = json('features.json').deals;
const { days, storewide: sale } = weekly;
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---------- the calendar, worked out again. A date is '2026-12-16' ----------
const plus = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (s) => new Date(s + 'T00:00:00Z').getUTCDay();
const ahead = (s, n) => Array.from({ length: n }, (_, i) => plus(s, i));
const isSale = (s) => sale.rule.some((r) => r.weekday === dow(s) && r.nth === Math.ceil(Number(s.slice(8)) / 7));
const words = (s, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(new Date(s + 'T00:00:00Z'));
const short = (s) => words(s, { month: 'short', day: 'numeric' }); // Dec 17
const nextSale = (s) => words(ahead(s, 400).find(isSale), { weekday: 'long', month: 'long', day: 'numeric' });
const dealOf = (s) => days.find((d) => d.weekday === dow(s));
const coming = (weekday, today) => ahead(today, 7).find((s) => dow(s) === weekday); // the date that weekday has next
// an ordinary day with a sale in its week, two days ahead or more; the sale day after it; a day with no sale in its week (not
// every rule has one); the ordinary day with the most brands
const SOON = ahead('2026-12-16', 400).find((s) => !isSale(s) && !isSale(plus(s, 1)) && ahead(s, 7).some(isSale));
const SALE = ahead(SOON, 7).find(isSale), PLAIN = ahead(SALE, 90).find((s) => !ahead(s, 7).some(isSale));
const MOST = ahead(SOON, 60).find((s) => !isSale(s) && dealOf(s).brands.length === Math.max(...days.map((d) => d.brands.length)));
const at = (today, v = 'days') => `/?today=${today}&deals=${v}`;

// what a visitor sees of the section right now
const TOOLS = `window.dd = (() => {
  const root = document.querySelector('[data-deals-days]'), q = (s) => root.querySelector(s), qq = (s) => [...root.querySelectorAll(s)];
  const seen = (e) => !!e && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 2;
  const text = (e) => (e ? e.innerText.replace(/\\s+/g, ' ').trim() : '');
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY, w: r.width, h: r.height }; };
  const slides = () => qq('[role=tabpanel]').filter(seen);
  const slide = () => slides()[0];
  const tab = () => q('[role=tab][aria-selected=true]');
  const parts = (s) => [...slide().querySelectorAll(s)].filter(seen);
  // words that reach out of the box they stand in. A line of text is measured as tall as its font allows for; its capitals
  // take up this part of that height
  const cut = (e) => { const b = e.getBoundingClientRect(), w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim() || !seen(n.parentElement)) continue; const r = document.createRange(), [up, down] = /^"?NATS/.test(getComputedStyle(n.parentElement).fontFamily) ? [0.387, 0.634] : [0.2, 0.8]; r.selectNodeContents(n); for (const c of r.getClientRects()) if (c.left < b.left - 0.5 || c.right > b.right + 0.5 || c.top + c.height * up < b.top || c.top + c.height * down > b.bottom) return true; } return false; };
  // words broken in the middle: a line ends where the text has no space and no hyphen
  const torn = (e) => { const n = [...e.childNodes].find((x) => x.nodeType === 3), r = document.createRange(); let last = null; for (let i = 0; i < n.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const c = r.getClientRects()[0]; if (!c || !c.width) continue; if (last !== null && c.top > last + 2 && !/[\\s-]/.test(n.data[i - 1])) return true; last = c.top; } return false; };
  // the end of a change of day, without the wait
  const settle = () => document.getAnimations().forEach((a) => { if (/^dd-(in|out)$/.test(a.animationName)) a.finish(); });
  // the edges of what is painted of a word, not of its box: a letter starts a little inside it
  const ink = (e) => { const c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(e); c.font = s.fontSize + ' NATS'; const m = c.measureText(text(e)), r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return { l: b.left - m.actualBoundingBoxLeft, r: b.left + m.actualBoundingBoxRight }; };
  return { root, q, qq, seen, text, box, slides, slide, tab, parts, cut, torn, settle, ink,
    day: () => slides().map((s) => weekdays[s.dataset.day]).join('+'),
    // the day on show and everything that says today or a date. Phones have no room for the weekday over the day's name
    says: () => ({ day: dd.day(), tab: weekdays[tab().dataset.day], shop: text(q('[data-dd-shop]')), remind: q('[data-remind-day]') ? q('[data-remind-day]').dataset.remindDay : '', kicker: text(parts('.dd__k')[0]), number: parts('.dd__big').map(text).join(), what: parts('.dd__brand, .dd__all-t').map(text),
      names: qq('[role=tab]').map((b) => b.getAttribute('aria-label')), dates: qq('[data-dd-date]').map((e) => e.textContent), sale: text(q('[data-dd-sale]')) }),
  };
})(); const weekdays = ${JSON.stringify(NAMES)}; true`;
const UP = (s) => s.toUpperCase();
// what it should say, with the day of date \`s\` on show while today is \`today\`
const says = (s, today, remind) => ({
  day: NAMES[dow(s)], tab: NAMES[dow(s)], shop: s === today ? "SHOP TODAY'S DEALS" : 'BROWSE THE MENU', remind: remind ? String(dow(s)) : '',
  kicker: UP(s === today ? `Today ${dealOf(s).day}` : `${dealOf(s).day}, ${short(s)}`),
  number: `${isSale(s) ? sale.percent : dealOf(s).percent}% OFF`, what: isSale(s) ? ['THE ENTIRE STORE'] : dealOf(s).brands.map(UP),
  names: days.map((d) => { const x = coming(d.weekday, today); return `${d.day}${x === today ? ', today' : ''}, ${isSale(x) ? `${sale.percent}% sale, the entire store` : `${d.percent}% off`}`; }),
  dates: days.map((d) => { const x = coming(d.weekday, today); return x === today ? '' : short(x); }),
  sale: `${sale.title}: ${sale.line}, ${isSale(today) ? 'today' : nextSale(today)}`,
});
// setTimeout twenty times as fast from 5 seconds up, for the page that loads next: a day lasts 350 ms
const FAST = "{ const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms >= 5000 ? ms / 20 : ms, ...a); }";
const BEAT = 350;

export async function run(t) {
  if (!t.on('deals') || !(switcher || view !== 'week')) {
    const files = ['css/feat-deals-days.css', 'js/deals-days.js'].filter((f) => fs.existsSync(path.join(t.dir, 'assets', f)));
    t.check(`${t.on('deals') ? 'the whole week is the view that was picked' : 'switched off'}: nothing of this one is on the home page, and its files do not ship`, [/data-deals-days|class="dd|deals-days\.(css|js)/.test(t.read('index.html')), files], [false, []]);
    if (t.on('deals')) await onACopy(t);
    return;
  }
  if (switcher) await control(t);
  const remind = t.on('leadMagnets'); // the second button
  const open = async (path, o = {}) => {
    const p = await t.visit(path, { settle: 500, ...o });
    if (o.fast || o.before) { await p.send('Page.addScriptToEvaluateOnNewDocument', { source: (o.before || '') + (o.fast ? FAST : '') }); await p.send('Page.reload'); await t.sleep(1100); }
    await p.eval(TOOLS);
    return p;
  };
  const look = (p) => p.eval('dd.says()');
  const want = (s, today) => says(s, today, remind);
  const button = (weekday) => `[data-deals-days] [role=tab][data-day="${weekday}"]`;
  const show = async (p, weekday) => { await p.eval(`dd.q('[role=tab][data-day="${weekday}"]').click(); dd.settle()`); };
  const mouse = (p, x, y) => p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const over = async (p, sel) => mouse(p, ...await p.eval(`(() => { scrollTo({ top: 0, behavior: 'instant' }); const r = dd.q('${sel}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`));
  // does it stand still for three days?
  const still = async (p) => { const a = await p.eval('dd.tab().dataset.day'); await t.sleep(BEAT * 3.4); return a === await p.eval('dd.tab().dataset.day'); };
  const moves = async (p) => !(await still(p));
  const pause = (p) => p.eval("(() => { const b = dd.q('[data-dd-pause]'); return [dd.seen(b), b.getAttribute('aria-label')]; })()");
  // the keyboard comes in from what stands before it on the page
  const tabIn = async (p) => { const inside = await p.eval("(() => { const f = [...document.querySelectorAll('a[href], button')].filter((e) => e.tabIndex >= 0 && !e.disabled && e.checkVisibility({ visibilityProperty: true }) && !e.closest('dialog, [hidden], [inert]')), e = f[f.indexOf(dd.q('[data-dd-pause]')) - 1]; e.focus(); return dd.root.contains(e); })()"); await p.key('Tab'); return !inside; };
  const focused = (p) => p.eval("(() => { const e = document.activeElement; return dd.root.contains(e) ? e.getAttribute('aria-label') || dd.text(e) : 'elsewhere'; })()");
  const ctx = (leadMagnets, w = weekly) => ({ weekly: w, features: { deals: { on: true }, leadMagnets: { on: leadMagnets } } });

  // ---------- the files ----------
  const html = t.read('index.html');
  t.ok('its stylesheet and script are on the home page', /feat-deals-days\.css/.test(html) && /deals-days\.js/.test(html));
  t.ok('no address is written into the script', !/(['"`])\/[^*/]/.test(t.read('assets/js/deals-days.js')));
  t.check('the reminder button is there only while the lead magnets are on, and names no day before the script has run', [true, false].map((v) => (daysView(ctx(v)).match(/data-remind-day="[^"]*"/g) || []).join()), ['data-remind-day=""', '']);

  // ---------- desktop ----------
  let p = await open(at(SOON));
  t.check("today's deal shows first, alone", await look(p), want(SOON, SOON));
  t.check('one h2 in the view, and the one h1 of the page is not in it', await p.eval("[dd.qq('h2').length, dd.qq('h1').length, document.querySelectorAll('h1').length]"), [1, 0, 1]);
  t.check('seven day buttons, each with its percentage', await p.eval("dd.qq('[role=tab]').map((b) => (/\\d+%/.exec(dd.text(b)) || [''])[0])"), days.map((d) => `${isSale(coming(d.weekday, SOON)) ? sale.percent : d.percent}%`));
  t.check('one of them is marked as today', await p.eval("dd.qq('[role=tab]').filter((b) => /today/i.test(dd.text(b))).map((b) => b.dataset.day)"), [String(dow(SOON))]);
  t.check('and the one of the sale day says so', await p.eval("dd.qq('[role=tab]').filter((b) => /sale/i.test(dd.text(b))).map((b) => b.dataset.day)"), days.filter((d) => isSale(coming(d.weekday, SOON))).map((d) => String(d.weekday)));
  const big = await p.eval(`(() => { const e = dd.parts('.dd__big')[0], s = getComputedStyle(e), size = parseFloat(s.fontSize);
    const other = Math.max(...[...document.querySelectorAll('body *')].filter((x) => !dd.slide().contains(x) && dd.seen(x) && [...x.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((x) => parseFloat(getComputedStyle(x).fontSize)));
    return { vw: size / innerWidth * 100, font: s.fontFamily.split(',')[0].replace(/["']/g, ''), colour: s.color, times: size / other }; })()`);
  t.ok('the percentage is NATS, red, at least 15vw and twice as large as anything else on the page', big.font === 'NATS' && big.colour === 'rgb(188, 36, 38)' && big.vw >= 15 && big.times >= 2, JSON.stringify(big));
  t.check(`the button${remind ? 's lead to the menu and to the reminder' : ' leads to the menu'}`, await p.eval("[dd.q('[data-dd-shop]').getAttribute('href'), ...dd.qq('[data-remind-day]').map((b) => b.dataset.open)]"), ['/shop/', ...(remind ? ['m-remind'] : [])]);
  const first = await p.eval("({ bottom: dd.box(dd.root).b, hero: dd.box(document.querySelector('.h-hero')).t })");
  t.ok('the first screen holds the whole deal and the top of the hero (1440x900)', first.bottom <= 900 && first.hero <= 900 - 48, JSON.stringify(first));
  // the week on its buttons, and what stays the same while the days change
  const heights = [], places = [], flush = [], rows = [];
  for (const d of days) {
    const s = coming(d.weekday, SOON);
    await p.click(button(d.weekday)); await p.eval('dd.settle()');
    t.check(`${d.day}: its button shows it, with ${isSale(s) ? 'the entire store' : `all ${d.brands.length} brands`}`, await look(p), want(s, SOON));
    heights.push(await p.eval("Math.round(document.querySelector('[data-deals]').offsetHeight)"));
    places.push(await p.eval("dd.qq('.btn').map((b) => [Math.round(dd.box(b).l), Math.round(dd.box(b).r)]).join()"));
    flush.push(await p.eval("(() => { const w = dd.box(dd.root), a = dd.ink(dd.parts('.dd__day-s, .dd__day-f').find((e) => e.offsetWidth > 2)), b = dd.ink(dd.parts('.dd__big')[0]); return Math.max(Math.abs(a.l - w.l), Math.abs(b.r - w.r)); })()"));
    rows.push(await p.eval("(() => { const w = dd.box(dd.root), b = dd.parts('.dd__brand, .dd__all').map(dd.box); return new Set(b.map((x) => Math.round(x.w) + 'x' + Math.round(x.h) + '@' + Math.round(x.t))).size === 1 && Math.abs(b[0].l - w.l) < 1 && Math.abs(b[b.length - 1].r - w.r) < 1; })()"));
  }
  t.check('the section is as tall on every day, and its buttons stay where they are', [new Set(heights).size, new Set(places).size], [1, 1]);
  t.ok('the line runs from edge to edge on every day', flush.every((x) => x <= 3), flush.map((x) => x.toFixed(1)).join(' '));
  t.ok('the tiles are equal and fill one row on every day', rows.every(Boolean), rows.join(' '));
  // previous, next, the ends of the week: the last day is on show
  const [A, B, Z] = [days[0].day, days[1].day, days[6].day], day = () => p.eval('dd.day()');
  await p.click('[data-dd-next]'); await p.eval('dd.settle()'); const after = await day(); await p.click('[data-dd-prev]'); await p.eval('dd.settle()');
  t.check(`next after ${Z} is ${A}, and previous leads back`, [after, await day()], [A, Z]);
  const keys = async (k) => { await p.key(k); await t.sleep(60); return p.eval("[weekdays[document.activeElement.dataset.day], dd.tab() === document.activeElement, dd.qq('[role=tab][tabindex=\"0\"]').length]"); };
  await p.eval('dd.tab().focus()');
  t.check('arrow keys move between the day buttons and wrap', [await keys('ArrowRight'), await keys('ArrowRight'), await keys('ArrowLeft')], [[A, true, 1], [B, true, 1], [A, true, 1]]);
  for (const modifiers of [1, 2, 4, 8]) for (const type of ['keyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39, modifiers });
  t.check('not with Alt, Ctrl, Cmd or Shift held: those belong to the browser', await day(), A);
  await p.close();

  // ---------- the days go by ----------
  p = await open(at(SOON));
  await t.sleep(6000); const before = await day();
  await t.sleep(2600);
  t.check('after seven seconds the next day comes', [before, await day()], [NAMES[dow(SOON)], NAMES[dow(plus(SOON, 1))]]);
  await p.close();
  p = await open(at(SOON), { fast: true });
  const order = async (n) => { const seen = []; for (let i = 0; i < 90 && seen.length < n; i++) { const d = await p.eval('weekdays[dd.tab().dataset.day]'); if (seen[seen.length - 1] !== d) seen.push(d); await t.sleep(50); } return seen; };
  const seen = await order(8), from = days.findIndex((d) => d.day === seen[0]);
  t.check(`in order, past ${Z} to ${A}`, seen, Array.from({ length: 8 }, (_, i) => days[(from + i) % 7].day));
  t.ok('control: left alone, it moves', await moves(p));
  await over(p, '.dd__stage'); t.ok('the pointer over it holds it', await still(p));
  await mouse(p, 5, 5); t.ok('it goes on when the pointer leaves', await moves(p));
  await p.eval("document.getElementById('h-flowers-h').scrollIntoView({ block: 'center', behavior: 'instant' })"); await t.sleep(200);
  t.ok('it waits while it is off the screen', await still(p));
  await p.eval("scrollTo({ top: 0, behavior: 'instant' })"); await t.sleep(200);
  t.check('a pause button', await pause(p), [true, 'Pause']);
  await p.click('[data-dd-pause]'); await mouse(p, 5, 5);
  t.ok('it stops the days for good', await still(p)); t.check('and turns into play', await pause(p), [true, 'Play']);
  await p.click('[data-dd-pause]'); t.ok('play starts them again, with the pointer still on it', await moves(p));
  await over(p, '[data-dd-shop]'); t.ok('and once the pointer goes to another button, they hold still under it', await still(p));
  await mouse(p, 5, 5); t.ok('until it leaves', await moves(p));
  await p.click(button(days[3].weekday)); await mouse(p, 5, 5);
  t.ok('a click on a day stops them for good', await still(p));
  await p.close();
  // the keyboard
  p = await open(at(SOON), { fast: true });
  t.check('the keyboard meets the pause button first, before anything that moves', [await tabIn(p), await p.eval("document.activeElement === dd.q('[data-dd-pause]') && !!(document.activeElement.compareDocumentPosition(dd.q('.dd__stage')) & 4)")], [true, true]);
  t.ok('the days have stopped for it', await still(p)); t.check('and the button says play', await pause(p), [true, 'Play']);
  await p.eval('document.activeElement.blur()'); t.ok('they do not start again by themselves when it leaves', await still(p));
  await tabIn(p); await p.key(' ', 'Space'); t.ok('only play starts them', await moves(p));
  await p.key('Tab'); t.check('the next stop is another of its buttons', await focused(p), 'Previous day'); t.ok('and they have stopped again', await still(p));
  await p.close();
  // no motion wanted: by the system, or by the accessibility panel
  p = await open(at(SOON), { fast: true });
  await p.eval("document.documentElement.setAttribute('data-a11y-motion', ''); document.dispatchEvent(new CustomEvent('hg-motion')); true");
  t.ok('"Stop motion" stops them', await still(p)); t.check('and takes the pause button away', (await pause(p))[0], false);
  await p.eval("document.documentElement.removeAttribute('data-a11y-motion'); document.dispatchEvent(new CustomEvent('hg-motion')); true");
  t.ok('and they go on without it', await moves(p));
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await t.sleep(100);
  t.ok('reduced motion stops them', await still(p));
  await p.click('[data-dd-next]'); t.check('and the buttons still work, at once', await p.eval("dd.slides().length === 1 && dd.slide().getAnimations({ subtree: true }).length"), 0);
  await p.close();
  // the first paint: before its script has run (here: never) today's deal is there, alone, with its button filled
  p = await open(at(SALE));
  await p.send('Network.setBlockedURLs', { urls: ['*deals-days.js*'] }); await p.send('Page.reload'); await t.sleep(1100); await p.eval(TOOLS);
  t.check('today is on show before the script has run', await p.eval("[dd.day(), dd.parts('.dd__all-t').map(dd.text).join(), dd.qq('[role=tab]').filter((b) => getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)').map((b) => b.dataset.day).join()]"), [NAMES[dow(SALE)], 'THE ENTIRE STORE', String(dow(SALE))]);
  await p.close();
  // the 21+ question covers the page: today's deal keeps its whole seven seconds for afterwards
  p = await open(at(SOON), { fast: true, age: false });
  await p.eval("localStorage.removeItem('highgrade-age-ok')"); await p.send('Page.reload'); await t.sleep(1100); await p.eval(TOOLS);
  t.ok('it waits behind the 21+ question', await p.eval("document.documentElement.classList.contains('gate-open')") && await still(p));
  // answered without a mouse, as on a phone: a pointer on its way would start them by itself
  await p.eval("document.querySelector('[data-age-yes]').click()"); t.check("today's deal is still there", await day(), NAMES[dow(SOON)]);
  t.ok('and moves on after the answer', await moves(p));
  await p.close();
  // the other view, while the client can switch
  if (switcher) {
    p = await open(at(SOON, 'week'), { fast: true });
    t.check('with the whole week on show this view is gone', await p.eval('dd.seen(dd.root)'), false);
    t.ok('and stands still', await still(p));
    await p.click('[data-deals-to="days"]'); t.ok('back here, it moves', await moves(p));
    await p.eval("document.querySelector('[data-dd-next]').click()"); await t.sleep(1700);
    await p.click('[data-deals-to="week"]'); await p.eval("document.querySelector('[data-deals-to=\"days\"]').click()"); await t.sleep(60);
    t.check('and nothing flies in again when it comes back', await p.eval("[dd.slides().length, document.getAnimations().filter((a) => /^dd-(in|out)$/.test(a.animationName)).length]"), [1, 0]);
    await p.close();
  }

  // ---------- other weeks ----------
  p = await open(at(SALE));
  t.check('on a sale day the sale comes first', await look(p), want(SALE, SALE));
  await p.close();
  if (PLAIN) {
    p = await open(at(PLAIN)); await show(p, dow(SALE));
    t.check(`a ${NAMES[dow(SALE)]} without a sale has its own brands`, await look(p), want(coming(dow(SALE), PLAIN), PLAIN));
    await p.close();
  }

  // ---------- the page stays open past midnight in Los Angeles: deals.js fires "hg-day" ----------
  // its clock stands at 23:30 there (07:30 UTC in winter) on the eve of the sale, until a night moves it on to 00:30
  const [y, m, d] = SALE.split('-').map(Number), EVE = plus(SALE, -1), DAY2 = plus(SALE, 1), DAY3 = plus(SALE, 2);
  const CLOCK = `{ const R = Date, start = R.now(); window.__at = R.UTC(${y}, ${m - 1}, ${d}, 7, 30); window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(window.__at + R.now() - start); } static now() { return window.__at + R.now() - start; } };
    try { localStorage.setItem('highgrade-blaze-v4-age-ok-at', String(Date.now())); } catch (e) {} // the 21+ answer is kept for a week, by this clock
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !!window.__away });
    window.__night = (away) => { const tell = () => document.dispatchEvent(new Event('visibilitychange')); if (away) { window.__away = true; tell(); } window.__at += window.__later ? 864e5 : 36e5; window.__later = true; window.__away = false; tell(); }; }`;
  const eve = (fast) => open('/?deals=days', { before: CLOCK, fast });
  const night = (away) => `__night(${!!away})`, quiet = "dd.q('.dd__stage').getAttribute('aria-live')", sweeps = "document.getAnimations().filter((a) => /^dd-(in|out)$/.test(a.animationName)).length";
  // paused with the mouse, which then goes away (the button keeps the focus, without a ring). At the real pace, so today is there
  p = await eve(); await p.click('[data-dd-pause]'); await mouse(p, 5, 5);
  t.check('paused, the tab left and come back to: from an ordinary day to the sale', [await look(p), await p.eval(`${night(true)}; dd.says()`)], [want(EVE, EVE), want(SALE, SALE)]);
  t.check('and from the sale to the day after, with the tab in front: at once, without a sweep, and nothing is read out', await p.eval(`${night()}; [dd.says(), ${sweeps}, ${quiet}]`), [want(DAY2, DAY2), 0, 'off']);
  await t.sleep(1800); t.check('what the visitor asks for is read out again after that', await p.eval(quiet), 'polite');
  t.check('and it is still paused', await pause(p), [true, 'Play']);
  await over(p, '[data-dd-shop]');
  t.check('not under a pointer: the day stays, its words are right', await p.eval(`${night()}; dd.says()`), want(coming(dow(DAY2), DAY3), DAY3));
  await mouse(p, 5, 5); await t.sleep(80); t.check('and gives way when the pointer has left', await look(p), want(DAY3, DAY3));
  await p.close();
  // while the days go by: two days after the new one is on show when it begins
  const when = (weekday, js) => p.eval(`new Promise((r) => { const w = setInterval(() => { if (dd.tab().dataset.day === '${weekday}') { clearInterval(w); r((() => { ${js} })()); } }, 8); })`);
  p = await eve(true);
  t.check('while the days go by, the tab left and come back to: the sale is there', await when(dow(DAY3), `${night(true)}; return dd.says();`), want(SALE, SALE));
  t.ok('and they go on from there', await moves(p));
  const two = plus(DAY2, 2);
  const LOG = "window.__seen = [dd.tab().dataset.day]; new MutationObserver(() => { const x = dd.tab().dataset.day; if (x !== __seen[__seen.length - 1]) __seen.push(x); }).observe(dd.root, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] })";
  t.check('with the tab in front nothing jumps: the words are right at once', await when(dow(two), `${LOG}; ${night()}; return [dd.says(), ${quiet}];`), [want(two, DAY2), 'off']);
  await t.sleep(BEAT * 3); t.check('and the next change brings the new day, the one after it follows', await p.eval('__seen.slice(0, 3).map((x) => weekdays[x])'), [two, DAY2, DAY3].map((x) => NAMES[dow(x)]));
  await p.close();
  // the visitor's own choice, and the keyboard
  p = await eve(true); await show(p, dow(DAY3));
  t.check('a day the visitor has picked stays, and only its words follow', await p.eval(`${night(true)}; dd.says()`), want(DAY3, SALE));
  await show(p, dow(DAY2)); t.check('also when it is the day that begins', await p.eval(`${night(true)}; dd.says()`), want(DAY2, DAY2));
  await tabIn(p);
  t.check('with the keyboard in it the day stays too', await p.eval(`${night()}; dd.says()`), want(coming(dow(DAY2), DAY3), DAY3));
  await p.eval('document.activeElement.blur()'); await t.sleep(80); t.check('and gives way when the keyboard has left', await look(p), want(DAY3, DAY3));
  await p.close();

  // ---------- every width ----------
  const FIT = `(() => {
    const w = dd.box(dd.root), bad = [], tiles = dd.parts('.dd__brand, .dd__all').map(dd.box), rows = new Map();
    for (const b of tiles) rows.set(Math.round(b.t), [...(rows.get(Math.round(b.t)) || []), b]);
    const all = [...rows.values()];
    for (const r of all) { if (Math.abs(r[0].l - w.l) > 1 || Math.abs(r[r.length - 1].r - w.r) > 1) bad.push('a row of tiles is not full'); if (Math.max(...r.map((b) => b.w)) - Math.min(...r.map((b) => b.w)) > 1) bad.push('tiles of one row differ in width'); r.forEach((b, i) => { if (i && b.l - r[i - 1].r < 7.5) bad.push('tiles closer than 8px'); }); }
    if (Math.max(...tiles.map((b) => b.h)) - Math.min(...tiles.map((b) => b.h)) > 1) bad.push('tiles differ in height');
    all.forEach((r, i) => { if (i && r[0].t - all[i - 1][0].b < 7.5) bad.push('rows closer than 8px'); });
    for (const e of dd.qq('a, button')) { const b = dd.box(e); if (dd.seen(e) && (b.w < 43.5 || b.h < 43.5)) bad.push('small target ' + dd.text(e) + ' ' + Math.round(b.w) + 'x' + Math.round(b.h)); if (dd.seen(e) && (b.l < -0.5 || b.r > innerWidth + 0.5)) bad.push('off the screen: ' + dd.text(e)); if (dd.seen(e) && dd.cut(e)) bad.push('words cut off: ' + dd.text(e)); }
    for (const e of dd.qq('.btn')) { const r = document.createRange(), n = e.querySelector('[data-dd-label]') || e; r.selectNodeContents(n); if (new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size > 1) bad.push('a label in two lines: ' + dd.text(e)); }
    for (const e of dd.parts('.dd__brand, .dd__all')) if (dd.cut(e)) bad.push('a name does not fit: ' + dd.text(e));
    for (const e of dd.parts('.dd__brand')) if (dd.torn(e)) bad.push('a name broken inside a word: ' + dd.text(e));
    for (const e of dd.qq('*')) if (dd.seen(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13) bad.push('text under 13px: ' + dd.text(e));
    const b = dd.ink(dd.parts('.dd__big')[0]); if (Math.abs(b.r - w.r) > 3) bad.push('the percentage stops ' + Math.round(w.r - b.r) + 'px before the edge');
    if (document.documentElement.scrollWidth > innerWidth) bad.push('sideways scroll ' + document.documentElement.scrollWidth);
    return [...new Set(bad)];
  })()`;
  const LARGE = "document.documentElement.style.fontSize = '125%'; document.documentElement.setAttribute('data-a11y-text', '2'); true";
  // brands with words of 13 to 15 letters, seven to a day, in the page as the build would write them
  const LONG = daysView(ctx(remind, { ...weekly, days: days.map((x) => ({ ...x, brands: ['Pharmaceuticals', 'Extraordinary Gardens', 'West Coast Cure', "Grandmother's Kitchen", 'Connected', 'Cannabiotechnix', 'High-Altitude Apothecary'] })) }));
  // 414 and 912: where a name in two lines once made its row taller. At the accessibility panel's largest text too
  for (const [width, height, large] of [[320, 568], [375, 812], [414, 896], [768, 1024], [912, 1368], [1024, 768], [1200, 800], [1440, 900], [320, 568, true], [360, 740, true], [430, 932, true], [768, 1024, true], [1024, 768, true], [1440, 900, true]]) {
    p = await open(at(SOON), { width, height });
    const size = () => p.eval("parseFloat(getComputedStyle(dd.parts('.dd__brand')[0]).fontSize)"), normal = await size();
    if (large) await p.eval(LARGE);
    const bad = [], tall = new Set(), where = `${width}${large ? ', largest text' : ''}`;
    if (large && (width < 768 || t.on('access'))) t.ok(`${where}: the names of the brands grow too`, (await size()) > normal * 1.04, `${normal} to ${await size()}`);
    for (const x of days) {
      await p.eval(`dd.q('[role=tab][data-day="${x.weekday}"]').click()`); await t.sleep(120);
      if (await p.eval('document.documentElement.scrollWidth > innerWidth')) bad.push(`${x.day}: sideways scroll on the way`);
      await p.eval('dd.settle()'); bad.push(...(await p.eval(FIT)).map((b) => `${x.day}: ${b}`)); tall.add(await p.eval("document.querySelector('[data-deals]').offsetHeight"));
    }
    t.ok(`${where}: full rows, equal tiles, targets of 44px, nothing cut off, no sideways scroll, on all seven days`, !bad.length, bad.slice(0, 12).join('\n       '));
    t.check(`${where}: the page does not jump when the day changes`, tall.size, 1);
    await p.eval(`dd.root.outerHTML = ${JSON.stringify(LONG)}; true`); await p.eval(TOOLS.replace('const weekdays', 'window.weekdays')); await t.sleep(80);
    t.check(`${where}: long names stay whole, in their tiles`, await p.eval(FIT), []);
    await p.close();
  }

  // ---------- phones ----------
  p = await open(at(MOST), { width: 375, height: 812 });
  const phone = await p.eval("({ brands: dd.parts('.dd__brand').length, button: dd.box(dd.q('[data-dd-shop]')).b, big: parseFloat(getComputedStyle(dd.parts('.dd__big')[0]).fontSize) / innerWidth * 100, day: dd.text(dd.parts('.dd__day-f')[0]) })");
  t.ok(`the first screen holds the day, the percentage, all ${dealOf(MOST).brands.length} brands and the first button (375x812)`, phone.brands === dealOf(MOST).brands.length && phone.button <= 812 && phone.day === UP(dealOf(MOST).day), JSON.stringify(phone));
  t.ok('the percentage is still huge', phone.big >= 25, phone.big);
  t.check('the buttons are as wide as the page, under each other', await p.eval("[...dd.root.querySelectorAll('.btn')].map((b) => Math.round(dd.box(b).w - dd.box(dd.root).w))"), remind ? [0, 0] : [0]);
  await p.close();
  p = await open(at(SALE), { width: 375, height: 812 });
  t.check(`a sale's first screen ${weekly.sample ? 'says that it is a sample' : 'has no word of a sample'}`, await p.eval("dd.parts('.dd__all *').filter((e) => /^sample$/i.test(dd.text(e)) && dd.box(e).b <= innerHeight).length"), weekly.sample ? 1 : 0);
  await p.close();
  // the day on show has a box of its own and a ring inside it, also where the buttons are narrowest
  for (const width of [320, 375, 430]) {
    p = await open(at(SOON), { width, height: 812 });
    await show(p, dow(plus(SOON, 1))); await p.eval('dd.tab().focus()'); await p.key('ArrowLeft'); await p.key('ArrowRight'); await t.sleep(250);
    const ring = await p.eval("(() => { const b = dd.tab(), s = getComputedStyle(b), i = getComputedStyle(b, '::before'), r = document.createRange(); r.selectNodeContents(dd.qq('[role=tab]').find((x) => /today/i.test(dd.text(x))).querySelector('.dd__today')); return { inset: parseFloat(i.left), out: -parseFloat(s.outlineOffset) - parseFloat(s.outlineWidth), ring: s.outlineColor, box: i.backgroundColor, apart: dd.box(b).l + parseFloat(i.left) - r.getBoundingClientRect().right }; })()");
    t.ok(`${width}: the black box stays within its button, clear of "Today" beside it, with the focus ring inside`, ring.inset >= 0 && ring.out >= ring.inset + 1 && ring.ring !== ring.box && ring.apart >= 1.5, JSON.stringify(ring));
    await p.close();
  }
  p = await open(at(SOON), { width: 375, height: 812, fast: true });
  const finger = async (x1, x2, y2 = 0) => { const top = await p.eval("(() => { scrollTo({ top: 0, behavior: 'instant' }); const r = dd.q('.dd__stage').getBoundingClientRect(); return r.top + r.height / 2; })()"); await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: top }] }); for (const k of [0.3, 0.6, 1]) await p.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * k, y: top + y2 * k }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await t.sleep(400); };
  await show(p, dow(SOON));
  await finger(300, 80); t.check('a swipe to the left brings the next day', await day(), NAMES[dow(plus(SOON, 1))]);
  await finger(80, 300); t.check('and one to the right the day before', await day(), NAMES[dow(SOON)]);
  const touch = "getComputedStyle(dd.q('.dd__stage')).touchAction";
  await p.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 }); await t.sleep(250);
  const near = await p.eval(`[visualViewport.scale, ${touch}]`); await finger(300, 80);
  t.check('zoomed in, a finger moves the view and not the day', [...near, await day()], [2, 'auto', NAMES[dow(SOON)]]);
  await p.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }); await t.sleep(250);
  t.check('and zoomed out again the swipe is back', await p.eval(`[visualViewport.scale, ${touch}]`), [1, 'pan-y pinch-zoom']);
  await p.close();
  p = await open(at(SOON), { width: 375, height: 812, fast: true });
  t.ok('control: on a phone it moves too', await moves(p));
  // the page moves a little under the finger: no tap, no click
  await finger(200, 200, -40); await p.eval("scrollTo({ top: 0, behavior: 'instant' })"); await t.sleep(200); t.ok('a touch stops it', await still(p));
  await p.close();
}

// ---------- the same checks on a copy of the site that shows both views ----------
async function onACopy(t) {
  const site = await another(t, (json) => json('features.json', (f) => { f.deals.switcher = true; }));
  try {
    const said = await new Promise((res) => {
      const run = spawn(process.execPath, ['tools/features-check.mjs', '--base', site.base, '--dir', 'dist', '--only', 'deals-days', ...site.flags], { cwd: site.root });
      let out = '';
      for (const s of [run.stdout, run.stderr]) s.on('data', (d) => { out += d; });
      run.on('close', () => res(out));
    });
    for (const [, good, name, more] of said.matchAll(/^(ok  |FAIL) [\w-]+: (.*)\n((?: {4,}.*\n)*)/gm)) t.ok('with both views: ' + name, good === 'ok  ', more.trim());
    t.ok('with both views: the checks ran to their end', /^features-check: \d{2,} checks, \d+ failed$/m.test(said), said.slice(-400));
  } finally { site.end(); }
}

// ---------- the preview control: one of two views, by the address, the choice of this visit or the setting ----------
const KEY = 'highgrade-blaze-v4-deals-view', other = view === 'week' ? 'days' : 'week';
const shownView = `[...document.querySelectorAll('[data-deals] > [data-deals-view]')].filter((e) => e.getClientRects().length).map((e) => e.dataset.dealsView)`;
// larger text, the way the accessibility panel sets it; without that panel the root size alone
const SIZES = ['normal text', 'larger text', 'the largest text'];
const grow = (i) => `(() => { const h = document.documentElement; if (${i}) h.setAttribute('data-a11y-text', '${i}'); else h.removeAttribute('data-a11y-text'); h.style.fontSize = ['', '112.5%', '125%'][${i}]; })()`;
// the same tab on another address, without some of the scripts
async function again(page, url, { block } = {}) {
  await page.send('Network.enable');
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Network.setBlockedURLs', { urls: block || [] });
  await page.send('Page.navigate', { url });
  await new Promise((r) => { setTimeout(r, 900); });
}
async function control(t) {
  let p;
  for (const [what, url, o, want] of [
    ['the address', `/?deals=${other}`, {}, other],
    ['the choice of this visit', '/', { session: { [KEY]: other } }, other],
    ['the address before the choice of this visit', `/?deals=${view}`, { session: { [KEY]: other } }, view],
    ['the setting when neither names a view', '/?deals=month', { session: { [KEY]: 'year' } }, view],
  ]) {
    p = await t.visit(url, o);
    t.check(`the view follows ${what}`, await p.eval(shownView), [want]);
    await p.close();
  }
  p = await t.visit(`/?deals=${other}`);
  await again(p, t.base + '/');
  t.check('a shared link keeps its view for the rest of the visit', await p.eval(shownView), [other]);
  await again(p, t.base + '/', { block: ['*/dates.js', '*/deals-days.js'] });
  await p.click(`[data-deals-to="${view}"]`);
  t.check('the control works without the calendar script', await p.eval(shownView), [view]);
  await p.close();

  const LABEL = 'Two versions: pick one';
  for (const width of [1440, 1024, 768, 375, 320]) {
    const at = ` at ${width}`;
    p = await t.visit(`/?today=${SOON}&deals=days#deals`, { width });
    t.check('the control says what it is' + at, await p.eval("document.querySelector('[data-deals-switch]').innerText.split('\\n').map((s) => s.trim()).filter(Boolean)"), [LABEL, 'Day by day', 'Whole week']);
    if (width === 1440) {
      await p.send('Accessibility.enable');
      const { root } = await p.send('DOM.getDocument'), { nodeId } = await p.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-deals-switch]' });
      const { nodes } = await p.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
      t.check('and is called that for a screen reader', [nodes[0].role.value, nodes[0].name.value], ['group', LABEL]);
    }
    const state = `({ on: [...document.querySelectorAll('[data-deals-to]')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent), view: ${shownView}, search: location.search, hash: location.hash, kept: sessionStorage.getItem('${KEY}'), same: window.__same === 1 })`;
    await p.eval('window.__same = 1');
    for (const [v, label] of [['week', 'Whole week'], ['days', 'Day by day']]) {
      await p.eval(grow(0));
      await p.click(`[data-deals-to="${v}"]`);
      t.check(`"${label}" changes the view at once and goes into the address` + at, await p.eval(state), { on: [label], view: [v], search: `?today=${SOON}&deals=${v}`, hash: '#deals', kept: v, same: true });
      for (const i of [0, 1, 2]) {
        await p.eval(grow(i)); await t.sleep(150);
        // free: a press anywhere on its buttons reaches them. clash: words of the view that lie under it. whole: its words
        // stand on one line each and nothing of it is cut or off the screen
        const box = await p.eval(`(() => {
          const r = (e) => e.getBoundingClientRect(), ctl = document.querySelector('[data-deals-switch]'), c = r(ctl), shown = [...document.querySelectorAll('[data-deals] > [data-deals-view]')].find((e) => e.getClientRects().length), w = r(shown), to = [...document.querySelectorAll('[data-deals-to]')];
          const lines = (e) => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size; };
          const free = to.every((b) => [0.15, 0.5, 0.85].every((x) => [0.15, 0.5, 0.85].every((y) => b.contains(document.elementFromPoint(r(b).left + r(b).width * x, r(b).top + r(b).height * y)))));
          const clash = [...shown.querySelectorAll('*')].filter((e) => !e.children.length && e.textContent.trim() && e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && !e.closest('.sr-only')).filter((e) => { let up = e; while (getComputedStyle(up).display === 'inline') up = up.parentElement; const a = r(e), b = r(up); return a.left < c.right && a.right > c.left && b.top < c.bottom && b.bottom > c.top; }).map((e) => e.textContent);
          return { left: Math.round(c.left - w.left), right: Math.round(w.right - c.right), top: Math.round(c.top - r(document.querySelector('[data-deals]')).top), free, clash, whole: [...ctl.children].every((e) => lines(e) === 1 && e.scrollWidth <= e.clientWidth + 1 && r(e).left >= c.left && r(e).right <= c.right) && c.left >= 0 && c.right <= innerWidth, tall: to.map((e) => Math.round(r(e).height)) };
        })()`);
        if (width < 768) t.ok(`above "${label}" it is as wide as the content, with 44px buttons that nothing covers${at}, ${SIZES[i]}`, box.left === 0 && box.right === 0 && box.free && box.whole && !box.clash.length && box.tall.every((h) => h >= 44), JSON.stringify(box));
        else t.ok(`over "${label}" it stands at the top right, covers no word and is covered by nothing${at}, ${SIZES[i]}`, box.right === 0 && box.left > 180 && box.top < 30 && box.free && box.whole && !box.clash.length, JSON.stringify(box));
      }
    }
    await p.close();
  }
}
