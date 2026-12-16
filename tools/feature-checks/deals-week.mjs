// deals-week.mjs - the week's deals: what is known before the first paint (the weekday, a sale day, the chosen view), the
// section that holds both views and its preview control, the whole week (on the home page and on /deals/), the strip with
// today's deal on every other page, and the two slides in the menu's banner.
// What a visitor should see is worked out here from src/content/weekly-deals.json and the switches in features.json, so
// this file still holds when the real deals arrive, when a view is picked and when a part is switched off.
import fs from 'node:fs';
import path from 'node:path';
import '../../src/theme/features.mjs'; // before the part: the two import each other
import { prePaint, homeDeals, strip } from '../../src/theme/feat-deals.mjs';

export const title = 'deals-week';
const read = (f) => JSON.parse(fs.readFileSync(new URL('../../src/content/' + f, import.meta.url), 'utf8'));
const weekly = read('weekly-deals.json'), setting = read('features.json').deals;
const sale = weekly.storewide, KEY = 'highgrade-blaze-v4-deals-view';
const RED = 'rgb(188, 36, 38)', BLACK = 'rgb(10, 10, 10)', WHITE = 'rgb(255, 255, 255)';
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];

// ---------- the calendar, worked out again ----------
const plus = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = (s) => new Date(s + 'T00:00:00Z').getUTCDay();
const isSale = (s) => sale.rule.some((r) => r.weekday === dow(s) && r.nth === Math.ceil(Number(s.slice(8)) / 7));
const days = (s, n) => Array.from({ length: n }, (_, i) => plus(s, i));
const salesFrom = (s) => days(s, 7).filter(isSale).map(dow); // the weekdays whose next date is a sale day
const inWords = (s) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(s + 'T00:00:00Z'));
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
const view = setting.view === 'week' ? 'week' : 'days', other = view === 'week' ? 'days' : 'week';

// ---------- in the page ----------
const shownView = `[...document.querySelectorAll('[data-deals] > [data-deals-view]')].filter((e) => e.getClientRects().length).map((e) => e.dataset.dealsView)`;
const known = `(({ dow, storewide, saleDow, dealsView }) => ({ dow, storewide, saleDow, dealsView }))(document.documentElement.dataset)`;
const should = (s, more) => ({ dow: String(dow(s)), ...(isSale(s) ? { storewide: '' } : {}), ...(salesFrom(s).length ? { saleDow: salesFrom(s).join(' ') } : {}), ...more });
// larger text, the way the accessibility panel sets it; without that panel the root size alone
const SIZES = ['normal text', 'larger text', 'the largest text'];
const grow = (i) => `(() => { const h = document.documentElement; if (${i}) h.setAttribute('data-a11y-text', '${i}'); else h.removeAttribute('data-a11y-text'); h.style.fontSize = ['', '112.5%', '125%'][${i}]; })()`;
// the same tab on another address, without some of the scripts or with none at all
async function again(page, url, { block, none } = {}) {
  await page.send('Network.enable');
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Network.setBlockedURLs', { urls: block || [] });
  await page.send('Emulation.setScriptExecutionDisabled', { value: !!none });
  await page.send('Page.navigate', { url });
  await new Promise((r) => { setTimeout(r, 900); });
}

export async function run(t) {
  const deals = t.on('deals'), bar = t.on('dealStrip');
  if (deals || bar) await beforePaint(t, deals);
  if (deals) {
    await bothViews(t);
    await week(t);
    await banner(t);
  }
  if (bar) await dealStrip(t, deals);
  if (deals || bar) { await newDay(t, deals, bar); await fits(t, deals); }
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
  await again(p, `${t.base}/?today=${SALE}`, { block: ['*/dates.js', '*/deals.js', '*/deals-days.js'] });
  t.check('it does not wait for a script file', [await p.eval(known), deals ? await p.eval(shownView) : []], [should(SALE, home), deals ? [view] : []]);
  await p.close();
}

