// buttons.mjs - buttons use the space they have, on every page. On phones each row of buttons fills its line: one button
// is as wide as its row, two share it in equal halves where both labels fit, and otherwise each has a line of its own. At
// every width a form's button is as wide as its fields, and a button in a card up to 640px wide fills the card; rows in
// open sections and wide bands keep their own widths on larger screens. No label breaks onto a second line or is cut, also
// with larger text, and no cut-out picture lies on a button. And the arrow after a link to another site stays beside the
// link's last word. A product's "Add to cart" is there at once: on phones its whole button is on the screen as the page opens.
// And a few lists of cards that had holes: full rows, cards of one height, no label longer than its card.
// Left out, because they have rules of their own: the header and the bars above it, the week's deals, dialogs and panels.
// All of this is the black-and-white look's (paper.css); the dark look keeps the buttons of version 2.
import fs from 'node:fs';
import path from 'node:path';

export const title = 'Buttons use their space';

const CARD = 640; // a card up to this wide is filled by its buttons at every width
// [viewport width, text size in percent, with the visitor's own setting from the accessibility panel]
const PHONES = [[320, 100], [320, 125], [320, 125, true], [375, 100], [375, 125], [375, 125, true], [540, 100], [720, 100]];
const WIDER = [[768, 100], [1440, 100]];
const ARROWS = [375, 768, 1440];
// the part of a phone's screen a browser leaves for the page: iPhone 14, 15, SE, a small Android, an installed page, iPhone 5
const SCREENS = [[390, 664], [393, 659], [375, 629], [360, 640], [375, 812], [320, 504]];

// ---------- in the page ----------
const box = (e) => e.getBoundingClientRect();
const shown = (e) => e.checkVisibility({ visibilityProperty: true }) && box(e).width > 0 && box(e).height > 0;
// the lines of words in an element, each as the box around it. Two pieces stand on one line when their middles do: the box
// of a piece is taller than its line, so the boxes of two lines overlap. Words cut down to nothing, kept for screen readers
// only, do not count
function linesIn(e) {
  const lines = [], walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), middle = (r) => (r.top + r.bottom) / 2;
  while (walk.nextNode()) {
    const own = box(walk.currentNode.parentElement);
    if (!walk.currentNode.data.trim() || own.width <= 2 || own.height <= 2) continue;
    const r = document.createRange(); r.selectNodeContents(walk.currentNode);
    for (const c of r.getClientRects()) {
      if (!c.width) continue;
      const on = lines.find((l) => Math.abs(middle(l) - middle(c)) < c.height / 3);
      if (on) Object.assign(on, { left: Math.min(on.left, c.left), right: Math.max(on.right, c.right), top: Math.min(on.top, c.top), bottom: Math.max(on.bottom, c.bottom) });
      else lines.push({ left: c.left, right: c.right, top: c.top, bottom: c.bottom });
    }
  }
  return lines.sort((a, b) => a.top - b.top);
}

