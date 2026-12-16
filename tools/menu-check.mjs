#!/usr/bin/env node
// menu-check.mjs - drives the demo menu in headless Chrome with real mouse and keyboard input, and compares what it shows
// with prices, counts and orders worked out here from src/content/menu.json and site.json (not with menu.mjs's own sums).
//   node tools/serve.mjs --root dist --port 8080 --not-found 404.html      (in another terminal)
//   node tools/menu-check.mjs --base http://127.0.0.1:8080                 (add the path prefix for a preview copy)
// V4's additions to the page follow their switches (src/content/features.json, tools/features-on.mjs); a build made with
// --feature-off <name,name> or --features-off is checked with the same option.
// Prints one line per check and exits 1 when any of them failed or a script error was logged.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { featuresOn } from './features-on.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const BASE = String(args[args.indexOf('--base') + 1] || '').replace(/\/$/, '');
if (!args.includes('--base') || !/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) { console.error('usage: node tools/menu-check.mjs --base http://127.0.0.1:<port>[/<prefix>]'); process.exit(2); }
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content', f), 'utf8'));
const site = read('site.json');
const menu = read('menu.json');
const weekly = read('weekly-deals.json');
const on = featuresOn(args); // V4's switchable additions: the banner's first slides, the offer between two rows

// ---------- what the menu must show ----------
const usd = (n) => '$' + n.toFixed(2);
const all = menu.products.map((p, n) => {
  const was = p.from === 'mockup' ? Number(/\$(\d+\.\d\d)/.exec(site.products.find((x) => x.id === p.id).price)[1]) : p.price;
  const off = p.id === 'crescendo' ? 10 : p.category === 'flower' || p.category === 'pre-rolls' ? 25 : 0; // the three deals of the mockup
  return { ...p, n, was, off, price: Math.round(was * (100 - off)) / 100, key: p.unit.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') };
});
const by = new Map(all.map((p) => [p.id, p]));
const ids = (f) => all.filter(f).map((p) => p.id);
const test = { sale: (p) => p.off > 0, cat: (p, v) => p.category === v, type: (p, v) => p.type === v, brand: (p, v) => p.brand === v, weight: (p, v) => p.key === v, sub: (p, v) => p.sub.includes(v) };
const low = (p) => p.name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9./:]+/g, ' ').trim();
const orders = {
  price: (a, b) => a.price - b.price, '-price': (a, b) => b.price - a.price,
  name: (a, b) => (low(a) < low(b) ? -1 : 1), '-name': (a, b) => (low(a) < low(b) ? 1 : -1),
  thc: (a, b) => (a.mg || a.thc == null ? 1e9 : a.thc) - (b.mg || b.thc == null ? 1e9 : b.thc), '-thc': (a, b) => (b.mg || b.thc == null ? -1 : b.thc) - (a.mg || a.thc == null ? -1 : a.thc),
};
const sorted = (list, o) => list.slice().sort((a, b) => orders[o](a, b) || a.n - b.n).map((p) => p.id);

