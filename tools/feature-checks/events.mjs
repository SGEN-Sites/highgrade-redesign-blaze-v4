// events.mjs - the month calendar on /events/ (store-wide sale days, vendor days) and the partner doctor's place on
// /getting-a-medical-card/. The dates a page must show are worked out here by counting the weekdays of a month one by one,
// not with dates.js, from the rules in src/content/weekly-deals.json and events.json.
import fs from 'node:fs';
export const title = 'events';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../../src/content/' + f, import.meta.url), 'utf8'));
const weekly = json('weekly-deals.json'), sale = weekly.storewide, data = json('events.json');
const EVENTS = [{ kind: 'sale', title: sale.title, line: sale.line, time: sale.time, rule: sale.rule }, ...(data.vendorDays || []).map((v) => ({ kind: 'vendor', ...v }))];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY = 864e5;
const at = (iso) => Date.parse(iso + 'T00:00:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const words = (s) => `${DAYS[new Date(at(s)).getUTCDay()]}, ${MONTHS[+s.slice(5, 7) - 1]} ${+s.slice(8)}`;

// what happens in a month, in order: [{ day: '2026-12-19', kind, title, ... }]
function happenings(y, m) {
  const seen = {}, out = [];
  for (let t = Date.UTC(y, m - 1, 1); new Date(t).getUTCMonth() === (m - 1) % 12; t += DAY) {
    const w = new Date(t).getUTCDay();
    seen[w] = (seen[w] || 0) + 1;
    for (const e of EVENTS) if (e.rule.some((r) => r.weekday === w && r.nth === seen[w])) out.push({ ...e, day: iso(t) });
  }
  return out;
}
// the days of the month's full weeks, Monday to Sunday
function weeks(y, m) {
  let a = Date.UTC(y, m - 1, 1), z = Date.UTC(y, m, 0);
  while (new Date(a).getUTCDay() !== 1) a -= DAY;
  while (new Date(z).getUTCDay() !== 0) z += DAY;
  return Array.from({ length: (z - a) / DAY + 1 }, (_, i) => iso(a + i * DAY));
}
function monthPage(today, ahead) {
  const [y0, m0] = today.split('-').map(Number), first = new Date(Date.UTC(y0, m0 - 1 + ahead, 1)), y = first.getUTCFullYear(), m = first.getUTCMonth() + 1;
  const cells = weeks(y, m), last = cells[cells.length - 1], near = [];
  for (let i = -1; i < 30; i++) { const d = new Date(Date.UTC(y, m - 1 + i, 1)); near.push(...happenings(d.getUTCFullYear(), d.getUTCMonth() + 1)); }
  const coming = near.filter((e) => e.day >= today && e.day >= cells[0]);
  return {
    title: `${MONTHS[m - 1]} ${y}`, cells,
    marks: cells.map((c) => [c, near.filter((e) => e.day === c).map((e) => e.kind)]).filter(([, k]) => k.length),
    buttons: cells.filter((c) => c >= today && near.some((e) => e.day === c)),
    list: coming.filter((e, i) => i < 6 || e.day <= last).map((e) => [e.day, e.title]),
    from: ahead ? `From ${MONTHS[+(coming[0].day < `${y}-${String(m).padStart(2, '0')}-01` ? coming[0].day.slice(5, 7) : m) - 1]} on` : 'Next events',
  };
}

// an event as a day's button says it
const story = (e) => [e.title, e.kind === 'sale' ? e.line : '', e.time].filter(Boolean).join(', ');

const READ = `(() => {
  const day = (el) => el.querySelector('time').getAttribute('datetime');
  const cells = [...document.querySelectorAll('[data-cal-days] td')];
  return {
    title: document.querySelector('[data-cal-month]').textContent.trim(),
    cells: cells.map(day),
    marks: cells.filter((c) => c.querySelector('.p-cal__ev')).map((c) => [day(c), [...c.querySelectorAll('.p-cal__ev')].map((e) => (/p-cal__ev--(\\w+)/.exec(e.className) || [])[1])]),
    buttons: cells.filter((c) => c.querySelector('button')).map(day),
    list: [...document.querySelectorAll('[data-cal-list] > li')].map((l) => [day(l), l.querySelector('h4').textContent.trim()]),
    from: document.querySelector('[data-cal-from]').textContent.trim(),
  };
})()`;
const go = (n) => `document.querySelector('[data-cal-go="${n}"]')`;
const off = (p) => p.eval(`[-1, 1].map((n) => document.querySelector('[data-cal-go="' + n + '"]').getAttribute('aria-disabled') === 'true')`);
const pressed = (p) => p.eval(`[...document.querySelectorAll('[data-cal-days] button[aria-pressed="true"]')].map((b) => b.querySelector('time').getAttribute('datetime'))`);
const lit = (p) => p.eval(`[...document.querySelectorAll('[data-cal-list] > li.is-on')].map((l) => l.querySelector('time').getAttribute('datetime'))`);
const said = (p) => p.eval(`document.querySelector('[data-cal-said]').textContent.trim()`);
const button = (d) => `[data-cal-days] button:has(time[datetime="${d}"])`;
const fits = (p) => p.eval('[document.documentElement.scrollWidth, window.innerWidth]').then(([a, b]) => a <= b);
// words that are cut off or leave their box, words that lie over each other, text under 13px, and neighbours closer than 8px
const LOOK = `(() => {
  const cut = [], over = [], small = [], close = [];
  const hidden = (el) => { for (let n = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).clipPath === 'inset(50%)') return true; return false; }; // there for screen readers only
  const name = (el) => el.className + ' "' + el.textContent.trim().slice(0, 30) + '"';
  const boxes = [...document.querySelectorAll('.p-cal__tile, .p-next__date, .p-cal__btn, .p-doctor')].filter((b) => b.getClientRects().length);
  for (const b of boxes) {
    const r = b.getBoundingClientRect(), walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.data.trim() || hidden(n.parentElement)) continue;
      const g = document.createRange(); g.selectNodeContents(n);
      for (const q of g.getClientRects()) if (q.width > 2 && (q.left < r.left - 0.5 || q.right > r.right + 0.5)) cut.push(name(b) + ': ' + n.data.trim());
      if (g.getBoundingClientRect().bottom > r.bottom + 12) cut.push(name(b) + ' at its foot');
    }
  }
  const all = document.createTreeWalker(document.querySelector('.p-band--calendar, .p-doctor'), NodeFilter.SHOW_TEXT);
  for (let n = all.nextNode(); n; n = all.nextNode()) {
    const el = n.parentElement;
    if (!n.data.trim() || el.closest('script') || !el.getClientRects().length || hidden(el)) continue;
    if (parseFloat(getComputedStyle(el).fontSize) < 13) small.push(name(el));
  }
  // a piece of text: as wide as its letters, as tall as its line (the display font's own box is twice that); with a ground
  // of its own, like the "Today" chip, as large as that
  for (const b of document.querySelectorAll('.p-cal__tile')) {
    const bits = [...b.querySelectorAll('.p-cal__n, .p-cal__today, .p-cal__ev-a, .p-cal__ev-b')].filter((x) => x.getClientRects().length && !hidden(x)).map((x) => { const g = document.createRange(); g.selectNodeContents(x); const l = x.getBoundingClientRect(), r = getComputedStyle(x).backgroundColor === 'rgba(0, 0, 0, 0)' ? g.getBoundingClientRect() : l; return { x, l: r.left, r: r.right, t: l.top, b: l.bottom }; });
    bits.forEach((p, i) => bits.slice(i + 1).forEach((q) => { if (Math.min(p.r, q.r) - Math.max(p.l, q.l) > 0.5 && Math.min(p.b, q.b) - Math.max(p.t, q.t) > 0.5) over.push(name(b) + ': ' + p.x.textContent + ' and ' + q.x.textContent); }));
  }
  // the mark of a day: its tile, or on phones the number in it, when the tile itself paints nothing
  const tiles = [...document.querySelectorAll('.p-cal__tile')].map((x) => { const s = getComputedStyle(x); return [x, (s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.borderTopWidth === '0px' ? x.querySelector('.p-cal__n') : x).getBoundingClientRect()]; });
  tiles.forEach(([x, a], i) => tiles.slice(i + 1).forEach(([y, b]) => {
    const dx = Math.max(b.left - a.right, a.left - b.right), dy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if (Math.max(dx, dy) < 7.5) close.push(name(x) + ' and ' + name(y) + ': ' + Math.max(dx, dy).toFixed(1) + 'px');
  }));
  return { cut, over, small, close };
})()`;
const clean = { cut: [], over: [], small: [], close: [] };

// the month calendar on /events/
async function calendar(t) {
  if (!t.on('events')) {
    const page = t.read('events/index.html');
    t.check('switched off: no calendar, no script, and the page says again that no events are posted', [/class="p-(cal|next|words|events)|data-cal-|data-calendar|calendar\.js/.test(page), fs.existsSync(t.dir + '/assets/js/calendar.js'), page.includes('No events are posted yet.')], [false, false, true]);
    return;
  }
  // ---------- the built pages ----------
  const page = t.read('events/index.html'), medical = t.read('getting-a-medical-card/index.html');
  const note = data.note || (weekly.sample ? weekly.note : ''), shown = (/p-cal__note">.*?<span>(.*?)<\/span>/.exec(page) || [0, ''])[1];
  t.check('the note of the sample stands under the calendar, and none when nothing is a sample', [shown, note ? page.split(note).length - 1 : 1], [note, 1]);
  t.ok('no other page carries the calendar', !/data-calendar/.test(medical + t.read('index.html') + t.read('deals/index.html')));
  t.check('its script ships and starts no text with a slash', [/\/assets\/js\/calendar\.js/.test(page), /(['"`])\/\w/.test(t.read('assets/js/calendar.js'))], [true, false]);

  // ---------- twelve months: every weekday a month can start on, 4, 5 and 6 weeks, five Saturdays, the new year ----------
  const starts = new Set(), sizes = new Set();
  for (const today of ['2026-12-16', '2026-06-10']) {
    const p = await t.visit('/events/?today=' + today);
    t.check(`${today}: today is marked, and only today`, await p.eval(`[...document.querySelectorAll('[data-cal-days] [aria-current="date"]')].map((x) => x.querySelector('time') ? x.querySelector('time').getAttribute('datetime') : x.getAttribute('datetime'))`), [today]);
    t.check(`${today}: seven columns, Monday first`, await p.eval(`[...document.querySelectorAll('.p-cal__table th')].map((h) => h.querySelector('.sr-only').textContent + ' ' + h.querySelector('[aria-hidden]').textContent)`), [1, 2, 3, 4, 5, 6, 0].map((d) => DAYS[d] + ' ' + DAYS[d].slice(0, 3)));
    t.check(`${today}: no month before this one`, await off(p), [true, false]);
    await p.eval(go(-1) + '.click()');
    for (let i = 0; i < 6; i++) {
      const want = monthPage(today, i), got = await p.eval(READ);
      starts.add(want.cells.indexOf(want.cells.find((c) => c.endsWith('-01')))); sizes.add(want.cells.length / 7);
      t.check(`${want.title}: full weeks, the marked days, the list`, got, want);
      if (i < 5) await p.eval(go(1) + '.click()');
    }
    t.check(`${today}: five months ahead is the last`, await off(p), [false, true]);
    await p.eval(go(1) + '.click()');
    t.check(`${today}: and stays the last`, (await p.eval(READ)).title, monthPage(today, 5).title);
    await p.close();
  }
  t.check('those months start on all seven weekdays and have 4, 5 and 6 weeks', [starts.size, [...sizes].sort()], [7, [4, 5, 6]]);
  if (data.sample && weekly.sample) {
    const first = monthPage('2026-12-16', 0);
    t.check('the sample in December 2026, by hand', [first.marks.map(([d]) => d), first.list.map(([d]) => d)],
      [['2026-12-05', '2026-12-11', '2026-12-19', '2026-12-24', '2027-01-02'], ['2026-12-19', '2026-12-24', '2027-01-02', '2027-01-08', '2027-01-16', '2027-01-28']]);
  }

  // ---------- a day you press lights up its place in the list ----------
  let p = await t.visit('/events/?today=2026-12-16');
  const want = monthPage('2026-12-16', 0), [d1, d2] = want.buttons;
  t.check('every day with an event has its whole story as a name', await p.eval(`[...document.querySelectorAll('[data-cal-days] button')].map((b) => b.getAttribute('aria-label'))`),
    want.buttons.map((d) => words(d) + ': ' + happenings(+d.slice(0, 4), +d.slice(5, 7)).filter((e) => e.day === d).map(story).join('; ')));
  t.check('and that name holds the words one can see on it', await p.eval(`[...document.querySelectorAll('[data-cal-days] button')].flatMap((b) => [...b.querySelectorAll('.p-cal__ev-a, .p-cal__ev-b')].map((w) => w.textContent.replace(/\u00ad/g, '')).filter((w) => !b.getAttribute('aria-label').toLowerCase().includes(w.toLowerCase())))`), []);
  t.ok('pressing one works', await p.click(button(d2)));
  t.check('it stays pressed and its event lights up', [await pressed(p), await lit(p)], [[d2], [d2]]);
  t.check('with a ground and a bar that any browser can draw', await p.eval(`(() => { const r = document.querySelector('[data-cal-list] > li.is-on'); return ['::before', '::after'].map((x) => { const s = getComputedStyle(r, x); return s.backgroundColor !== 'rgba(0, 0, 0, 0)' && parseFloat(s.width) > 0 && Number(s.opacity) > 0; }); })()`), [true, true]);
  t.ok('and is read out', (await said(p)).startsWith(words(d2)), await said(p));
  await p.click(button(d1));
  t.check('another day takes over', [await pressed(p), await lit(p)], [[d1], [d1]]);
  await p.click(button(d1));
  t.check('pressing it again lets go', [await pressed(p), await lit(p), await said(p)], [[], [], '']);
  await p.click(button(d1));
  await p.click('[data-cal-go="1"]');
  t.check('another month starts fresh', [await pressed(p), await lit(p)], [[], []]);
  t.check('past events can be seen but not pressed', await p.eval(`(${go(-1)}.click(), [...document.querySelectorAll('[data-cal-days] td')].filter((c) => c.querySelector('.p-cal__ev') && !c.querySelector('button')).map((c) => c.querySelector('time').getAttribute('datetime')))`), want.marks.map(([d]) => d).filter((d) => d < '2026-12-16'));

  const texts = await p.eval(`Object.fromEntries([...document.querySelectorAll('[data-cal-days] td')].filter((c) => !c.querySelector('button')).map((c) => [c.querySelector('time').getAttribute('datetime'), c.textContent.replace(/\\s+/g, ' ').trim()]))`);
  const others = want.cells.filter((d) => d.slice(0, 7) !== '2026-12' && texts[d]);
  t.check('a day of a neighbouring month says its month, for screen readers', others.map((d) => texts[d]), others.map((d) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}`));
  t.check('and an event gone by says so', want.marks.map(([d]) => d).filter((d) => d < '2026-12-16' && !/, past$/.test(texts[d])), []);

  // ---------- the keyboard ----------
  await p.eval(go(1) + '.focus()');
  await p.key(' ', 'Space');
  t.check('the space bar turns the month and keeps the focus', [(await p.eval(READ)).title, await p.eval(`document.activeElement === ${go(1)}`)], [monthPage('2026-12-16', 1).title, true]);
  await p.key('Tab');
  t.check('Tab goes on to the first day with an event', await p.eval(`document.activeElement.querySelector('time').getAttribute('datetime')`), monthPage('2026-12-16', 1).buttons[0]);
  t.ok('with a ring around it', await p.eval(`(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2; })()`));
  for (let i = 0; i < 5; i++) await p.eval(go(1) + '.click()');
  t.check('a button at its end keeps the focus and says it is off', await p.eval(`(${go(1)}.focus(), [document.activeElement === ${go(1)}, ${go(1)}.getAttribute('aria-disabled'), ${go(1)}.disabled])`), [true, 'true', false]);
  t.check('the month is announced when it changes', await p.eval(`document.querySelector('[data-cal-month]').getAttribute('aria-live')`), 'polite');
  await p.close();

  // ---------- a sale day that is today ----------
  const saleDay = [[2026, 12], [2027, 1], [2027, 2]].flatMap(([y, m]) => happenings(y, m)).find((e) => e.kind === 'sale' && e.day >= '2026-12-16').day;
  p = await t.visit('/events/?today=' + saleDay);
  t.check('a sale today: marked twice over in the month', await p.eval(`(() => { const c = document.querySelector('[data-cal-days] [aria-current="date"]'); return [c.querySelector('time').getAttribute('datetime'), !!c.querySelector('.p-cal__ev--sale'), /Today/.test(c.textContent)]; })()`), [saleDay, true, true]);
  t.check('and its button says today', await p.eval(`document.querySelector('[data-cal-days] [aria-current="date"] button').getAttribute('aria-label')`), `${words(saleDay)}, today: ` + happenings(+saleDay.slice(0, 4), +saleDay.slice(5, 7)).filter((e) => e.day === saleDay).map(story).join('; '));
  t.check('and first in the list, as today', await p.eval(`(() => { const l = document.querySelector('[data-cal-list] > li'); return [l.querySelector('time').getAttribute('datetime'), /Today/.test(l.textContent)]; })()`), [saleDay, true]);
  await p.close();

  // ---------- one date with two events ----------
  for (const width of EVENTS.length > 1 ? [1440, 375] : []) {
    p = await t.visit('/events/?today=' + saleDay, { width });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('readystatechange', () => { if (document.readyState !== 'interactive') return; const s = document.querySelector('[data-cal-events]'), e = JSON.parse(s.textContent); s.textContent = JSON.stringify([e[0], { ...e[1], rule: e[0].rule }, ...e.slice(2)]); });` });
    await p.pg.goto(t.base + '/events/?today=' + saleDay, { settle: 700 });
    t.check(`two events on one date at ${width}: both marked, both listed, the sale first`, await p.eval(`(() => { const r = ${READ}; return [r.marks.find((m) => m[0] === '${saleDay}')[1].slice(0, 2), r.list.slice(0, 2).map((l) => l[0])]; })()`), [['sale', 'vendor'], [saleDay, saleDay]]);
    await p.click(button(saleDay));
    t.check(`both light up at ${width}`, (await lit(p)).slice(0, 2), [saleDay, saleDay]);
    t.check(`both are read out as sentences at ${width}`, await said(p), await p.eval(`(() => { const e = JSON.parse(document.querySelector('[data-cal-events]').textContent), say = (x) => x.title + (x.time ? ', ' + x.time : '') + '. ' + x.line.replace(/\\.$/, '') + '.'; return '${words(saleDay)}: ' + say(e[0]) + ' ' + say(e[1]); })()`));
    t.check(`and nothing is cut off at ${width}`, await p.eval(LOOK), clean);
    await p.close();
  }

  // ---------- an event day that is today: its number, "Today" and the words all have room, also with the largest text ----------
  const vendorDay = [[2026, 12], [2027, 1], [2027, 2]].flatMap(([y, m]) => happenings(y, m)).find((e) => e.kind === 'vendor' && e.day >= '2026-12-16');
  for (const today of [saleDay, ...(vendorDay ? [vendorDay.day] : [])]) {
    p = await t.visit('/events/?today=' + today, { width: 768 });
    for (const [width, large] of [[761], [768], [1180], [1200], [1280], [1440], [768, true], [820, true], [900, true], [1180, true], [1440, true]]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
      await p.eval(`(document.documentElement.toggleAttribute('data-a11y-text', ${!!large}), document.documentElement.style.fontSize = '${large ? '125%' : ''}')`);
      await t.sleep(120);
      const tile = await p.eval(`(() => { const x = document.querySelector('[data-cal-days] [aria-current="date"] .p-cal__tile'), n = x.querySelector('.p-cal__n'), c = x.querySelector('.p-cal__today'), w = [...x.querySelectorAll('.p-cal__ev')].pop(), r = (e) => e.getBoundingClientRect(); return { look: ${LOOK}, number: n.textContent.trim(), chip: c.textContent, foot: Math.round(r(x).bottom - r(w).bottom) }; })()`);
      t.check(`${today} as today: nothing lies over its number at ${width}${large ? ' with the largest text' : ''}`, [tile.look, tile.number, tile.chip, tile.foot <= 9], [clean, String(+today.slice(8)), 'Today', true]);
    }
    await p.close();
  }

  // ---------- a tab left open past midnight in Los Angeles says the new day, like a page opened then ----------
  // the page's clock stands at 23:50 there on the eve of \`day\` and is moved on 20 minutes
  const SAYS = `({ ...${READ}, today: [...document.querySelectorAll('[data-cal-days] [aria-current="date"] time')].map((x) => x.getAttribute('datetime')), listed: [...document.querySelectorAll('[data-cal-list] > li')].filter((l) => l.querySelector('.p-next__now')).map((l) => l.getAttribute('data-day')), off: document.querySelector('[data-cal-go="-1"]').getAttribute('aria-disabled') })`;
  const fresh = (day, ahead = 0) => { const m = monthPage(day, ahead); return { ...m, today: m.cells.includes(day) ? [day] : [], listed: m.list.filter(([d]) => d === day).map(([d]) => d), off: String(ahead === 0) }; };
  const eve = async (day, fast = '') => {
    const pg = await t.visit('/events/', { settle: 300 });
    const midnight = [7, 8].map((h) => at(day) + h * 36e5).find((x) => +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', hourCycle: 'h23' }).format(x) === 0);
    await pg.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const R = Date, start = R.now(); window.__at = ${midnight - 6e5}; window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(window.__at + R.now() - start); } static now() { return window.__at + R.now() - start; } }; } ${fast}` });
    await pg.pg.goto(t.base + '/events/', { settle: 700 });
    return pg;
  };
  const after = (d) => iso(at(d) + DAY), before = (d) => iso(at(d) - DAY);
  for (const [day, what] of [[saleDay, 'into a sale day'], [after(saleDay), 'out of a sale day'], ['2027-01-01', 'into a new year']]) {
    p = await eve(day);
    const was = await p.eval(SAYS);
    await p.eval("(window.__at += 12e5, document.dispatchEvent(new Event('visibilitychange')))");
    t.check(`past midnight ${what}: the calendar follows when the visitor comes back`, [was, await p.eval(SAYS)], [fresh(before(day)), fresh(day)]);
    await p.close();
  }
  p = await eve('2027-01-01');
  await p.eval(`(${go(1)}.click(), ${go(1)}.click())`);
  const [kept] = monthPage('2027-01-01', 1).buttons.slice(-1);
  await p.eval(`(() => { const b = document.querySelector('[data-cal-days] button[data-day="${kept}"]'); b.focus(); b.click(); window.__at += 12e5; document.dispatchEvent(new Event('visibilitychange')); })()`);
  t.check('the month on show stays, and so do the lit day and the keyboard\'s place', [await p.eval(SAYS), await pressed(p), await lit(p), await p.eval("document.activeElement.getAttribute('data-day')")], [fresh('2027-01-01', 1), [kept], [kept], kept]);
  await p.close();
  p = await eve(saleDay, 'const every = window.setInterval; window.setInterval = (f, ms, ...a) => every(f, ms >= 3e4 ? 150 : ms, ...a); const once = window.setTimeout; window.setTimeout = (f, ms, ...a) => once(f, ms >= 3e4 ? 150 : ms, ...a);');
  await p.eval('window.__at += 12e5'); await t.sleep(600);
  t.check('a tab that stays on show follows by itself', await p.eval(SAYS), fresh(saleDay));
  await p.close();

  // ---------- the layout, width by width, in twelve months: September has the longest name, February only four weeks ----------
  const near = monthPage('2026-08-15', 0).buttons[1];
  for (const width of [320, 375, 768, 1024, 1200, 1340, 1440, 1920]) {
    const tall = [], looks = [];
    p = await t.visit('/events/?today=2026-12-16', { width });
    for (const next of ['', '2026-08-15']) {
      if (next) await p.pg.goto(t.base + '/events/?today=' + next, { settle: 500 });
      for (let i = 0; i < 6; i++) {
        looks.push(await p.eval(LOOK));
        // a date with two events makes its week taller instead of cutting off words, so those months are not compared
        if (monthPage(next || '2026-12-16', i).marks.every(([, kinds]) => kinds.length === 1)) tall.push(await p.eval(`Math.round(document.querySelector('.p-cal__table').getBoundingClientRect().height)`));
        if (i < 5) await p.eval(go(1) + '.click()');
      }
    }
    t.ok(`no sideways scroll at ${width}`, await fits(p));
    t.check(`nothing cut off, too small or too close in twelve months at ${width}`, looks.filter((l) => JSON.stringify(l) !== JSON.stringify(clean)), []);
    if (data.sample && weekly.sample) t.check(`the sample has no double dates, so all twelve months are compared at ${width}`, tall.length, 12);
    t.ok(`every month is equally tall at ${width}`, !tall.length || Math.max(...tall) - Math.min(...tall) <= 2, tall.join(', '));
    t.check(`the list's rows are full and equally tall at ${width}`, await p.eval(`(() => {
      const r = [...document.querySelectorAll('[data-cal-list] > li')].map((l) => l.getBoundingClientRect()), box = document.querySelector('[data-cal-list]').getBoundingClientRect(), lines = {};
      for (const b of r) (lines[Math.round(b.top)] = lines[Math.round(b.top)] || []).push(b);
      return Object.values(lines).every((l) => Math.abs(Math.max(...l.map((b) => b.right)) - box.right) < 2 && Math.abs(l[0].left - box.left) < 2 && l.every((b) => Math.abs(b.height - l[0].height) < 1));
    })()`), true);
    if (width >= 1200) t.check(`month and list stand side by side and end together at ${width}`, await p.eval(`(() => { const [a, b] = ['.p-cal__card', '.p-next'].map((q) => document.querySelector(q).getBoundingClientRect()); return [a.right < b.left, Math.abs(a.top - b.top) < 1, Math.abs(a.bottom - b.bottom) < 1]; })()`), [true, true, true]);
    else t.check(`the list stands below the month at ${width}`, await p.eval(`document.querySelector('.p-cal__card').getBoundingClientRect().bottom <= document.querySelector('.p-next').getBoundingClientRect().top`), true);
    if (width <= 375) {
      t.check(`buttons are 44px targets at ${width}`, await p.eval(`(() => { for (let i = 0; i < 5; i++) ${go(-1)}.click(); return [...document.querySelectorAll('.p-band--calendar button')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }).filter(([w, h]) => w < 44 || h < 44); })()`), []);
      t.check(`the month is numbers with a mark, its words are for screen readers at ${width}`, await p.eval(`(() => { const w = [...document.querySelectorAll('[data-cal-days] .p-cal__ev')]; return [w.length > 0, w.every((e) => e.getBoundingClientRect().width <= 1 && getComputedStyle(e).display !== 'none')]; })()`), [true, true]);
      t.ok(`the pressed day's event comes into view at ${width}`, await p.click(button(near)) && (await t.sleep(700), await p.eval(`(() => { const r = document.querySelector('[data-cal-list] > li.is-on').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; })()`)));
      t.check(`its ring lies around the mark, and the button draws nothing of its own at ${width}`, await p.eval(`(() => { const b = document.querySelector('[data-cal-days] button[aria-pressed="true"]'), s = getComputedStyle(b); return [s.boxShadow, s.backgroundColor, getComputedStyle(b.querySelector('.p-cal__n')).boxShadow !== 'none']; })()`), ['none', 'rgba(0, 0, 0, 0)', true]);
    }
    await p.close();
  }

  // ---------- the accessibility panel's largest text ----------
  for (const width of [1440, 1200, 768, 375, 320]) {
    p = await t.visit('/events/?today=2026-12-16', { width });
    await p.eval(`(document.documentElement.setAttribute('data-a11y-text', '2'), document.documentElement.style.fontSize = '125%')`);
    await t.sleep(200);
    t.check(`at 125% text nothing is cut off at ${width}`, await p.eval(LOOK), clean);
    t.ok(`and no sideways scroll at ${width}`, await fits(p));
    t.ok(`and no hole between the month and its legend at ${width}`, await p.eval(`document.querySelector('.p-cal__key').getBoundingClientRect().top - document.querySelector('.p-cal__table').getBoundingClientRect().bottom < 4`));
    await p.close();
  }

  // ---------- nothing jumps when the calendar is drawn: it holds its place from the first paint, so a link to the sign-up
  // below it (the FAQ has one) ends at the sign-up, on a slow connection too. Without the site's fonts: their arrival moves
  // text on any page, sooner or later, and this is about the calendar ----------
  for (const width of [1440, 768, 375]) {
    p = await t.visit('/events/', { width });
    await p.send('Network.setCacheDisabled', { cacheDisabled: true });
    await p.send('Network.setBlockedURLs', { urls: ['*.woff2'] });
    await p.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 400000, uploadThroughput: 100000 });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__shift = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__shift += e.value; }).observe({ type: "layout-shift", buffered: true });' });
    await p.pg.goto('about:blank', { settle: 100 });
    await p.pg.goto(t.base + '/events/#insider', { settle: 2000 });
    const [shift, top] = await p.eval(`[window.__shift, Math.round(document.getElementById('insider').getBoundingClientRect().top)]`);
    t.ok(`a slow visit to the sign-up below does not jump at ${width}`, shift < 0.05, `layout shift ${shift.toFixed(3)}`);
    t.ok(`and stays at the sign-up at ${width}`, top >= 0 && top <= 200, `the sign-up starts ${top}px from the top`);
    await p.close();
  }

  // ---------- a visitor who lands on the section itself does not wait for the fail-safe (2.5 s) ----------
  p = await t.visit('/events/?today=2026-12-16#events-list', { settle: 1500 });
  t.check('arriving at the section, the month and the list are there', await p.eval(`['.p-cal__card', '.p-next'].map((q) => Number(getComputedStyle(document.querySelector(q)).opacity) > 0.9)`), [true, true]);
  await p.close();

  // ---------- nobody takes the sample for real: the section says so on the screen the month is on, too ----------
  p = await t.visit('/events/?today=2026-12-16', { width: 375 });
  t.check('a tag names the sample right above the month', await p.eval(`(() => { const g = document.querySelector('.p-band--calendar .p-tag'); return g ? [g.textContent, document.querySelector('.p-cal__month').getBoundingClientRect().top - g.getBoundingClientRect().bottom < 200] : null; })()`), data.sample || weekly.sample ? ['Sample events', true] : null);
  await p.close();

  // ---------- sale days red, vendor days black, and readable ----------
  p = await t.visit('/events/?today=2026-12-16');
  const white = await p.eval("document.querySelector('.p-band--calendar').classList.contains('band--paper')"); // else the dark look: platinum
  t.check(`a sale day is red with white words, a vendor day ${white ? 'black with white' : 'platinum with black'} ones`, await p.eval(`(() => { const seen = {}; for (let i = 0; i < 6; i++) { for (const b of document.querySelectorAll('button.p-cal__tile')) { const s = getComputedStyle(b); seen[/p-cal__tile--(sale|vendor)/.exec(b.className)[1]] = [s.backgroundColor, s.color]; } ${go(1)}.click(); } return [seen.sale, seen.vendor]; })()`), [['rgb(188, 36, 38)', 'rgb(255, 255, 255)'], white ? ['rgb(10, 10, 10)', 'rgb(255, 255, 255)'] : ['rgb(211, 214, 219)', 'rgb(10, 10, 10)']]);
  t.check('the legend names them and today', await p.eval(`[...document.querySelectorAll('.p-cal__key > li')].map((l) => l.textContent.trim())`), [sale.title, ...(EVENTS.length > 1 ? ['Vendor day'] : []), 'Today']);
  await p.close();

  // ---------- without scripts: the same events in words ----------
  p = await t.visit('/events/');
  await p.send('Emulation.setScriptExecutionDisabled', { value: true });
  await p.pg.goto(t.base + '/events/', { settle: 400 });
  const bare = await p.eval(`(() => { const w = document.querySelector('[data-cal-words]'), seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); return { on: seen(w), calendar: seen(document.querySelector('[data-calendar]')), rows: [...w.children].map((l) => l.innerText.replace(/\\s+/g, ' ').trim().toLowerCase()) }; })()`);
  t.check('without scripts the words show and the empty calendar does not', [bare.on, bare.calendar, bare.rows.length], [true, false, EVENTS.length]);
  t.ok('the sale is said as the week\'s data says it', bare.rows[0].startsWith(sale.when.toLowerCase()) && bare.rows[0].includes(sale.line.toLowerCase()), bare.rows[0]);
  if (data.sample) t.check('the vendor days in words', bare.rows.slice(1).map((r) => r.slice(0, r.indexOf(' of the month') + 13)), ['second friday of the month', 'fourth thursday of the month']);
  await p.close();
  p = await t.visit('/events/');
  await p.send('Network.setBlockedURLs', { urls: ['*calendar.js*'] });
  await p.pg.goto(t.base + '/events/', { settle: 3000 });
  t.check('and they show as well when the calendar\'s script never arrives', await p.eval(`(() => { const w = document.querySelector('[data-cal-words]'); return [w, document.querySelector('[data-calendar]')].map((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })); })()`), [true, false]);
  await p.close();
  if (t.on('access')) {
    p = await t.visit('/events/', { local: { 'highgrade-blaze-v4-accessibility': '{"motion":true}' } });
    await p.send('Network.setBlockedURLs', { urls: ['*calendar.js*'] });
    await p.pg.goto(t.base + '/events/', { settle: 500 });
    const seen = "document.querySelector('[data-cal-words]').checkVisibility({ opacityProperty: true, visibilityProperty: true })";
    const early = await p.eval(`[document.documentElement.hasAttribute('data-a11y-motion'), ${seen}]`); await t.sleep(2600);
    t.check('with no motion chosen the words do not flash up first either', [...early, await p.eval(seen)], [true, false, true]);
    await p.close();
  }
  p = await t.visit('/events/', { settle: 3000 }); // later than the 2.5 s after which the words would show
  t.check('with scripts the words make room for the calendar', await p.eval(`[document.querySelector('[data-cal-words]'), document.querySelector('[data-calendar]')].map((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))`), [false, true]);
  await p.close();
}

