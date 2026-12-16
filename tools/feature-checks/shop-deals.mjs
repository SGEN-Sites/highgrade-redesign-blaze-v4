// shop-deals.mjs - the week's deals reach the shop. Wherever a price stands it says that the deal of the day is not taken off
// yet (the lists, the product pages, the cart); /deals/ opens with the week and keeps the older offers for "More offers"; the
// Explore menu, the shop's Deals tile and the FAQ name the week's deals first. With the switches off the old words and the
// old order are back, so this file checks both.
import fs from 'node:fs';
import path from 'node:path';
import { on as isOn } from '../../src/theme/features.mjs'; // before the parts: they import each other
import { samplePrices, navFeature, topOfRange } from '../../src/theme/menu.mjs';

export const title = 'shop-deals';
const read = (f) => JSON.parse(fs.readFileSync(new URL('../../src/content/' + f, import.meta.url), 'utf8'));
const weekly = read('weekly-deals.json'), site = read('site.json'), menu = read('menu.json'), ia = read('ia.json');
const SALE = '?today=2026-12-19'; // a store-wide sale day: the strip and the week say "50% off the entire store"
const WIDTHS = [1440, 768, 375, 320];

// ---------- what the pages should say ----------
const PRICES = 'Sample prices: the deal of the day is not taken off yet.';
const REST = ' Every other price, all products of a brand called “Sample”, and their THC and CBD numbers are placeholders.';
const MENU_OLD = 'Sample menu. Watermelon Sherbert, Crescendo, their prices and the deals come from the brand mockup.' + REST;
const MENU_NEW = 'Sample menu. Watermelon Sherbert, Crescendo, their prices and the deals on these products come from the brand mockup.' + (weekly.sample ? ' The deals of the day and the store-wide sales are samples.' : '') + REST;
const LINE_OLD = `Deals on the ${site.name} menu, plus the first-customer and refer-a-friend offers.`;
const LINE_NEW = 'A new deal every day, store-wide sale days, and the offers on the menu.';
const top = Math.max(...weekly.range.match(/\d+/g).map(Number)), oldTop = Math.max(...menu.dealRules.map((r) => r.percent));
const LISTS = ['shop/index.html', ...site.categories.map((c) => `shop/${c.slug}/index.html`)];
const PRODUCTS = menu.products.map((p) => `shop/${p.category}/${p.id}/index.html`);

// ---------- the built files ----------
const list = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(path.join(d, e.name)) : [path.join(d, e.name)]));
const plain = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
const times = (s, x) => s.split(x).length - 1;
const part = (s, from, to) => { const i = s.indexOf(from); if (i === -1) return ''; const j = s.indexOf(to, i); return s.slice(i, j === -1 ? s.length : j); };
const mainOf = (h) => part(h, '<main id="main">', '</main>'), cartOf = (h) => part(h, 'id="m-cart"', '</dialog>');