// ---------- the section holds both views ----------
async function bothViews(t) {
  let p = await t.visit(`/?today=${SOON}`);
  t.check('the rule of the sale days is on the section', await p.eval("JSON.parse(document.querySelector('[data-deals]').dataset.rule)"), sale.rule);
  t.check('one view shows, the one from the settings', await p.eval(shownView), [view]);
  t.check('the note about the sample stands there once, as long as there is one', await p.eval("[...document.querySelectorAll('#deals .s-note')].filter((e) => e.getClientRects().length).map((e) => e.textContent)"), weekly.note ? [weekly.note] : []);
  await again(p, t.base + '/', { none: true });
  t.check('without scripts the whole week shows, and no control that needs one', [await p.eval(shownView), await p.eval("[...document.querySelectorAll('[data-deals-to]')].some((e) => e.getClientRects().length > 0)")], [['week'], false]);
  await p.close();

  const ctx = (d) => ({ weekly, site: { theme: 'bw' }, features: { deals: { on: true, ...d }, dealStrip: { on: true } } });
  t.ok('once a view is picked the control is gone, and neither an old link nor this visit brings the other view back', ['days', 'week'].every((v) => {
    const head = prePaint(ctx({ view: v, switcher: false }), '/');
    return !/data-deals-(switch|to)/.test(homeDeals(ctx({ view: v, switcher: false }))) && head.includes(`'data-deals-view','${v}'`) && !/sessionStorage|deals=/.test(head);
  }));
  if (!setting.switcher) return;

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

// ---------- the whole week ----------
// what a visitor sees of it, in the order it has on the screen
const WEEK = `(() => {
  const shown = (e) => e.getClientRects().length > 0, say = (e) => e.textContent.replace(/\\s+/g, ' ').trim();
  const list = [...document.querySelectorAll('.dw__day')].filter(shown).map((d) => {
    const all = (s) => [...d.querySelectorAll(s)].filter(shown).map(say), r = d.getBoundingClientRect(), pct = getComputedStyle([...d.querySelectorAll('.dw__pct')].find(shown));
    return { day: +d.dataset.day, name: all('.dw__name').join(), tag: all('.dw__today, .dw__saletag').join(), pct: all('.dw__pct').join(), brands: all('.dw__brands li'), store: all('.dw__store').join(),
      ground: getComputedStyle(d).backgroundColor, number: pct.color, size: parseFloat(pct.fontSize), current: d.getAttribute('aria-current'),
      remind: [...d.querySelectorAll('button')].filter(shown).map((b) => ({ open: b.dataset.open, day: +b.dataset.remindDay, name: say(b), h: Math.round(b.getBoundingClientRect().height) })), box: { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } };
  });
  return { dom: list.map((d) => d.day), list: list.sort((a, b) => a.box.t - b.box.t || a.box.l - b.box.l) };
})()`;
// what sticks out of its day (the tag on top of a column may), is cut off, or breaks inside a word. The box of a word in a
// line is the font's, far higher than the line it stands in: only its sides count
const LOOSE = `(() => {
  const out = [];
  for (const d of [...document.querySelectorAll('.dw__day')].filter((e) => e.getClientRects().length)) {
    const r = d.getBoundingClientRect();
    for (const e of d.querySelectorAll('*')) {
      const b = e.getBoundingClientRect(), inline = getComputedStyle(e).display === 'inline', what = d.dataset.day + ' ' + (e.className || e.tagName);
      if (!b.width || !b.height || e.closest('.sr-only')) continue;
      if (b.left < r.left - 1.5 || b.right > r.right + 1.5 || !inline && (b.top < r.top - (e.closest('.dw__tag') ? 60 : 0.5) || b.bottom > r.bottom + 0.5)) out.push(what + ' sticks out');
      if (!inline && e.clientWidth && e.scrollWidth > e.clientWidth + 1) out.push(what + ' is wider than its place');
    }
    const walk = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.data.trim() || !n.parentElement.getClientRects().length || n.parentElement.closest('.sr-only')) continue;
      for (const m of n.data.matchAll(/\\S+/g)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if (new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size > 1 && !/-/.test(m[0])) out.push(d.dataset.day + ' breaks "' + m[0] + '"'); }
    }
  }
  return [...new Set(out)];
})()`;
// buttons and links of the week that do not answer a press in the middle of their top or bottom edge: something lies over
// them, if only the empty part of the box around a big number
const COVERED = `(() => [...document.querySelectorAll('.dw button, .dw a')].filter((e) => e.getClientRects().length).flatMap((e) => {
  e.scrollIntoView({ block: 'center', behavior: 'instant' });
  const r = e.getBoundingClientRect(), x = r.left + r.width / 2;
  return [['top', r.top + 1], ['bottom', r.bottom - 1]].filter(([, y]) => !e.contains(document.elementFromPoint(x, y))).map(([side, y]) => { const o = document.elementFromPoint(x, y); return side + ' of "' + e.textContent.trim() + '" lies under ' + (o ? o.className || o.parentElement.className || o.tagName : 'nothing'); });
}))()`;
const fromToday = (n) => MONDAY_FIRST.map((_, i) => (n + i) % 7);
const facts = (list) => list.map(({ day, name, pct, brands, store }) => ({ day, name, pct, brands, store }));
const want = (order, sales = []) => order.map((n) => (sales.includes(n) ? { day: n, name: dayOf(n).day, pct: `${sale.percent}% OFF`, brands: [], store: STORE } : { day: n, name: dayOf(n).day, pct: `${dayOf(n).percent}% OFF`, brands: dayOf(n).brands, store: '' }));
// the home page can show the week only while it is the setting or the control is there
const HOME = setting.switcher || view === 'week' ? [1440, 1024, 768, 375].map((w) => ['/', w]) : [];

async function week(t) {
  const today = dow(SOON), sales = salesFrom(SOON), remind = t.on('leadMagnets');
  for (const [p, width] of [...HOME, ['/deals/', 1440], ['/deals/', 375]]) {
    const at = ` (${p} at ${width})`, columns = width >= 1024, home = p === '/', sel = home ? '#deals' : '#this-week';
    const page = await t.visit(`${p}?today=${SOON}${home && setting.switcher ? '&deals=week' : ''}`, { width });
    const { dom, list } = await page.eval(WEEK), order = columns ? MONDAY_FIRST : fromToday(today);
    t.check((columns ? 'Monday to Sunday' : 'seven rows that start with today') + ': every day with its percentage and all of its brands' + at, facts(list), want(order, sales));
    t.check('the keyboard and a screen reader meet the days in that order' + at, dom, order);
    t.check('today and the sale day carry their tags, no other day' + at, list.filter((d) => d.tag).map((d) => `${d.day} ${d.tag}`).sort(), [`${today} Today`, ...sales.map((n) => `${n} ${sale.title}`)].sort());
    t.check('today is black, the sale day red, the others white' + at, list.map((d) => d.ground), order.map((n) => (sales.includes(n) ? RED : n === today ? BLACK : WHITE)));
    t.check('the percentages are red, and white on the black and on the red day' + at, list.map((d) => d.number), order.map((n) => (n === today || sales.includes(n) ? WHITE : RED)));
    t.check('today is marked for a screen reader too' + at, list.filter((d) => d.current).map((d) => [d.day, d.current]), [[today, 'date']]);
    if (remind) t.ok('every day has its own reminder button, 40px high or more, 44px on touch screens' + at, list.every((d) => d.remind.length === 1 && d.remind[0].open === 'm-remind' && d.remind[0].day === d.day && d.remind[0].name.includes(dayOf(d.day).day) && d.remind[0].h >= (columns ? 40 : 44)), JSON.stringify(list.map((d) => d.remind)));
    else t.ok('no reminder button while the reminder is off' + at, list.every((d) => !d.remind.length));
    const b = list.map((d) => d.box), near = (xs) => Math.max(...xs) - Math.min(...xs) <= 1, where = JSON.stringify(b.map((x) => [x.l, x.t, x.w, x.h].map(Math.round)));
    if (columns) t.ok('seven columns of one size in one row, 8px apart or more' + at, near(b.map((x) => x.w)) && near(b.map((x) => x.h)) && near(b.map((x) => x.t)) && b.every((x, i) => !i || x.l - b[i - 1].r >= 8), where);
    else {
      t.ok('seven rows, each as wide as the content, 8px apart or more' + at, near(b.map((x) => x.w)) && near(b.map((x) => x.l)) && b.every((x, i) => !i || x.t - b[i - 1].b >= 8), where);
      t.ok("today's number is the biggest" + at, list.slice(1).every((d) => list[0].size > d.size * 1.3), JSON.stringify(list.map((d) => d.size)));
    }
    t.check('nothing sticks out of its day or breaks inside a word' + at, await page.eval(LOOSE), []);
    t.check('below it: the next store-wide sale with its date' + at, await page.eval(`document.querySelector('${sel} .dw__next').innerText.replace(/\\s+/g, ' ').trim()`), `${sale.title}: ${sale.line}, ${nextSale(SOON)}`);
    t.check('and its links' + at, await page.eval(`[...document.querySelectorAll('${sel} .dw__go a')].map((a) => [a.textContent.trim(), a.getAttribute('href')])`), [["Shop today's deals", '/shop/'], ...(home ? [['All deals', '/deals/']] : [])]);
    t.check('one heading for the view, one for the page' + at, await page.eval(`[[...document.querySelectorAll('${sel} h2')].filter((h) => h.getClientRects().length).map((h) => h.textContent), document.querySelectorAll('h1').length]`), [["This week's deals"], 1]);
    if (width < 480) t.ok('its buttons are as wide as the content, one under the other' + at, await page.eval(`(() => { const w = document.querySelector('${sel} .dw__days').getBoundingClientRect(), a = [...document.querySelectorAll('${sel} .dw__go a')].map((x) => x.getBoundingClientRect()); return a.every((r, i) => Math.abs(r.width - w.width) <= 1 && r.height >= 44 && (!i || r.top - a[i - 1].bottom >= 8)); })()`));
    for (const i of [0, 2]) {
      await page.eval(grow(i)); await t.sleep(150);
      t.check(`every button answers a press up to its edges${at}, ${SIZES[i]}`, await page.eval(COVERED), []);
    }
    await page.eval(`${grow(0)}; scrollTo({ top: 0, behavior: 'instant' })`); await t.sleep(150);
    if (home && width === 1440) t.ok('the whole week and the top of the hero are on the first screen' + at, await page.eval("document.querySelector('.h-hero').getBoundingClientRect().top < innerHeight - 40"), await page.eval("document.querySelector('.h-hero').getBoundingClientRect().top"));
    await page.close();
  }
  for (const [s, what] of [[SALE, 'on the sale day itself'], ...(FAR ? [[FAR, 'with no sale in the next seven days']] : []), ...(EVE ? [[EVE, 'with the next sale in the new year']] : [])]) {
    const page = await t.visit(`/deals/?today=${s}`), { list } = await page.eval(WEEK), n = dow(days(s, 400).find(isSale)), d = list.find((x) => x.day === n), now = salesFrom(s).includes(n);
    t.check(`${what}: that weekday's tag and colour, and the date below`, [d.tag, d.ground, await page.eval("document.querySelector('#this-week [data-next-sale]').textContent")], [isSale(s) ? 'Today' : now ? sale.title : '', now ? RED : WHITE, isSale(s) ? 'today' : nextSale(s)]);
    await page.close();
  }
  // a window made narrow, and wide again
  const page = await t.visit(`/deals/?today=${SOON}`), look = [];
  for (const width of [800, 1300]) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await t.sleep(300);
    const w = await page.eval(WEEK);
    look.push(w.dom, w.list.map((d) => d.day));
  }
  t.check('a window made narrow starts with today, made wide again with Monday, on the screen and in the page', look, [fromToday(today), fromToday(today), MONDAY_FIRST, MONDAY_FIRST]);
  await again(page, t.base + '/deals/', { none: true });
  const plain = await page.eval(WEEK);
  t.check('without scripts: Monday to Sunday, no day marked, no button that needs one', [facts(plain.list), plain.list.flatMap((d) => [d.tag, ...d.remind.map((r) => r.name)]).filter(Boolean)], [want(MONDAY_FIRST), []]);
  t.check('and the sale days in words', await page.eval("document.querySelector('#this-week .dw__next').innerText.replace(/\\s+/g, ' ').trim()"), `${sale.title}: ${sale.line}, ${lower(sale.when)}`);
  await again(page, `${t.base}/deals/?today=${SOON}`, { block: ['*/dates.js', '*/deals.js'] });
  await t.sleep(2500);
  t.ok('if the script file never comes, the words of the rule show after a moment', (await page.eval("document.querySelector('#this-week .dw__next').innerText.replace(/\\s+/g, ' ').trim()")).endsWith(lower(sale.when)));
  await page.close();
  for (const width of [1440, 375]) {
    const linked = await t.visit(`/deals/?today=${SOON}#this-week`, { width, settle: 1200 }), edges = "[document.querySelector('#this-week').getBoundingClientRect().top, document.querySelector('.site-header').getBoundingClientRect().bottom]";
    t.ok(`a link to the week puts it right under the header at ${width}`, await linked.eval(`(([a, b]) => Math.abs(a - b) <= 2)(${edges})`), await linked.eval(edges));
    await linked.close();
  }
}