// what is wrong with the buttons of this page at this size, in words: rows (how wide), labels, and how many were there
function faults(phone, cardWidth) {
  const rows = [], labels = [], px = Math.round, near = (a, b, by = 1) => Math.abs(a - b) <= by;
  const size = (e, k) => parseFloat(getComputedStyle(e)[k]) || 0;
  const sides = (e) => ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((n, k) => n + size(e, k), 0);
  const room = (e) => [box(e).left + size(e, 'borderLeftWidth') + size(e, 'paddingLeft'), box(e).right - size(e, 'borderRightWidth') - size(e, 'paddingRight')];
  const level = (a, b) => Math.min(box(a).bottom, box(b).bottom) - Math.max(box(a).top, box(b).top) > 4; // they stand on one line
  const name = (b) => `"${b.textContent.replace(/\s+/g, ' ').trim()}"`;
  // words and icon of a button, from the left edge of the first to the right edge of the last
  const content = (b) => { const all = [...linesIn(b), ...[...b.querySelectorAll('svg')].filter(shown).map(box)]; return [Math.min(...all.map((r) => r.left)), Math.max(...all.map((r) => r.right))]; };
  const natural = (b) => { const [l, r] = content(b); return r - l + sides(b); };
  // what a button stands in: the nearest box with an edge or a fill of its own (a card), or else the column of its section
  const holder = (b) => {
    for (let e = b.parentElement; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'contents') continue;
      const card = size(e, 'borderLeftWidth') > 0 || s.backgroundImage !== 'none' || !/^transparent$|, 0\)$/.test(s.backgroundColor);
      if (card || e.matches('.wrap, main, footer')) return { e, card };
    }
  };
  const beside = (b) => [...b.parentElement.children].filter((x) => shown(x) && getComputedStyle(x).position !== 'absolute' && level(x, b)).sort((x, y) => box(x).left - box(y).left);

  document.querySelectorAll('[data-none]').forEach((e) => { e.hidden = false; }); // "No products match", with its button
  const buttons = [...document.querySelectorAll('main .btn, footer .btn')].filter((b) => shown(b) && !b.closest('.h-week, .s-week, dialog'));
  for (const b of buttons) {
    const r = box(b), { e, card } = holder(b), [from, to] = room(e), line = beside(b);
    const ends = [box(line[0]).left, box(line.at(-1)).right];
    const inForm = b.type === 'submit' && b.form, fills = phone || (card && box(e).width <= cardWidth);

    if (fills && !inForm && !(near(ends[0], from) && near(ends[1], to))) rows.push(`${name(b)}: its row is ${px(ends[1] - ends[0])}px wide and has ${px(to - from)}`);
    line.forEach((x, i) => { if (i && fills && !near(box(x).left - box(line[i - 1]).right, 12, 4)) rows.push(`${name(b)}: ${px(box(x).left - box(line[i - 1]).right)}px between it and its neighbour`); });
    if (inForm) {
      // under its fields, or on the line of the last one: then the two fill the form together
      const fields = [...b.form.elements].filter((f) => f !== b && f.matches('input, select, textarea') && shown(f)), on = fields.filter((f) => level(f, b));
      const want = [Math.min(...fields.map((f) => box(f).left)), on.length ? room(b.form)[1] : Math.max(...fields.map((f) => box(f).right))];
      const got = [on.length ? Math.min(...on.map((f) => box(f).left)) : r.left, r.right];
      if (!near(got[0], want[0]) || !near(got[1], want[1])) rows.push(`${name(b)}: ${px(got[1] - got[0])}px wide, its form's fields ${px(want[1] - want[0])}`);
    }
    if (phone) {
      const pair = line.filter((x) => x.matches('.btn') && x !== b);
      for (const x of pair) if (!near(box(x).width, r.width) || !near(box(x).height, r.height)) rows.push(`${name(b)} and ${name(x)} share a line, ${px(r.width)} x ${px(r.height)} and ${px(box(x).width)} x ${px(box(x).height)}px`);
      const next = b.nextElementSibling;
      if (!pair.length && next && next.matches('.btn') && beside(next).length === 1 && Math.max(natural(b), natural(next)) <= (to - from - 14) / 2) rows.push(`${name(b)} and ${name(next)} are stacked, and both fit half the row`);
    } else if (!fills && !inForm && !near(r.width, natural(b), 1.5)) rows.push(`${name(b)}: ${px(r.width)}px wide in an open section, ${px(natural(b))} by itself`);

    // a cut-out that hangs over a section's edge may come 8px into a button's box: that much of the picture is empty
    for (const c of [...document.querySelectorAll('main .protrude')].filter(shown).map(box)) if (Math.min(c.right, r.right) - Math.max(c.left, r.left) > 1 && Math.min(c.bottom, r.bottom) - Math.max(c.top, r.top) > 8) rows.push(`${name(b)}: a picture lies on it`);
    const n = linesIn(b).length, [l, w] = content(b), air = [l - r.left, r.right - w], gaps = [...b.querySelectorAll('svg')].filter(shown).map((i) => Math.min(...linesIn(b).map((t) => Math.max(box(i).left - t.right, t.left - box(i).right))));
    if (n !== 1) labels.push(`${name(b)} takes ${n} lines`);
    if (Math.min(...air) < 8) labels.push(`${name(b)}: its label comes within ${px(Math.min(...air))}px of the edge`);
    if (!near(...air, 3)) labels.push(`${name(b)} is off centre: ${air.map(px).join(' and ')}px beside it`);
    for (const g of gaps) if (g < 4 || g > 16) labels.push(`${name(b)}: its icon is ${px(g)}px from the words`);
  }
  return { rows: [...new Set(rows)], labels: [...new Set(labels)], n: buttons.length };
}

