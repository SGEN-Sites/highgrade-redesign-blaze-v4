// shop.mjs - SHOP lane: the demo menu in the Blaze online-store layout (menu.mjs holds its shared pieces) and the pages
// around it: /shop/ (order bar, offers banner, category tiles, Sort + Filter, "Recommended", one row per category),
// /shop/<category>/ (grid, then the short format guide the blog links to), /shop/<category>/<product>/,
// /deals/ and /rewards/.
// Words: site.json / ia.json values verbatim. New words are neutral glue only (section labels, one-line intros, button
// labels, empty states, short general product-format guides with no effect, health, potency, dosing or price claims).
// Products, prices and THC numbers: src/content/menu.json, which says what comes from the mockup and what is a sample.
// Every link goes through href()/linkAttrs(); every form is demoForm(); no inline script is emitted (D6).
import { page, crumbsHtml, icon, stepper } from './shell.mjs';
import { esc, escA, linkAttrs, gimg, photo, absUrl, demoForm } from './util.mjs';
import * as F from './features.mjs';
import {
  SHOP, DEALS, REWARDS, catPath, money, plural, menuOf, pimg, priceHtml, saleTag, typeTag, row, orderBar,
  announcement, banner, catTiles, catPills, toolbar, filterPanel, results, dealHref, dealWords, jar, navFeature, samplePrices,
} from './menu.mjs';

const MED_CARD = '/getting-a-medical-card/';
const CONTACT = '/contact/';
// High Grade is a storefront (owner, 2026-12-07): orders are picked up in store, and no page here may say otherwise
const ORDER_LINE = 'Order ahead and pick up in store';

// generated art per category (BUILD-CONTRACT "Generated image ids")
const ART = { flower: 'g-bud-key', 'pre-rolls': 'g-prerolls', vapes: 'g-vape', concentrates: 'g-concentrate', medical: 'g-apothecary' };

// short, general product-format guides (glue words: what the format is and how it is sold or packed; nothing else)
const GUIDE = { // line = the one-liner under the category's name
  flower: {
    h: 'What flower is',
    line: 'Dried and cured bud, whole or already ground.',
    p: [
      'Flower is the dried and cured bud of the cannabis plant, sold whole or already ground.',
      'It is sold by weight. An eighth of an ounce is about 3.5 grams, the size printed on many jars as 3.5G.',
      'Buds come in sealed jars or pouches, labelled with the brand, the strain name and the weight.',
    ],
  },
  'pre-rolls': {
    h: 'What a pre-roll is',
    line: 'Ground flower, already rolled in paper.',
    p: [
      'A pre-roll is ground cannabis flower that comes already rolled in paper, usually with a small filter tip at one end.',
      'Pre-rolls are sold one at a time or in multi-packs, in tubes, tins or boxes.',
      'The label names the brand and the strain, and gives the weight of each pre-roll.',
    ],
  },
  vapes: {
    h: 'What a vape is',
    line: 'Cannabis oil in cartridges and disposables.',
    p: [
      'A vape cartridge is a small tank of cannabis oil with a mouthpiece, made to fit a separate battery.',
      'Cartridges are sold by the amount of oil they hold, often half a gram or a full gram. Disposable vapes put the oil and the battery in one sealed unit.',
      'The label names the brand and the strain or blend the oil was made from.',
    ],
  },
  concentrates: {
    h: 'What concentrates are',
    line: 'Live resin, rosin, badder, wax and shatter.',
    p: [
      'Concentrates are made by separating the resin of the cannabis plant from the plant material.',
      'They are named for their texture or for how they are made: wax, shatter, budder, live resin and rosin are some of the common forms.',
      'Concentrates are sold in small amounts, often a gram or half a gram, in small glass jars or folded parchment.',
    ],
  },
  medical: {
    h: 'Medicinal cannabis',
    line: 'Tinctures, softgels and topicals.',
    p: [
      'Medicinal cannabis comes in the same product formats as adult-use cannabis: flower, pre-rolls, vapes and concentrates, among others.',
      'The California rules for buying it are listed below, each with its official source.',
    ],
  },
};