// ---------- browser helpers ----------
const b = await launch();
const pg = await b.newPage({ width: 1440, height: 900 });
const errors = [];
b.on((m) => {
  if (m.sessionId !== pg.sessionId) return;
  if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text).split('\n')[0]);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error ' + m.params.args.map((a) => a.value || a.description).join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
});
await pg.send('Log.enable');
// past the 21+ gate, a cookie choice made and the rewards sign-up seen, so neither the cookie bar nor the sign-up that opens
// once per visit is in the way of the menu checks
await pg.send('Page.addScriptToEvaluateOnNewDocument', { source: "try{localStorage.setItem('highgrade-age-ok','1');sessionStorage.setItem('highgrade-blaze-v4-rewards-popup','seen');localStorage.setItem(" + JSON.stringify(site.cookieKey) + ",'all')}catch(e){}" });
let bad = 0, done = 0;
const same = (a, c) => JSON.stringify(a) === JSON.stringify(c);
const ok = (name, got, want) => { done++; const good = same(got, want); if (!good) bad++; console.log((good ? 'ok    ' : 'FAIL  ') + name + (good ? '' : `\n        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`)); };
const J = (v) => JSON.stringify(v);
// the site scrolls smoothly, so wait until the page stands still before measuring or clicking
const still = async () => { for (let i = 0, was = -1; i < 40; i++) { const y = await pg.eval('Math.round(scrollY*10)'); if (y === was) return; was = y; await sleep(110); } };
const at = async (p) => { await pg.goto(BASE + p, { settle: 450 }); await still(); };
const fresh = async (p) => { await at('/404.html'); await pg.eval('(localStorage.removeItem(' + JSON.stringify(site.cartKey) + "),localStorage.removeItem('highgrade-blaze-order'))"); await at(p); };
const text = (sel) => pg.eval(`(document.querySelector(${J(sel)})||{textContent:null}).textContent`);
const shown = (sel) => pg.eval(`(()=>{const e=document.querySelector(${J(sel)});return !!e&&e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible'})()`);
const open = (id) => pg.eval(`document.getElementById(${J(id)}).open`);
const where = () => pg.eval('location.pathname+location.search+location.hash').then((s) => s.replace(new URL(BASE + '/').pathname.replace(/\/$/, ''), ''));
const hrefs = (sel) => pg.eval(`[...document.querySelectorAll(${J(sel)})].map((a)=>new URL(a.href).pathname)`).then((xs) => xs.map((s) => s.replace(new URL(BASE + '/').pathname.replace(/\/$/, ''), '')));
const grid = () => pg.eval("[...document.querySelectorAll('[data-grid] > [data-p]')].map((x)=>x.dataset.p)");
// the home page's cards slide in for half a second: wait until the element itself has stopped
async function rest(sel) {
  let last = '';
  for (let i = 0; i < 20; i++) {
    const now = await pg.eval(`(()=>{const e=document.querySelector(${J(sel)});if(!e)return '';const r=e.getBoundingClientRect();return [r.left,r.top,r.width].map(Math.round).join()})()`);
    if (now && now === last) return;
    last = now;
    await sleep(120);
  }
}
// a real click in the middle of the element; fails when something else lies on top of it
async function click(sel) {
  await pg.eval(`(()=>{const e=document.querySelector(${J(sel)});if(!e)return;const v=e.getBoundingClientRect();if(v.top<90||v.bottom>innerHeight-10)e.scrollIntoView({block:'center',inline:'nearest'})})()`);
  await still();
  await rest(sel);
  const p = await pg.eval(`(()=>{const e=document.querySelector(${J(sel)});if(!e)return 'missing';const r=e.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;const t=document.elementFromPoint(x,y);return t&&(e.contains(t)||t.contains(e)&&t.closest('label,button,a')===e.closest('label,button,a'))?{x,y}:'covered by '+(t?t.className||t.tagName:'nothing')})()`);
  if (typeof p === 'string') { ok('click ' + sel, p, 'clickable'); return; }
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await pg.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
  await sleep(420);
}
const KEYS = { Enter: [13, '\r'], Escape: [27], Tab: [9], ArrowRight: [39], ArrowLeft: [37] };
async function key(k) { const [code, t] = KEYS[k]; for (const type of ['keyDown', 'keyUp']) await pg.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: code, ...(t && type === 'keyDown' ? { text: t } : {}) }); await sleep(300); }
const type = async (s) => { await pg.send('Input.insertText', { text: s }); await sleep(350); };