// the arrows of links to other sites that do not stand right after the last word of their link
function strayArrows() {
  const out = []; let n = 0;
  for (const a of document.querySelectorAll('main a[target="_blank"]')) {
    const arrow = [...a.querySelectorAll('svg')].find(shown), last = shown(a) && linesIn(a).at(-1);
    if (!arrow || !last) continue;
    n++;
    const r = box(arrow), middle = (r.top + r.bottom) / 2;
    if (middle < last.top || middle > last.bottom) out.push(`${a.textContent.trim().split(/\s/)[0]}: its arrow is on another line`);
    else if (r.left < last.right - 1 || r.left - last.right > 10) out.push(`${a.textContent.trim().split(/\s/)[0]}: its arrow is ${Math.round(r.left - last.right)}px from the last word`);
  }
  return { out, n };
}

// a product page as it opens: is all of "Add to cart" on the screen, under the header, with nothing lying on it? And can
// the photo's own button be pressed once it is scrolled to? Returns what is wrong
function buyFaults() {
  const out = [], add = document.querySelector('.m-buy__add'), zoom = document.querySelector('.m-zoombtn'), px = Math.round;
  let over = ''; // what lies there instead
  const reach = (e, x, y) => { const r = box(e), hit = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y); if (hit && e.contains(hit)) return true; over = hit ? hit.className || hit.tagName : 'nothing'; return false; };
  const foot = document.documentElement.classList.contains('cookie-bar-open') ? box(document.querySelector('[data-cookie-bar]')).top : innerHeight;
  scrollTo({ top: 0, behavior: 'instant' });
  const r = box(add), top = box(document.querySelector('.site-header')).bottom;
  if (r.top < top || r.bottom > foot) out.push(`"Add to cart" runs from ${px(r.top)} to ${px(r.bottom)}, the screen from ${px(top)} to ${px(foot)}`);
  else if (![[0.5, 0.5], [0.08, 0.5], [0.92, 0.5], [0.5, 0.1], [0.5, 0.9]].every(([x, y]) => reach(add, x, y))) out.push(`"${over}" lies on "Add to cart"`);
  zoom.scrollIntoView({ block: 'center', behavior: 'instant' });
  if (!reach(zoom, 0.5, 0.5)) out.push(`"${over}" lies on the button of the photo`);
  if (!reach(document.querySelector('.m-prod__media'), 0.5, 0.3)) out.push(`"${over}" lies on the photo`);
  scrollTo({ top: 0, behavior: 'instant' });
  return out;
}

// lists of cards: rows that do not reach both ends of the list, cards of a row that are not equally tall; and links that
// stick out of what holds them
function unevenRows(lists, links) {
  const out = [], near = (a, b) => Math.abs(a - b) <= 1.5;
  for (const l of document.querySelectorAll(lists)) {
    const all = box(l), rows = [];
    for (const c of [...l.children].map((x) => (x.matches('li') ? x.firstElementChild : x)).map(box)) { const row = rows.find((r) => near(r[0].top, c.top)); if (row) row.push(c); else rows.push([c]); }
    rows.forEach((r, i) => {
      if (!near(r[0].left, all.left) || !near(r.at(-1).right, all.right)) out.push(`.${l.classList[0]}: row ${i + 1} of ${rows.length} is not full`);
      if (!r.every((c) => near(c.height, r[0].height))) out.push(`.${l.classList[0]}: cards of ${r.map((c) => Math.round(c.height)).join(', ')}px in a row`);
    });
  }
  for (const a of document.querySelectorAll(links)) {
    const holder = box(a.closest('.p-cat, .m-sec')), right = Math.max(box(a).right, ...[...a.querySelectorAll('svg')].filter(shown).map((i) => box(i).right), ...linesIn(a).map((l) => l.right));
    if (shown(a) && right > Math.min(holder.right, innerWidth) + 0.5) out.push(`"${a.textContent.trim()}" ends ${Math.round(right - Math.min(holder.right, innerWidth))}px outside`);
  }
  for (const p of document.querySelectorAll('.m-card__price strong')) {
    const add = p.closest('.m-card') && p.closest('.m-card').querySelector('.m-card__add'), on = shown(p) ? linesIn(p) : [];
    if (on.length > 1) out.push(`the price ${p.textContent} takes ${on.length} lines`);
    else if (on.length && add && on[0].right > box(add).left - 2) out.push(`the price ${p.textContent} runs into its cart button`);
  }
  return out;
}
const IN_PAGE = `const box = ${box}, shown = ${shown}; ${linesIn}`;

