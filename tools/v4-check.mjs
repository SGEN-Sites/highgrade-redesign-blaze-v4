#!/usr/bin/env node
// v4-check.mjs - acceptance checks for V4, the black and white build: some sections ("bands") turn white and alternate
// with black ones.
//   node tools/v4-check.mjs [--dir dist] [--only <groups>] [--base http://127.0.0.1:<port>] [--pages all|/,/shop/] [--widths 375,1440]
//                           [--features-off | --feature-off <name,name>]
// V4's switchable additions (src/content/features.json) change which sections, pages and storage names there are: both
// states are written here, and the switches say which one counts (tools/features-on.mjs). A build made with --feature-off
// is checked with the same --feature-off.
// Static groups read the built files under --dir:
//   unit       the tone map's function, and this tool's own reading of the sections, on small fixtures (needs no build)
//   tones      every built page has its sections in the agreed order of black and white, all inside <main id="main">
//   keys       version 4 keeps everything under its own names, and the privacy policy lists exactly those, each under how
//              long the browser holds it
// Browser groups drive headless Chrome (tools/cdp.mjs) against --base, a server of the same build; they are left out
// without --base, and asking for one without it exits 2 with the usage line:
//   contrast   white sections: white ground, text at 4.5:1 (3:1 when large), fields and buttons with an edge at 3:1, a
//              focus ring at 3:1. A planted white text and a planted white field edge must be reported, else exit 2
//   islands    photo tiles and cards inside white sections stay black, with light text
//   seams      art that reaches from a black section into a white one leaves its heavy shadow behind. It reads drop shadows
//              (filter: drop-shadow), not box shadows. A planted picture and a planted .img-slot that straddle a seam must be
//              reported with their reach and shade, else exit 2
//   chrome     header, menus, 21+ gate and cookie bar stay black over white; the menu's side panels are white and readable;
//              so are the bars, the Careers link and the panels that V4's additions put around the sections.
//              The planted contrast control runs first on / too, and the phone menu must have texts to read
//   returning  a visitor who comes from version 2 gets version 4's cookie bar and an empty cart
// --pages (default: one page of every type) and --widths (default 375,768,1024,1200,1440) filter every browser group.
// Expected values are the agreed ones, written here, never read back from src/lib/tones.mjs. One line per check, its
// findings under it; "note" lines are for the eye and count for nothing. Exit 1 when a check fails or a crash
// outside a page visit stops the run (a FAIL line says which), 2 on bad usage, a failed control or a --base that serves
// another build than the one in --dir.
import fs from 'node:fs';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { FEATURES, featuresOn } from './features-on.mjs';
import { notSame } from './same-build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const on = featuresOn(argv);
const arg = (n, d = '') => { const i = argv.indexOf('--' + n); return i === -1 ? d : String(argv[i + 1] || ''); };
const DIR = path.resolve(ROOT, arg('dir', 'dist'));
const BASE = arg('base').replace(/\/$/, '');
const STATIC = ['unit', 'tones', 'keys'];
const BROWSER = ['contrast', 'islands', 'seams', 'chrome', 'returning'];
const GROUPS = [...STATIC, ...BROWSER];
const ONLY = arg('only') ? arg('only').split(',').map((g) => g.trim()) : GROUPS.filter((g) => !BROWSER.includes(g) || BASE);
const usage = (why) => { console.error(why + '\nusage: node tools/v4-check.mjs [--dir dist] [--only ' + GROUPS.join(',') + '] [--base http://127.0.0.1:<port>] [--pages all|/,/shop/] [--widths 375,1440] [--features-off | --feature-off <name,name>]'); process.exit(2); };
if (ONLY.some((g) => !GROUPS.includes(g))) usage('unknown group in --only: ' + ONLY.join(','));
if (ONLY.some((g) => BROWSER.includes(g)) && !/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) usage('a browser group needs --base http://127.0.0.1:<port>');
if ((ONLY.some((g) => STATIC.includes(g) && g !== 'unit') || arg('pages') === 'all') && !fs.existsSync(path.join(DIR, 'index.html'))) usage('no build in ' + DIR + ' (run node src/build.mjs first)');

// version 4's storage keys, and version 2's, which must not be read again (the 21+ answer is shared on purpose)
const KEYS = { age: 'highgrade-age-ok', cookie: 'highgrade-blaze-v4-cookie-consent', cart: 'highgrade-blaze-v4-cart' };
const V2_KEYS = { cookie: 'highgrade-cookie-consent', cart: 'highgrade-blaze-cart' };
// everything version 4 keeps in a browser: the name, whether the page has it, and how long it stays: until the visitor
// clears it (local storage), or for one visit (session storage)
const POPUP_KEY = 'highgrade-blaze-v4-rewards-popup';
const STORED = [
  [KEYS.age, true, 'local'], [KEYS.cookie, true, 'local'], [KEYS.cart, true, 'local'],
  ['highgrade-blaze-v4-age-ok-at', on('ageWeek'), 'local'],
  ['highgrade-blaze-v4-accessibility', on('access'), 'local'],
  ['highgrade-blaze-v4-rewards-joined', on('rewardsPopup'), 'local'],
  [POPUP_KEY, on('rewardsPopup'), 'session'],
  ['highgrade-blaze-v4-announcement', on('announcement'), 'session'],
  ['highgrade-blaze-v4-deals-view', on('deals') && !!FEATURES.deals.switcher, 'session'],
];
const CLEARED = ['highgrade-blaze-order']; // menu.js only removes it (an order choice of the first preview)
const PRODUCT_PAGE = '/shop/flower/crescendo/';

// ---------- reporting ----------
let done = 0, failed = 0;
const J = (v) => (Array.isArray(v) && v.length > 6 ? `${v.length} items, first ${JSON.stringify(v.slice(0, 5))}` : JSON.stringify(v));
function check(label, got, want) {
  done++;
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (ok ? '' : `: got ${J(got)}, want ${J(want)}`));
}
// a check that must find nothing: every finding has its own line
function none(label, found) {
  done++;
  if (found.length) failed++;
  console.log(found.length ? `FAIL ${label}: ${found.length} found` : 'ok   ' + label);
  for (const f of found.slice(0, 15)) console.log('       ' + f);
  if (found.length > 15) console.log(`       and ${found.length - 15} more`);
}
const note = (words) => console.log('note ' + words);
function throwsWith(fn) { try { fn(); return null; } catch (e) { return String(e.message); } }

// ---------- unit: applyTones on fixtures ----------
async function unit() {
  let applyTones;
  try { ({ applyTones } = await import(pathToFileURL(path.join(ROOT, 'src/lib/tones.mjs')).href)); } catch (e) {
    check('unit: src/lib/tones.mjs loads and exports applyTones', 'cannot load: ' + e.message.split('\n')[0], 'applyTones');
    return;
  }
  const page = (bands) => '<body><main id="main">' + bands + '</main></body>';
  const two = page('<section class="h-hero band band--void"></section><section class="h-hours band band--lit"></section>');
  let m = throwsWith(() => applyTones(two, '/'));
  check('unit: home with two bands throws and names the page and its type', m !== null && m.includes('tones: / (home)'), true);
  m = throwsWith(() => applyTones(page('<section class="band band--void p-hero--faq"></section>'), '/faq/'));
  check('unit: a wrong count on another page names that page and both counts', m !== null && ['tones: /faq/ (faq)', 'found 1 bands', 'expects 3'].every((s) => m.includes(s)), true);
  m = throwsWith(() => applyTones(page('<section class="band band--void d-hero d-hero--sm"></section><section class="band band--lit d-other"></section>'), '/site-map/'));
  check('unit: a missing marker throws and names it', m !== null && m.includes('d-sm'), true);
  m = throwsWith(() => applyTones(page('<section class="band band--void d-hero d-hero--sm"></section><section class="band d-sm"></section>'), '/site-map/'));
  check('unit: a section to turn white without a tone class throws and names it', m !== null && m.includes('"d-sm" has no tone class'), true);
  m = throwsWith(() => applyTones(page('<section class="band band--void"></section>'), '/new-page/'));
  check('unit: a path with no page type throws "no page type"', m !== null && m.includes('no page type'), true);
  m = throwsWith(() => applyTones('<body><main><section class="band band--void d-404"></section></main></body>', '/404.html'));
  check('unit: a page without <main id="main"> throws and says so', m !== null && m.includes('/404.html: no <main id="main">'), true);
  m = throwsWith(() => applyTones(page('<section class="band band--void d-hero d-hero--sm"><div></div><section class="band band--lit d-sm"></section></section>'), '/site-map/'));
  check('unit: a band inside another band throws and names both', m !== null && m.includes('band "band band--lit d-sm" sits inside band "band band--void d-hero d-hero--sm"'), true);
  const sm = page('<section class="band band--void d-hero d-hero--sm"></section><section class="band band--lit d-sm"></section>');
  const out = applyTones(sm, '/site-map/');
  check('unit: site-map keeps the first band tag as it was', out.includes('<section class="band band--void d-hero d-hero--sm">'), true);
  check('unit: site-map turns the second band white', out.includes('<section class="band band--paper d-sm">'), true);
  check('unit: only those class attributes change', out, sm.replace('band band--lit d-sm', 'band band--paper d-sm'));
  const rose = page('<section class="s-rhero band band--lit band--rose"></section><section class="s-more band band--lit band--rose"></section>');
  check('unit: a second tone class goes when the band turns white',
    applyTones(rose, '/rewards/'), page('<section class="s-rhero band band--lit band--rose"></section><section class="s-more band band--paper"></section>'));
  // a page whose sections depend on a switch: its second list counts while the feature is on, and only then
  const four = page('<section class="s-rhero band band--lit band--rose"></section><section class="s-earn band band--void"></section><section class="s-redeem band band--beam"></section><section class="s-more band band--void"></section>');
  const rewardsOn = { rewards: { on: true } };
  m = throwsWith(() => applyTones(four, '/rewards/', rewardsOn));
  check('unit: with the rewards feature on, its page has four bands that alternate', m || letters(applyTones(four, '/rewards/', rewardsOn)).str, 'BWBW');
  m = throwsWith(() => applyTones(four, '/rewards/', { rewards: { on: false } }));
  check('unit: with it off, those four bands throw', m !== null && ['found 4 bands', 'expects 2'].every((s) => m.includes(s)), true);
  m = throwsWith(() => applyTones(rose, '/rewards/', rewardsOn));
  check('unit: with it on, the page without them throws', m !== null && ['found 2 bands', 'expects 4'].every((s) => m.includes(s)), true);
  const div = page('<div class="m-top band band--void"></div><div class="m-main band band--lit"></div>');
  check('unit: a div band turns white like a section', applyTones(div, '/shop/'), page('<div class="m-top band band--void"></div><div class="m-main band band--paper"></div>'));
  // a band is known by its class list alone: any element, either kind of quotes, a ">" in the attribute before it
  const other = page('<header class="band band--void d-hero d-hero--sm"></header><article data-note="1 > 0" class=\'band band--lit d-sm\'></article>');
  m = throwsWith(() => applyTones(other, '/site-map/'));
  check('unit: a band that is neither a section nor a div is seen and turns white', m || applyTones(other, '/site-map/'), other.replace("'band band--lit d-sm'", '"band band--paper d-sm"'));
  check('unit: the tones group reads that band too', letters(other).str, 'BB');
  const stray = sm.replace('</main>', '</main><aside class="band band--lit d-more"></aside>');
  m = throwsWith(() => applyTones(stray, '/site-map/'));
  check('unit: a band outside <main id="main"> throws and names it', m !== null && m.includes('band "band band--lit d-more" sits outside <main id="main">'), true);
  check('unit: the tones group reports that band too', letters(stray).outside, ['band band--lit d-more']);
}