// what on the menu is real and what is not. Next to the week's deals it has to say which deals the mockup's are
function sampleNote(ctx) {
  const week = F.on(ctx, 'deals') || F.on(ctx, 'dealStrip');
  return `Sample menu. Watermelon Sherbert, Crescendo, their prices and the deals ${week ? 'on these products ' : ''}come from the brand mockup. ${week && ctx.weekly.sample ? 'The deals of the day and the store-wide sales are samples. ' : ''}Every other price, all products of a brand called “Sample”, and their THC and CBD numbers are placeholders.`;
}

// ---------- shared pieces ----------
const crumbLd = (ctx, crumbs) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map(([h, l], i) => ({ '@type': 'ListItem', position: i + 1, name: l, item: absUrl(ctx, h) })),
});

function out(ctx, { path, name, description, main, crumbs, bodyClass, preload = [] }) {
  const title = `${name} | ${ctx.site.name}`;
  const url = absUrl(ctx, path);
  return {
    path,
    html: page({
      ctx, path, title, description, canonical: url,
      og: { 'og:title': title, 'og:description': description, 'og:url': url, 'og:type': 'website', 'og:site_name': ctx.site.name },
      jsonld: [crumbLd(ctx, crumbs)],
      bodyClass: `s-page ${bodyClass}`,
      preload,
      main, crumbs, heroCrumbs: true,
    }),
  };
}

const arrow = () => icon('arrow', 's-ico');
const joinList = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

// links to the other categories (+ Deals), as chips
function catChips(ctx, current) {
  const cats = ctx.site.categories.filter((c) => c.slug !== current);
  return `<ul class="s-chips" role="list">${cats.map((c) => `<li><a class="chip"${linkAttrs(catPath(c))}>${esc(c.label)}</a></li>`).join('')}<li><a class="chip chip--sun"${linkAttrs(DEALS)}>Deals</a></li></ul>`;
}

const hoursFacts = (s) => `<dl class="s-facts">
<div><dt>${esc(s.hours.pickup.label)}</dt><dd>${esc(s.hours.pickup.value)}</dd></div>
</dl>`;

// ia.json mega feature cards (Deals) reused as "keep exploring" cards
function feature(ctx, hrefWanted) {
  for (const n of ctx.ia.nav) if (n.feature && n.feature.href === hrefWanted) return navFeature(ctx, n.feature);
  return null;
}

// ---------- /shop/ ----------
// the banner: the mockup's deals, then its first-customer offer
function slides(ctx) {
  const s = ctx.site;
  const art = { 'flower-25': () => gimg('g-hero-bud', { alt: '', cls: 'm-slide__img', sizes: '(max-width: 760px) 90vw, 900px', eager: true }), 'crescendo-10': () => jar(ctx, '(max-width: 760px) 46vw, 330px'), 'prerolls-25': () => gimg('g-prerolls', { alt: '', cls: 'm-slide__img', sizes: '(max-width: 760px) 300px, 412px' }) };
  return [
    ...F.bannerSlides(ctx),
    ...s.deals.map((d) => ({ cls: d.id, href: dealHref(ctx, d), big: d.big, what: d.what, cta: 'Shop now', art: art[d.id]() })),
    { cls: 'first', href: DEALS + '#first-customer', big: s.firstCustomer.title.replace(/^Get /, ''), what: s.firstCustomer.sub, cta: 'Get the offer', art: gimg('g-gold-dust', { alt: '', cls: 'm-slide__img', sizes: '(max-width: 760px) 100vw, 1360px' }) },
  ];
}

