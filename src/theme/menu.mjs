// menu.mjs - the shared pieces of the demo menu: product data, cards, rows, the order bar, the banner, the category
// links, Sort and Filter. The LAYOUT follows the Blaze online-store menu (order bar, announcement, banner, categories,
// Sort + Filter, "Recommended", one row per category, category grids, product pages, cart panel). The look, the words
// and the pictures are High Grade's own. Nothing here is connected to Blaze or to any other service.
// Data: src/content/menu.json. Names, prices and deals of the two mockup products are read from site.json, so they are
// never written twice. src/scripts/menu.js adds the behaviour; every link below also works without it.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/paths.mjs';
import { icon } from './shell.mjs';
import { on } from './features.mjs';
import { esc, escA, attrs, linkAttrs, gimg, photo, slugify } from './util.mjs';

export const SHOP = '/shop/';
export const DEALS = '/deals/';
export const REWARDS = '/rewards/';
export const catPath = (c) => SHOP + c.slug + '/';

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = (cents) => USD.format(cents / 100);
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// ---------- data: menu.json checked and joined with site.json; anything that does not add up stops the build ----------
const cache = new WeakMap();
export function menuOf(ctx) {
  if (cache.has(ctx.menu)) return cache.get(ctx.menu);
  const { site: s, menu: m } = ctx;
  const bad = (msg) => { throw new Error('menu.json: ' + msg); };
  const brands = new Map(m.brands.map((b) => [b.slug, b]));
  const cats = new Map(s.categories.map((c) => [c.slug, c]));
  const mockup = new Map(s.products.map((p) => [p.id, p]));
  for (const r of m.dealRules) {
    const d = s.deals.find((x) => x.id === r.deal);
    if (!d || !d.big.startsWith(r.percent + '%')) bad(`deal rule ${r.deal} does not match site.json`);
  }
  const seen = new Set();
  const products = m.products.map((p, n) => {
    const at = `product "${p.id}": `;
    if (!/^[a-z0-9-]+$/.test(p.id || '') || seen.has(p.id)) bad(at + 'id missing, malformed or used twice');
    seen.add(p.id);
    const brand = brands.get(p.brand) || bad(at + 'unknown brand');
    const cat = cats.get(p.category) || bad(at + 'unknown category');
    const subs = m.subcategories[p.category] || [];
    if (!p.sub.length || p.sub.some((x) => !subs.some(([k]) => k === x))) bad(at + 'unknown subcategory');
    if (p.type && !m.types[p.type]) bad(at + 'unknown type');
    if (!m.weights.includes(p.unit)) bad(at + 'unit missing from weights');
    let full = Math.round((p.price || 0) * 100);
    if (p.from === 'mockup') {
      const price = /^\$(\d+\.\d\d)\b/.exec((mockup.get(p.id) || bad(at + 'not in site.json')).price);
      if (!price || p.price) bad(at + 'its price comes from site.json only');
      full = Math.round(parseFloat(price[1]) * 100);
    }
    if (!(full > 0)) bad(at + 'no price');
    const rule = m.dealRules.find((r) => (r.ids ? r.ids.includes(p.id) : r.category === p.category) && !(r.except || []).includes(p.id));
    const price = rule ? Math.round((full * (100 - rule.percent)) / 100) : full;
    const small = path.join(ROOT, 'assets/menu', p.id + '-480.webp');
    if (!fs.existsSync(small) || !fs.existsSync(small.replace('-480.', '-1200.'))) bad(at + 'no picture in assets/menu (tools/sample-packs/README.md)');
    return {
      ...p, n, full, price, percent: rule ? rule.percent : 0, deal: rule ? rule.deal : '',
      brandName: brand.name, cat, href: catPath(cat) + p.id + '/', weight: slugify(p.unit),
      typeLabel: p.type ? m.types[p.type] : '',
      subLabels: p.sub.map((x) => subs.find(([k]) => k === x)[1]),
      // the export writes the "composite with generative AI" label into the files that need it; the file is the record
      ai: fs.readFileSync(small).includes('compositeWithTrainedAlgorithmicMedia'),
    };
  });
  const strength = (v, unit) => (unit === 'mg' ? `${v} mg` : `${v}%`);
  for (const p of products) {
    p.profile = p.mg ? [['THC', strength(p.mg.thc, 'mg')], ['CBD', strength(p.mg.cbd, 'mg')]]
      : [['THC', p.thc], ['CBD', p.cbd]].filter(([, v]) => v != null).map(([k, v]) => [k, strength(v)]);
  }
  const out = {
    products, types: m.types, weights: m.weights, brands: m.brands,
    byId: new Map(products.map((p) => [p.id, p])),
    inCat: (slug) => products.filter((p) => p.category === slug),
    subsOf: (slug) => m.subcategories[slug] || [],
    featured: products.filter((p) => p.featured),
  };
  cache.set(ctx.menu, out);
  return out;
}