try {
  // ---------- the menu page ----------
  await fresh('/shop/');
  ok('every product is on the menu page once per row', await pg.eval("[...document.querySelectorAll('.m-sec:not(#recommended) [data-p]')].map((x)=>x.dataset.p)"), site.categories.flatMap((c) => ids((p) => p.category === c.slug)));
  ok('"Recommended" shows the featured products', await pg.eval("[...document.querySelectorAll('#recommended [data-p]')].map((x)=>x.dataset.p)"), ids((p) => p.featured));
  ok('every card shows the right price, old price and badge', await pg.eval("[...document.querySelectorAll('.m-sec:not(#recommended) [data-p]')].map((x)=>[x.dataset.p,x.querySelector('.m-card__price strong').lastChild.textContent,(x.querySelector('.m-card__price s')||{lastChild:{textContent:''}}).lastChild.textContent,(x.querySelector('.m-tag--sale')||{textContent:''}).textContent])"),
    site.categories.flatMap((c) => all.filter((p) => p.category === c.slug)).map((p) => [p.id, usd(p.price), p.off ? usd(p.was) : '', p.off ? p.off + '% off' : '']));
  ok('the mockup prices', ['watermelon-sherbert', 'crescendo'].map((k) => [by.get(k).was, by.get(k).price]), [[54, 40.5], [60, 54]]);
  ok('one h1', await pg.eval("document.querySelectorAll('h1').length"), 1);

  // ---------- filter ----------
  await click('[data-open="m-filter"]');
  ok('the filter opens', await open('m-filter'), true);
  await click('#m-filter label:has([name="type"][value="sativa"])');
  ok('type Sativa', [await grid(), await text('[data-show]'), await where()], [ids((p) => p.type === 'sativa'), `Show ${ids((p) => p.type === 'sativa').length} products`, '/shop/?type=sativa']);
  await click('[data-show]');
  ok('"Show" closes the filter; the list is in view', [await open('m-filter'), await pg.eval("(()=>{const t=document.querySelector('[data-count]').getBoundingClientRect().top;return t>0&&t<innerHeight})()")], [false, true]);
  ok('focus goes back to the Filter button', await pg.eval("document.activeElement.getAttribute('data-open')"), 'm-filter');
  await at('/shop/?type=sativa&cat=flower');
  ok('an address with two filters', await grid(), ids((p) => p.type === 'sativa' && p.category === 'flower'));
  await click('.m-active__x');
  ok('a filter chip takes its filter off', (await where()).split('?')[1], 'type=sativa');
  await at('/shop/');
  const boxes = await pg.eval("[...document.querySelectorAll('#m-filter input[type=checkbox]')].map((c)=>[c.name,c.value,+c.closest('label').querySelector('.m-check__n').textContent])");
  const wrong = [];
  for (const [k, v, n] of boxes) {
    const got = await pg.eval(`(()=>{const c=document.querySelector('#m-filter input[name=${J(k)}][value=${J(v)}]');c.click();const g=[...document.querySelectorAll('[data-grid] > [data-p]')].map((x)=>x.dataset.p);c.click();return g})()`);
    const want = ids((p) => test[k](p, v));
    if (!same(got, want) || n !== want.length) wrong.push([k, v, n, got.length, want.length]);
  }
  ok(`each of the ${boxes.length} filter boxes alone: products and printed count`, wrong, []);
  ok('all filters off again', [await where(), await shown('[data-sections]'), await shown('[data-results]')], ['/shop/', true, false]);
  for (const c of site.categories) {
    await at(`/shop/${c.slug}/`);
    const subs = await pg.eval("[...document.querySelectorAll('[data-sub-link]')].map((a)=>a.dataset.subLink)");
    const off = [];
    for (const s of subs) {
      const got = await pg.eval(`(()=>{document.querySelector('[data-sub-link=${J(s)}]').click();return [...document.querySelectorAll('[data-grid] > [data-p]')].map((x)=>x.dataset.p)})()`);
      if (!same(got, ids((p) => p.category === c.slug && (s === 'all' || p.sub.includes(s))))) off.push(s);
    }
    ok(`${c.slug}: its ${subs.length} format pills`, off, []);
  }
  await at('/shop/');
  await pg.eval("(()=>{const n=document.querySelector('[data-range=price] [data-num=lo]');n.value='40';n.dispatchEvent(new Event('change',{bubbles:true}));const m=document.querySelector('[data-range=price] [data-num=hi]');m.value='50';m.dispatchEvent(new Event('change',{bubbles:true}))})()");
  ok('price $40 to $50', [await grid(), await where()], [ids((p) => p.price >= 40 && p.price <= 50), '/shop/?price=40-50']);
  await at('/shop/flower/');
  await click('[data-open="m-filter"]');
  await pg.eval("document.querySelector('[data-range=thc] [data-slide-end=lo]').focus()");
  for (let i = 0; i < 6; i++) await key('ArrowRight');
  const lo = Math.floor(Math.min(...all.filter((p) => p.category === 'flower' && p.thc != null).map((p) => p.thc))) + 6;
  ok('the THC handle moves with the arrow keys', await grid(), ids((p) => p.category === 'flower' && p.thc != null && p.thc >= lo));
  await click('#m-filter [data-clear]');
  ok('"Clear" brings everything back', (await grid()).length, ids((p) => p.category === 'flower').length);
  await key('Escape');
  ok('Esc closes the filter', await open('m-filter'), false);
  await at('/shop/?price=0-1&q=nothinglikeit');
  ok('no match: a message and a way out', [await shown('[data-none]'), (await grid()).length], [true, 0]);
  await click('[data-none] [data-clear]');
  ok('"Clear filters" restores the menu', [await where(), await shown('[data-sections]')], ['/shop/', true]);

  // ---------- sort ----------
  for (const o of Object.keys(orders)) { await at('/shop/flower/?order=' + o); ok('flower sorted by ' + o, await grid(), sorted(all.filter((p) => p.category === 'flower'), o)); }
  await at('/shop/');
  await pg.eval("(()=>{const s=document.querySelector('[data-sort]');s.value='price';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
  ok('a sort alone keeps the rows and orders each of them', [await shown('[data-sections]'), await pg.eval("[...document.querySelectorAll('#vapes [data-p]')].map((x)=>x.dataset.p)")], [true, sorted(all.filter((p) => p.category === 'vapes'), 'price')]);

  // ---------- search ----------
  await fresh('/');
  await click('[data-open="m-search"]');
  await type('blue dream');
  const blue = ids((p) => /blue dream/i.test(p.name));
  ok('search from the home page', [await text('[data-search-msg]'), await pg.eval("document.querySelectorAll('[data-search-hits] > li').length")], [blue.length + ' products', Math.min(6, blue.length)]);
  await key('Enter');
  await sleep(900);
  ok('Enter opens the menu with the search on', [await where(), await grid()], ['/shop/?q=blue+dream', blue]);
  await click('[data-open="m-search"]');
  await pg.eval("document.getElementById('m-search-q').value=''");
  await type('preroll');
  await key('Enter');
  ok('a search on the menu page stays there', [await where(), await grid()], ['/shop/?q=preroll', ids((p) => p.category === 'pre-rolls')]);
  await click('[data-open="m-search"]');
  await pg.eval("document.getElementById('m-search-q').value=''");
  await type('high 90');
  await click('[data-search-hits] .m-hit');
  await sleep(700);
  ok('a hit opens its product page', await where(), `/shop/${by.get('watermelon-sherbert').category}/watermelon-sherbert/`);

  // ---------- cart ----------
  await fresh('/shop/');
  await click('#flower [data-add="watermelon-sherbert"]');
  await click('#flower [data-add="watermelon-sherbert"]');
  await click('#flower [data-add="crescendo"]');
  ok('three clicks on two cards', [await text('.header-tool--cart [data-cart-count]'), await text('#flower [data-add="watermelon-sherbert"] [data-in]')], ['3', '2']);
  await click('[data-open="m-cart"]');
  ok('subtotal and saving', [await text('[data-cart-sum]'), await text('[data-cart-save] strong')], ['$135.00', '$33.00']);
  await click('[data-cart-lines] [data-line="crescendo"] [data-qty="1"]');
  ok('one more Crescendo', [await text('[data-cart-sum]'), await text('[data-line="crescendo"] .m-line__price strong')], ['$189.00', '$108.00']);
  await click('[data-cart-lines] [data-line="watermelon-sherbert"] [data-remove]');
  ok('remove a line', [await text('[data-cart-sum]'), await pg.eval("document.querySelectorAll('[data-cart-lines] > li').length")], ['$108.00', 1]);
  await click('[data-cart-sale-list] [data-line-add]');
  ok('add from "On sale" inside the cart', [await text('[data-cart-sum]'), await pg.eval("document.querySelectorAll('[data-cart-lines] > li').length")], ['$148.50', 2]);
  await click('[data-checkout]');
  ok('Checkout says that nothing is ordered', [await text('[data-checkout-note]'), await where()], ['This preview cart is not connected yet, so nothing is ordered.', '/shop/']);
  await click('#m-cart [data-close]');
  await at('/about-us/');
  ok('the cart is still there on another page', await text('.header-tool--cart [data-cart-count]'), '3');
  await click('[data-open="m-cart"]');
  await sleep(500);
  ok('and opens there with the same lines', [await text('[data-cart-sum]'), await pg.eval("document.querySelectorAll('[data-cart-lines] > li').length")], ['$148.50', 2]);
  await click('[data-cart-lines] .m-line__name a');
  await sleep(700);
  ok('a line leads to its product page', /^\/shop\/flower\/[a-z0-9-]+\/$/.test(await where()), true);
  await fresh('/');
  await click('.pcard [data-add]');
  ok('the "+" of the home page adds and stays', [await text('.header-tool--cart [data-cart-count]'), await where()], ['1', '/']);

  // ---------- order bar: pick-up only (High Grade is a storefront, owner 2026-12-07) ----------
  await fresh('/shop/');
  const barText = "[...document.querySelectorAll('[data-where-k],[data-where-v],[data-where-hours]')].map((x)=>x.textContent)";
  const pickLine = `Pick-up at ${site.name}, ${site.hours.pickup.value}`;
  ok('the bar says pick-up at the store, with its hours', await pg.eval(barText), ['Pick-up at', site.name, site.hours.pickup.value]);
  ok('and has nothing else to choose', await pg.eval("document.querySelectorAll('[data-order] button,[data-order] input,#m-where input,#m-where fieldset,[data-mode],[data-place]:not([data-place=\"pickup\"])').length"), 0);
  await click('[data-order] .m-where');
  ok('it opens the order panel', [await open('m-where'), await where()], [true, '/shop/']);
  ok('which says the same and links to the address', [await text('#m-where .m-place__name'), await hrefs('#m-where .m-place a')], [`Pick-up at ${site.name}`, ['/contact/']]);
  await click('#m-where .m-panel__foot [data-close]');
  await sleep(400);
  ok('Done closes it', await open('m-where'), false);
  await pg.eval("localStorage.setItem('highgrade-blaze-order',JSON.stringify({mode:'pickup',line:'OLD LINE'}))");
  await at('/shop/vapes/');
  ok('an order choice kept by an earlier version of the preview is cleared', await pg.eval("localStorage.getItem('highgrade-blaze-order')"), null);
  await click('[data-open="m-cart"]');
  ok('the cart says where the order is picked up', [await text('[data-order-line]'), await shown('[data-order-line]')], [pickLine, true]);
  ok('nothing on the page or in its panels says delivery', /deliver/i.test(await pg.eval('document.documentElement.outerHTML')), false);
  await key('Escape');

  // ---------- banner and rows ----------
  await at('/shop/');
  // the offers in order: V4's week of deals and its store-wide sale lead, then the mockup's three deals and its first-customer offer
  const offers = [
    // the sale's dates are in the calendar on /events/; without the calendar, in the week on /deals/
    ...(on('deals') ? [[weekly.range.toUpperCase(), 'A new deal every day', '/deals/#this-week'], [weekly.storewide.percent + '% OFF', 'The entire store, twice a month', on('events') ? '/events/' : '/deals/#this-week']] : []),
    ...site.deals.map((d) => [d.big, d.what]), [site.firstCustomer.title.replace(/^Get /, ''), site.firstCustomer.sub, '/deals/#first-customer'],
  ];
  const slides = await pg.eval("[...document.querySelectorAll('.m-slide__a')].map((a)=>[a.querySelector('.m-slide__big').textContent,a.querySelector('.m-slide__what').textContent,new URL(a.href).pathname+new URL(a.href).hash])");
  ok(`the banner's ${offers.length} offers, in order`, slides.map(([big, what, to], i) => [big, what, ...(offers[i] && offers[i][2] ? [to.replace(new URL(BASE + '/').pathname.replace(/\/$/, ''), '')] : [])]), offers);
  // V4: the first-customer offer stands between the first category row and the second, and is no product row itself
  ok('the rows, and where the first-customer offer stands', await pg.eval("[...document.querySelector('[data-sections]').children].map((x)=>x.id||x.className.split(' ')[0])"),
    ['recommended', ...site.categories.flatMap((c, i) => [c.slug, ...(i === 0 && on('leadMagnets') ? ['m-lead'] : [])]), 'm-sec']);
  ok('and it holds no product', await pg.eval("document.querySelectorAll('.m-lead [data-p],.m-lead [data-add]').length"), 0);
  const last = offers.length - 1;
  const dot = "[...document.querySelectorAll('.m-dot')].findIndex((d)=>d.hasAttribute('aria-current'))";
  ok('the banner starts at offer 1 without a "previous" arrow', [await pg.eval(dot), await shown('[data-banner-go="-1"]')], [0, false]);
  await click('[data-banner-go="1"]'); await sleep(700);
  ok('its arrow goes to offer 2', [await pg.eval(dot), await shown('[data-banner-go="-1"]')], [1, true]);
  await click(`[data-slide-to="${last}"]`); await sleep(900);
  ok('its last dot goes to the last offer', [await pg.eval("document.querySelectorAll('.m-dot').length"), await pg.eval(dot), await shown('[data-banner-go="1"]')], [offers.length, last, false]);
  await click('#flower [data-row-go="1"]'); await sleep(900);
  ok('a row moves by the cards in view', [await pg.eval("(()=>{const l=document.querySelector('#flower [data-row-list]');return Math.round(l.scrollLeft/(l.children[1].offsetLeft-l.children[0].offsetLeft))})()"), await shown('#flower [data-row-go="-1"]'), await shown('#flower [data-row-go="1"]')], [6, true, false]);

  // ---------- product page ----------
  await fresh('/shop/flower/crescendo/');
  await click('[data-buy] [data-qty="1"]');
  await click('[data-buy] [data-qty="1"]');
  ok('three of them', await text('[data-buy-sum]'), '3 units x $54.00 = $162.00');
  await click('[data-buy] [data-add]');
  ok('into the cart', await text('.header-tool--cart [data-cart-count]'), '3');
  // the message "Added to cart" stands on the zoom button at 1440x900 for 3 seconds: a click goes through it
  ok('the message is up', await shown('.toast'), true);
  await click('[data-open="m-zoom"]');
  ok('the picture opens', await open('m-zoom'), true);
  await key('Escape');
  ok('Esc closes it', await open('m-zoom'), false);
  ok('"Shop" is the current section', await pg.eval("[...document.querySelectorAll('.nav__item.is-current > .nav__link')].map((x)=>x.textContent.trim())"), ['Shop']);

  // ---------- links that other pages use ----------
  await at('/shop/#brand-thc-design');
  ok('#brand-thc-design shows that brand', [await where(), await grid()], ['/shop/?brand=thc-design', ids((p) => p.brand === 'thc-design')]);
  await at('/shop/#vapes');
  ok('#vapes goes to its row, clear of the header', await pg.eval("(()=>{const t=document.getElementById('vapes').getBoundingClientRect().top,h=document.querySelector('[data-header]').getBoundingClientRect().bottom;return t>=h-2&&t<h+80})()"), true);

  // ---------- keyboard ----------
  await at('/shop/flower/');
  await pg.eval("document.querySelector('[data-grid] .m-card__name a').focus()");
  await key('Tab');
  ok('from a card its add button is next', await pg.eval("document.activeElement.hasAttribute('data-add')"), true);
  await pg.eval("document.querySelector('[data-open=\"m-filter\"]').focus()");
  await key('Enter');
  ok('Enter opens the filter and moves into it', [await open('m-filter'), await pg.eval("!!document.activeElement.closest('#m-filter')")], [true, true]);
  await key('Escape');
  ok('Esc goes back to the button', [await open('m-filter'), await pg.eval("document.activeElement.getAttribute('data-open')")], [false, 'm-filter']);
  await pg.eval('window.scrollTo(0,900)'); await still();
  const y = await pg.eval('scrollY');
  await pg.eval("document.querySelector('[data-open=\"m-filter\"]').focus({preventScroll:true})");
  await key('Enter'); await key('Escape'); await still();
  ok('a filter closed unchanged leaves the page where it was', await pg.eval('scrollY'), y);

  // ---------- phone ----------
  await pg.viewport(390, 844, true);
  await fresh('/shop/pre-rolls/');
  await pg.eval('window.scrollTo(0,700)'); await still();
  ok('Sort and Filter float at the bottom', await pg.eval("(()=>{const r=document.querySelector('[data-bar]').getBoundingClientRect();return innerHeight-r.bottom>=8&&innerHeight-r.bottom<=40})()"), true);
  await click('[data-open="m-filter"]');
  await click('#m-filter label:has([name="sub"][value="multi-packs"])');
  await click('[data-show]');
  ok('filtering on a phone', [await grid(), await pg.eval("(()=>{const t=document.querySelector('[data-count]').getBoundingClientRect().top;return t>60&&t<innerHeight})()")], [ids((p) => p.category === 'pre-rolls' && p.sub.includes('multi-packs')), true]);
  await at('/shop/flower/crescendo/');
  ok('the buy row is in view at once', await pg.eval("(()=>{const r=document.querySelector('.m-buy__row').getBoundingClientRect();return r.bottom<=innerHeight+1&&r.top>0})()"), true);
  await click('.m-buy__add');
  ok('and adds', await text('.header-tool--cart [data-cart-count]'), '1');
  await pg.eval('window.scrollTo(0,document.documentElement.scrollHeight)'); await still();
  ok('at the end of the page it is gone', await pg.eval("document.querySelector('.m-buy__row').getBoundingClientRect().bottom<0"), true);

  // ---------- without scripts ----------
  await pg.viewport(1440, 900);
  await pg.send('Emulation.setScriptExecutionDisabled', { value: true });
  await at('/shop/flower/');
  const seen = {};
  for (const s of ['.m-bar', '.m-card__add', '.m-where']) seen[s] = await shown(s);
  ok('without scripts: products and links stay, buttons that need a script go', [(await grid()).length, seen], [ids((p) => p.category === 'flower').length, { '.m-bar': false, '.m-card__add': false, '.m-where': true }]);
  ok('and the order bar is a link to the address', await hrefs('[data-order] .m-where'), ['/contact/']);
  await pg.send('Emulation.setScriptExecutionDisabled', { value: false });
} catch (err) { bad++; console.log('FAIL  stopped: ' + (err.stack || err)); }
await b.close();
for (const e of new Set(errors)) console.log('script error: ' + e);
console.log(`menu-check ${BASE}: ${done} checks, ${bad} failed, ${errors.length} script errors`);
process.exit(bad || errors.length ? 1 : 0);