function menuPage(ctx) {
  const s = ctx.site;
  const m = menuOf(ctx);
  const crumbs = [['/', 'Home'], [SHOP, 'Shop']];
  const brands = m.brands.map((b) => `<li id="brand-${escA(b.slug)}"><a class="m-brand"${linkAttrs(SHOP + '?brand=' + b.slug, { 'data-brand-link': b.slug })}><span class="m-brand__n">${esc(b.name)}</span><span class="m-brand__c">${plural(m.products.filter((p) => p.brand === b.slug).length, 'product')}</span></a></li>`).join('');
  const rows = s.categories.map((c) => row(ctx, { id: c.slug, title: c.plural, line: esc(GUIDE[c.slug].line), all: catPath(c), items: m.inCat(c.slug) }));
  const lead = F.menuLead(ctx);
  if (lead) rows.splice(1, 0, lead); // after the first category row
  const main = `
${orderBar(ctx)}
<section class="band band--lit m-top" aria-labelledby="m-menu-h">
<div class="wrap wrap--wide">
<h1 class="sr-only" id="m-menu-h">Menu</h1>
${announcement(ctx)}
${banner(slides(ctx))}
${catTiles(ctx)}
</div>
</section>

<div class="band band--void m-main" data-menu data-menu-home>
<div class="wrap wrap--wide">
${toolbar()}${F.line(samplePrices(ctx))}
<a class="m-perks"${linkAttrs(DEALS + '#refer-a-friend')}>${icon('gift')}<span class="m-perks__t">${esc(s.referral.title)}</span><span class="m-perks__go">${esc(s.referral.button)}${icon('arrow')}</span></a>
${results(ctx, m.products, { home: true })}
<div data-sections>
${row(ctx, { id: 'recommended', title: 'Recommended', line: 'A first look at every part of the menu.', items: m.featured })}
${rows.join('\n')}
<section class="m-sec" aria-labelledby="m-h-brands">
<header class="m-sec__head"><div class="m-sec__t"><h2 class="m-sec__h" id="m-h-brands">Brands</h2></div></header>
<ul class="m-brands" role="list">${brands}</ul>
</section>
</div>
<p class="s-note m-note">${esc(sampleNote(ctx))}</p>
</div>
</div>
${filterPanel(ctx, m.products)}`;

  const plurals = joinList(s.categories.map((c) => c.plural));
  const description = `Shop the ${s.name} menu: ${plurals}, with ${joinList(s.brandsOnMenu.map((b) => b.name))}. ${ORDER_LINE}, ${s.hours.pickup.label.toLowerCase()} ${s.hours.pickup.value}.`;
  return out(ctx, { path: SHOP, name: 'Menu', description, main, crumbs, bodyClass: 'm-page m-page--home' });
}

// ---------- /shop/<category>/ ----------
function lawSource(src) {
  if (/^https?:\/\//i.test(src)) {
    let label = src;
    try { const u = new URL(src); label = u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? u.pathname.replace(/\/$/, '') : ''); } catch { /* keep the raw URL */ }
    return `<a${linkAttrs(src)}>${esc(label)}</a>`;
  }
  return `<cite>${esc(src)}</cite>`;
}