// ---------- the built pages, read when a group first needs them ----------
let built = null;
function pages() {
  if (built) return built;
  built = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) built.push({ path: pagePath(p), html: fs.readFileSync(p, 'utf8') });
    }
  })(DIR);
  return built;
}
const pagePath = (f) => { const r = '/' + path.relative(DIR, f).split(path.sep).join('/'); return r.endsWith('/index.html') ? r.slice(0, -10) : r; };

// ---------- tones: the letters of every built page ----------
// It reads class attributes, not tags: whatever element carries the exact word "band" counts, and one that lies outside
// <main id="main"> is listed apart
function letters(html) {
  const main = /<main id="main"[^>]*>/.exec(html), from = main ? main.index + main[0].length : html.length, to = html.indexOf('</main>', from);
  const out = [], tones = [], outside = [];
  for (const m of html.matchAll(/(?<![\w-])class\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    const list = m[1] ?? m[2] ?? m[3], t = list.split(/\s+/);
    if (!t.includes('band')) continue;
    if (m.index < from || m.index > to) { outside.push(list); continue; }
    out.push(t.includes('band--paper') ? 'W' : 'B');
    if (t.includes('band--paper') && t.some((x) => /^band--(void|lit|beam|rose|sun)$/.test(x))) tones.push(list);
  }
  return { str: out.join(''), mixed: tones, outside };
}

const pathOf = (p) => p.split(/[?#]/)[0];
function expectedFor(address) {
  const p = pathOf(address);
  const fixed = {
    // the week's deals lead the home page and stand on /deals/; the points and the rewards are two bands of /rewards/; the
    // month calendar takes the place of the empty state (white for white), so /events/ reads the same with and without it
    '/': on('deals') ? 'WBBWBWBW' : 'BBWBWBWB', '/deals/': on('deals') ? 'BWBW' : 'BBW', '/rewards/': on('rewards') ? 'BWBW' : 'BW',
    ...(on('account') ? { '/my-account/': 'BWB' } : {}),
    '/404.html': 'B', '/about-us/': 'BWWBW', '/blog/': 'BWB', '/cannabis-laws-by-state/': 'BW',
    '/cannabis-laws-by-state/california/': 'BWB', '/careers/': 'BWB', '/contact/': 'BW',
    '/disclaimer/': 'BW', '/privacy-policy/': 'BW', '/terms-and-conditions/': 'BW', '/events/': 'BWB', '/faq/': 'BWB',
    '/getting-a-medical-card/': 'BWB', '/shop/': 'BW', '/shop/flower/': 'BWBW',
    '/shop/vapes/': 'BWBW', '/shop/concentrates/': 'BWBW', '/shop/pre-rolls/': 'BWBW', '/shop/medical/': 'BWBWW',
    '/site-map/': 'BW',
  };
  if (fixed[p]) return fixed[p];
  if (/^\/blog\/[^/]+\/$/.test(p)) return 'BW';
  if (/^\/shop\/[^/]+\/[^/]+\/$/.test(p)) return 'WW';
  return null;
}

function tones() {
  const unexpected = [];
  let products = 0, blogcats = 0;
  for (const { path: p, html } of pages()) {
    const want = expectedFor(p);
    if (want === null) { unexpected.push(p); continue; }
    if (/^\/shop\/[^/]+\/[^/]+\/$/.test(p)) products++;
    if (/^\/blog\/[^/]+\/$/.test(p)) blogcats++;
    check(`tones: ${p} reads ${want}`, letters(html).str, want);
  }
  const count = on('account') ? 62 : 61; // /my-account/ is a page only while its switch is on
  check(`tones: ${count} pages seen`, pages().length, count);
  check('tones: no page outside the agreed list', unexpected, []);
  check('tones: 36 product pages all read WW', products, 36);
  check('tones: 2 blog category pages', blogcats, 2);
  check('tones: no white band keeps band--void, lit, beam, rose or sun', pages().flatMap((p) => letters(p.html).mixed.map((c) => p.path + ' ' + c)), []);
  check('tones: no band outside <main id="main">', pages().flatMap((p) => letters(p.html).outside.map((c) => p.path + ' ' + c)), []);
}

// ---------- keys: version 4's own names in the browser's storage ----------
function keys() {
  const js = fs.readFileSync(path.join(DIR, 'assets/js/menu.js'), 'utf8');
  check('keys: menu.js keeps the cart under ' + KEYS.cart, js.includes(`'${KEYS.cart}'`), true);
  check('keys: menu.js names no key of version 2', Object.values(V2_KEYS).filter((k) => js.includes(k)), []);
  check('keys: menu.js has no unfilled {{placeholder}}', js.includes('{{'), false);
  const barKeys = (html) => [...html.matchAll(/<[a-z]+\b[^>]*\sdata-cookie-bar\b[^>]*>/g)].map((m) => (m[0].match(/\sdata-cookie-key="([^"]*)"/) || [])[1] || 'no key');
  check(`keys: the cookie bar of all ${pages().length} pages carries ${KEYS.cookie}`, pages().filter((p) => barKeys(p.html).join() !== KEYS.cookie).map((p) => `${p.path}: ${barKeys(p.html).join() || 'no bar'}`), []);
  const policy = (pages().find((p) => p.path === '/privacy-policy/') || { html: '' }).html;
  const main = policy.slice(policy.indexOf('<main id="main"'), policy.indexOf('</main>'));
  check('keys: /privacy-policy/ names the cookie choice, the cart and the 21+ answer', [KEYS.cookie, KEYS.cart, KEYS.age].filter((k) => !main.includes(k)), []);

  // every name the built scripts and the pages' own scripts and attributes hold, with one place it was seen in. A shared
  // script may still hold the name of a feature that is off; a name that is in neither list is a misspelled or a new one
  const NAME = /highgrade-[a-z0-9-]+/g, seen = new Map();
  const look = (where, text) => { for (const m of text.matchAll(/["'`](highgrade-(?:age-ok|cookie|blaze)[a-z0-9-]*)["'`]/g)) if (!seen.has(m[1])) seen.set(m[1], where); };
  for (const f of fs.readdirSync(path.join(DIR, 'assets/js')).filter((x) => x.endsWith('.js'))) look('assets/js/' + f, fs.readFileSync(path.join(DIR, 'assets/js', f), 'utf8'));
  for (const p of pages()) look(p.path, p.html);
  const agreed = STORED.map(([k]) => k), kept = STORED.filter(([, has]) => has);
  check('keys: no script and no page holds a storage name that is not agreed', [...seen].filter(([k]) => ![...agreed, ...CLEARED].includes(k)).map(([k, where]) => `${k} in ${where}`), []);
  check(`keys: each of the ${kept.length} agreed names is in use`, kept.map(([k]) => k).filter((k) => !seen.has(k)), []);
  // the policy's lists under "Cookies and browser storage": first what stays until it is cleared, then what stays for a visit
  const from = main.indexOf('id="cookies"'), section = main.slice(from, main.indexOf('<h2', from));
  const namesFor = (how) => kept.filter(([, , h]) => h === how).map(([k]) => k).sort();
  check('keys: /privacy-policy/ lists exactly the names in use, what stays until it is cleared apart from what stays for a visit',
    [...section.matchAll(/<ul>([\s\S]*?)<\/ul>/g)].map((m) => (m[1].match(NAME) || []).sort()), [namesFor('local'), namesFor('session')].filter((l) => l.length));
  const counts = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  check('keys: /privacy-policy/ says how many there are, the same number everywhere', [...new Set([...main.matchAll(/\b([a-z]+) (?:small )?items\b/g)].map((m) => m[1]).filter((w) => counts.includes(w)))], [counts[kept.length]]);
}

// ---------- the browser groups: pages, widths and visits ----------
// while the week's deals are on, the home page stands here three times: as a visitor meets it today, on a Wednesday before a
// store-wide sale, and on the sale day. The first of the two dates shows the whole week with today's black card and the
// sale's red one in the row, the second the sale as today's card, or one day at a time while the page can show both views
const DEAL_DATES = !on('deals') ? [] : FEATURES.deals.switcher ? ['/?deals=week&today=2026-12-16', '/?deals=days&today=2026-12-19'] : ['/?today=2026-12-16', '/?today=2026-12-19'];
const ONE_OF_EACH = ['/', ...DEAL_DATES, '/shop/', '/shop/flower/', '/shop/medical/', PRODUCT_PAGE, '/deals/', '/rewards/', ...(on('account') ? ['/my-account/'] : []), '/about-us/', '/blog/', '/blog/product-guides/',
  '/cannabis-laws-by-state/', '/cannabis-laws-by-state/california/', '/careers/', '/events/', '/faq/', '/getting-a-medical-card/', '/contact/', '/privacy-policy/', '/site-map/', '/404.html'];
const PAGES = arg('pages') === 'all' ? [...pages().map((p) => p.path), ...DEAL_DATES] : arg('pages') ? arg('pages').split(',').map((p) => p.trim()) : ONE_OF_EACH;
const WIDTHS = (arg('widths') || '375,768,1024,1200,1440').split(',').map(Number);
if (PAGES.some((p) => !expectedFor(p))) usage('a page in --pages has no agreed order of sections: ' + PAGES.filter((p) => !expectedFor(p)).join(', '));
if (WIDTHS.some((w) => !(w >= 320 && w <= 2560))) usage('--widths takes numbers from 320 to 2560: ' + arg('widths'));

const SETTLED = { [KEYS.age]: '1', [KEYS.cookie]: 'all' }; // past the 21+ gate, cookie choice made
const QUIET = { [POPUP_KEY]: 'seen' }; // the rewards sign-up has opened before in this visit, so it does not interrupt a check
let browser = null;
// a new tab on a page, for a visitor whose browser holds `stored` (and `session`, for this visit) for this site and nothing else
async function visit(page, width, stored, session) {
  browser = browser || await launch();
  const pg = await browser.newPage({ width, height: { 375: 812, 768: 1024 }[width] || 900, mobile: width <= 768 });
  pg.shut = () => browser.send('Target.closeTarget', { targetId: pg.targetId });
  try {
    await pg.send('Storage.clearDataForOrigin', { origin: new URL(BASE).origin, storageTypes: 'local_storage' });
    await pg.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { const s = ${JSON.stringify(stored)}, t = ${JSON.stringify(session)}; for (const k in s) localStorage.setItem(k, s[k]); for (const k in t) sessionStorage.setItem(k, t[k]); } catch (e) {}` });
    await pg.goto(BASE + page, { settle: 250 });
    const got = await pg.eval("({ path: location.pathname, status: performance.getEntriesByType('navigation')[0].responseStatus, main: !!document.querySelector('main#main'), deals: document.documentElement.getAttribute('data-deals-view') })"), asked = new URL(BASE + page);
    if (got.path !== asked.pathname || got.status !== 200 || !got.main) throw new Error('the page did not load: ' + JSON.stringify(got));
    if (asked.searchParams.has('deals') && got.deals !== asked.searchParams.get('deals')) throw new Error(`the deals were asked for as "${asked.searchParams.get('deals')}" and show as "${got.deals}"`);
    await pg.eval(`(window.v4 = (${pageTools})()).still()`);
    return pg;
  } catch (e) { await pg.shut(); throw e; }
}
// run `fn` on a page and close it; anything that goes wrong is a failed check, never a silent gap
async function withPage(label, page, width, stored, fn, session = QUIET) {
  let pg;
  try { pg = await visit(page, width, stored, session); await fn(pg); } catch (e) {
    if (e instanceof ControlError) throw e;
    none(label + ': runs to its end', [String(e.message).slice(0, 300)]);
  } finally { if (pg) await pg.shut(); }
}
class ControlError extends Error {}

// ---------- what runs inside the page ----------
// The ground under a point is read the way it is painted: every element at that point (document.elementsFromPoint), from
// the bottom up, with its background colour, background images, absolutely placed ::before and ::after, and the opacity
// of the groups it lies in. A photo or a gradient has no single colour, so a ground is a pair: the darkest and the lightest
// it can be, per channel. Contrast is then a range too. It passes when its low end does and fails when its high end does;
// in between the picture decides, and the place is listed as "over image" for someone to look at.
function pageTools() {
  const css = (el, pseudo) => getComputedStyle(el, pseudo);
  const handles = new WeakMap(); // range input -> its handle, lent by the tool (it lies in the browser's own tree)
  const rgba = (s) => {
    const n = (s.match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number);
    if (/^rgba?\(/.test(s)) return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
    if (/^color\(srgb /.test(s)) return [n[0] * 255, n[1] * 255, n[2] * 255, n.length > 3 ? n[3] : 1];
    throw new Error('a colour this tool cannot read: ' + s);
  };
  const lum = (c) => [0.2126, 0.7152, 0.0722].reduce((sum, k, i) => { const v = c[i] / 255; return sum + k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const split = (s) => { const out = ['']; let depth = 0; for (const ch of s) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) out.push(''); else out[out.length - 1] += ch; } return out.map((x) => x.trim()); };

  // ---- painting: a ground is { lo, hi, why } ----
  const PLAIN = { lo: [255, 255, 255], hi: [255, 255, 255], why: '' };
  const ANY = [[0, 0, 0, 1], [255, 255, 255, 1]];
  const MIX = { screen: (u, c) => 255 - ((255 - u) * (255 - c)) / 255, multiply: (u, c) => (u * c) / 255 };
  const over = (c, under, mix) => under.map((u, i) => u + ((mix ? mix(u, c[i]) : c[i]) - u) * c[3]);
  // a layer that can show any of `colours` somewhere, laid over a ground
  const lay = (g, colours, why, mix) => {
    const lo = colours.map((c) => over(c, g.lo, mix)), hi = colours.map((c) => over(c, g.hi, mix));
    const out = { lo: g.lo.map((_, i) => Math.min(...lo.map((c) => c[i]))), hi: g.hi.map((_, i) => Math.max(...hi.map((c) => c[i]))) };
    return { ...out, why: hex(out.lo) === hex(out.hi) ? '' : why || g.why };
  };
  const fade = (under, top, a) => ({ lo: under.lo.map((u, i) => u + (top.lo[i] - u) * a), hi: under.hi.map((u, i) => u + (top.hi[i] - u) * a), why: top.why || under.why });
  const mixOf = (el) => { for (let n = el; n; n = n.parentElement) { const m = css(n).mixBlendMode; if (m !== 'normal') return MIX[m] || null; } return null; };
  // an underline drawn as a background image (a 1px or 0px wide layer) is no ground
  const isLine = (size, box) => size.split(' ').some((v, i) => { const n = parseFloat(v); return /%$/.test(v) ? (n / 100) * (i ? box.height : box.width) <= 2 : /px$/.test(v) && n <= 2; });
  function paintBox(g, s, box, mix) {
    const c = rgba(s.backgroundColor);
    if (c[3] > 0) g = lay(g, [c], '', mix);
    const sizes = split(s.backgroundSize);
    split(s.backgroundImage).map((im, i) => [im, sizes[i % sizes.length]]).reverse().forEach(([im, size]) => {
      if (im === 'none' || isLine(size, box)) return;
      const stops = /gradient\(/.test(im) ? (im.match(/(?:rgba?|color)\([^)]*\)/g) || []).map(rgba) : [];
      const part = !/^(auto|cover|100%|100% 100%)$/.test(size) || s.maskImage !== 'none'; // it may leave the point bare
      g = lay(g, [...(stops.length ? stops : ANY), ...(part ? [[0, 0, 0, 0]] : [])], stops.length ? 'a gradient' : 'an image', mix);
    });
    return g;
  }
  // an absolutely placed ::before or ::after that paints over the point. Not counted: what is invisible, what lies in the
  // flow of the text, and the hairline masks of the panes (only their border is left to see)
  function pseudoAt(el, s, x, y) {
    if (/^(none|normal)$/.test(s.content) || s.display === 'none' || s.visibility !== 'visible' || Number(s.opacity) === 0) return null;
    if (!/^(absolute|fixed)$/.test(s.position) || /exclude|xor/.test(s.maskComposite)) return null;
    const holder = css(el).position !== 'static' ? el : el.offsetParent || document.body, r = holder.getBoundingClientRect();
    const left = r.left + holder.clientLeft + parseFloat(s.left), top = r.top + holder.clientTop + parseFloat(s.top);
    const box = { width: parseFloat(s.width), height: parseFloat(s.height) };
    return x >= left && x <= left + box.width && y >= top && y <= top + box.height ? box : null;
  }
  function paint(g, el, x, y) {
    const s = css(el), mix = mixOf(el);
    g = paintBox(g, s, el.getBoundingClientRect(), mix);
    if (/^(img|video|canvas|svg|iframe)$/i.test(el.tagName)) g = lay(g, ANY, /^video$/i.test(el.tagName) ? 'a video' : 'an image', mix);
    for (const p of ['::before', '::after']) {
      const ps = css(el, p), box = pseudoAt(el, ps, x, y);
      if (box) g = fade(g, paintBox(g, ps, box, mix), Number(ps.opacity));
    }
    return g;
  }
  // the ground at a point of the screen; with `el`, the ground its own text stands on, or (`beneath`) the ground `el` itself
  // lies on. null when `el` is not there
  function groundAt(x, y, el, beneath) {
    const stack = document.elementsFromPoint(x, y), at = el ? stack.indexOf(el) : 0, from = beneath ? at + 1 : at;
    if (at === -1 || !stack[from]) return null;
    const groups = []; // the opacity groups entered and not left yet
    let g = PLAIN;
    const leave = () => { const o = groups.pop(); g = fade(o.g, g, o.a); };
    for (const n of stack.slice(from).reverse()) {
      while (groups.length && !groups[groups.length - 1].el.contains(n)) leave();
      const faded = [];
      for (let a = n; a; a = a.parentElement) if (Number(css(a).opacity) < 1 && !groups.some((o) => o.el === a)) faded.unshift(a);
      for (const a of faded) groups.push({ el: a, a: Number(css(a).opacity), g });
      g = paint(g, n, x, y);
    }
    return { g, groups };
  }
  // a colour laid on that ground, and the ground, as they reach the eye through the groups around them
  function seenAs(at, colour) {
    let g = at.g, f = lay(g, [colour], '');
    for (const o of at.groups.slice().reverse()) { f = fade(o.g, f, o.a); g = fade(o.g, g, o.a); }
    return { f, g };
  }
  const contrast = (f, g) => {
    const a = ratio(f.lo, g.lo), b = ratio(f.hi, g.hi), dark = lum(g.lo), light = lum(g.hi), fs = [lum(f.lo), lum(f.hi)];
    const within = light - dark > 1e-6 && Math.max(...fs) > dark && Math.min(...fs) < light; // the ground can take its colour
    return { min: within ? 1 : Math.min(a, b), max: Math.max(a, b) };
  };
  const two = (v) => (Math.abs(v - Math.round(v * 2) / 2) < 0.005 ? Math.floor(v * 100) / 100 : v).toFixed(2); // 2.996 must not read as the 3 it misses
  const say = (c) => (c.max - c.min < 0.05 ? two(c.min) : `${two(c.min)} to ${two(c.max)}`) + ':1';
  const sayGround = (g) => (hex(g.lo) === hex(g.hi) ? hex(g.lo) : `${hex(g.lo)} to ${hex(g.hi)}`);

  // ---- what can be seen ----
  // false for what is not shown, or cut down to nothing for screen readers only. Fully transparent counts as not shown too,
  // except for text (`faint`): text stuck at opacity 0 is a finding, not a reason to look away
  function shown(el, faint) {
    if (!el.checkVisibility({ opacityProperty: !faint, visibilityProperty: true })) return false;
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const s = css(n);
      if (s.clipPath === 'inset(50%)' || (s.overflow !== 'visible' && (n.offsetWidth <= 2 || n.offsetHeight <= 2))) return false;
    }
    return true;
  }
  const center = (el) => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  const name = (el) => {
    const own = [...el.classList].filter((c) => !/^(is-|band$|band--)/.test(c)).slice(0, 2), up = el.parentElement && el.parentElement.closest('[class]');
    return own.length ? '.' + own.join('.') : (up && up.classList.length ? '.' + up.classList[0] + ' ' : '') + el.tagName.toLowerCase();
  };
  const words = (s) => s.trim().replace(/\s+/g, ' ').slice(0, 32);
  // findings that differ only in their words are one finding
  function findings() {
    const all = new Map();
    return {
      add(where, what, text) { const k = where + ': ' + what, e = all.get(k); if (e) e.n++; else all.set(k, { where, what, text, n: 1 }); },
      list: () => [...all.values()].map((e) => `${e.where}${e.text ? ` "${e.text}"` : ''}: ${e.what}${e.n > 1 ? ` (${e.n} of these)` : ''}`),
    };
  }

  // ---- the rules ----
  // every visible text, and every field's value or placeholder, against what is painted behind it
  function texts(scopes) {
    const bad = findings(), image = [];
    let count = 0;
    const judge = (el, colour, text, boxOf) => {
      center(el);
      const r = boxOf(), s = css(el), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const at = groundAt(x, y, el) || groundAt(r.left + Math.min(6, r.width / 2), y, el);
      if (!at) { bad.add(name(el), 'could not be reached on the screen', text); return; }
      const size = parseFloat(s.fontSize), need = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
      const { f, g } = seenAs(at, colour), c = contrast(f, g);
      if (c.min < need && c.max >= need) { image.push({ text, where: name(el), why: g.why }); return; }
      count++;
      if (c.max < need) bad.add(name(el), `${say(c)}, needs ${need}:1 (${hex(f.lo)} on ${sayGround(g)})`, text);
    };
    for (const scope of scopes) {
      const before = count + image.length, walk = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        const el = t.parentElement;
        if (!t.data.trim() || el.closest('script, style, template, noscript, option, textarea') || !shown(el, true)) continue;
        const range = document.createRange();
        range.selectNodeContents(t);
        const boxOf = () => [...range.getClientRects()].sort((a, b) => b.width * b.height - a.width * a.height)[0];
        const r = boxOf();
        if (r && r.width >= 1 && r.height >= 1) judge(el, rgba(css(el).webkitTextFillColor), words(t.data), boxOf);
      }
      for (const el of scope.querySelectorAll('input:not([type=hidden], [type=checkbox], [type=radio], [type=range]), select, textarea')) {
        if (!shown(el, true)) continue;
        const value = el.tagName === 'SELECT' ? el.selectedOptions[0] && el.selectedOptions[0].text : el.value, hint = css(el, '::placeholder');
        if (value) judge(el, rgba(css(el).webkitTextFillColor), words(value), () => el.getBoundingClientRect());
        else if (el.placeholder) { const c = rgba(hint.webkitTextFillColor); judge(el, [...c.slice(0, 3), c[3] * Number(hint.opacity)], words(el.placeholder), () => el.getBoundingClientRect()); }
      }
      if (count + image.length === before) bad.add(name(scope), 'no visible text was found in it');
    }
    return { count, bad: bad.list(), image };
  }

  // the box a visitor sees for a control: itself, a slider's handle, or the drawn box beside a transparent check box
  const drawn = (el) => {
    if (el.type === 'range') return shown(el) ? handles.get(el) || el : null;
    if (shown(el)) return el;
    const next = el.matches('input') && el.nextElementSibling;
    return next && shown(next) ? next : null;
  };
  const onPage = (box) => box.getRootNode().host || box;
  // what the ancestors of a box let through: everything outside this rectangle is cut off
  function clipOf(el) {
    const out = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 };
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const s = css(n), r = n.getBoundingClientRect();
      if (s.overflowX !== 'visible' || s.clipPath !== 'none') { out.left = Math.max(out.left, r.left); out.right = Math.min(out.right, r.right); }
      if (s.overflowY !== 'visible' || s.clipPath !== 'none') { out.top = Math.max(out.top, r.top); out.bottom = Math.min(out.bottom, r.bottom); }
    }
    return out;
  }
  // the grounds just outside the sides of a box, `gap` pixels away; none when three sides or more are cut off
  function around(box, gap) {
    const r = box.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, c = clipOf(onPage(box));
    const open = [[x, r.top - gap], [x, r.bottom + gap], [r.left - gap, y], [r.right + gap, y]].filter(([a, b]) => a >= c.left && a <= c.right && b >= c.top && b <= c.bottom);
    if (open.length < 2) return [];
    return open.filter(([a, b]) => a >= 0 && b >= 0 && a < innerWidth && b < innerHeight).map(([a, b]) => groundAt(a, b)).filter(Boolean).map((at) => seenAs(at, [0, 0, 0, 0]).g);
  }
  const better = (a, b) => b.c.min - a.c.min || b.c.max - a.c.max; // sorts { c: contrast } from the one that shows best
  // a line around a box shows when two of its sides do, so the second best side speaks for it (a picture may touch the others)
  const twoSides = (list) => list.slice().sort(better)[Math.min(1, list.length - 1)];
  const hasLine = (style, width) => !/^(none|hidden)$/.test(style) && parseFloat(width) >= 1;
  // how far a box stands out from what surrounds it (from what it lies on, when it fills the box around it): the best of its
  // fill, its border and a line drawn with a shadow or an outline (a hairline that must not move the layout is drawn that way)
  function edgeOf(box) {
    const s = css(box), r = box.getBoundingClientRect(), outside = around(box, 3);
    const below = outside.length ? null : groundAt(r.left + r.width / 2, r.top + r.height / 2, onPage(box), true);
    const each = (below ? [seenAs(below, [0, 0, 0, 0]).g] : outside).map((g) => {
      const fill = paintBox(g, s, r), lines = [fill];
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) if (hasLine(s[`border${side}Style`], s[`border${side}Width`])) lines.push(lay(fill, [rgba(s[`border${side}Color`])], ''));
      if (hasLine(s.outlineStyle, s.outlineWidth)) lines.push(lay(g, [rgba(s.outlineColor)], ''));
      for (const sh of s.boxShadow === 'none' ? [] : split(s.boxShadow)) {
        const colour = sh.match(/(?:rgba?|color)\([^)]*\)/)[0], n = sh.replace(colour, '').match(/-?[\d.]+(?=px)/g).map(Number);
        if (n[2] === 0 && [n[0], n[1], n[3]].some((v) => Math.abs(v) >= 1)) lines.push(lay(/inset/.test(sh) ? fill : g, [rgba(colour)], ''));
      }
      return lines.map((l) => ({ c: contrast(l, g) })).sort(better)[0];
    });
    return each.length ? twoSides(each) : null;
  }
  // a field without a line of its own may stand in a frame: the closest box that hugs it and holds no other field
  function frame(field) {
    const r = field.getBoundingClientRect(), out = [];
    for (let n = field.parentElement, i = 0; n && i < 3; n = n.parentElement, i++) {
      if (n.matches('dialog, .band') || n.querySelectorAll('input:not([type=hidden]), select, textarea').length > 1 || n.getBoundingClientRect().height > r.height + 32) break;
      out.push(n);
    }
    return out;
  }
  // what has to stand out by its shape, and any other button that draws a line all around itself (a button that is only words
  // or a symbol draws none, and a line on one side parts it from the next). A button that cannot be pressed now may be faint
  const CONTROLS = 'input:not([type=hidden]), select, textarea, .btn, .chip, .m-sort, .m-filterbtn, .m-step';
  const lined = (el) => { const s = css(el); return !el.matches(':disabled, [aria-disabled=true]') && ['Top', 'Right', 'Bottom', 'Left'].every((side) => hasLine(s[`border${side}Style`], s[`border${side}Width`]) && rgba(s[`border${side}Color`])[3] > 0); };
  function edges(scopes) {
    const bad = findings(), image = [];
    let count = 0, there = 0;
    for (const scope of scopes) for (const el of scope.querySelectorAll(CONTROLS + ', button')) {
      if (el.closest('dialog:not([open])') || !(el.matches(CONTROLS) || lined(el))) continue;
      there++;
      const box = drawn(el);
      if (!box) continue;
      const text = words(el.value && !/^(checkbox|radio|range)$/.test(el.type) ? el.value : el.getAttribute('aria-label') || el.innerText || el.placeholder || el.name || '');
      center(onPage(box));
      const boxes = [box, ...(el.matches('.m-sort') ? el.querySelectorAll('select') : []), ...(box === el && el.matches('input, select, textarea') ? frame(el) : [])];
      const found = boxes.map(edgeOf).filter(Boolean);
      if (!found.length) { bad.add(name(el), 'could not be reached on the screen', text); continue; }
      const best = found.sort(better)[0].c;
      if (best.min < 3 && best.max >= 3) { image.push({ text, where: name(el) + ' (its edge)', why: 'an image' }); continue; }
      count++;
      if (best.max < 3) bad.add(name(el), `no fill or border at 3:1 against what surrounds it (best ${say(best)})`, text);
    }
    if (there && !count && !image.length) bad.add(`${there} fields or buttons`, 'none of them can be seen');
    return { count, bad: bad.list(), image };
  }

  // up to 8 controls of every scope take focus, one of each kind first. The outline may sit on the control, on its drawn box
  // or on a box around it (a card around its link); it must appear with the focus and not be cut off by a box around it.
  // When there are several, the one that shows best counts
  function focus(scopes) {
    const bad = findings(), image = [];
    let count = 0;
    const line = (el) => { const s = css(el); return hasLine(s.outlineStyle, s.outlineWidth) && rgba(s.outlineColor)[3] > 0 && shown(onPage(el)) ? [s.outlineColor, s.outlineWidth, s.outlineOffset].join() : ''; };
    for (const scope of scopes) {
      const all = [...scope.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary')].filter((el) => !el.disabled && el.tabIndex >= 0 && !el.closest('dialog:not([open])') && drawn(el));
      const kind = (el) => [el.tagName, el.type, el.className, el.className ? '' : name(el)].join(), kinds = all.filter((el, i) => all.findIndex((o) => kind(o) === kind(el)) === i);
      for (const el of [...kinds, ...all.filter((x) => !kinds.includes(x))].slice(0, 8)) {
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        center(el);
        const boxes = [...new Set([drawn(el), el])];
        for (let n = el.parentElement; n && n !== scope.parentElement; n = n.parentElement) boxes.push(n);
        const before = boxes.map(line), text = words(el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.name || '');
        el.focus({ preventScroll: true });
        count++;
        if (document.activeElement !== el || !el.matches(':focus-visible')) { bad.add(name(el), 'does not take the keyboard focus', text); continue; }
        const rings = boxes.filter((b, i) => line(b) && line(b) !== before[i]);
        if (!rings.length) { bad.add(name(el), `no outline when it has the focus${el.type === 'range' ? ' (looked at the slider and its handle)' : ''}`, text); continue; }
        const seen = rings.map((ring) => {
          const s = css(ring), colour = rgba(s.outlineColor);
          const each = around(ring, parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth) / 2).map((g) => ({ g, colour, c: contrast(lay(g, [colour], ''), g) }));
          return each.length ? twoSides(each) : null;
        }).filter(Boolean);
        if (!seen.length) { bad.add(name(el), 'its focus ring is cut off by a box around it', text); continue; }
        const best = seen.sort(better)[0];
        if (best.c.min < 3 && best.c.max >= 3) image.push({ text, where: name(el) + ' (its focus ring)', why: best.g.why });
        else if (best.c.max < 3) bad.add(name(el), `focus ring ${say(best.c)}, needs 3:1 (${hex(best.colour)} on ${sayGround(best.g)})`, text);
      }
      if (document.activeElement) document.activeElement.blur();
    }
    return { count, bad: bad.list(), image };
  }

  // every white section: its own colour, and what is painted in its left margin at three heights
  function grounds() {
    const bad = [], all = [...document.querySelectorAll('main .band--paper')];
    for (const band of all) {
      const own = css(band).backgroundColor, seen = [0.2, 0.5, 0.8].map((k) => {
        const top = band.getBoundingClientRect().top + scrollY + band.offsetHeight * k;
        scrollTo({ top: top - innerHeight / 2, behavior: 'instant' });
        return groundAt(band.getBoundingClientRect().left + 4, top - scrollY);
      }).map((at) => at && seenAs(at, [0, 0, 0, 0]).g);
      const off = seen.find((g) => !g || sayGround(g) !== '#ffffff');
      if (own !== 'rgb(255, 255, 255)') bad.push(`${name(band)}: its ground is ${own}, want rgb(255, 255, 255)`);
      else if (off !== undefined) bad.push(`${name(band)}: white, but ${off && off.why ? off.why + ' lies over it' : 'something lies over it'} (${off ? sayGround(off) : 'not on the screen'})`);
    }
    return { count: all.length, bad };
  }

  // photo tiles and cards inside white sections: a black ground of their own, light text
  function tiles() {
    const bad = findings(), count = {};
    for (const el of document.querySelectorAll('.band--paper :is(.h-cat, .h-guide, .p-cat, .p-post)')) {
      const kind = ['h-cat', 'h-guide', 'p-cat', 'p-post'].find((c) => el.classList.contains(c));
      count[kind] = (count[kind] || 0) + 1;
      center(el);
      const r = el.getBoundingClientRect(), at = groundAt(r.left + r.width / 2, r.top + r.height / 2, el);
      if (!at) { bad.add('.' + kind, 'could not be reached on the screen'); continue; }
      const { g } = seenAs(at, [0, 0, 0, 0]);
      if (lum(g.hi) > 0.1) bad.add('.' + kind, `its ground ${sayGround(g)} has luminance ${lum(g.hi).toFixed(2)}, at most 0.1`);
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n = 0;
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        const p = t.parentElement;
        if (!t.data.trim() || !shown(p)) continue;
        const c = over(rgba(css(p).webkitTextFillColor), g.hi);
        n++;
        if (lum(c) < 0.5) bad.add(name(p), `text ${hex(c)} has luminance ${lum(c).toFixed(2)}, at least 0.5`, words(t.data));
      }
      if (!n) bad.add('.' + kind, 'no visible text was found in it');
    }
    return { count, bad: bad.list() };
  }
  // the colour tokens a stylesheet sets in the rules `pick` accepts, written one way (0.10 = 0.1, #FFF = #ffffff)
  function tokens(file, pick) {
    const sheet = [...document.styleSheets].find((s) => s.href && s.href.split('?')[0].endsWith('/' + file)), out = {};
    for (const rule of sheet ? sheet.cssRules : []) if (rule.selectorText && pick(rule.selectorText)) for (const p of rule.style) if (p.startsWith('--')) {
      out[p] = rule.style.getPropertyValue(p).trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*([,()])\s*/g, '$1').replace(/\d*\.\d+/g, (n) => String(parseFloat(n))).replace(/#([\da-f])([\da-f])([\da-f])(?![\da-f])/g, '#$1$1$2$2$3$3');
    }
    return out;
  }
  function tileTokens() {
    const set = tokens('paper.css', (s) => ['.h-cat', '.h-guide', '.p-cat', '.p-post'].every((c) => s.includes(c))), root = tokens('tokens.css', (s) => s === ':root');
    const both = Object.keys(set).filter((k) => k in root);
    return { count: both.length, bad: both.length ? both.filter((k) => set[k] !== root[k]).map((k) => `${k} is ${set[k]}, tokens.css has ${root[k]}`) : ['paper.css sets no token of tokens.css on the tiles'] };
  }

  // the part of a box that its ancestors let through
  function shownBox(el) {
    const r = el.getBoundingClientRect(), c = clipOf(el);
    const out = { left: Math.max(r.left, c.left), right: Math.min(r.right, c.right), top: Math.max(r.top, c.top), bottom: Math.min(r.bottom, c.bottom) };
    return out.right > out.left && out.bottom > out.top ? out : null;
  }
  const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
  // black sections followed by a white one: the pictures from above that are painted over the white one, how far they reach
  // (the farthest while the seam crosses the screen: scrolling moves some of them) and their strongest drop shadow
  async function seams() {
    const bands = [...document.querySelectorAll('main .band')], white = (b) => b.classList.contains('band--paper'), found = new Map();
    let count = 0;
    for (const [i, band] of bands.entries()) {
      if (!i || !white(band) || white(bands[i - 1])) continue;
      count++;
      const art = [...document.querySelectorAll('main img, main video, main .img-slot')].filter((a) => !band.contains(a) && a.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING && shown(a));
      for (const k of [0.9, 0.5, 0.1]) {
        scrollTo({ top: band.getBoundingClientRect().top + scrollY - innerHeight * k, behavior: 'instant' });
        await pause(90);
        const top = band.getBoundingClientRect().top;
        for (const a of art) {
          const box = shownBox(a);
          if (!box || box.bottom <= top) continue;
          const stack = document.elementsFromPoint((Math.max(box.left, 0) + Math.min(box.right, innerWidth)) / 2, Math.min((top + box.bottom) / 2, innerHeight - 1));
          const mine = stack.indexOf(a), its = stack.indexOf(band);
          if (mine === -1 || (its !== -1 && its < mine)) continue; // the white section lies over it
          let shade = 0;
          for (let n = a; n && n.tagName !== 'MAIN'; n = n.parentElement) for (const m of css(n).filter.matchAll(/drop-shadow\(((?:rgba?|color)\([^)]*\))/g)) shade = Math.max(shade, rgba(m[1])[3]);
          const key = name(a) + ' into ' + name(band), was = found.get(key) || { reach: 0, shade: 0 };
          found.set(key, { reach: Math.max(was.reach, box.bottom - top), shade: Math.max(was.shade, shade) });
        }
      }
    }
    return { count, art: [...found].map(([where, f]) => ({ where, reach: Math.round(f.reach * 10) / 10, shade: f.shade })) };
  }

  return {
    texts: (q) => texts([...document.querySelectorAll(q)]), edges: (q) => edges([...document.querySelectorAll(q)]), focus: (q) => focus([...document.querySelectorAll(q)]),
    grounds, tiles, tileTokens, seams, pause,
    lendHandle: (handle) => handles.set(handle.getRootNode().host, handle),
    // nothing moves (the site's own switch for it stops what a timer moves: the days of the deals), nothing waits for a
    // scroll, every <details> is open, and every layer can be found by a point
    still() {
      document.documentElement.setAttribute('data-a11y-motion', '');
      document.dispatchEvent(new CustomEvent('hg-motion'));
      const st = document.createElement('style');
      st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}*{pointer-events:auto!important}*::before,*::after{pointer-events:none!important}';
      document.head.append(st);
      document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in'));
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
    },
    // end to end once, so pictures that load late are there
    async walk() {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) { scrollTo({ top: y, behavior: 'instant' }); await pause(40); }
      await Promise.race([pause(3000), Promise.all([...document.querySelectorAll('main img')].filter((i) => i.getClientRects().length && !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; })))]);
      scrollTo({ top: 0, behavior: 'instant' });
    },
    // the part of an element on the screen, or null
    box(q) {
      const el = document.querySelector(q);
      if (!el || !shown(el)) return null;
      const r = el.getBoundingClientRect(), x = Math.ceil(Math.max(0, r.left)), y = Math.ceil(Math.max(0, r.top));
      const w = Math.floor(Math.min(innerWidth, r.right)) - x, h = Math.floor(Math.min(innerHeight, r.bottom)) - y;
      return w > 0 && h > 0 ? { x, y, w, h } : null;
    },
    // only the bare ground of a section is left to look at
    bare(q) { const st = document.createElement('style'); st.textContent = `${q}>*{visibility:hidden!important}`; document.head.append(st); },
    // is `under` painted below the middle of `q`?
    lies(q, under) { const r = document.querySelector(q).getBoundingClientRect(); return document.elementsFromPoint(r.left + r.width / 2, Math.min(innerHeight - 2, r.top + r.height / 2)).some((el) => el.matches(under)); },
    against: (q, colour) => ratio(rgba(css(document.querySelector(q)).color), colour),
  };
}

// ---------- pixels: the median colour of a rectangle of the screen ----------
// Chrome's screenshots are 8-bit RGB or RGBA, not interlaced, with all five line filters in use
function decodePng(buf) {
  const idat = [];
  let at = 8, w = 0, h = 0, n = 0;
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') {
      w = body.readUInt32BE(0); h = body.readUInt32BE(4); n = { 2: 3, 6: 4 }[body[9]];
      if (body[8] !== 8 || !n || body[12]) throw new Error('a screenshot this tool cannot read');
    }
    if (type === 'IDAT') idat.push(body);
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), line = w * n, px = Buffer.alloc(line * h);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (line + 1)], src = y * (line + 1) + 1, dst = y * line;
    for (let i = 0; i < line; i++) {
      const a = i < n ? 0 : px[dst + i - n], b = y ? px[dst + i - line] : 0, c = i < n || !y ? 0 : px[dst + i - line - n];
      let add = 0;
      if (filter === 1) add = a; else if (filter === 2) add = b; else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[dst + i] = raw[src + i] + add;
    }
  }
  return { w, h, n, px };
}
// `box` and `skip` are in CSS pixels of the viewport; the pixels inside `skip` are left out
async function median(pg, box, skip) {
  const [sx, sy] = await pg.eval('[scrollX, scrollY]');
  const shot = await pg.send('Page.captureScreenshot', { format: 'png', clip: { x: box.x + sx, y: box.y + sy, width: box.w, height: box.h, scale: 1 } });
  const { w, h, n, px } = decodePng(Buffer.from(shot.data, 'base64'));
  const counts = [0, 1, 2].map(() => new Uint32Array(256));
  let total = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (skip && x + box.x >= skip.x && x + box.x < skip.x + skip.w && y + box.y >= skip.y && y + box.y < skip.y + skip.h) continue;
    total++;
    for (let i = 0; i < 3; i++) counts[i][px[(y * w + x) * n + i]]++;
  }
  if (total < 100) throw new Error('too few pixels to read a median');
  return counts.map((c) => { let sum = 0, v = 0; while ((sum += c[v]) < total / 2) v++; return v; });
}
// one check on the median of an element; `limit` is { most } or { least }, `over` the section it must be lying on
async function tone(pg, label, q, limit, { over, skip } = {}) {
  const want = limit.most !== undefined ? `median at most ${limit.most}` : `median at least ${limit.least}`;
  const box = await pg.eval(`v4.box(${J(q)})`);
  if (!box) { check(`${label}: ${want}`, q + ' is not on the screen', want); return; }
  if (over && !(await pg.eval(`v4.lies(${J(q)}, ${J(over)})`))) { check(`${label}: ${want}`, `${q} does not lie over ${over}`, want); return; }
  const m = await median(pg, box, skip && await pg.eval(`v4.box(${J(skip)})`));
  check(`${label}: ${want}`, m.every((v) => (limit.most !== undefined ? v <= limit.most : v >= limit.least)) ? want : 'rgb ' + m.join(', '), want);
}

// ---------- contrast ----------
let controlled = false;
// white text and a white field edge, planted on a white ground inside a white section, must both be reported
async function control(pg) {
  if (controlled) return;
  await pg.eval(`document.querySelector('main .band--paper').insertAdjacentHTML('afterbegin', '<div id="v4-control" style="position:relative;padding:20px;background:#ffffff"><p style="color:#ffffff;font-size:16px">planted text</p><input style="border:1px solid #ffffff;background:#ffffff;color:#0a0a0a;outline:none" value="planted field"></div>')`);
  const { bad: text } = await pg.eval("v4.texts('main .band--paper')"), { bad: edge } = await pg.eval("v4.edges('main .band--paper')");
  await pg.eval("document.getElementById('v4-control').remove()");
  const missed = [...(text.some((b) => b.includes('"planted text"')) ? [] : ['the planted white text']), ...(edge.some((b) => b.includes('"planted field"')) ? [] : ['the planted white field edge'])];
  if (missed.length) throw new ControlError(`control failed: ${missed.join(' and ')} on a white ground was not reported, so no contrast result can be trusted`);
  controlled = true;
  check('contrast: control: a planted white text and a planted white field edge are both reported', true, true);
}
// a slider's handle lies in the browser's own tree, which page scripts cannot search: lend it to them
async function lendHandles(pg, q) {
  const count = await pg.eval(`document.querySelectorAll(${J(q + ' input[type=range]')}).length`);
  for (let i = 0; i < count; i++) {
    const { result } = await pg.send('Runtime.evaluate', { expression: `document.querySelectorAll(${J(q + ' input[type=range]')})[${i}]` });
    const { node } = await pg.send('DOM.describeNode', { objectId: result.objectId, depth: -1, pierce: true });
    const find = (n) => ((n.attributes || []).join('=').includes('id=thumb') ? n : [...(n.shadowRoots || []), ...(n.children || [])].map(find).find(Boolean));
    const thumb = find(node);
    if (!thumb) throw new Error('no handle found in a range input');
    const { object } = await pg.send('DOM.resolveNode', { backendNodeId: thumb.backendNodeId });
    await pg.send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: 'function () { v4.lendHandle(this); }' });
  }
}
// the text, edge and focus rules inside `q`. The places only a picture can decide go to `pictures`
async function readable(pg, label, q, pictures) {
  if (!(await pg.eval(`document.querySelectorAll(${J(q)}).length`))) { none(`${label}: is on the page`, [`nothing matches ${q}, so there was nothing to read`]); return; }
  await lendHandles(pg, q);
  // one press of Tab, so the browser shows focus the way it does for the keyboard
  for (const type of ['rawKeyDown', 'keyUp']) await pg.send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  const t = await pg.eval(`v4.texts(${J(q)})`), e = await pg.eval(`v4.edges(${J(q)})`), f = await pg.eval(`v4.focus(${J(q)})`);
  none(`${label}: ${t.count} texts at 4.5:1, or 3:1 when large`, t.bad);
  if (e.count || e.bad.length) none(`${label}: ${e.count} fields and buttons with an edge at 3:1`, e.bad); else note(`${label}: no fields or buttons here`);
  if (f.count || f.bad.length) none(`${label}: focus ring at 3:1 on ${f.count} controls`, f.bad); else note(`${label}: nothing here takes focus`);
  pictures.push(...[t, e, f].flatMap((r) => r.image).map((im) => ({ ...im, label })));
}
function listPictures(where, pictures) {
  if (!pictures.length) return;
  note(`over image: ${where}: ${pictures.length} not measured, for someone to look at (first ${Math.min(5, pictures.length)}):`);
  for (const p of pictures.slice(0, 5)) console.log(`       "${p.text}" ${p.where} over ${p.why || 'an image'}, ${p.label.replace(/^.* at (\d+).*$/, 'at $1')}`);
}
async function contrast(pg, p, w, pictures) {
  const label = `contrast: ${p} at ${w}`, want = expectedFor(p).replace(/B/g, '').length;
  const { count, bad } = await pg.eval('v4.grounds()');
  none(`${label}: ${want ? want + ' white sections paint rgb(255, 255, 255)' : 'no white section, as agreed'}`, count === want ? bad : [`the page has ${count} white sections, the agreed order has ${want}`]);
  if (!count) return;
  await control(pg);
  await readable(pg, label, 'main .band--paper', pictures);
}

// ---------- islands ----------
let tokensRead = false;
async function islands(pg, p, w) {
  if (!tokensRead) {
    tokensRead = true;
    const t = await pg.eval('v4.tileTokens()');
    none(`islands: paper.css sets ${t.count} tokens back on the tiles, equal to tokens.css`, t.bad);
  }
  const want = pathOf(p) === '/' ? ['h-cat', 'h-guide'] : p === '/about-us/' ? ['p-cat'] : /^\/blog\//.test(p) ? ['p-post'] : [];
  const { count, bad } = await pg.eval('v4.tiles()'), kinds = Object.keys(count);
  if (!want.length && !kinds.length) return;
  none(`islands: ${p} at ${w}: ${kinds.map((k) => `${count[k]} .${k}`).join(' and ') || 'tiles'} stay black with light text`, [...want.filter((k) => !count[k]).map((k) => `no .${k} in the white sections`), ...bad]);
}

// ---------- seams ----------
let seamControlled = false;
// a picture and a .img-slot with a heavy drop shadow, planted just before the first white section that follows a black one
// (the home page opens with a white one, which has no seam above it) so that each reaches 30px over the seam, must be found
// with their reach and shade. Else the finder may be looking at nothing and passing with 0
async function seamControl(pg) {
  if (seamControlled) return;
  // a box of no height right before the section holds both, side by side, hanging 30px below its top edge
  const plant = (tag, extra, left) => `<${tag} ${extra} style="position:absolute;z-index:50;left:${left}px;bottom:-30px;width:60px;height:60px;background:#808080;filter:drop-shadow(0 0 20px rgba(0,0,0,0.9))">${tag === 'img' ? '' : `</${tag}>`}`;
  const html = `<div id="v4-seam-box" style="position:relative;height:0">${plant('div', 'class="img-slot v4-seam-slot"', 20)}${plant('img', 'class="v4-seam-img" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt=""', 120)}</div>`;
  await pg.eval(`(() => { const white = (b) => b.classList.contains('band--paper'); [...document.querySelectorAll('main .band')].find((b, i, all) => i && white(b) && !white(all[i - 1])).insertAdjacentHTML('beforebegin', ${J(html)}); })()`);
  const { art } = await pg.eval('v4.seams()');
  await pg.eval("document.getElementById('v4-seam-box').remove()");
  const missed = ['v4-seam-slot', 'v4-seam-img'].filter((id) => !art.some((a) => a.where.includes('.' + id) && a.reach >= 20 && a.shade >= 0.8));
  if (missed.length) throw new ControlError(`control failed: the planted picture ${missed.join(' and ')} straddling a seam was not reported with its reach and shade, so no seam result can be trusted`);
  seamControlled = true;
  check('seams: control: a planted picture and a planted .img-slot with a heavy shadow over a seam are both reported with reach and shade', true, true);
}
async function seams(pg, p, w) {
  const want0 = (expectedFor(p).match(/BW/g) || []).length;
  if (want0) await seamControl(pg);
  const { count, art } = await pg.eval('v4.seams()'), want = (expectedFor(p).match(/BW/g) || []).length;
  // /rewards/: its art belongs inside the hero, so any reach counts; 0.5px is the slack for sub-pixel rounding of a box edge
  const bad = art.filter((a) => (p === '/rewards/' ? a.reach > 0.5 : a.reach > 4 && a.shade > 0.35))
    .map((a) => `${a.where}: reaches ${a.reach}px${p === '/rewards/' ? ', must stay inside the hero' : ` with a shadow of alpha ${a.shade}, at most 0.35`}`);
  none(`seams: ${p} at ${w}: ${want} from black to white, ${art.length} pictures across`, count === want ? bad : [`the page has ${count} seams from black to white, the agreed order has ${want}`]);
}

// one visit per page and width serves the three groups that read white sections
async function sections(groups) {
  for (const p of PAGES) {
    const pictures = [];
    for (const w of WIDTHS) await withPage(`${groups.join(', ')}: ${p} at ${w}`, p, w, SETTLED, async (pg) => {
      await pg.eval('v4.walk()');
      if (groups.includes('seams')) await seams(pg, p, w);
      if (groups.includes('islands')) await islands(pg, p, w);
      if (groups.includes('contrast')) await contrast(pg, p, w, pictures);
    });
    listPictures(p, pictures);
  }
}

// ---------- chrome ----------
const press = async (pg, q) => { await pg.eval(`document.querySelector(${J(q)}).click()`); await sleep(300); };
// home: header, first mega menu, phone menu and cookie bar over the bare white of the first white section
async function homeChrome(w) {
  const at = `chrome: / at ${w}: `, over = '.h-cats';
  await withPage(at + 'header and menu', '/', w, SETTLED, async (pg) => {
    await control(pg); // before bare() hides the white section's content, and before the phone menu's texts are counted
    await pg.eval("v4.bare('.h-cats'), scrollTo({ top: document.querySelector('.h-cats').getBoundingClientRect().top + scrollY + 2, behavior: 'instant' })");
    await sleep(200);
    await tone(pg, at + 'header over white', '.site-header', { most: 40 }, { over });
    if (w === 1440) { await press(pg, '.nav__trigger'); await tone(pg, at + 'first mega menu over white', '.nav__item.is-open .mega__panel', { most: 40 }, { over }); }
    if (w === 375) {
      await press(pg, '[data-nav-toggle]');
      await tone(pg, at + 'phone menu over white', 'html.nav-open .nav', { most: 40 }, { over });
      const t = await pg.eval("v4.texts('html.nav-open .nav')");
      none(`${at}phone menu: ${t.count} texts at 4.5:1, or 3:1 when large`, t.count ? t.bad : ['the phone menu has no texts to read, the scope matched nothing']);
    }
  });
  await withPage(at + 'cookie bar', '/', w, { [KEYS.age]: '1' }, async (pg) => {
    await pg.eval("v4.bare('.h-cats'), scrollTo({ top: document.querySelector('.h-cats').getBoundingClientRect().bottom + scrollY - innerHeight, behavior: 'instant' })");
    await sleep(200);
    await tone(pg, at + 'cookie bar over white', '.cookie-bar__card', { most: 40 }, { over });
  });
}
// a product page in a browser that has never been here: the 21+ gate over a white page
async function gateChrome(w) {
  const at = `chrome: ${PRODUCT_PAGE} at ${w}: 21+ gate, `;
  await withPage(at + 'first visit', PRODUCT_PAGE, w, {}, async (pg) => {
    await pg.eval("v4.bare('.band--paper')");
    await tone(pg, at + 'card', '.age-gate__card', { most: 40 }, { over: '.band--paper' });
    await tone(pg, at + 'around the card', '.age-gate', { most: 60 }, { skip: '.age-gate__card' });
  });
}
// the menu page: its side panels in the states a visitor meets them in, and the message after adding a product
async function shopChrome(w) {
  const at = `chrome: /shop/ at ${w}: `, pictures = [];
  await withPage(at + 'panels', '/shop/', w, SETTLED, async (pg) => {
    await control(pg);
    const panel = async (id, state, fill, ready) => {
      await press(pg, `[data-open="${id}"]`);
      if (fill) { await pg.eval(fill); await sleep(300); }
      const label = `${at}#${id}${state}`;
      if (!(await pg.eval(`!!v4.box('#${id}[open]') && !!(${ready || 'true'})`))) { check(label + ' opens', 'not open, or not filled', 'open'); return; }
      await tone(pg, label, `#${id}`, { least: 230 });
      await readable(pg, label, `#${id}`, pictures);
      await pg.eval(`document.getElementById('${id}').close()`);
    };
    await panel('m-cart', ', empty', '', "!document.querySelector('[data-cart-empty]').hidden");
    await panel('m-search', ', before typing');
    await panel('m-search', ', with results', "(() => { const q = document.getElementById('m-search-q'); q.value = 'blue'; q.dispatchEvent(new Event('input', { bubbles: true })); })()", "document.querySelector('[data-search-hits] > li')");
    await panel('m-filter', '');
    await panel('m-where', '');
    await pg.eval("document.querySelector('.m-main [data-row]').scrollIntoView({ block: 'center', behavior: 'instant' })");
    await press(pg, '.m-main [data-row] [data-add]');
    const toast = await pg.eval("v4.box('.toast.is-on')"), label = at + 'message after adding a product: text against the pixels around it', want = 'at least 4.5:1';
    if (!toast || !(await pg.eval("v4.lies('.toast', '.band--paper')"))) check(label, 'no message over the white rows', want);
    else { const m = await median(pg, toast), c = await pg.eval(`v4.against('.toast', ${J(m)})`); check(label, c >= 4.5 ? want : `${c.toFixed(2)}:1 on rgb ${m.join(', ')}`, want); }
    await panel('m-cart', ', one product', '', "document.querySelector('[data-cart-lines] .m-step')");
  });
  listPictures('/shop/ panels at ' + w, pictures);
}
// what V4's additions put around the sections, on /deals/, which has all of it: the bars, the Careers link and the three
// panels. The accessibility panel is white like the menu's; the rewards sign-up opens the way it does for a visitor, by itself
async function partsChrome(w) {
  const at = `chrome: /deals/ at ${w}: `, pictures = [];
  const bars = [['announcement', 'announcement bar', '.announce'], ['dealStrip', 'deal strip', '.deal-strip'], ['careers', 'Careers link', '.footer__career']].filter(([f]) => on(f));
  const panels = [['access', 'accessibility panel', 'm-access'], ...(on('deals') ? [['leadMagnets', 'reminder', 'm-remind']] : [])].filter(([f]) => on(f));
  if (bars.length + panels.length) await withPage(at + 'bars and panels', '/deals/', w, SETTLED, async (pg) => {
    await control(pg);
    for (const [, what, q] of bars) await readable(pg, at + what, q, pictures);
    for (const [, what, id] of panels) {
      await press(pg, `[data-open="${id}"]`);
      if (!(await pg.eval(`!!v4.box('#${id}[open]')`))) { check(`${at}${what} opens`, 'not open', 'open'); continue; }
      if (id === 'm-access') await tone(pg, at + what, '#' + id, { least: 230 });
      await readable(pg, at + what, '#' + id, pictures);
      await pg.eval(`document.getElementById('${id}').close()`);
    }
  });
  if (on('rewardsPopup')) await withPage(at + 'rewards sign-up', '/deals/', w, SETTLED, async (pg) => {
    for (let ms = 0; ms < FEATURES.rewardsPopup.afterSeconds * 1000 + 8000 && !(await pg.eval("!!v4.box('#m-join[open]')")); ms += 250) await sleep(250);
    if (!(await pg.eval("!!v4.box('#m-join[open]')"))) { check(at + 'the rewards sign-up opens by itself', 'not open', 'open'); return; }
    await sleep(300);
    await readable(pg, at + 'rewards sign-up', '#m-join', pictures);
  }, {});
  listPictures('/deals/ bars and panels at ' + w, pictures);
}
async function chrome() {
  const widths = [1440, 375].filter((w) => WIDTHS.includes(w));
  if (!widths.length) { note('chrome: skipped, its cases run at 1440 and 375 and --widths has neither'); return; }
  for (const [p, run] of [['/', homeChrome], [PRODUCT_PAGE, gateChrome], ['/shop/', shopChrome], ['/deals/', partsChrome]]) {
    if (!PAGES.includes(p)) note(`chrome: the cases of ${p} are skipped, --pages leaves it out`);
    else for (const w of widths) await run(w);
  }
  if (PAGES.includes('/') && !WIDTHS.includes(1440)) note('chrome: the mega menu case is skipped, it needs width 1440');
  if (PAGES.includes('/') && !WIDTHS.includes(375)) note('chrome: the phone menu case is skipped, it needs width 375');
}

// ---------- returning: version 2's answers are not version 4's ----------
async function returning() {
  if (!PAGES.includes('/')) { note('returning: skipped, it needs / and --pages leaves it out'); return; }
  const w = Math.max(...WIDTHS), cart = JSON.stringify({ crescendo: 1 });
  const state = () => `({ bar: !!v4.box('[data-cookie-bar]'), count: [...document.querySelectorAll('[data-cart-count]')].filter((e) => !e.hidden).map((e) => e.textContent), cookie: localStorage.getItem('${KEYS.cookie}') })`;
  await withPage('returning: from version 2', '/', w, { [KEYS.age]: '1', [V2_KEYS.cookie]: 'all', [V2_KEYS.cart]: cart }, async (pg) => {
    check("returning: with version 2's choice and cart in the browser, the cookie bar shows and the cart is empty", await pg.eval(state()), { bar: true, count: [], cookie: null });
    await press(pg, '[data-cookie-essential]');
    check(`returning: "Essential only" is kept under ${KEYS.cookie} and closes the bar`, await pg.eval(state()), { bar: false, count: [], cookie: 'essential' });
  });
  // the same two entries under version 4's names do work, so the check above did not pass on entries nobody can read
  await withPage('returning: same entries, own names', '/', w, { [KEYS.age]: '1', [KEYS.cookie]: 'all', [KEYS.cart]: cart }, async (pg) => {
    check("returning: the same entries under version 4's names close the bar and count one product", await pg.eval(state()), { bar: false, count: ['1'], cookie: 'all' });
  });
}

// ---------- run ----------
if (ONLY.some((g) => BROWSER.includes(g))) {
  try { await fetch(BASE + '/'); } catch { usage('nothing answers at ' + BASE); }
  const wrong = await notSame(BASE, DIR);
  if (wrong) usage(wrong);
}
let stopped = null;
try {
  for (const g of STATIC.filter((x) => ONLY.includes(x))) await { unit, tones, keys }[g]();
  const inSections = ['contrast', 'islands', 'seams'].filter((g) => ONLY.includes(g));
  if (inSections.length) await sections(inSections);
  if (ONLY.includes('chrome')) await chrome();
  if (ONLY.includes('returning')) await returning();
} catch (e) { stopped = e; } finally { if (browser) await browser.close(); }
if (stopped) {
  const control = stopped instanceof ControlError;
  console.error('v4-check: ' + (control ? stopped.message : 'FAIL: the run stopped outside a page visit: ' + (stopped.stack || stopped)));
  process.exit(control ? 2 : 1);
}
console.log(`v4-check: ${done} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