export async function run(t) {
  const pages = [];
  (function walk(d) {
    for (const f of fs.readdirSync(path.join(t.dir, d), { withFileTypes: true })) {
      if (f.isDirectory()) walk(d + f.name + '/');
      else if (f.name.endsWith('.html')) pages.push('/' + d + (f.name === 'index.html' ? '' : f.name));
    }
  })('');
  const white = pages.filter((p) => /\/paper\.css"/.test(t.read(p.slice(1) + (p.endsWith('/') ? 'index.html' : ''))));
  if (!white.length) { t.check('the dark look has the buttons of version 2: no page links the white sheets', white, []); return; }
  t.check('every page links the white sheets', pages.filter((p) => !white.includes(p)), []);

  // each page is loaded once and then given every size; several at a time, so 62 pages do not take minutes. They share one
  // storage: it is emptied once, before them, or one visit would take the 21+ answer away from another
  await (await t.visit('/', { settle: 0 })).close();
  const key = ([w, text, own]) => `at ${w}${text > 100 ? ` with text at ${text}%${own ? ' (the accessibility panel)' : ''}` : ''}`;
  const found = new Map([...PHONES, ...WIDER].map((s) => [key(s), { rows: [], labels: [], n: 0 }]));
  const arrows = new Map(ARROWS.map((w) => [w, { out: [], n: 0 }]));
  const todo = [...pages];
  const worker = async () => {
    for (let at = todo.shift(); at; at = todo.shift()) {
      const p = await t.visit(at, { width: 375, settle: 0, keep: true });
      // blocks still gliding in jump to their place, the letters have their own shapes, and the rewards sign-up, which opens
      // by itself after some seconds, stays away
      await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await p.eval("document.head.insertAdjacentHTML('beforeend', '<style>* { transition: none !important }</style>'); document.getElementById('m-join')?.remove(); document.fonts.ready.then(() => 1)");
      for (const s of [...PHONES, ...WIDER]) {
        const [width, text, own] = s;
        if (own && !t.on('access')) continue;
        await p.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width <= 720 });
        await p.send('Emulation.setTouchEmulationEnabled', { enabled: width <= 720 }); // a touch screen has rules of its own at every width: off again for the mouse
        for (let i = 0; i < 40 && (await p.eval('innerWidth')) !== width; i++) await t.sleep(25);
        const size = `const root = document.documentElement; root.style.fontSize = ${JSON.stringify(text > 100 && !own ? text + '%' : '')}; ${own ? "root.setAttribute('data-a11y-text', '2')" : "root.removeAttribute('data-a11y-text')"};`;
        const got = await p.eval(`(() => { ${IN_PAGE} ${size} return (${faults})(${width <= 720}, ${CARD}); })()`), sum = found.get(key(s));
        sum.n += got.n;
        for (const k of ['rows', 'labels']) sum[k].push(...got[k].map((x) => `${at} ${x}`));
        if (text === 100 && arrows.has(width)) { const a = await p.eval(`(() => { ${IN_PAGE} return (${strayArrows})(); })()`); arrows.get(width).n += a.n; arrows.get(width).out.push(...a.out.map((x) => `${at} ${x}`)); }
      }
      if (await p.eval("!!document.querySelector('.m-buy__row')")) {
        products++;
        for (const [width, height] of SCREENS) {
          await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
          await p.send('Emulation.setTouchEmulationEnabled', { enabled: true });
          for (let i = 0; i < 40 && (await p.eval('innerWidth + innerHeight')) !== width + height; i++) await t.sleep(25);
          // as the page is, with the largest text, and without the announcement and the strip above it
          for (const [how, set] of [['', ''], [', text at 125%', "root.style.fontSize = '125%'"], [', without the bars above the page', "bars.forEach((e) => { e.hidden = true; e.style.display = 'none'; })"]]) {
            const wrong = await p.eval(`(() => { ${IN_PAGE} const root = document.documentElement, bars = document.querySelectorAll('.announce, .deal-strip'); root.removeAttribute('data-a11y-text'); root.style.fontSize = ''; bars.forEach((e) => { e.hidden = false; e.style.display = ''; }); ${set}; return (${buyFaults})(); })()`);
            buy.push(...wrong.map((x) => `${at} ${width}x${height}${how}: ${x}`));
          }
        }
      }
      await p.close();
    }
  };
  let products = 0; const buy = [];
  await Promise.all(Array.from({ length: 6 }, worker));

  for (const s of [...PHONES, ...WIDER]) {
    const f = found.get(key(s));
    if (s[2] && !t.on('access')) continue;
    t.ok(`${f.n} buttons on ${pages.length} pages measured ${key(s)}`, f.n > pages.length * 2);
    t.check(s[0] <= 720 ? `every row of buttons fills its line ${key(s)}` : `a button is as wide as its form's fields and fills a small card, others keep their own width ${key(s)}`, f.rows.sort(), []);
    t.check(`no label breaks, is cut or stands off centre ${key(s)}`, f.labels.sort(), []);
  }
  t.check(`all of "Add to cart" is on the screen when one of the ${products} product pages opens on a phone, and the photo can be pressed`, [products > 0, buy.sort()], [true, []]);

  const uneven = [];
  for (const at of ['/blog/', '/blog/product-guides/', '/site-map/', '/shop/', '/about-us/']) {
    const p = await t.visit(at, { width: 1440, settle: 0 });
    await p.eval("document.head.insertAdjacentHTML('beforeend', '<style>* { transition: none !important } [data-reveal] { translate: none !important }</style>'); document.fonts.ready.then(() => 1)");
    for (const width of [1440, 1200, 1024, 768, 375, 360, 320]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width <= 720 });
      for (let i = 0; i < 40 && (await p.eval('innerWidth')) !== width; i++) await t.sleep(25);
      uneven.push(...(await p.eval(`(() => { ${IN_PAGE} return (${unevenRows})(${width < 1024 ? "'.d-sm__grid'" : "'.p-posts, .d-sm__grid, .m-brands'"}, '.p-cat__name, .p-cat__more, .m-all'); })()`)).map((x) => `${at} at ${width}: ${x}`));
    }
    await p.close();
  }
  t.check('rows of cards are full and even on the blog, the site map and the shop, no link is longer than its card, and no price is broken', [...new Set(uneven)], []);

  // the photo opens with a real tap, on the first product
  const one = pages.find((p) => /^\/shop\/[^/]+\/[^/]+\/$/.test(p)), p = await t.visit(one, { width: 375, height: 629 });
  t.check(`${one}: a tap on the photo's button opens it`, [await p.click('.m-zoombtn'), await p.eval("document.getElementById('m-zoom').open")], [true, true]);
  await p.close();
  // on a first visit the cookie card takes the foot of the screen: what is left shows the photo, not the row
  const first = await t.visit(one, { width: 390, height: 664, consent: null });
  t.ok(`${one}: while the cookie card is up, the photo above it is in view`, await first.eval(`(() => { const card = document.querySelector('[data-cookie-bar]').getBoundingClientRect(), photo = document.querySelector('.m-prod__media'), r = photo.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, (r.top + card.top) / 2); return card.top - r.top > 60 && photo.contains(hit) && document.querySelector('.m-buy__row').getBoundingClientRect().top >= card.top; })()`));
  await first.close();

  for (const [w, a] of arrows) t.check(`the arrow of each link to another site stands beside its last word at ${w}`, [a.n > 0, a.out.sort()], [true, []]);
}