function categoryPage(ctx, c) {
  const s = ctx.site;
  const m = menuOf(ctx);
  const path = catPath(c);
  const g = GUIDE[c.slug];
  const crumbs = [['/', 'Home'], [SHOP, 'Shop'], [path, c.label]];
  const prods = m.inCat(c.slug);
  const subs = m.subsOf(c.slug).filter(([k]) => prods.some((p) => p.sub.includes(k)));

  let lawBand = '';
  if (c.slug === 'medical') {
    const law = s.caLaw;
    const facts = law.facts.filter((f) => /medicinal/i.test(f.text)).concat(law.mmic || []);
    lawBand = `<section class="band band--void s-law" id="rules" aria-labelledby="s-law-h">
<div class="band__clip" aria-hidden="true"><span class="s-law__pool"></span></div>
<div class="wrap">
<header class="s-band-head" data-reveal><p class="kicker">California law</p><h2 class="display" id="s-law-h">Medicinal <span class="accent">rules</span></h2></header>
<ol class="s-law__list" role="list">
${facts.map((f, i) => `<li class="s-law__item glass glass--strong" data-reveal style="--i:${i}"><p class="s-law__text">${esc(f.text)}</p><p class="s-law__src">Source: ${lawSource(f.source)}</p></li>`).join('\n')}
</ol>
<p class="s-law__meta">Last reviewed ${esc(law.reviewed)}. General information, not legal advice.</p>
<p class="btn-row"><a class="btn btn--sun"${linkAttrs(MED_CARD)}>Getting a Medical Card ${arrow()}</a></p>
</div>
</section>`;
  }

  const dealsF = feature(ctx, DEALS);
  const main = `
${orderBar(ctx)}
<section class="band band--lit m-top m-top--cat" aria-labelledby="m-cat-h">
<div class="band__clip" aria-hidden="true"><span class="m-top__art">${gimg(ART[c.slug], { alt: '', cls: 'm-top__img', sizes: '(max-width: 760px) 58vw, (max-width: 1023px) 46vw, 820px', eager: true })}</span></div>
<div class="wrap wrap--wide">
${catPills(ctx, c.slug)}
${crumbsHtml(crumbs)}
<h1 class="display m-top__h" id="m-cat-h">${esc(c.plural)}</h1>
<p class="m-top__line"><span class="m-top__say">${esc(g.line)}</span> <a${linkAttrs('#guide')}>${esc(g.h)}</a>${c.slug === 'medical' ? ` <a${linkAttrs('#rules')}>California rules</a>` : ''}</p>
${subs.length > 1 ? `<ul class="m-subs" role="list" aria-label="Formats"><li><a class="chip"${linkAttrs(path, { 'data-sub-link': 'all', 'aria-current': 'true' })}>All ${esc(c.plural.toLowerCase())}</a></li>${subs.map(([k, l]) => `<li><a class="chip"${linkAttrs(path + '?sub=' + k, { 'data-sub-link': k })}>${esc(l)}</a></li>`).join('')}</ul>` : ''}
</div>
</section>

<div class="band band--void m-main" data-menu>
<div class="wrap wrap--wide">
${toolbar({ thc: c.slug !== 'medical' })}${F.line(samplePrices(ctx))}
${results(ctx, prods)}
<p class="s-note m-note">${esc(sampleNote(ctx))}</p>
</div>
</div>
${filterPanel(ctx, prods, { cat: c })}

<section class="band band--void s-guide" id="guide" aria-labelledby="s-guide-h">
<div class="band__clip" aria-hidden="true"><span class="s-guide__pool"></span></div>
<div class="wrap wrap--wide s-guide__in">
<div class="s-guide__text" data-reveal>
<p class="kicker">Guide</p>
<h2 class="display s-guide__h" id="s-guide-h">${esc(g.h)}</h2>
<div class="prose">${g.p.map((t) => `<p>${esc(t)}</p>`).join('\n')}</div>
</div>
<aside class="s-guide__aside glass glass--lit" aria-labelledby="s-hours-h" data-reveal style="--i:1">
<p class="kicker">Hours</p>
<h3 class="s-guide__aside-h" id="s-hours-h">${esc(s.tagline.lines[2])}</h3>
${hoursFacts(s)}
<p class="s-guide__aside-line">Order from the menu, then collect your order at ${esc(s.name)}.</p>
<a class="link-arrow"${linkAttrs(CONTACT)}>Contact and pick-up</a>
</aside>
</div>
</section>

${lawBand}

<section class="band band--void s-more" aria-labelledby="s-more-h">
<div class="wrap wrap--wide">
<header class="s-band-head" data-reveal><p class="kicker">Keep exploring</p><h2 class="display" id="s-more-h">More from the <span class="accent">menu</span></h2></header>
<div class="s-more__grid">
${dealsF ? `<a class="s-more__card glass glass--sun glass--lit glass--lift" data-reveal${linkAttrs(dealsF.href)}><span class="kicker">${esc(dealsF.title)}</span><span class="s-more__t">${esc(dealsF.line)}</span>${arrow()}</a>` : ''}
<a class="s-more__card glass glass--lit glass--lift" data-reveal style="--i:1"${linkAttrs(CONTACT)}><span class="kicker">${esc(s.hours.pickup.label)}</span><span class="s-more__t">${esc(s.tagline.lines[2])}</span><span class="s-more__line">${esc(s.hours.pickup.value)}</span>${arrow()}</a>
</div>
<nav class="s-more__cats" aria-label="Other categories"><p class="kicker">Other categories</p>${catChips(ctx, c.slug)}</nav>
</div>
</section>`;

  const description = c.slug === 'medical'
    ? `${c.label} on the ${s.name} menu, with California's rules for medicinal cannabis and the MMIC card, each with its official source. Not legal advice.`
    : `${c.plural} on the ${s.name} menu: ${joinList(subs.map(([, l]) => l.toLowerCase()))}, with a short guide to the format. ${ORDER_LINE}.`;
  return out(ctx, { path, name: c.plural, description, main, crumbs, bodyClass: `m-page m-page--cat m-page--${c.slug}` });
}