// ---------- the week's deals (src/content/weekly-deals.json) beside the menu ----------
// The menu's prices do not follow the deal of the day: they will come from the store's own system. While the week is a
// sample every place with prices says so: the lists, the product pages, "On sale" on /deals/ and the cart (shell.mjs)
export const samplePrices = (ctx) => ((on(ctx, 'deals') || on(ctx, 'dealStrip')) && ctx.weekly.sample
  ? '<p class="s-note m-sample">Sample prices: the deal of the day is not taken off yet.</p>' : '');
// the picture card of a header menu (ia.json nav[].feature). "daily" is what the Deals card says while the week's deals are on
export const navFeature = (ctx, f) => (f && f.daily && on(ctx, 'deals') ? { ...f, line: f.daily } : f);

// ---------- one product ----------
export function pimg(ctx, p, { cls = '', sizes = '', eager = false, alt = null } = {}) {
  const base = '/assets/menu/' + p.id;
  const own = p.photo && ctx.site.productPhotos[p.photo];
  return `<img${attrs({ class: cls, src: base + '-480.webp', srcset: `${base}-480.webp 480w, ${base}-1200.webp 1200w`, sizes })} alt="${escA(alt != null ? alt : own ? own.alt : '')}"${attrs({ width: 1200, height: 1000, loading: eager ? 'eager' : 'lazy', decoding: 'async', 'data-ai': p.ai ? 'generated' : false })}>`;
}

export const typeTag = (p) => (p.type ? `<span class="m-tag">${icon(p.type)}${esc(p.typeLabel)}</span>` : '');
export const saleTag = (p) => (p.percent ? `<span class="m-tag m-tag--sale">${p.percent}% off</span>` : '');
export const priceHtml = (p) => (p.percent
  ? `<strong><span class="sr-only">Sale price </span>${money(p.price)}</strong> <s><span class="sr-only">Was </span>${money(p.full)}</s>`
  : `<strong>${money(p.price)}</strong>`);

// words a shopper may type that the name does not spell out
const ALSO = { '1/8 oz': 'eighth 3.5g', '1/4 oz': 'quarter 7g', '1/2 oz': 'half ounce 14g', '1 gram': '1g', '1/2 gram': 'half gram 0.5g' };
const searchWords = (p) => [p.brandName, p.name, p.cat.label, p.cat.plural, ...p.subLabels, p.typeLabel, p.unit, ALSO[p.unit], p.category === 'pre-rolls' ? 'preroll prerolls joint' : '', p.percent ? 'sale deal' : '']
  .filter(Boolean).join(' ').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9./:]+/g, ' ').trim();

// a phone shows a card's picture 140 to 177 px wide: 150px keeps 3x screens on the 480 px file, a quarter of the weight of the next one
const CARD_SIZES = '(max-width: 520px) 150px, 220px';
export function card(ctx, p, { eager = false } = {}) {
  const data = attrs({
    'data-p': p.id, 'data-n': String(p.n), 'data-cat': p.category, 'data-sub': p.sub.join(' '), 'data-brand': p.brand, 'data-type': p.type,
    'data-weight': p.weight, 'data-price': p.price, 'data-was': p.percent ? p.full : false, 'data-thc': p.mg ? false : p.thc, 'data-q': searchWords(p),
  });
  return `<li class="m-card"${data}>
<div class="m-card__media">${pimg(ctx, p, { sizes: CARD_SIZES, eager })}</div>
<p class="m-card__tags">${saleTag(p)}${typeTag(p)}</p>
<p class="m-card__thc">${p.profile.map(([k, v]) => `<span>${k}: ${v}</span>`).join(' ')}</p>
<p class="m-card__brand">${esc(p.brandName)}</p>
<h3 class="m-card__name"><a${linkAttrs(p.href)}>${esc(p.name)}</a></h3>
<p class="m-card__unit">${esc(p.unit)}</p>
<p class="m-card__price">${priceHtml(p)}</p>
<button class="m-card__add" type="button" data-add="${escA(p.id)}" data-name="${escA(p.name)}">${icon('cart')}<span class="sr-only">Add ${esc(p.name)} to cart</span><span class="m-badge" data-in hidden></span></button>
</li>`;
}

