#!/usr/bin/env node
// v2-revisions-check.mjs - acceptance checks for the V2 revisions of 9 Dec 2026: the Google Business Profile's name,
// address and phone; the home H1; two home bands taken out; rewards as a sign-up, with the first-customer and
// refer-a-friend offers on /deals/; a cookie bar on every page; the privacy policy.
//   node tools/v2-revisions-check.mjs [--dir dist] [--only nap,home,rewards,cookie,privacy,browser] [--base http://127.0.0.1:<port>]
//                                     [--features-off | --feature-off <name,name>]
// The static groups read the built files under --dir; browser drives headless Chrome (tools/cdp.mjs, Node 22+) against
// --base, a server of the same build. Expected values are the profile's facts and the agreed copy, written here, never
// read back from the templates' output. Where V4's switchable additions (src/content/features.json) changed a page on
// purpose, both states are written here and the switches say which one counts (tools/features-on.mjs; a build made with
// --feature-off is checked with the same --feature-off). One line per check; exit 1 when a check fails, 2 on bad usage or
// when --base serves another build than the one in --dir.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES, featuresOn } from './features-on.mjs';
import { notSame } from './same-build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const on = featuresOn(argv);
const arg = (n, d = '') => { const i = argv.indexOf('--' + n); return i === -1 ? d : String(argv[i + 1] || ''); };
const DIR = path.resolve(ROOT, arg('dir', 'dist'));
const BASE = arg('base').replace(/\/$/, '');
const GROUPS = ['nap', 'home', 'rewards', 'cookie', 'privacy', 'browser'];
const ONLY = arg('only') ? arg('only').split(',').map((g) => g.trim()) : GROUPS.filter((g) => g !== 'browser' || BASE);
const usage = (why) => { console.error(why + '\nusage: node tools/v2-revisions-check.mjs [--dir dist] [--only ' + GROUPS.join(',') + '] [--base http://127.0.0.1:<port>]'); process.exit(2); };
if (ONLY.some((g) => !GROUPS.includes(g))) usage('unknown group in --only: ' + ONLY.join(','));
if (ONLY.includes('browser') && !/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(BASE)) usage('the browser group needs --base http://127.0.0.1:<port>');
if (ONLY.some((g) => g !== 'browser') && !fs.existsSync(path.join(DIR, 'index.html'))) usage('no build in ' + DIR + ' (run node src/build.mjs first)');

if (ONLY.includes('browser')) { const wrong = await notSame(BASE, DIR); if (wrong) usage(wrong); }

const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/site.json'), 'utf8'));

// The Google Business Profile, read on 2026-12-09 from the link the owner gave (it lists no hours: "Opens Dec 18").
const GBP = {
  name: 'High Grade Weed Dispensary Brentwood',
  h1Lines: ['High Grade', 'Weed Dispensary', 'Brentwood'],
  address: '12071 Wilshire Blvd, Los Angeles, CA 90025',
  phone: '(310) 866-3641',
  tel: 'tel:+13108663641',
};
const HOURS = 'Pick-up 8 AM - 10 PM'; // the mockup's, unchanged: the profile has none yet

// ---------- reporting ----------
let done = 0, failed = 0;
// compared whole; a long list (pages) prints as its length and first five entries
const J = (v) => (Array.isArray(v) && v.length > 6 ? `${v.length} items, first ${JSON.stringify(v.slice(0, 5))}` : JSON.stringify(v));
function check(name, got, want) {
  done++;
  const good = JSON.stringify(got) === JSON.stringify(want);
  if (!good) failed++;
  console.log((good ? 'ok    ' : 'FAIL  ') + name + (good ? '' : `\n        got  ${J(got)}\n        want ${J(want)}`));
}
function broke(name, e) { done++; failed++; console.log('FAIL  ' + name + ': ' + String((e && e.message) || e).split('\n')[0]); }
async function group(name, fn) {
  if (!ONLY.includes(name)) return;
  console.log('-- ' + name);
  try { await fn(); } catch (e) { broke(name + ' (stopped)', e); }
}