// ---------- /shop/<category>/<product>/ ----------
// what is real and what is a placeholder on this product, in one line
function originNote(p) {
  if (p.sample) return 'Sample product: its name, price, THC and CBD are placeholders.';
  if (p.from === 'mockup-photo') return 'Pack photo from the brand mockup. The price is a placeholder.';
  return `Name, photo, price and deal from the brand mockup${p.profile.length ? '; THC and CBD as printed on the label' : ''}.`;
}

function productPage(ctx, p) {
  const s = ctx.site;
  const m = menuOf(ctx);
  const c = p.cat;
  const crumbs = [['/', 'Home'], [SHOP, 'Shop'], [catPath(c), c.label], [p.href, p.name]];
  const deal = s.deals.find((d) => d.id === p.deal);
  const sameBrand = m.products.filter((x) => x.brand === p.brand && x.id !== p.id);
  const sameCat = m.inCat(c.slug).filter((x) => x.id !== p.id);
  const more = sameBrand.length >= 4
    ? { title: `More from ${p.brandName}`, all: SHOP + '?brand=' + p.brand, allOf: p.brandName, items: [...sameBrand.filter((x) => x.category === p.category), ...sameBrand.filter((x) => x.category !== p.category)].slice(0, 10) }
    : { title: `More ${c.plural.toLowerCase()}`, all: catPath(c), items: sameCat.slice(0, 10) };
  const main = `
${orderBar(ctx)}
<section class="band band--lit m-top m-top--prod" aria-labelledby="m-prod-h">
<div class="wrap wrap--wide">
<a class="m-back"${linkAttrs(catPath(c))}>${icon('back')}Back to ${esc(c.plural.toLowerCase())}</a>
<div class="m-prod">
<div class="m-prod__media">
<p class="m-card__tags">${saleTag(p)}</p>
${pimg(ctx, p, { cls: 'm-prod__img', eager: true, sizes: '(max-width: 900px) 92vw, 620px', alt: p.sample ? `Drawn sample pack: ${p.brandName} ${p.name}` : null })}
<button class="m-zoombtn" type="button" data-open="m-zoom">${icon('zoom')}<span class="sr-only">Enlarge the picture</span></button>
</div>
<div class="m-prod__info">
<p class="m-prod__brand"><a${linkAttrs(SHOP + '?brand=' + p.brand)}>${esc(p.brandName)}</a></p>
<h1 class="display m-prod__h" id="m-prod-h">${esc(p.name)}</h1>
${p.profile.length || p.type ? `<div class="m-prod__facts">${p.profile.length ? `<span class="m-prod__k">Cannabinoid profile</span>${p.profile.map(([k, v]) => `<span class="m-tag">${k} <strong>${v}</strong></span>`).join('')}` : ''}${typeTag(p)}</div>` : ''}
<p class="m-prod__desc">${esc(p.desc)}</p>
<div class="m-buy" data-buy data-price="${p.price}">
<p class="m-buy__price">${priceHtml(p)} <span class="m-buy__unit">${esc(p.unit)}</span></p>
${deal ? `<p class="m-buy__deal">${icon('tag')}${esc(dealWords(ctx, deal))}</p>` : ''}${F.line(samplePrices(ctx))}
<div class="m-buy__row">${stepper('m-step--lg', 'Quantity')}<button class="btn btn--sun m-buy__add" type="button" data-add="${escA(p.id)}" data-name="${escA(p.name)}">${icon('cart')}<span data-add-label>Add to cart</span></button></div>
<p class="m-buy__sum" data-buy-sum role="status">1 unit x ${money(p.price)} = ${money(p.price)}</p>
</div>
<dl class="m-prod__dl"><div><dt>Category</dt><dd><a${linkAttrs(catPath(c))}>${esc(c.label)}</a></dd></div><div><dt>Format</dt><dd>${p.sub.map((k, i) => `<a${linkAttrs(catPath(c) + '?sub=' + k)}>${esc(p.subLabels[i])}</a>`).join(', ')}</dd></div></dl>
<p class="s-note">${esc(originNote(p))}</p>
</div>
</div>
</div>
</section>
<dialog class="m-panel m-panel--zoom" id="m-zoom" aria-label="${escA(p.name)}"><button class="m-x" type="button" data-close>${icon('close')}<span class="sr-only">Close the picture</span></button>${pimg(ctx, p, { sizes: '(max-width: 1200px) 96vw, 1160px', alt: '' })}</dialog>

<div class="band band--void m-main m-main--more">
<div class="wrap wrap--wide">
${row(ctx, more)}
</div>
</div>`;
  const title = p.sample ? `${p.name}, ${p.brandName}` : `${p.brandName} ${p.name}`;
  const description = `${title} on the ${s.name} menu: ${p.desc}${p.sample ? ' Sample product with placeholder numbers.' : ''}`;
  return out(ctx, { path: p.href, name: title, description, main, crumbs, bodyClass: 'm-page m-page--prod' });
}