// ---------- a titled row of cards that scrolls sideways, with previous / next buttons ----------
export function row(ctx, { id = '', title, line = '', note = '', all = null, allOf = '', items, h = 'h2', cls = '' }) {
  const hid = 'm-h-' + (id || slugify(title));
  return `<section class="m-sec${cls ? ' ' + cls : ''}"${attrs({ id })} aria-labelledby="${hid}">
<header class="m-sec__head"><div class="m-sec__t"><${h} class="m-sec__h" id="${hid}">${esc(title)}</${h}>${line ? `<p class="m-sec__line">${line}</p>` : ''}</div>${all ? `<a class="m-all"${linkAttrs(all)}>View all<span class="sr-only"> ${esc(allOf || title)}</span>${icon('right')}</a>` : ''}</header>${note ? '\n' + note : ''}
<div class="m-row" data-row>
<ul class="m-row__list" role="list" data-row-list>
${items.map((p) => card(ctx, p)).join('\n')}
</ul>
<button class="m-row__nav m-row__nav--prev" type="button" data-row-go="-1" hidden>${icon('left')}<span class="sr-only">Previous: ${esc(title)}</span></button>
<button class="m-row__nav m-row__nav--next" type="button" data-row-go="1" hidden>${icon('right')}<span class="sr-only">Next: ${esc(title)}</span></button>
</div>
</section>`;
}

// ---------- the order bar: where and when an order is picked up. High Grade is a storefront (owner, 2026-12-07), so
// there is no choice to make here and nothing is kept in a browser: the bar opens a panel that says it again, with a
// link to the address; without a script the bar is that link. ----------
export function orderBar(ctx) {
  const s = ctx.site;
  const pick = s.hours.pickup;
  return `<div class="m-order" data-order>
<div class="wrap wrap--wide m-order__in">
<a class="m-where"${linkAttrs('/contact/', { 'data-open': 'm-where' })}><span class="m-where__k" data-where-k>Pick-up at</span> <span class="m-where__v" data-where-v>${esc(s.name)}</span>${icon('arrow')}</a>
<p class="m-order__hours">${icon('clock')}<span data-where-hours>${esc(pick.value)}</span></p>
</div>
</div>
<dialog class="m-panel m-panel--mid" id="m-where" aria-labelledby="m-where-h">
<div class="m-panel__head"><h2 class="m-panel__h" id="m-where-h">Your order</h2><button class="m-x" type="button" data-close>${icon('close')}<span class="sr-only">Close</span></button></div>
<div class="m-panel__body">
<div class="m-place" data-place="pickup"><p class="m-place__name">${icon('bag')}Pick-up at ${esc(s.name)}</p><p class="m-place__line">${esc(pick.label)} ${esc(pick.value)}</p><p class="m-place__line">Order ahead, then pick up your order in store.</p><p class="m-place__line"><a class="link-arrow"${linkAttrs('/contact/')}>Address and contact${icon('arrow')}</a></p></div>
</div>
<div class="m-panel__foot"><button class="btn btn--sun" type="button" data-close>Done</button></div>
</dialog>`;
}

// ---------- the deals of the mockup in one line that opens ----------
// "25% off flowers"; a deal on one named product keeps the name's capital: "10% off Crescendo flowers"
export const dealWords = (ctx, d) => {
  const named = ctx.menu.dealRules.find((x) => x.deal === d.id).ids;
  return d.big.replace('OFF', 'off') + ' ' + (named ? d.what : d.what.charAt(0).toLowerCase() + d.what.slice(1));
};
export const dealHref = (ctx, d) => {
  const r = ctx.menu.dealRules.find((x) => x.deal === d.id);
  return r.ids ? menuOf(ctx).byId.get(r.ids[0]).href : SHOP + r.category + '/';
};
export function announcement(ctx) {
  const ds = ctx.site.deals;
  return `<details class="m-news">
<summary>${icon('info')}<span class="m-news__t">${plural(ds.length, 'deal')} on the menu</span><span class="m-news__go"><span class="m-news__show">Show</span><span class="m-news__hide">Hide</span>${icon('chev')}</span></summary>
<ul class="m-news__list" role="list">${ds.map((d) => `<li><a class="link-arrow"${linkAttrs(dealHref(ctx, d))}>${esc(dealWords(ctx, d))}</a></li>`).join('')}<li><a class="link-arrow"${linkAttrs(DEALS)}>All deals</a></li></ul>
</details>`;
}