// ---------- the built pages ----------
let PAGES = null;
function pages() {
  if (PAGES) return PAGES;
  PAGES = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, e.name);
      if (e.isDirectory()) walk(abs);
      else if (e.name.endsWith('.html')) PAGES.push({ rel: '/' + path.relative(DIR, abs).split(path.sep).join('/').replace(/(^|\/)index\.html$/, '$1'), html: fs.readFileSync(abs, 'utf8') });
    }
  })(DIR);
  PAGES.sort((a, b) => a.rel.localeCompare(b.rel));
  return PAGES;
}
const page = (rel) => { const p = pages().find((x) => x.rel === rel); if (!p) throw new Error('no built page ' + rel); return p.html; };
// the first element that starts with `open`, up to the first `close` after it
const between = (html, open, close) => { const i = html.indexOf(open); if (i === -1) return ''; const j = html.indexOf(close, i + open.length); return j === -1 ? '' : html.slice(i, j + close.length); };
const decode = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&middot;/g, '·').replace(/&amp;/g, '&');
const textOf = (html) => decode(String(html).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const metaDesc = (html) => decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
const footerOf = (html) => between(html, '<footer', '</footer>');
const mainOf = (html) => between(html, '<main id="main">', '</main>');
const pagesWhere = (pred) => pages().filter((p) => pred(p.html)).map((p) => p.rel);

// ---------- nap: the profile's name, address and phone ----------
await group('nap', async () => {
  check('site.json gbp.name', site.gbp && site.gbp.name, GBP.name);
  check('site.json gbp.h1Lines', site.gbp && site.gbp.h1Lines, GBP.h1Lines);
  check('site.json contact.address.line', site.contact.address.line, GBP.address);
  check('site.json contact.phone (display, tel)', site.contact.phone && [site.contact.phone.display, 'tel:' + site.contact.phone.tel], [GBP.phone, GBP.tel]);
  check('pages read', pages().length > 50, true);
  check('no page shows the mockup address', pagesWhere((h) => h.includes('Susan St')), []);
  check('no page carries the "to be confirmed" address note', pagesWhere((h) => h.includes('Address shown as in the brand mockup')), []);
  for (const [what, s] of [['name', GBP.name], ['address', GBP.address], ['tap-to-call link', `href="${GBP.tel}"`], ['phone as shown', GBP.phone]]) {
    check('every footer: ' + what, pagesWhere((h) => !footerOf(h).includes(s)), []);
  }
  const c = page('/contact/');
  check('/contact/ main: address, tap-to-call link, phone', [GBP.address, `href="${GBP.tel}"`, GBP.phone].map((s) => mainOf(c).includes(s)), [true, true, true]);
  check('/contact/ description', metaDesc(c), `Contact ${GBP.name}: ${GBP.address}, ${GBP.phone}. ${HOURS}.`);
});

// ---------- home: the H1 is the profile's name; the statement band and the Spotlight band are gone ----------
await group('home', async () => {
  const h = page('/');
  check('home: one <h1>', (h.match(/<h1[\s>]/g) || []).length, 1);
  const h1 = between(h, '<h1', '</h1>');
  check('home H1 text', textOf(h1), GBP.name);
  check('home H1 lines', [...h1.matchAll(/<span class="[^"]*">([^<]*)<\/span>/g)].map((m) => m[1]), GBP.h1Lines);
  check('home H1: only the third line is the accent line', [...h1.matchAll(/<span class="([^"]*)">/g)].map((m) => /(^|\s)accent(\s|$)/.test(m[1])), [false, false, true]);
  check('hero kicker is the tagline', textOf(between(h, '<p class="kicker h-hero__kicker"', '</p>')), 'Premium Cannabis · Order Ahead · Pick Up In Store');
  // V4: the week's deals lead the page; the hero's small offer rotator and the three deal cards make way for them, and the
  // rewards sign-up moves up above the guides
  check('home section order', [...mainOf(h).matchAll(/<section class="([\w-]+)/g)].map((m) => m[1]), on('deals')
    ? ['h-week', 'h-hero', 'h-hours', 'h-cats', 'h-brands', 'h-flowers', 'h-insider', 'h-guides']
    : ['h-hero', 'h-hours', 'h-cats', 'h-brands', 'h-flowers', 'h-deals', 'h-guides', 'h-insider']);
  if (on('deals')) check('home has no offer rotator in the hero and no deal cards lower down', ['h-promos', 'data-rotator', 'h-deal"', 'h-deals'].filter((s) => mainOf(h).includes(s)), []);
  check('home has no statement band, Spotlight band or leaf seam', ['h-statement', 'h-spots', 'h-seam--leaf', 'Spotlight'].filter((s) => h.includes(s)), []);
  const cssDir = path.join(DIR, 'assets/css');
  const css = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(cssDir, f), 'utf8')).join('\n');
  check('built CSS has no statement or Spotlight rules', ['.h-statement', '.h-spot'].filter((s) => css.includes(s)), []);
});

// ---------- rewards: rewards is the sign-up (home + /rewards/); the first-customer and refer-a-friend offers live on
// /deals/ and every link to them goes there ----------
const SIGNUP = {
  kicker: 'Rewards',
  title: 'Join High Grade Rewards',
  body: "Don't miss out on rewards, special offers and limited editions. Sign up to become a member.",
  fields: ['Name', 'Email', 'ZIP code'],
  button: 'Sign-up',
};
// the element that opens with id="<id>", up to its matching close tag
function byId(html, id) {
  const m = new RegExp(`<([a-z][a-z0-9]*)\\b[^>]*\\sid="${id}"[^>]*>`, 'i').exec(html);
  if (!m) return '';
  const re = new RegExp(`<(/?)${m[1]}\\b[^>]*>`, 'gi');
  re.lastIndex = m.index + m[0].length;
  for (let depth = 1, t; (t = re.exec(html));) { depth += t[1] ? -1 : 1; if (!depth) return html.slice(m.index, t.index + t[0].length); }
  return '';
}
const fieldsOf = (html) => [...html.matchAll(/<(?:span|label)\b[^>]*\bclass="[^"]*\bdemo-form__label\b[^"]*"[^>]*>([^<]*)</g)].map((m) => decode(m[1]));
const buttonOf = (html) => textOf(between(html, '<button class="btn btn--sun demo-form__btn"', '</button>'));
const hrefsOf = (html) => [...html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map((m) => decode(m[1]));

await group('rewards', async () => {
  const h = page('/');
  check('home: no Rewards pair and none of its forms', ['h-rewards', 'h-referral-form', 'h-first-customer-form'].filter((s) => h.includes(s)), []);
  const ins = between(h, '<section class="h-insider', '</section>');
  check('home sign-up: kicker, H2, body', [textOf(between(ins, '<p class="kicker"', '</p>')), textOf(between(ins, '<h2', '</h2>')), textOf(between(ins, '<p class="lede', '</p>'))], [SIGNUP.kicker, SIGNUP.title, SIGNUP.body]);
  check('home sign-up: fields and button', [fieldsOf(ins), buttonOf(ins)], [SIGNUP.fields, SIGNUP.button]);

  const r = page('/rewards/');
  const rm = mainOf(r);
  check('/rewards/ H1', textOf(between(rm, '<h1', '</h1>')), 'Rewards');
  check('/rewards/ H2', textOf(between(rm, '<h2', '</h2>')), SIGNUP.title);
  const join = byId(rm, 'join');
  check('/rewards/ #join is the sign-up demo form (fields, button)', [/^<form\b/.test(join) && join.includes('data-demo-form'), fieldsOf(join), buttonOf(join)], [true, SIGNUP.fields, SIGNUP.button]);
  check('/rewards/ main shows no offer', ['first-customer', 'Refer a friend', 'Get 25% off', 's-insider'].filter((s) => rm.includes(s)), []);
  // V4 says how the program works between the sign-up and "Deals & the menu"
  check('/rewards/ sections', [...rm.matchAll(/<section class="([^"]*)"/g)].map((m) => m[1].split(' ')).filter((t) => t.includes('band')).map((t) => t.find((x) => /^s-/.test(x))), on('rewards') ? ['s-rhero', 's-earn', 's-redeem', 's-more'] : ['s-rhero', 's-more']);
  if (on('account')) {
    const form = byId(mainOf(page('/my-account/')), 'join-form');
    check('/my-account/ #join-form is the sign-up demo form (fields, button)', [/^<form\b/.test(form) && form.includes('data-demo-form'), fieldsOf(form), buttonOf(form)], [true, SIGNUP.fields, SIGNUP.button]);
  }
  check('/rewards/ description', metaDesc(r), 'High Grade rewards: join with your name, email and ZIP code for rewards, special offers and limited editions.');

  const dm = mainOf(page('/deals/'));
  const fcCard = byId(dm, 'first-customer'), refCard = byId(dm, 'refer-a-friend');
  check('/deals/ #first-customer holds its demo form (Name, Email)', [fcCard.includes('data-demo-form'), fieldsOf(fcCard)], [true, ['Name', 'Email']]);
  check('/deals/ #refer-a-friend holds its demo form (Name, Email, ZIP code)', [refCard.includes('data-demo-form'), fieldsOf(refCard)], [true, ['Name', 'Email', 'ZIP code']]);
  const cards = hrefsOf(between(dm, '<ul class="m-deals"', '</ul>'));
  check('/deals/ offer cards link to both offers', ['/deals/#first-customer', '/deals/#refer-a-friend'].map((u) => cards.includes(u)), [true, true]);

  check('no page links to /rewards/#first-customer', pagesWhere((x) => x.includes('/rewards/#first-customer')), []);
  const bad = [];
  for (const p of pages()) {
    for (const m of p.html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
      const t = textOf(m[2]);
      if (!/^Refer a friend/i.test(t)) continue;
      const u = decode((m[1].match(/\shref="([^"]*)"/) || [])[1] || '');
      if (u !== '/deals/#refer-a-friend') bad.push(`${p.rel} -> ${u} "${t.slice(0, 32)}"`);
    }
  }
  check('every "Refer a friend" link goes to /deals/#refer-a-friend', bad, []);
});

// ---------- cookie: a cookie bar on every page (it ships hidden; site.js shows it), Cookie settings in the footer ----------
const COOKIE = {
  key: 'highgrade-blaze-v4-cookie-consent',
  open: '<section class="cookie-bar" data-cookie-bar data-cookie-key="highgrade-blaze-v4-cookie-consent" aria-labelledby="cookie-bar-h" hidden>',
  text: 'Cookies This site keeps a few essential items in your browser, like your age check and your cart. With your consent, we may also use analytics cookies to improve the site. Privacy Policy Accept Essential only',
  policy: '/privacy-policy/#cookies',
};
const barOf = (html) => between(html, '<section class="cookie-bar"', '</section>');
const legalOf = (html) => between(footerOf(html), '<ul class="footer__legal-links">', '</ul>');

await group('cookie', async () => {
  check('site.json cookieKey', site.cookieKey, COOKIE.key);
  check('every page: exactly one cookie bar', pagesWhere((h) => (h.match(/\sdata-cookie-bar[\s>]/g) || []).length !== 1), []);
  check('every page: the bar opens hidden, with its key and label', pagesWhere((h) => !barOf(h).startsWith(COOKIE.open)), []);
  check('every page: the bar comes right after the skip link, before <div class="site">', pagesWhere((h) => { const s = h.indexOf('<a class="skip"'), c = h.indexOf(COOKIE.open), d = h.indexOf('<div class="site">'); return !(s !== -1 && s < c && c < d); }), []);
  const bar = barOf(page('/'));
  check('every page: the same bar as the home page', pagesWhere((h) => barOf(h) !== bar), []);
  check('bar text: heading, line, policy link, buttons', textOf(bar), COOKIE.text);
  check('bar heading is <h2 id="cookie-bar-h">Cookies</h2>', /<h2\b[^>]*\sid="cookie-bar-h"[^>]*>Cookies<\/h2>/.test(bar), true);
  check('bar links: only the policy, as "Privacy Policy"', [...bar.matchAll(/<a\b[^>]*\shref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [decode(m[1]), textOf(m[2])]), [[COOKIE.policy, 'Privacy Policy']]);
  check('bar buttons: type="button", Accept then Essential only', [...bar.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].map((m) => [/\stype="button"/.test(m[1]), /\sdata-cookie-accept\b/.test(m[1]) ? 'accept' : /\sdata-cookie-essential\b/.test(m[1]) ? 'essential' : '?', textOf(m[2])]), [[true, 'accept', 'Accept'], [true, 'essential', 'Essential only']]);
  // without JS "Cookie settings" is a plain link to the policy's cookies section; site.js makes it open the bar
  check('every footer: the legal links end Privacy Policy, Cookie settings', pagesWhere((h) => JSON.stringify([...legalOf(h).matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)].map((m) => textOf(m[1])).slice(-2)) !== JSON.stringify(['Privacy Policy', 'Cookie settings'])), []);
  check('every footer: Cookie settings is a data-cookie-open link to the policy', pagesWhere((h) => !/<a\b(?=[^>]*\shref="\/privacy-policy\/#cookies")(?=[^>]*\sdata-cookie-open\b)[^>]*>Cookie settings<\/a>/.test(legalOf(h))), []);
});

// ---------- privacy: the policy at /privacy-policy/ (Terms and Disclaimer keep their placeholders) ----------
// V4's additions (src/content/features.json) ask for phone numbers and keep more in the browser. What the policy must say
// for each is written here, and counts while its switch is on
const TEXTS = ['rewardsPopup', 'leadMagnets', 'account'].some(on); // a form takes "Phone number or email"
const POLICY_CHANGED = TEXTS || ['access', 'announcement', 'ageWeek'].some(on) || (on('deals') && FEATURES.deals.switcher);
const PRIVACY_H2 = ['Information we collect', ...(TEXTS ? ['Phone numbers and text messages'] : []), 'Cookies and browser storage', 'How we use information', 'How we share information',
  'Your choices', 'Your California privacy rights', 'Do Not Track signals', 'Adults 21 and older', 'How long we keep information',
  'Security', 'Links to other websites', 'Changes to this policy', 'Contact us'];
await group('privacy', async () => {
  const pp = page('/privacy-policy/');
  const pm = mainOf(pp);
  check('privacy: H1', textOf(between(pm, '<h1', '</h1>')), 'Privacy Policy');
  check('privacy: no placeholder line (page and meta)', pp.includes('will be published here before launch'), false);
  // the date says when the text last changed: December 9 was version 2's policy, December 16 the one with V4's additions in
  // it. It may be later than that (a switch turned off changes the text again), never earlier, and not ahead of today
  const changed = POLICY_CHANGED ? 'December 16, 2026' : 'December 9, 2026', day = (textOf(pm).match(/Effective ([A-Z][a-z]+ \d+, \d{4})/) || [])[1];
  const ahead = Date.parse(day) > Date.now() + 2 * 864e5; // two days: the store is in Los Angeles, whoever runs this may not be
  check(`privacy: effective date (${day}), from ${changed} on and not ahead of today`, [Date.parse(day) >= Date.parse(changed), ahead], [true, false]);
  check('privacy: the H2s, in order', [...pm.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => textOf(m[1])), PRIVACY_H2);
  check('privacy: the cookies H2 carries id="cookies"', /<h2\b[^>]*\sid="cookies"[^>]*>\s*Cookies and browser storage\s*<\/h2>/.test(pm), true);
  check('privacy: business name, address, tap-to-call link, phone', [GBP.name, GBP.address, `href="${GBP.tel}"`, GBP.phone].map((s) => pm.includes(s)), [true, true, true, true]);
  check('privacy: says "We do not sell"', textOf(pm).includes('We do not sell'), true);
  check('privacy: links to the terms and the disclaimer', ['/terms-and-conditions/', '/disclaimer/'].map((u) => hrefsOf(pm).includes(u)), [true, true]);
  // the three things the site keeps in the browser, by the names the scripts use (read from the built script, not the page)
  const cartKey = (fs.readFileSync(path.join(DIR, 'assets/js/menu.js'), 'utf8').match(/var CART = '([^']+)'/) || [])[1];
  check('privacy: names the browser storage the scripts use (age answer, cart, cookie choice)', [site.ageGateKey, cartKey, site.cookieKey].map((k) => !!k && pm.includes(k)), [true, true, true]);
  check('privacy: Cookie settings inside the policy opens the bar', /<a\b(?=[^>]*\sdata-cookie-open\b)[^>]*>Cookie settings<\/a>/.test(pm), true);
  // "share" in a "do not sell or share" sentence is the CCPA's word (sharing for cross-context behavioral advertising):
  // said bare, it contradicts "We share it only: with service providers" on the same page
  const sellShare = textOf(pm).split(/(?<=[.;!?])\s+/).filter((t) => /\b(sell|sale)\b/i.test(t) && /\bshar(e|es|ed|ing)\b/i.test(t) && !/advertising/i.test(t));
  check('privacy: every "sell or share" sentence names the advertising sense of share', sellShare, []);
  // every kind of field any built form asks for is named under "Information we collect" (a new kind fails until it is)
  const EITHER = 'Phone number or email';
  const SAYS = { Name: 'name', Email: 'email address', 'ZIP code': 'ZIP code', Phone: 'phone number', [EITHER]: 'phone number or email address', 'Position of interest': 'position', Message: 'message' };
  const labels = [...new Set(pages().flatMap((p) => fieldsOf(p.html)))].sort();
  const part = (title) => { const at = pm.indexOf(`>${title}</h2>`); return at === -1 ? '' : pm.slice(at, pm.indexOf('<h2', at)); };
  const collect = textOf(part('Information we collect'));
  check('privacy: every kind of form field on the site is named under "Information we collect"', [labels.length > 4, labels.filter((l) => !SAYS[l] || !collect.includes(SAYS[l]))], [true, []]);
  // every form of the site by its id: what it asks for, and how the policy's line about it starts. A form that is not here,
  // a field its line does not name and a line about a form that is gone all fail
  const SIGN = SIGNUP.fields, REWARDS = on('account') ? 'Rewards sign-up (the home page, the Rewards page and the My account page):' : 'Rewards sign-up (the home page and the Rewards page):';
  const FORMS = {
    'h-join-form': [SIGN, REWARDS], join: [SIGN, REWARDS], 'insider-form': [SIGN, 'Deals and updates sign-up (the Events page):'],
    's-first-form': [['Name', 'Email'], 'First-customer offer (the Deals page):'], 's-ref-form': [SIGN, 'Refer a friend (the Deals page):'],
    'contact-form': [['Name', 'Email', 'Message'], 'Contact form:'], 'application-form': [['Name', 'Email', 'Phone', 'Position of interest', 'Message'], 'Job application (the Careers page):'],
    ...(on('account') ? { 'join-form': [SIGN, REWARDS], 'sign-in': [[EITHER], 'Sign-in (the My account page):'] } : {}),
    ...(on('rewardsPopup') ? { 'm-join-form': [['Name', EITHER], 'Rewards sign-up that opens once per visit:'] } : {}),
    ...(on('leadMagnets') ? { 'm-lead-form': [[EITHER], 'First-customer offer in the menu (the Shop page):'] } : {}),
    ...(on('leadMagnets') && on('deals') ? { 'm-remind-form': [[EITHER], 'Deal reminder (the home page and the Deals page):'] } : {}),
  };
  // what the line at a phone field has to say. Signing in asks for a code and nothing else, so it has no word on marketing
  const agrees = (id, words) => [/\bagree to get\b/, /\bMessage and data rates may apply\b/, /\bSTOP\b/, ...(id === 'sign-in' ? [] : [/\bmarketing messages\b/])].every((re) => re.test(words));
  const built = {}, unread = [], real = [], silent = new Set();
  // every form there is, but for the two that ask nothing about a person: the search of the menu, and its filter
  for (const p of pages()) for (const [, attrs, inner] of p.html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/g)) {
    if (/\sdata-(?:search|filter)-form\b/.test(attrs)) continue;
    const id = (attrs.match(/\sid="([^"]*)"/) || [])[1] || 'no id on ' + p.rel, fields = fieldsOf(inner);
    built[id] = fields;
    if (!/\sdata-demo-form\b/.test(attrs)) real.push(`${id} on ${p.rel}`);
    if ([...inner.matchAll(/<(?:input|textarea|select)\b[^>]*>/g)].filter((m) => !/type="(?:hidden|submit)"/.test(m[0])).length !== fields.length) unread.push(`${id} on ${p.rel}`);
    if (fields.some((f) => /phone/i.test(f)) && !agrees(id, textOf(inner))) silent.add(id);
  }
  const byName = (o) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));
  check('privacy: the forms of the site and what each of them asks for', byName(built), byName(FORMS).map(([id, [fields]]) => [id, fields]));
  check('privacy: each of them is a demo form, which sends nothing', real, []);
  check('privacy: every field of every form has a label this check can read', unread, []);
  // the job application takes a number to talk about the job: it signs nobody up
  check('privacy: every other form that takes a phone number says what people agree to get, the rates and STOP', [...silent].sort(), ['application-form']);
  const lines = [...part('Information we collect').matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => textOf(m[1]));
  check('privacy: the policy has a line for each kind of form, naming what it asks for', byName(FORMS).filter(([, [fields, start]]) => { const l = lines.filter((x) => x.startsWith(start)); return l.length !== 1 || fields.some((f) => !l[0].includes(SAYS[f])); }).map(([id]) => id), []);
  check('privacy: and no line for a form that is not there', lines.filter((l) => !Object.values(FORMS).some(([, start]) => l.startsWith(start))), []);
  if (TEXTS) {
    const marketing = on('rewardsPopup') || on('leadMagnets');
    check('privacy: the part on texts names the consent, the rates, STOP, and that numbers are not passed on', [...(marketing ? ['only to people who agreed to get them'] : []), 'Message and data rates may apply', 'Reply STOP', 'We do not sell phone numbers', 'to anyone else for their own marketing'].filter((s) => !textOf(part('Phone numbers and text messages')).includes(s)), []);
  }
  check('terms: still the placeholder', textOf(mainOf(page('/terms-and-conditions/'))).includes('will be published here before launch'), true);
});

// ---------- browser: rendered checks in headless Chrome (tools/cdp.mjs, network guard on) against --base ----------
const POPUP_SEEN = "sessionStorage.setItem('highgrade-blaze-v4-rewards-popup','seen');"; // V4's rewards sign-up opens once per visit: not during a check
const AGE_OK = `try{localStorage.setItem('highgrade-age-ok','1');${POPUP_SEEN}}catch(e){}`; // past the 21+ gate, as the other browser tools
const CONSENT_ALL = "try{localStorage.setItem('highgrade-blaze-v4-cookie-consent','all')}catch(e){}"; // cookie choice made (no bar)
const TAGLINE = ['Premium Cannabis', 'Order Ahead', 'Pick Up In Store'];
// runs in the page: how many lines each tagline phrase of the hero kicker takes, and how many of the kicker's line
// boxes cross the round pause-motion button (site.js adds it to the hero band, top right)
function heroKickerProbe(phrases) {
  const st = document.createElement('style');
  st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
  document.head.appendChild(st);
  document.querySelectorAll('[data-reveal]').forEach((e) => e.classList.add('is-in'));
  const k = document.querySelector('.h-hero__kicker');
  const btn = document.querySelector('.h-hero .motion-toggle');
  if (!k || !btn) return { found: [!!k, !!btn] };
  const nodes = []; let text = '';
  const w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { nodes.push([n, text.length]); text += n.data; }
  const at = (i) => { for (let j = nodes.length - 1; j >= 0; j--) if (nodes[j][1] <= i) return [nodes[j][0], i - nodes[j][1]]; return null; };
  const lines = (r) => new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size;
  const phraseLines = phrases.map((ph) => {
    const i = text.indexOf(ph); if (i === -1) return 0;
    const r = document.createRange(); const s = at(i), e = at(i + ph.length - 1);
    r.setStart(s[0], s[1]); r.setEnd(e[0], e[1] + 1); return lines(r);
  });
  const b = btn.getBoundingClientRect();
  const all = document.createRange(); all.selectNodeContents(k);
  const hits = [...all.getClientRects()].filter((x) => x.width > 0 && x.right > b.left && x.left < b.right && x.bottom > b.top && x.top < b.bottom).length;
  return { found: [true, true], phraseLines, hits };
}
// runs in the page: how many of the /rewards/ hero lede's line boxes come within `pad` px of the leaf cut (absolutely
// placed at 44% of the hero, drawn above the text; its box is a black square). The lede is new in these revisions.
function rewardsLeafProbe(pad) {
  const st = document.createElement('style');
  st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
  document.head.appendChild(st);
  document.querySelectorAll('[data-reveal]').forEach((e) => e.classList.add('is-in'));
  const lede = document.querySelector('.s-rhero__lede');
  const leaf = document.querySelector('.s-rhero__leaf');
  if (!lede || !leaf) return { found: [!!lede, !!leaf] };
  const l = leaf.getBoundingClientRect();
  const all = document.createRange(); all.selectNodeContents(lede);
  const lines = [...all.getClientRects()].filter((x) => x.width > 0);
  const hits = lines.filter((x) => x.right > l.left - pad && x.left < l.right + pad && x.bottom > l.top - pad && x.top < l.bottom + pad).length;
  return { found: [true, true], hits, lines: lines.length, ledeRight: Math.round(Math.max(...lines.map((x) => x.right))), leaf: [Math.round(l.left), Math.round(l.top)], ledeBottom: Math.round(Math.max(...lines.map((x) => x.bottom))) };
}

// the hero H1 on screen: rows per line (text line boxes), whether every line ends inside the H1's box, and the middle
// line's size against the first's
const H1_ROWS = `(async () => {
  await document.fonts.ready;
  const h = document.getElementById('h-hero-h1'); if (!h) return null;
  const range = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r; };
  const rows = (el) => new Set([...range(el).getClientRects()].filter((x) => x.width > 1 && x.height > 1).map((x) => Math.round(x.top))).size;
  const ls = ['.h-hero__l1', '.h-hero__l2', '.h-hero__l3'].map((q) => h.querySelector(q));
  if (ls.some((x) => !x)) return null;
  const size = (el) => parseFloat(getComputedStyle(el).fontSize);
  return { rows: ls.map(rows), fits: Math.max(...ls.map((x) => range(x).getBoundingClientRect().right)) <= h.getBoundingClientRect().right + 0.5, ratio: Math.round((size(ls[1]) / size(ls[0])) * 1000) / 1000 };
})()`;
// after a Tab: how much of the focused element's on-screen box the cookie bar's card covers (0-100; 100 = entirely
// behind it, off-screen counts as behind); null when focus is on the body or inside the bar, or the bar is down
const BEHIND_BAR = `(() => {
  const a = document.activeElement, bar = document.querySelector('[data-cookie-bar]');
  if (!a || a === document.body || !bar || bar.hidden || bar.contains(a)) return null;
  const c = bar.querySelector('.cookie-bar__card').getBoundingClientRect(), r = a.getBoundingClientRect();
  const clip = (x, y) => ({ l: Math.max(x.l, y.l), t: Math.max(x.t, y.t), r: Math.min(x.r, y.r), b: Math.min(x.b, y.b) });
  const area = (x) => Math.max(0, x.r - x.l) * Math.max(0, x.b - x.t);
  const on = clip({ l: r.left, t: r.top, r: r.right, b: r.bottom }, { l: 0, t: 0, r: innerWidth, b: innerHeight });
  const name = (a.getAttribute('aria-label') || a.textContent || a.name || a.tagName).trim().replace(/\\s+/g, ' ').slice(0, 28);
  if (area(on) === 0) return { pct: 100, name };
  return { pct: Math.round((100 * area(clip(on, { l: c.left, t: c.top, r: c.right, b: c.bottom }))) / area(on)), name };
})()`;
await group('browser', async () => {
  const { launch } = await import('./cdp.mjs');
  const b = await launch({ port: 0 });
  try {
    for (const width of [360, 390, 414, 768, 1440]) {
      const p = await b.newPage({ width, height: 900 });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: AGE_OK });
      await p.goto(BASE + '/', { settle: 1200 });
      const r = await p.eval(`(${heroKickerProbe})(${JSON.stringify(TAGLINE)})`);
      check(`hero at ${width}: kicker and pause-motion button found`, r.found, [true, true]);
      if (r.phraseLines) {
        check(`hero at ${width}: each tagline phrase on one line`, r.phraseLines, [1, 1, 1]);
        check(`hero at ${width}: kicker clear of the pause-motion button`, r.hits, 0);
      }
      await b.send('Target.closeTarget', { targetId: p.targetId });
    }
    // CLIENT 2026-12-09, the approved option: "The big lines become HIGH GRADE / WEED DISPENSARY / BRENTWOOD": three rows
    // on screen at every width, each inside the H1's column; the middle line may be set smaller (0.6-0.8 of the first)
    for (const width of [320, 360, 390, 414, 768, 900, 1024, 1280, 1440, 1920]) {
      const p = await b.newPage({ width, height: 900, mobile: width < 768 });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: AGE_OK + CONSENT_ALL });
      await p.goto(BASE + '/', { settle: 1200 });
      const r = await p.eval(H1_ROWS);
      check(`hero H1 at ${width}: three rows, each inside the column, middle line 0.6-0.8 of the first`, r && [r.rows, r.fits, r.ratio >= 0.6 && r.ratio <= 0.8], [[1, 1, 1], true, true]);
      if (r && !(r.fits && r.ratio >= 0.6 && r.ratio <= 0.8 && r.rows.join() === '1,1,1')) console.log('        ' + JSON.stringify(r));
      await b.send('Target.closeTarget', { targetId: p.targetId });
    }
    // offer anchors land: a link to /deals/#<offer> shows the card's top clear of the sticky header (base.css keeps the
    // header's height + 16px free above a target; at least 8px of it must survive, so a flush landing fails), on screen
    for (const width of [1440, 390]) {
      for (const id of ['first-customer', 'refer-a-friend']) {
        const p = await b.newPage({ width, height: 900 });
        await p.send('Page.addScriptToEvaluateOnNewDocument', { source: AGE_OK + CONSENT_ALL });
        await p.goto(`${BASE}/deals/#${id}`, { settle: 1500 });
        const r = await p.eval(`(() => { const t = document.getElementById(${JSON.stringify(id)}), h = document.querySelector('.site-header'); if (!t || !h) return null; return { top: Math.round(t.getBoundingClientRect().top), headerBottom: Math.round(h.getBoundingClientRect().bottom), vh: innerHeight }; })()`);
        check(`/deals/#${id} at ${width}: lands clear of the header, on screen`, r && [r.top - r.headerBottom >= 8, r.top < r.vh], [true, true]);
        if (r && !(r.top - r.headerBottom >= 8 && r.top < r.vh)) console.log('        ' + JSON.stringify(r));
        await b.send('Target.closeTarget', { targetId: p.targetId });
      }
    }
    // the cookie bar's "Privacy Policy" link lands on the policy's cookies section clear of the sticky header, on screen
    for (const width of [1440, 390]) {
      const p = await b.newPage({ width, height: 900 });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: AGE_OK + CONSENT_ALL });
      await p.goto(`${BASE}/privacy-policy/#cookies`, { settle: 2000 });
      const r = await p.eval(`(() => { const t = document.getElementById('cookies'), h = document.querySelector('.site-header'); if (!t || !h) return null; return { top: Math.round(t.getBoundingClientRect().top), headerBottom: Math.round(h.getBoundingClientRect().bottom), vh: innerHeight }; })()`);
      check(`/privacy-policy/#cookies at ${width}: lands clear of the header, on screen`, r && [r.top - r.headerBottom >= 8, r.top < r.vh], [true, true]);
      if (r && !(r.top - r.headerBottom >= 8 && r.top < r.vh)) console.log('        ' + JSON.stringify(r));
      await b.send('Target.closeTarget', { targetId: p.targetId });
    }
    // the /rewards/ hero lede keeps clear (12px) of the leaf cut at every width, phone to wide desktop
    for (const width of [390, 768, 1024, 1280, 1440, 1920]) {
      const p = await b.newPage({ width, height: 900 });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: AGE_OK + CONSENT_ALL });
      await p.goto(BASE + '/rewards/', { settle: 1200 });
      const r = await p.eval(`(${rewardsLeafProbe})(12)`);
      check(`/rewards/ at ${width}: hero lede and leaf found`, r.found, [true, true]);
      if (r.hits !== undefined) {
        check(`/rewards/ at ${width}: hero lede clear of the leaf`, r.hits, 0);
        if (r.hits) console.log('        ' + JSON.stringify(r));
      }
      await b.send('Target.closeTarget', { targetId: p.targetId });
    }

    // ---------- cookie bar, rendered. Each scenario is a new tab whose first document clears this origin's storage
    // (sessionStorage marks the tab's first load, so a reload keeps what the page stored), then stores `preset`.
    // Clicks are element.click(); focus is document.activeElement; script errors are collected per document. ----------
    const CK = COOKIE.key;
    const FRESH = (preset = '') => `window.__errs=[];addEventListener('error',function(e){__errs.push(String(e.message))});try{if(!sessionStorage.getItem('hg-test')){sessionStorage.setItem('hg-test','1');localStorage.clear();${POPUP_SEEN}${preset}}}catch(e){}`;
    const AGE = "localStorage.setItem('highgrade-age-ok','1');";
    const BLOCK = "Storage.prototype.getItem=function(){throw new Error('storage blocked')};Storage.prototype.setItem=function(){throw new Error('storage blocked')};";
    const STATE = `(() => { const v = (s) => { const e = document.querySelector(s); return !!e && !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; }; let st; try { st = localStorage.getItem(${JSON.stringify(CK)}); } catch (e) { st = 'blocked'; } const a = document.activeElement; return { gate: v('[data-age-gate]'), bar: v('[data-cookie-bar]'), stored: st, consent: document.documentElement.getAttribute('data-consent'), focus: !a ? null : a.hasAttribute('data-cookie-accept') ? 'accept' : a.hasAttribute('data-cookie-open') ? 'opener' : a.tagName.toLowerCase(), hash: location.hash, errs: window.__errs || [] }; })()`;
    // the bar and everything in it inside the viewport (a fixed box adds no scroll width, so it is measured directly);
    // the two buttons' sizes and arrangement; `fill`: the most opaque background among the bar's boxes that cover at
    // least half of it (the page scrolls under the bar, so its surface must be near-opaque)
    const GEO = `(() => { const bar = document.querySelector('[data-cookie-bar]'); const r = (e) => e.getBoundingClientRect(); const all = [bar, ...bar.querySelectorAll('*')].map(r).filter((x) => x.width > 0 && x.height > 0); const a = r(bar.querySelector('[data-cookie-accept]')), e = r(bar.querySelector('[data-cookie-essential]')); const area = (el) => { const x = r(el); return x.width * x.height; }; const alpha = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return 0; const p = m[1].split(',').map(Number); return p.length === 4 ? p[3] : 1; }; const fill = Math.max(0, ...[bar, ...bar.querySelectorAll('*')].filter((el) => area(el) >= 0.5 * area(bar)).map((el) => alpha(getComputedStyle(el).backgroundColor))); return { fill, inView: Math.min(...all.map((x) => x.left)) >= 0 && Math.max(...all.map((x) => x.right)) <= innerWidth && Math.min(...all.map((x) => x.top)) >= 0 && Math.max(...all.map((x) => x.bottom)) <= innerHeight, overflow: document.documentElement.scrollWidth > innerWidth, w: [Math.round(a.width), Math.round(e.width)], h: [Math.round(a.height), Math.round(e.height)], stacked: e.top >= a.bottom - 0.5, sideBySide: Math.abs(e.top - a.top) < 1 }; })()`;
    const click = (p, sel) => p.eval(`(() => { document.querySelector(${JSON.stringify(sel)}).click(); return new Promise((r) => setTimeout(r, 300)); })()`);
    const tab = async (width, height, init) => { const p = await b.newPage({ width, height }); for (const s of [].concat(init)) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: s }); return p; };
    const shut = (p) => b.send('Target.closeTarget', { targetId: p.targetId });

    { // a first visit on a phone: gate, then the bar; Essential only; a reload; Cookie settings; Accept
      const p = await tab(390, 844, FRESH());
      await p.goto(BASE + '/', { settle: 900 });
      let s = await p.eval(STATE);
      check('cookie 390, first visit: the 21+ gate shows, the bar waits', [s.gate, s.bar], [true, false]);
      await click(p, '[data-age-yes]');
      s = await p.eval(STATE);
      check('cookie 390: after "Yes" the bar shows, nothing chosen yet', [s.gate, s.bar, s.stored, s.consent], [false, true, null, null]);
      if (s.bar) {
        const g = await p.eval(GEO);
        check('cookie 390: the bar is on screen, no sideways scroll', [g.inView, g.overflow], [true, false]);
        check('cookie 390: the bar\'s fill is near-opaque (alpha >= 0.95)', g.fill >= 0.95 || g.fill, true);
        check('cookie 390: buttons stacked, equal width, >= 44px tall', [g.stacked, g.w[0] === g.w[1], g.h.every((x) => x >= 44)], [true, true, true]);
        await click(p, '[data-cookie-essential]');
        s = await p.eval(STATE);
        check('cookie 390: "Essential only" hides the bar, stores essential, sets data-consent', [s.bar, s.stored, s.consent], [false, 'essential', 'essential']);
      }
      check('cookie 390: no script errors (first document)', s.errs, []);
      await p.goto(BASE + '/', { settle: 900 });
      s = await p.eval(STATE);
      check('cookie 390: after a reload, no gate and no bar; the choice is applied', [s.gate, s.bar, s.consent], [false, false, 'essential']);
      await click(p, '[data-cookie-open]');
      s = await p.eval(STATE);
      check('cookie 390: footer "Cookie settings" shows the bar, focus on Accept, no navigation', [s.bar, s.focus, s.hash], [true, 'accept', '']);
      if (s.bar) {
        await click(p, '[data-cookie-accept]');
        s = await p.eval(STATE);
        check('cookie 390: "Accept" stores all, hides the bar, returns focus to Cookie settings', [s.bar, s.stored, s.consent, s.focus], [false, 'all', 'all', 'opener']);
      }
      check('cookie 390: no script errors (after the reload)', s.errs, []);
      await shut(p);
    }
    for (const [width, height] of [[1440, 900], [360, 640]]) { // age known, no choice yet: the bar on load, laid out
      const p = await tab(width, height, FRESH(AGE));
      await p.goto(BASE + '/shop/', { settle: 900 });
      const s = await p.eval(STATE);
      check(`cookie ${width}: age known, no choice: /shop/ shows the bar on load, no gate`, [s.gate, s.bar], [false, true]);
      if (s.bar) {
        const g = await p.eval(GEO);
        check(`cookie ${width}: the bar is on screen, no sideways scroll`, [g.inView, g.overflow], [true, false]);
        check(`cookie ${width}: the bar's fill is near-opaque (alpha >= 0.95)`, g.fill >= 0.95 || g.fill, true);
        check(`cookie ${width}: buttons equal width, >= 44px tall, ${width > 720 ? 'side by side' : 'stacked'}`, [g.w[0] === g.w[1], g.h.every((x) => x >= 44), width > 720 ? g.sideBySide : g.stacked], [true, true, true]);
      }
      check(`cookie ${width}: no script errors`, s.errs, []);
      await shut(p);
    }
    { // consent kept, gate only: the choice is applied, the bar never shows
      const p = await tab(1440, 900, FRESH(`localStorage.setItem(${JSON.stringify(CK)},'all');`));
      await p.goto(BASE + '/', { settle: 900 });
      let s = await p.eval(STATE);
      check('cookie, consent kept, gate only: gate shows, bar does not, data-consent applied', [s.gate, s.bar, s.consent], [true, false, 'all']);
      await click(p, '[data-age-yes]');
      s = await p.eval(STATE);
      check('cookie, consent kept, gate only: after "Yes" still no bar', [s.gate, s.bar, s.errs], [false, false, []]);
      await shut(p);
    }
    { // storage blocked (getItem and setItem throw): no exception; the gate and the bar still close on click
      const p = await tab(390, 844, [FRESH(), BLOCK]);
      await p.goto(BASE + '/', { settle: 900 });
      let s = await p.eval(STATE);
      check('cookie, storage blocked: the gate shows, no error', [s.gate, s.errs], [true, []]);
      await click(p, '[data-age-yes]');
      s = await p.eval(STATE);
      check('cookie, storage blocked: "Yes" closes the gate and shows the bar', [s.gate, s.bar], [false, true]);
      if (s.bar) {
        await click(p, '[data-cookie-accept]');
        s = await p.eval(STATE);
        check('cookie, storage blocked: "Accept" hides the bar for this page, no error', [s.bar, s.consent, s.stored, s.errs], [false, 'all', 'blocked', []]);
      }
      await shut(p);
    }
    { // the open menu drawer (z 80, its header lifted to 71) covers the bar (65)
      const p = await tab(390, 844, FRESH(AGE));
      await p.goto(BASE + '/', { settle: 900 });
      await click(p, '[data-nav-toggle]');
      await p.eval('new Promise((r) => setTimeout(r, 500))');
      const r = await p.eval(`(() => { const bar = document.querySelector('[data-cookie-bar]'); const open = document.documentElement.classList.contains('nav-open'); if (!bar || bar.hidden) return [open, false, null]; const c = bar.querySelector('[data-cookie-accept]').getBoundingClientRect(); const el = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); return [open, true, !!el && !bar.contains(el)]; })()`);
      check('cookie 390: with the menu drawer open, the drawer is on top of the bar', r, [true, true, true]);
      await shut(p);
    }
    // keyboard focus is never entirely behind the bar while it is up (WCAG 2.2 SC 2.4.11): real Tab presses through the
    // whole page, the browser scrolling focus itself (reduced motion, so each scroll lands at once); the phone menu's
    // sticky Sort/Filter bar (/shop/) and add-to-cart row (a product page) included
    const productPath = (pages().find((x) => x.html.includes('m-buy__row')) || {}).rel;
    for (const [w, h, path] of [[390, 844, '/'], [1440, 900, '/faq/'], [390, 844, '/privacy-policy/'], [390, 844, '/shop/'], [390, 844, productPath]]) {
      if (!path) { broke('cookie: tab walk', 'no built product page with an add-to-cart row'); continue; }
      const p = await b.newPage({ width: w, height: h, mobile: w < 768 });
      await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: FRESH(AGE) });
      await p.goto(BASE + path, { settle: 1200 });
      const stops = await p.eval(`[...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')].filter((e) => e.tabIndex >= 0 && !e.disabled && e.getClientRects().length).length`);
      const behind = [], partly = []; let seen = 0, first = null;
      for (let i = 0; i < stops + 6; i++) {
        await p.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        await p.eval('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40))))');
        const r = await p.eval(BEHIND_BAR);
        if (!r) continue;
        if (first === null) first = r.name; else if (r.name === first && seen > 8) break;
        seen++;
        if (r.pct >= 99) behind.push(r.name); else if (r.pct > 0) partly.push(r.name);
      }
      check(`cookie ${w}x${h} ${path}: no Tab stop entirely behind the bar (${seen} stops walked)`, [seen > 20, behind], [true, []]);
      if (partly.length) console.log(`        partly behind the bar: ${partly.length} (${J(partly)})`);
      await shut(p);
    }
  } finally { await b.close(); }
});

console.log(`\n${done - failed}/${done} checks ok`);
process.exit(failed ? 1 : 0);