// ---------- /deals/ ----------
function dealsPage(ctx) {
  const s = ctx.site;
  const m = menuOf(ctx);
  const path = DEALS;
  const crumbs = [['/', 'Home'], [DEALS, 'Deals']];
  const fc = s.firstCustomer;
  const ref = s.referral;
  if (!ref.offer) throw new Error('deals: site.json referral.offer is missing');
  const refOffer = ref.offer;
  // the week's deals come first while they are on: the five older offers then stand under "More offers", above the two
  // forms that the last two of them lead to, and the top keeps its title and one line
  const week = F.on(ctx, 'deals');
  const ART_SIZES = '(max-width: 760px) 46vw, (max-width: 1199px) 50vw, 260px';
  const pic = (id) => gimg(id, { alt: '', cls: 'm-deal__img', sizes: ART_SIZES, eager: !week });
  const art = { 'flower-25': () => pic('g-bud-key'), 'crescendo-10': () => jar(ctx, ART_SIZES, !week), 'prerolls-25': () => pic('g-prerolls') };
  // every deal card shares one look (operator, 2026-10-30)
  const dealCard = ({ href, pict, kind, title, go }, i) => `<li${week ? ` data-reveal style="--i:${i}"` : ''}><a class="m-deal"${linkAttrs(href)}><span class="m-deal__art" aria-hidden="true">${pict}</span><span class="m-deal__k">${esc(kind)}</span><span class="m-deal__t">${esc(title)}</span><span class="m-deal__go">${esc(go)}${icon('arrow')}</span></a></li>`;
  const cards = [
    ...s.deals.map((d) => ({ href: dealHref(ctx, d), pict: art[d.id](), kind: 'Menu deal', title: `${d.big} ${d.what}`, go: 'Shop now' })),
    { href: DEALS + '#first-customer', pict: pic('g-gold-dust'), kind: fc.sub, title: fc.title, go: 'Get the offer' },
    { href: DEALS + '#refer-a-friend', pict: pic('g-jars'), kind: 'Refer a friend', title: refOffer, go: ref.button },
  ].map(dealCard).join('\n');
  const cardsHtml = `<ul class="m-deals" role="list">
${cards}
</ul>
<p class="s-note m-note">Deals as shown in the brand mockup.</p>`;
  // the two offers with their forms (CLIENT, 2026-12-09: deals, not rewards), in the look the home page's Rewards pair
  // had: sun and rose glass over the night plants. The deal cards link here; so does every "Refer a friend" link.
  // Both cards are link targets, so they reveal with "fade" (no rise): a rising card would end up under the header.
  const offersHtml = `<section class="band band--rose s-offers" aria-labelledby="s-offers-h">
<div class="band__clip" aria-hidden="true">${photo(ctx, 'plants-night.webp', { alt: '', cls: 'band__bg s-offers__ground', sizes: '100vw' })}<span class="band__veil s-offers__veil"></span></div>
<div class="wrap wrap--wide">
<header class="s-band-head" data-reveal><p class="kicker">Deals</p><h2 class="display" id="s-offers-h">More <span class="accent">offers</span></h2></header>${week ? '\n' + cardsHtml : ''}
<div class="s-offers__grid${week ? ' m-sec' : ''}">
<article class="s-offer s-offer--first glass glass--sun glass--lit" id="first-customer" aria-labelledby="s-first-h" data-reveal="fade">
<span class="s-offer__ico" aria-hidden="true">${icon('user')}</span>
<p class="kicker">${esc(fc.sub)}</p>
<h3 class="display s-offer__h" id="s-first-h">${esc(fc.title)}</h3>
${demoForm({ id: 's-first-form', fields: fc.fields, button: fc.button, cls: 's-form s-offer__form' })}
</article>
<article class="s-offer s-offer--ref glass glass--rose glass--lit" id="refer-a-friend" aria-labelledby="s-ref-h" data-reveal="fade" style="--i:1">
<span class="s-offer__ico" aria-hidden="true">${icon('gift')}</span>
<p class="kicker">Refer a friend</p>
<h3 class="display s-offer__h" id="s-ref-h">${esc(refOffer)}</h3>
${demoForm({ id: 's-ref-form', fields: ref.fields, button: ref.button, cls: 's-form s-offer__form' })}
</article>
</div>
</div>
</section>`;
  const onSale = m.products.filter((p) => p.percent);
  const mix = s.categories.flatMap((c) => onSale.filter((p) => p.category === c.slug).slice(0, 6));

  const main = `
${orderBar(ctx)}
<section class="band band--lit m-top m-top--deals" aria-labelledby="m-deals-h">
<div class="wrap wrap--wide">
${catPills(ctx, 'deals')}
<a class="m-back"${linkAttrs(SHOP)}>${icon('back')}Back to the menu</a>
<h1 class="display m-top__h" id="m-deals-h">Deals</h1>
<p class="m-top__line">${week ? 'A new deal every day, store-wide sale days, and the offers on the menu.' : `Deals on the ${esc(s.name)} menu, plus the first-customer and refer-a-friend offers.`}</p>${week ? '' : '\n' + cardsHtml}
</div>
</section>
${F.line(F.dealsWeek(ctx))}
${offersHtml}

<div class="band band--void m-main m-main--more">
<div class="wrap wrap--wide">
${row(ctx, { id: 'on-sale', title: 'On sale', line: plural(onSale.length, 'product') + ' with a deal on them.', note: samplePrices(ctx), all: SHOP + '?sale=1', allOf: 'products on sale', items: mix })}
<p class="s-note m-note">${esc(sampleNote(ctx))}</p>
</div>
</div>`;

  const description = week
    ? `${s.name} deals: a new deal every day, ${ctx.weekly.range} selected brands, and store-wide sale days. Plus ${fc.title.replace(/^Get /, '')} for first customers.`
    : `${s.name} deals: ${joinList(s.deals.map((d) => dealWords(ctx, d)))}. Plus ${fc.title.replace(/^Get /, '')} for first customers, and ${ref.title.charAt(0).toLowerCase() + ref.title.slice(1)}.`;
  return out(ctx, { path, name: 'Deals', description, main, crumbs, bodyClass: 'm-page m-page--deals' });
}