// ---------- the banner: slides side by side (scroll snap), arrows and dots from menu.js, never moving by itself ----------
export function banner(slides) {
  return `<section class="m-banner" aria-roledescription="carousel" aria-label="Offers" data-banner>
<ul class="m-banner__track" role="list" data-banner-track>
${slides.map((x, i) => `<li class="m-slide m-slide--${x.cls}"><a class="m-slide__a"${linkAttrs(x.href)}><span class="m-slide__art" aria-hidden="true">${x.art}</span><span class="m-slide__t"><span class="m-slide__big">${esc(x.big)}</span> <span class="m-slide__what">${esc(x.what)}</span></span><span class="m-slide__go">${esc(x.cta)}${icon('arrow')}</span></a></li>`).join('\n')}
</ul>
<button class="m-banner__nav m-banner__nav--prev" type="button" data-banner-go="-1" hidden>${icon('left')}<span class="sr-only">Previous offer</span></button>
<button class="m-banner__nav m-banner__nav--next" type="button" data-banner-go="1" hidden>${icon('right')}<span class="sr-only">Next offer</span></button>
<div class="m-dots" data-banner-dots hidden>${slides.map((x, i) => `<button class="m-dot" type="button" data-slide-to="${i}"${i ? '' : ' aria-current="true"'}><span class="sr-only">Offer ${i + 1} of ${slides.length}</span></button>`).join('')}</div>
</section>`;
}

// ---------- categories, in the order of the mockup's menu bar: picture tiles on the menu home, pills on the other pages ----------
const TILE_ART = { '': 'g-jars', flower: 'g-bud-key', 'pre-rolls': 'g-prerolls', vapes: 'g-vape', concentrates: 'g-concentrate', medical: 'g-apothecary' };
const catLinks = (ctx) => {
  const by = new Map(ctx.site.categories.map((c) => [c.label, c]));
  return [{ key: '', label: 'All', href: SHOP }, ...ctx.site.menuBar.map((label) => (by.has(label) ? { key: by.get(label).slug, label, href: catPath(by.get(label)) } : { key: 'deals', label, href: DEALS }))];
};
// the highest percentage of the week's range ("40-50% off"), which the Deals tile shows while the week's deals are on
export function topOfRange({ range }) {
  const all = String(range || '').match(/\d+/g);
  if (!all) throw new Error('weekly-deals.json: range has no percentage in it: ' + range);
  return Math.max(...all.map(Number));
}
export function catTiles(ctx) {
  const top = on(ctx, 'deals') ? topOfRange(ctx.weekly) : Math.max(...ctx.menu.dealRules.map((r) => r.percent));
  return `<nav class="m-cats" aria-label="Menu categories"><ul class="m-cats__list" role="list">${catLinks(ctx).map((c) => `<li><a class="m-cat m-cat--${c.key || 'all'}"${linkAttrs(c.href, c.key ? {} : { 'aria-current': 'page' })}><span class="m-cat__art" aria-hidden="true">${c.key === 'deals' ? `<span class="m-cat__pct">${top}%</span>` : gimg(TILE_ART[c.key], { alt: '', cls: 'm-cat__img', sizes: '(max-width: 1023px) 160px, 190px', eager: true })}</span><span class="m-cat__t">${esc(c.label)}</span></a></li>`).join('')}</ul></nav>`;
}
export const catPills = (ctx, current) => `<nav class="m-pills" aria-label="Menu categories"><ul class="m-pills__list" role="list">${catLinks(ctx).map((c) => `<li><a class="chip"${linkAttrs(c.href, c.key === current ? { 'aria-current': 'page' } : {})}>${esc(c.label)}</a></li>`).join('')}</ul></nav>`;

// ---------- Sort + Filter ----------
export function toolbar({ thc = true } = {}) {
  const sorts = [['', 'Sort'], ['price', 'Price: low to high'], ['-price', 'Price: high to low'], ['name', 'Name: A to Z'], ['-name', 'Name: Z to A'], ...(thc ? [['-thc', 'THC: high to low'], ['thc', 'THC: low to high']] : [])];
  return `<div class="m-bar" data-bar>
<div class="m-sort"><select class="m-sort__s" aria-label="Sort products" data-sort>${sorts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>${icon('chev')}</div>
<button class="m-filterbtn" type="button" data-open="m-filter">${icon('filter')}<span>Filter</span><span class="m-badge" data-filter-count hidden></span></button>
</div>
<div class="m-active" data-active hidden></div>`;
}

const thcRange = (items) => { const v = items.filter((p) => !p.mg && p.thc != null).map((p) => p.thc); return v.length > 1 ? [Math.floor(Math.min(...v)), Math.ceil(Math.max(...v))] : null; };