function words(t, week, said) {
  const pages = list(t.dir).filter((f) => f.endsWith('.html')).map((f) => ({ at: path.relative(t.dir, f).split(path.sep).join('/'), html: fs.readFileSync(f, 'utf8') }));
  const priced = new Set([...LISTS, ...PRODUCTS, 'deals/index.html']);
  t.check(said ? 'the line about the prices stands once on every page with a list or a product, and on no other' : 'no page says anything about the deal of the day beside its prices',
    pages.filter((p) => times(mainOf(p.html), PRICES) !== (said && priced.has(p.at) ? 1 : 0)).map((p) => p.at), []);
  t.check(said ? 'and once in the cart of every page' : 'nor does any cart', pages.filter((p) => times(cartOf(p.html), PRICES) !== (said ? 1 : 0)).map((p) => p.at), []);
  t.check('all the priced pages are there', [...priced].filter((f) => !pages.some((p) => p.at === f)), []);
  const note = week || t.on('dealStrip') ? MENU_NEW : MENU_OLD;
  t.check('the note about the sample menu says which deals are whose', [...LISTS, 'deals/index.html'].filter((f) => times(plain(mainOf(t.read(f))), note) !== 1), []);

  // the older offers no longer speak for "Deals"
  const card = ia.nav.find((n) => n.feature && n.feature.href === '/deals/').feature;
  const line = week ? 'A new deal every day' : '25% off flowers';
  t.check(`the Deals card of the Explore menu says "${line}" on every page`, pages.filter((p) => plain(part(part(p.html, '<a class="mega__card" href="/deals/">', '</a>'), '<span class="mega__card-l">', '</span>')) !== line).map((p) => p.at), []);
  t.check('so does the Deals card under a category', LISTS.slice(1).filter((f) => { const a = mainOf(t.read(f)).split('<a class="s-more__card').slice(1).find((x) => x.includes('href="/deals/"')) || ''; return plain(part(a, '<span class="s-more__t">', '</span>')) !== line; }), []);
  t.ok('the words of the switched-off state are kept in ia.json', card.line === '25% off flowers', card.line);
  t.check('the Deals tile of the shop shows the top of the range', plain(part(t.read('shop/index.html'), '<span class="m-cat__pct">', '</span>')), `${week ? top : oldTop}%`);

  // the FAQ, and the same words for search engines
  const faq = t.read('faq/index.html'), q = 'What deals are there?';
  const asked = plain(part(part(faq, `<summary class="faq__q">${q}</summary>`, '</details>'), '<div class="faq__a">', '</div>'));
  const offers = site.deals.map((d) => `${d.big} ${d.what}`), three = `${offers.slice(0, -1).join(', ')} and ${offers[offers.length - 1]}.`;
  t.check('the FAQ answers with the week first, then the three offers', asked, (week ? `A new deal every day: ${weekly.range} selected brands, the same every week, plus store-wide sale days. On the menu: ` : '') + three + ' See all deals');
  const ld = [...faq.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((o) => o['@type'] === 'FAQPage');
  t.check('its structured data says the same', plain(ld.mainEntity.find((x) => x.name === q).acceptedAnswer.text), asked);
}

// what no single build shows: each switch by itself, and the day the real deals are in
function switchesByHand(t) {
  const ctx = (deals, dealStrip, sample = true) => ({ site, menu, ia, weekly: { ...weekly, sample }, features: { deals: { on: deals }, dealStrip: { on: dealStrip } } });
  const says = (c) => plain(samplePrices(c));
  t.check('either switch brings the line about the prices, none of them leaves nothing', [says(ctx(true, true)), says(ctx(true, false)), says(ctx(false, true)), samplePrices(ctx(false, false)), samplePrices({ ...ctx(false, false), features: {} })], [PRICES, PRICES, PRICES, '', '']);
  t.check('with the real deals in (sample: false) it goes', samplePrices(ctx(true, true, false)), '');
  const f = ia.nav.find((n) => n.feature && n.feature.href === '/deals/').feature, blog = ia.nav.find((n) => n.feature && n.feature.href === '/blog/').feature;
  t.check('the menu card follows the deals switch, and only the Deals card does', [navFeature(ctx(true, false), f).line, navFeature(ctx(false, true), f).line, navFeature(ctx(true, true), blog), navFeature(ctx(true, true), undefined)], ['A new deal every day', '25% off flowers', blog, undefined]);
  t.check('the top of a range is its highest number', ['30-45% off', '60% off', '50% to 20% off'].map((range) => topOfRange({ range })), [45, 60, 50]);
  t.check('and a range without a number stops the build', [undefined, '', 'half off'].map((range) => { try { return topOfRange({ range }); } catch { return 'stops'; } }), ['stops', 'stops', 'stops']);
  t.ok('the switches are read the same way here as in the build', isOn(ctx(true, false), 'deals') && !isOn(ctx(true, false), 'dealStrip'));
}

// ---------- in the browser ----------
// one line about the prices: where it stands, whether it can be read
const LOOK = `(root) => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const lum = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const nums = (s) => (s.match(/[\\d.]+/g) || []).map(Number);
  const seen = [...document.querySelectorAll(root + ' .m-sample')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  const e = seen[0]; if (!e) return { n: 0 };
  let g = e, ground = [255, 255, 255]; while (g) { const c = nums(getComputedStyle(g).backgroundColor); if (c.length === 3 || c[3] === 1) { ground = c; break; } g = g.parentElement; }
  const a = lum(nums(getComputedStyle(e).color)), b = lum(ground), r = box(e), words = document.createRange(); words.selectNodeContents(e); const w = words.getBoundingClientRect();
  return { n: seen.length, text: e.textContent, px: parseFloat(getComputedStyle(e).fontSize), contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), box: r, inside: w.left >= -0.5 && w.right <= innerWidth + 0.5 && e.scrollWidth <= e.clientWidth + 1, lines: Math.round(r.h / parseFloat(getComputedStyle(e).lineHeight)), wide: document.documentElement.scrollWidth > document.documentElement.clientWidth };
}`;
const readable = (x) => x.n === 1 && x.text === PRICES && x.px >= 13 && x.contrast >= 4.5 && x.inside && !x.wide;
const at = (sel) => `(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; })()`;
const LARGEST = "(() => { const h = document.documentElement; h.setAttribute('data-a11y-text', '2'); h.style.fontSize = '125%'; })()";

async function prices(t) {
  for (const width of WIDTHS) {
    const phone = width <= 760;
    for (const [name, url] of [['the menu', '/shop/'], ['a category', '/shop/flower/'], ['a category on a sale day', '/shop/medical/' + SALE]]) {
      const p = await t.visit(url, { width, settle: 500 });
      for (const size of ['', ', largest text']) {
        if (size) { await p.eval(LARGEST); await t.sleep(250); }
        const x = await p.eval(`(${LOOK})('main')`), first = await p.eval(at('main .m-card')), next = await p.eval(at('main .m-perks, main .m-count')), sort = await p.eval(at('[data-sort]')), filter = await p.eval(at('.m-filterbtn')), band = await p.eval(at('.m-main'));
        const here = `${name} at ${width}${size}`;
        t.ok(`${here}: the line about the prices is there once and reads well`, readable(x), JSON.stringify(x));
        if (!x.n) continue;
        t.ok(`${here}: above the products, clear of what follows`, x.box.b <= first.t && next.t - x.box.b >= 8, JSON.stringify({ x: x.box, next, first }));
        if (phone) t.ok(`${here}: the first thing in the list, as wide as it needs`, x.box.t - band.t <= 40 && x.lines <= (size ? 3 : 2), JSON.stringify({ x, band }));
        else t.ok(`${here}: in the line of Sort and Filter, clear of both`, x.box.l >= filter.r + 16 && x.box.t >= sort.t - 12 && x.box.b <= sort.b + 12 && Math.abs((x.box.t + x.box.b) / 2 - (sort.t + sort.b) / 2) <= 2, JSON.stringify({ x: x.box, sort, filter }));
      }
      await p.close();
    }

    for (const url of ['/shop/flower/crescendo/' + SALE, '/shop/concentrates/' + menu.products.find((x) => x.category === 'concentrates').id + '/']) {
      const p = await t.visit(url, { width, settle: 500 });
      const x = await p.eval(`(${LOOK})('main')`), price = await p.eval(at('.m-buy__price')), step = await p.eval("(() => { const n = document.querySelector('main .m-sample'), r = document.querySelector('.m-buy__row'), q = document.querySelector('.m-buy__price'); return !!n && !!(n.compareDocumentPosition(r) & 4) && !!(q.compareDocumentPosition(n) & 4); })()");
      t.ok(`${url} at ${width}: the line stands under the price, above the button`, readable(x) && x.box.t >= price.b - 1 && x.box.t - price.b <= 60 && step, JSON.stringify({ x, price, step }));
      await p.close();
    }
  }

  // the cart with two products, on a page of the shop and on another one
  const local = { [site.cartKey]: JSON.stringify({ crescendo: 1, 'watermelon-sherbert': 2 }) };
  for (const [url, width] of [['/shop/' + SALE, 1440], ['/about-us/', 768], ['/shop/flower/', 375], ['/', 320]]) {
    const p = await t.visit(url, { width, height: 800, local });
    await p.click('[data-open="m-cart"]'); await t.sleep(500);
    const x = await p.eval(`(${LOOK})('#m-cart')`), sum = await p.eval(at('#m-cart .m-cart__sum')), go = await p.eval(at('#m-cart [data-checkout]')), lines = await p.eval("document.querySelectorAll('[data-cart-lines] > li').length");
    t.ok(`the cart on ${url} at ${width}: two products, and the line between the total and Checkout`, lines === 2 && readable(x) && x.box.t >= sum.b - 1 && x.box.t - sum.b <= 12 && go.t - x.box.b >= 10 && go.b <= 800, JSON.stringify({ lines, x, sum, go }));
    await p.close();
  }
}

// ---------- the Deals page ----------
async function dealsPage(t, week, said) {
  const shades = `[...document.querySelectorAll('main .band')].map((b) => { const c = (getComputedStyle(b).backgroundColor.match(/[\\d.]+/g) || []).map(Number); return c.length === 3 && c[0] > 200 ? 'white' : 'black'; })`;
  for (const width of [1440, 1024, ...WIDTHS.slice(1)]) {
    const p = await t.visit('/deals/', { width, settle: 500 }), here = `/deals/ at ${width}`;
    t.check(`${here}: black, white, black, white`, await p.eval(shades), week ? ['black', 'white', 'black', 'white'] : ['black', 'black', 'white']);
    const head = await p.eval("(() => { const s = document.querySelector('.m-top--deals'); return { pills: s.querySelectorAll('.m-pills a').length, back: s.querySelector('.m-back').textContent.trim(), h1: s.querySelector('h1').textContent.trim(), line: s.querySelector('.m-top__line').textContent.trim(), cards: s.querySelectorAll('.m-deal').length, next: s.nextElementSibling.id }; })()");
    t.check(`${here}: what the top says`, head, { pills: site.categories.length + 2, back: 'Back to the menu', h1: 'Deals', line: week ? LINE_NEW : LINE_OLD, cards: week ? 0 : 5, next: week ? 'this-week' : '' });
    const c = await p.eval(`(() => {
      const r = (e) => e.getBoundingClientRect(), list = document.querySelector('.m-deals'), l = r(list), cards = [...list.querySelectorAll('.m-deal')].map(r), rows = new Map();
      for (const b of cards) { const k = [...rows.keys()].find((y) => Math.abs(y - b.top) < 4) ?? b.top; rows.set(k, [...(rows.get(k) || []), b]); }
      const offers = document.querySelector('.s-offers'), tops = ['.s-band-head', '.m-deals', '.m-note', '.s-offers__grid .s-offer'].map((s) => { const e = offers.querySelector(s); return e ? Math.round(r(e).top) : null; });
      const note = offers.querySelector('.m-note'), form = offers.querySelector('.s-offer');
      return { cards: cards.length, uneven: [...rows.values()].filter((x) => Math.max(...x.map((b) => b.height)) - Math.min(...x.map((b) => b.height)) > 1).length, loose: [...rows.values()].filter((x) => Math.abs(x[0].left - l.left) > 1 || Math.abs(x[x.length - 1].right - l.right) > 1).length, rows: rows.size, inOffers: offers.contains(list), tops, gap: note ? Math.round(r(form).top - r(note).bottom) : null, wide: document.documentElement.scrollWidth > document.documentElement.clientWidth, cut: [...list.querySelectorAll('.m-deal__t, .m-deal__go, .m-deal__k')].filter((e) => { const w = document.createRange(); w.selectNodeContents(e); const a = w.getBoundingClientRect(), b = r(e.closest('.m-deal')); return a.left < b.left + 8 || a.right > b.right - 8; }).length };
    })()`);
    t.check(`${here}: five cards, equally tall in their row, every row full, nothing cut or sideways`, [c.cards, c.uneven, c.loose, c.cut, c.wide], [5, 0, 0, 0, false]);
    if (week) t.ok(`${here}: "More offers" holds its heading, the cards, their note and the two forms, in this order`, c.inOffers && c.tops.every((y, i) => y !== null && (i === 0 || y > c.tops[i - 1])) && c.gap >= 24, JSON.stringify(c));
    else t.check(`${here}: the cards stand in the top section`, c.inOffers, false);
    if (said) {
      const x = await p.eval(`(${LOOK})('main')`), sec = await p.eval(at('#on-sale .m-sec__head')), first = await p.eval(at('#on-sale .m-card'));
      t.ok(`${here}: the line about the prices stands between "On sale" and its products`, readable(x) && x.box.t >= sec.b - 1 && first.t - x.box.b >= 8, JSON.stringify({ x, sec, first }));
    }
    await p.close();
  }
  // links to its parts end right under the header, opened from outside and pressed on the page. The week, a white section of
  // its own, lies against the header (feat-deals.css tucks its first pixel under it); the two offers are cards, clear of it
  const lands = (id, gap) => (id === 'this-week' ? gap >= -2 && gap <= 2 : gap >= 8 && gap <= 60);
  for (const width of [1440, 375]) {
    const under = (id) => `[document.getElementById('${id}').getBoundingClientRect().top - document.querySelector('.site-header').getBoundingClientRect().bottom, document.getElementById('${id}').getBoundingClientRect().top < innerHeight]`;
    for (const id of [...(week ? ['this-week'] : []), 'first-customer', 'refer-a-friend']) {
      const p = await t.visit('/deals/#' + id, { width, settle: 1500 }), [gap, seen] = await p.eval(under(id));
      t.ok(`a link to /deals/#${id} lands under the header at ${width}`, lands(id, gap) && seen, `${gap}px below the header`);
      await p.close();
    }
    const p = await t.visit('/deals/', { width });
    for (const id of ['first-customer', 'refer-a-friend']) {
      await p.click(`.m-deals a[href$="#${id}"]`); await t.sleep(1200);
      const [gap, seen] = await p.eval(under(id));
      t.ok(`the card that leads to #${id} lands there too at ${width}`, lands(id, gap) && seen, `${gap}px below the header`);
    }
    await p.close();
  }
}

export async function run(t) {
  const week = t.on('deals'), said = (week || t.on('dealStrip')) && !!weekly.sample;
  words(t, week, said);
  switchesByHand(t);
  if (said) await prices(t);
  await dealsPage(t, week, said);
}