// ---------- /rewards/ ----------
function rewardsPage(ctx) {
  const s = ctx.site;
  const path = REWARDS;
  const crumbs = [['/', 'Home'], [REWARDS, 'Rewards']];
  // CLIENT, 2026-12-09: rewards is a sign-up form; the first-customer and refer-a-friend offers are deals (/deals/)
  const rs = s.rewardsSignup;
  if (!rs || rs.titleLines.join(' ') !== rs.title) throw new Error('rewards: site.json rewardsSignup.titleLines must be its title in lines');
  const lines = rs.titleLines.map((l, i) => `<span class="s-rhero__line${i === 1 ? ' accent--rose' : ''}">${esc(l)}</span>`).join(' ');

  const main = `
<section class="band band--lit band--rose s-rhero" aria-labelledby="s-rewards-h">
<div class="band__clip" aria-hidden="true"><span class="s-rhero__pool"></span><span class="s-rhero__rose"></span><span class="grain"></span></div>
<div class="wrap wrap--wide s-rhero__in">
<div class="s-rhero__text">
${crumbsHtml(crumbs)}
<h1 class="s-pill" id="s-rewards-h">Rewards</h1>
<h2 class="display display--mega s-rhero__h">${lines}</h2>
<p class="lede s-rhero__lede">${esc(rs.body)}</p>
</div>
<div class="s-rhero__form glass glass--rose glass--lit" data-reveal>
<p class="kicker">Sign up</p>
${demoForm({ id: 'join', fields: rs.fields, button: rs.button, cls: 's-form' })}
</div>
</div>
<div class="s-rhero__cut protrude" aria-hidden="true"><div data-depth="0.06">${gimg('g-leaf-cut', { alt: '', cls: 's-rhero__leaf screen', sizes: '(max-width: 760px) 84px, (min-width: 1024px) 300px, 34vw' })}</div></div>
</section>
${F.line(F.rewardsBands(ctx))}
<section class="band band--void s-more${F.on(ctx, 'rewards') ? '' : ' s-after-cut'}" aria-labelledby="s-rmore-h">
<div class="wrap wrap--wide">
<header class="s-band-head" data-reveal><p class="kicker">Keep exploring</p><h2 class="display" id="s-rmore-h">Deals &amp; the <span class="accent">menu</span></h2></header>
<p class="btn-row"><a class="btn btn--sun"${linkAttrs(DEALS)}>Deals ${arrow()}</a><a class="btn btn--glass"${linkAttrs(SHOP)}>Shop</a><a class="btn btn--ghost"${linkAttrs(CONTACT)}>Contact and pick-up</a></p>
</div>
</section>`;

  const description = `${s.name} rewards: join with your name, email and ZIP code for rewards, special offers and limited editions.`;
  return out(ctx, { path, name: 'Rewards', description, main, crumbs, bodyClass: 's-page--rewards' });
}

export async function render(ctx) {
  return [
    menuPage(ctx),
    ...ctx.site.categories.map((c) => categoryPage(ctx, c)),
    ...menuOf(ctx).products.map((p) => productPage(ctx, p)),
    dealsPage(ctx),
    rewardsPage(ctx),
  ];
}