// the partner doctor's place on /getting-a-medical-card/
async function doctor(t) {
  if (!t.on('doctor')) { t.check('switched off: no partner doctor', /p-doctor|partner <span class="accent">doctor/i.test(t.read('getting-a-medical-card/index.html')), false); return; }
  for (const width of [1440, 768, 375, 320]) {
    const p = await t.visit('/getting-a-medical-card/', { width });
    const d = await p.eval(`(() => { const c = document.querySelector('.p-doctor'), r = c.getBoundingClientRect(), f = document.querySelector('.p-facts').getBoundingClientRect(); return { after: c.previousElementSibling.className, last: !c.nextElementSibling, facts: c.previousElementSibling.previousElementSibling.className, gap: r.top - c.previousElementSibling.getBoundingClientRect().bottom, same: Math.abs(r.left - f.left) < 1 && Math.abs(r.right - f.right) < 1, words: c.innerText.replace(/\\s+/g, ' ').toLowerCase(), h: c.querySelector('h3') && c.querySelector('h3').textContent.trim() }; })()`);
    t.check(`the doctor's card stands last, after the facts and their "Last reviewed", as wide as they are, at ${width}`, [d.facts, d.after, d.last, d.gap >= 16, d.same], ['p-facts', 'p-law__meta', true, true, true]);
    t.check(`its words at ${width}`, [d.h, ...['to be announced', 'licensed physician', 'not the store', 'high grade will name', 'may get a discount', 'details to come'].filter((w) => !d.words.includes(w))], ['Our partner doctor']);
    t.check(`nothing cut off in it at ${width}`, await p.eval(LOOK), clean);
    t.ok(`no sideways scroll on its page at ${width}`, await fits(p));
    await p.close();
  }
}

export async function run(t) {
  await calendar(t);
  await doctor(t);
}