// ---------- midnight in Los Angeles, with the page on show and in a tab left behind ----------
async function newDay(t, deals, bar) {
  const eve = plus(SALE, -1), after = plus(SALE, 1), [y, m, d] = SALE.split('-').map(Number);
  // what each part says about the day: on the page, and how it should read on the day s
  const strip = bar ? [", strip: document.querySelector('[data-deal-strip] a').innerText.replace(/\\s+/g, ' ').trim()", (s) => ({ strip: longLine(s) + (isSale(s) && weekly.sample ? ' Sample' : '') })] : ['', () => ({})];
  const whole = [", current: +document.querySelector('.dw__day[aria-current]').dataset.day, date: document.querySelector('[data-next-sale]').textContent", (s) => ({ current: dow(s), date: isSale(s) ? 'today' : nextSale(s) })];
  const byDay = [`, shown: [...document.querySelectorAll('.dd [role="tabpanel"]')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => +e.dataset.day), today: [...document.querySelectorAll('.dd [role="tab"]')].filter((e) => /, today/.test(e.getAttribute('aria-label'))).map((e) => +e.dataset.day), date: document.querySelector('[data-dd-when]').textContent, shop: document.querySelector('[data-dd-label]').textContent`,
    (s) => ({ shown: [dow(s)], today: [dow(s)], date: isSale(s) ? 'today' : nextSale(s), shop: "Shop today's deals" })];
  const home = setting.switcher ? [['/?deals=week', 'the week on the home page', whole, 'week'], ['/?deals=days', 'the home page, day by day', byDay, 'days']] : [['/', 'the home page', view === 'week' ? whole : byDay, view]];
  for (const [url, what, [read, say], shownAs] of [...(deals ? [['/deals/', 'the week', [whole[0] + strip[0], (s) => ({ ...whole[1](s), ...strip[1](s) })]], ...home] : []), ...(bar ? [['/faq/', 'the strip', strip]] : [])]) {
    const page = await t.visit(url), state = `({ html: ${known}${read}, told: window.__told })`;
    const expect = (s, told) => ({ html: should(s, shownAs ? { dealsView: shownAs } : {}), ...say(s), told });
    // the clock of this page: 23:50 in Los Angeles on the day before a sale (07:50 UTC in winter). It runs 60 times as fast,
    // timers as well, the test can put it forward, and the tab is hidden when the test says so. Without motion the day on
    // show in the day-by-day view changes only with the calendar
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
    t.check(`${what} turns with the day while the page is on show: the day before a sale, the sale day, the day after, told once each time`, [await page.eval(state), await later(10), await later(24 * 60)], [expect(eve, 0), expect(SALE, 1), expect(after, 2)]);

    await again(page, t.base + url);
    await tab(true);
    const away = await later(10);
    await tab(false);
    await page.eval("window.dispatchEvent(new Event('pageshow'))");
    await t.sleep(400);
    t.check(`${what} rests in a hidden tab and has the new day when the visitor comes back, told once`, [away, await page.eval(state)], [expect(eve, 0), expect(SALE, 1)]);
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

// ---------- every width, and larger text ----------
async function fits(t, deals) {
  // content that ends past an edge of the screen, whatever clips it
  const wide = `(() => { const out = []; for (const q of ['#deals', '#this-week', '[data-deal-strip]']) for (const e of document.querySelectorAll(q + ', ' + q + ' *')) { const r = e.getBoundingClientRect(); if (r.width && r.height && !e.closest('.sr-only, [data-deals-days]') && (r.right > innerWidth + 0.5 || r.left < -0.5)) out.push((e.className || e.tagName) + ' ' + Math.round(r.left) + '-' + Math.round(r.right)); } if (document.documentElement.scrollWidth > innerWidth) out.push('the page is ' + document.documentElement.scrollWidth + ' wide'); return out; })()`;
  // the heading of the week keeps clear of the preview control, which lies over its line
  const under = "(() => { const c = document.querySelector('[data-deals-switch]'), h = document.querySelector('#deals .dw__h'); if (!c || !h || !h.getClientRects().length || innerWidth < 768) return []; const g = document.createRange(); g.selectNodeContents(h); return Math.max(...[...g.getClientRects()].map((x) => x.right)) > c.getBoundingClientRect().left - 8 ? ['the heading runs into the control'] : []; })()";
  // no words smaller than 13px, whatever they are sized by
  const tiny = `(() => { const out = new Set(); for (const q of ['.dv', '.dw', '[data-deal-strip]']) for (const s of document.querySelectorAll(q)) { const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement, px = parseFloat(getComputedStyle(e).fontSize); if (n.data.trim() && e.getClientRects().length && !e.closest('.sr-only') && px < 12.99) out.add('"' + n.data.trim() + '" at ' + px.toFixed(1) + 'px'); } } return [...out]; })()`;
  const cut = "(() => { const s = document.querySelector('[data-deal-strip]'); return !s || s.offsetHeight <= 48 && ![...s.querySelectorAll('*')].some((e) => e.offsetWidth > 2 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') ? [] : ['the strip is cut or too high']; })()";
  for (const width of [320, 375, 700, 768, 1024, 1200, 1440]) {
    const found = [];
    for (const url of [...(deals && HOME.length ? [setting.switcher ? '/?deals=week' : '/'] : []), '/deals/', '/shop/', '/faq/']) {
      const page = await t.visit(`${url}${url.includes('?') ? '&' : '?'}today=${plus(SOON, 1)}`, { width, settle: 400 });
      for (const i of [0, 1, 2]) {
        await page.eval(grow(i)); await t.sleep(150);
        for (const look of [wide, LOOSE, under, cut, tiny]) found.push(...(await page.eval(look)).map((x) => `${url}, ${SIZES[i]}: ${x}`));
      }
      // real brands may be longer: one word of 15 letters in every place of the week, two long names in the strip
      await page.eval("document.querySelectorAll('.dw__brands li').forEach((li) => { li.textContent = 'Supercalibrated'; }); document.querySelectorAll('.deal-strip__names').forEach((e) => { e.textContent = 'Sample Cultivation Company, Sample Evergreen Collective and 3 more'; })");
      for (const i of [0, 1, 2]) {
        await page.eval(grow(i)); await t.sleep(150);
        // such a word is wider than a column up to about 1300px, and than its row at 320 with the largest text: there it may
        // break, but not stick out
        for (const look of [wide, LOOSE, cut]) found.push(...(await page.eval(look)).filter((x) => !/ breaks /.test(x) || (width < 1024 && !(width === 320 && i === 2))).map((x) => `${url}, long names, ${SIZES[i]}: ${x}`));
      }
      await page.close();
    }
    t.check(`at ${width} nothing is wider than the screen or its place, with normal and with larger text`, found, []);
  }
}