export function filterPanel(ctx, items, { cat = null } = {}) {
  const m = menuOf(ctx);
  const count = (f) => items.filter(f).length;
  const group = (title, key, options) => {
    const live = options.filter(([, , n]) => n > 0);
    if (!live.length || (live.length === 1 && live[0][2] === items.length)) return ''; // a choice that changes nothing
    return `<details class="m-f" open><summary>${esc(title)}${icon('chev')}</summary><div class="m-f__body">${live.map(([v, l, n]) => `<label class="m-check"><input type="checkbox" name="${key}" value="${escA(v)}" data-label="${escA(l)}"><span class="m-check__box">${icon('check')}</span><span class="m-check__l">${esc(l)}</span><span class="m-check__n">${n}</span></label>`).join('')}</div></details>`;
  };
  const range = (title, key, lo, hi, pre, post) => {
    const num = (end, label, v) => `<label class="m-num"><span class="m-num__l">${label}</span><span class="m-num__in">${pre ? `<span>${pre}</span>` : ''}<input type="number" inputmode="numeric" min="${lo}" max="${hi}" step="1" value="${v}" data-num="${end}">${post ? `<span>${post}</span>` : ''}</span></label>`;
    return `<details class="m-f" open><summary>${esc(title)}${icon('chev')}</summary><div class="m-f__body m-range" data-range="${key}" data-lo="${lo}" data-hi="${hi}"${attrs({ 'data-pre': pre, 'data-post': post, 'data-label': title })}>
<div class="m-range__nums">${num('lo', 'From', lo)}${num('hi', 'To', hi)}</div>
<div class="m-range__track"><span class="m-range__fill"></span><input type="range" min="${lo}" max="${hi}" step="1" value="${lo}" aria-label="Lowest ${escA(title)}" data-slide-end="lo"><input type="range" min="${lo}" max="${hi}" step="1" value="${hi}" aria-label="Highest ${escA(title)}" data-slide-end="hi"></div>
</div></details>`;
  };
  const prices = items.map((p) => p.price / 100);
  const thc = thcRange(items);
  return `<dialog class="m-panel m-panel--left" id="m-filter" aria-labelledby="m-filter-h">
<form class="m-panel__form" data-filter-form novalidate>
<div class="m-panel__head"><h2 class="m-panel__h" id="m-filter-h">Filter</h2><button class="m-clear" type="button" data-clear>Clear</button><button class="m-x" type="button" data-close>${icon('close')}<span class="sr-only">Close filters</span></button></div>
<div class="m-panel__body">
${group('Deals', 'sale', [['1', 'On sale', count((p) => p.percent)]])}
${cat ? group('Format', 'sub', m.subsOf(cat.slug).map(([k, l]) => [k, l, count((p) => p.sub.includes(k))])) : group('Category', 'cat', ctx.site.categories.map((c) => [c.slug, c.label, count((p) => p.category === c.slug)]))}
${group('Type', 'type', Object.entries(m.types).map(([k, l]) => [k, l, count((p) => p.type === k)]))}
${group('Brand', 'brand', m.brands.map((b) => [b.slug, b.name, count((p) => p.brand === b.slug)]))}
${group('Size', 'weight', m.weights.map((w) => [slugify(w), w, count((p) => p.unit === w)]))}
${range('Price', 'price', Math.floor(Math.min(...prices)), Math.ceil(Math.max(...prices)), '$', '')}
${thc ? range('THC', 'thc', thc[0], thc[1], '', '%') : ''}
</div>
<div class="m-panel__foot"><button class="btn btn--sun" type="submit" data-show>Show ${plural(items.length, 'product')}</button></div>
</form>
</dialog>`;
}

// ---------- the result list: on category pages it holds the grid; on the menu home it stays empty until a filter is on ----------
export function results(ctx, items, { home = false } = {}) {
  return `<div class="m-results" data-results${home ? ' hidden' : ''}>
<h2 class="m-count" data-count>${plural(items.length, 'product')}</h2>
<ul class="m-grid" role="list" data-grid>
${home ? '' : items.map((p, i) => card(ctx, p, { eager: i < 6 })).join('\n')}
</ul>
<div class="m-none" data-none hidden><p class="m-none__t">No products match.</p><button class="btn btn--glass btn--sm" type="button" data-clear>Clear filters</button></div>
</div>
<p class="sr-only" role="status" data-menu-status></p>`;
}

// ---------- art for the banner and the deal cards: the mockup's own Crescendo jar, or the pitch's category art ----------
export const jar = (ctx, sizes, eager) => photo(ctx, 'crescendo-jar.webp', { alt: '', cls: 'cut', sizes, eager });
