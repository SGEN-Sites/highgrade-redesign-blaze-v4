// signup.mjs - where V4 asks for a phone number or an email (src/theme/feat-signup.mjs): the rewards sign-up that opens
// once per visit, the reminder for one day's deal, and the first-customer offer between two rows of the shop menu. Most
// visits shorten the pop-up's wait to one or two seconds (the attribute signup.js reads); one sits through the real one.
import fs from 'node:fs';
import path from 'node:path';

export const title = 'signup';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../../src/content/' + f, import.meta.url), 'utf8'));
const features = json('features.json'), weekly = json('weekly-deals.json'), site = json('site.json');
const SEEN = 'highgrade-blaze-v4-rewards-popup', JOINED = 'highgrade-blaze-v4-rewards-joined';
const NEVER = ['/rewards/', '/my-account/', '/events/', '/careers/', '/privacy-policy/', '/terms-and-conditions/', '/disclaimer/'];
// what each form has people agree to: it names the form's own button
const CONSENT = {
  'm-join-form': 'By signing up you agree to get marketing messages from High Grade at this number or address. Message and data rates may apply. Reply STOP to opt out.',
  'm-remind-form': 'By choosing Remind me you agree to get this reminder and other marketing messages from High Grade at this number or address. Message and data rates may apply. Reply STOP to opt out.',
  'm-lead-form': 'By submitting you agree to get marketing messages from High Grade at this number or address. Message and data rates may apply. Reply STOP to opt out.',
};
const OPEN = "!!document.querySelector('#m-join[open]')";
const FOCUS = "(() => { const a = document.activeElement; return a.id || a.getAttribute('data-open') || a.className.split(' ')[0] || a.tagName.toLowerCase(); })()";
const SIDEWAYS = 'document.documentElement.scrollWidth - document.documentElement.clientWidth';

// runs before the page's own scripts: notes when the page was ready, when the cookie choice was made, when the pop-up
// opened and whether its pictures were there by then, and shortens its wait (after: seconds; 0 leaves the page's own)
const watch = (after, more = '') => `(() => {
  const at = window.__at = {};
  ${more}
  document.addEventListener('DOMContentLoaded', () => { at.ready = performance.now(); });
  document.addEventListener('hg-consent', () => { at.choice = performance.now(); });
  new MutationObserver((list, self) => {
    const d = document.getElementById('m-join');
    if (!d) return;
    self.disconnect();
    ${after ? `d.setAttribute('data-after', '${after}');` : ''}
    new MutationObserver(() => { if (d.open && !at.open) { at.open = performance.now(); at.pictures = [...d.querySelectorAll('img')].map((i) => i.complete && i.naturalWidth > 0); } }).observe(d, { attributes: true });
  }).observe(document, { childList: true, subtree: true });
})()`;

// what a dialog looks like right now: its box against the window, and the boxes of its buttons
const BOX = (id) => `(() => {
  const d = document.getElementById('${id}'), r = d.getBoundingClientRect(), n = Math.round;
  const btn = [...d.querySelectorAll('.btn')].filter((b) => b.getClientRects().length).map((b) => { const x = b.getBoundingClientRect(); return { t: b.textContent.trim(), l: n(x.left - r.left), r: n(r.right - x.right), top: n(x.top), bottom: n(x.bottom), h: n(x.height), cut: b.scrollWidth > b.clientWidth }; });
  const x = d.querySelector('.m-x').getBoundingClientRect();
  const small = [...d.querySelectorAll('*')].filter((e) => e.getClientRects().length && !e.closest('.sr-only') && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.className || e.tagName);
  return { l: n(r.left), r: n(innerWidth - r.right), top: n(r.top), b: n(innerHeight - r.bottom), w: n(r.width), h: n(r.height), side: d.scrollWidth - d.clientWidth, over: d.scrollHeight - d.clientHeight, btn, x: [n(x.width), n(x.height)], small };
})()`;
const still = (p, id) => p.eval(`(async () => { const d = document.getElementById('${id}'); await Promise.all(d.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))); })()`);

// presses the mouse in the field, drags to beside the dialog and lets go there: is it still open?
async function dragOut(t, p, id) {
  const r = await p.eval(`(() => { const i = document.querySelector('#${id} [data-contact]').getBoundingClientRect(), d = document.getElementById('${id}').getBoundingClientRect(); return { x: i.left + 110, y: i.top + i.height / 2, out: d.right + 40 }; })()`);
  const mouse = (type, x, buttons) => p.send('Input.dispatchMouseEvent', { type, x, y: r.y, button: 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
  await mouse('mouseMoved', r.x, 0); await mouse('mousePressed', r.x, 1);
  for (let i = 1; i <= 8; i++) await mouse('mouseMoved', r.x + (r.out - r.x) * i / 8, 1);
  await mouse('mouseReleased', r.out, 0); await t.sleep(400);
  return p.eval(`document.getElementById('${id}').open`);
}

async function popup(t) {
  const file = (p) => path.join(t.dir, p, 'index.html');
  const has = (p) => fs.readFileSync(file(p), 'utf8').includes('id="m-join"');
  if (!t.on('rewardsPopup')) {
    t.check('switched off: no pop-up', ['/', '/shop/', '/deals/'].filter(has), []);
    const kept = [];
    for (const [where, form] of [['/', '#h-join-form'], ['/rewards/', '#join'], ['/contact/', '#contact-form']]) {
      const p = await t.visit(where, { popup: true });
      await p.eval(`document.querySelector('${form}').requestSubmit()`);
      kept.push(...await p.eval("[...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => /rewards/.test(k))"));
      await p.close();
    }
    t.check('and a form that was sent leaves nothing behind', kept, []);
    return;
  }
  t.check('the pop-up is on the home page, the menu, the deals and a product', ['/', '/shop/', '/deals/', '/shop/flower/crescendo/'].map(has), [true, true, true, true]);
  t.check('and not on the rewards, account, events, careers and legal pages', NEVER.filter((p) => fs.existsSync(file(p)) && has(p)), []);

  // a visitor the pop-up may open for, on a page that shortens its wait
  const guest = async (p, o = {}) => {
    const page = await t.visit('/privacy-policy/', { ...o, popup: true, settle: 50 });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: watch(o.after === undefined ? 1 : o.after, o.more) });
    await page.pg.goto(t.base + p, { settle: 0 });
    return page;
  };
  const opens = async (page, within = 10000) => { for (let ms = 0; ms < within; ms += 100) { if (await page.eval(OPEN)) return true; await t.sleep(100); } return false; };

  // ---------- it waits for both answers ----------
  let p = await guest('/', { age: false, consent: null });
  await t.sleep(1700);
  t.check('it waits for the 21+ answer', await p.eval(OPEN), false);
  await p.click('[data-age-yes]');
  await t.sleep(1700);
  t.check('and for the cookie choice', [await p.eval(OPEN), await p.eval("document.querySelector('[data-cookie-bar]').hidden")], [false, false]);
  await p.click('[data-cookie-essential]');
  t.ok('then it opens', await opens(p));
  const gap = await p.eval('(window.__at.open - window.__at.choice) / 1000');
  t.ok('its wait starts with the second answer', gap > 0.95 && gap < 3, `${gap}s after the choice, set to 1s`); // never early; a busy machine may be late

  // ---------- what it says, and where the keyboard is ----------
  await still(p, 'm-join');
  t.check('its name', await p.eval("document.getElementById(document.getElementById('m-join').getAttribute('aria-labelledby')).textContent.replace(/\\s+/g, ' ').trim()"), site.rewardsSignup.title);
  t.check('two fields', await p.eval("[...document.querySelectorAll('#m-join .demo-form__label')].map((l) => l.textContent.trim())"), ['Name', 'Phone number or email']);
  t.check('its buttons', (await p.eval(BOX('m-join'))).btn.map((b) => b.t), [site.rewardsSignup.button, 'No thanks']);
  t.check('its pictures are there when it opens', await p.eval('window.__at.pictures'), [true, true]);
  t.check('it is remembered for this visit', await p.eval(`sessionStorage.getItem('${SEEN}')`), 'seen');
  t.check('the focus is in it, not in a field', await p.eval("[!!document.activeElement.closest('#m-join'), document.activeElement.matches('input')]"), [true, false]);
  const stops = [];
  for (let i = 0; i < 9; i++) { await p.key('Tab'); stops.push(await p.eval("(() => { const a = document.activeElement; return a === document.body ? 'body' : a.closest('#m-join') ? 'in' : 'out: ' + a.className; })()")); }
  t.ok('Tab never reaches the page behind it', stops.filter((s) => s === 'in').length >= 6 && !stops.some((s) => s.startsWith('out')), stops.join(', '));
  const box = await p.eval(BOX('m-join'));
  t.ok('at 1440 it stands in the middle, whole, with nothing to scroll', box.l === box.r && Math.abs(box.top - box.b) <= 1 && box.top >= 14 && box.side <= 0 && box.over <= 0, JSON.stringify(box));
  t.check('no text under 13px in it', box.small, []);
  await p.key('Escape'); await t.sleep(400);
  t.check('Esc closes it', await p.eval(OPEN), false);
  t.check('and the page scrolls again', await p.eval("document.documentElement.classList.contains('m-lock')"), false);

  // ---------- once per visit ----------
  await p.pg.goto(t.base + '/shop/', { settle: 2300 });
  t.check('the next page leaves the visitor alone', await p.eval(OPEN), false);
  const second = await guest('/shop/flower/', { keep: true });
  await t.sleep(2300);
  t.check('so does a link opened in a new tab', [await second.eval(OPEN), await second.eval(`sessionStorage.getItem('${SEEN}')`)], [false, 'seen']);
  await second.close(); await p.close();
  p = await guest('/', { keep: true });
  t.ok('the next visit gets it again', await opens(p));
  await p.close();

  // ---------- the real wait ----------
  p = await guest('/shop/', { after: 0 });
  t.check('the wait comes from features.json', await p.eval("+document.getElementById('m-join').getAttribute('data-after')"), features.rewardsPopup.afterSeconds);
  await p.eval("document.querySelector('.site-header .brand').focus(); window.scrollTo({ top: 1200, behavior: 'instant' })");
  await t.sleep(Math.max(0, features.rewardsPopup.afterSeconds * 1000 - 1500));
  t.check('a moment before, nothing', await p.eval(OPEN), false);
  t.ok('it opens by itself', await opens(p));
  const real = await p.eval('(window.__at.open - window.__at.ready) / 1000');
  t.ok('after the seconds of features.json', real > features.rewardsPopup.afterSeconds - 0.2 && real < features.rewardsPopup.afterSeconds + 2, `${real}s`);
  // ---------- the scrim, and the focus goes back ----------
  await still(p, 'm-join');
  for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: 24, y: 450, button: 'left', clickCount: 1 });
  await t.sleep(400);
  t.check('a click beside it closes it', await p.eval(OPEN), false);
  t.check('the focus goes back to where it was, and the page has not moved', [await p.eval(FOCUS), await p.eval('Math.round(scrollY)')], ['brand', 1200]);
  await p.close();

  // ---------- nothing had the focus: the keyboard goes on where the visitor was looking ----------
  p = await guest('/faq/', { after: 2 });
  await p.eval("window.scrollTo({ top: 700, behavior: 'instant' })");
  await opens(p); await still(p, 'm-join');
  await p.key('Escape'); await t.sleep(500);
  const SPOT = "(() => { const a = document.activeElement, r = a.getBoundingClientRect(), c = getComputedStyle(a); return { in: a.closest('main') ? 'main' : a.tagName, seen: r.top >= document.querySelector('.site-header').getBoundingClientRect().bottom && r.top < innerHeight, heading: /^H[1-6]$/.test(a.tagName), ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0, y: Math.round(scrollY) }; })()";
  t.check('closed, a heading in view has the focus, without a ring, and the page has not moved', await p.eval(SPOT), { in: 'main', seen: true, heading: true, ring: false, y: 700 });
  await p.key('Tab');
  const spot = await p.eval(SPOT);
  t.check('the next Tab goes on from there, with a ring', [spot.in, spot.heading, spot.ring], ['main', false, true]);
  t.check('and the heading is a plain heading again', await p.eval("document.querySelectorAll('main :is(h1, h2, h3)[tabindex]').length"), 0);
  await p.close();

  // ---------- phones: a sheet from the bottom edge ----------
  // (the sizes between the first and the last are iPhones with the bars of their browser showing)
  for (const [width, height] of [[375, 812], [390, 664], [393, 659], [375, 667], [375, 629], [320, 568]]) {
    p = await guest('/', { width, height });
    t.ok(`it opens at ${width}x${height}`, await opens(p));
    await still(p, 'm-join');
    const b = await p.eval(BOX('m-join'));
    t.ok(`${width}x${height}: a sheet flush with the bottom and both sides`, b.l === 0 && b.r === 0 && b.b === 0 && b.top >= 8 && b.side <= 0, JSON.stringify(b));
    t.ok(`${width}x${height}: buttons full width, stacked, 44px or more, 8px apart`, b.btn.length === 2 && b.btn.every((x) => x.h >= 44 && x.l === x.r && x.l <= 24 && !x.cut) && b.btn[1].top - b.btn[0].bottom >= 8, JSON.stringify(b.btn));
    t.ok(`${width}x${height}: a close button of 44px`, b.x[0] >= 44 && b.x[1] >= 44, b.x.join(' x '));
    t.check(`${width}x${height}: the page does not scroll sideways`, await p.eval(SIDEWAYS), 0);
    if (width > 320) t.check(`${width}x${height}: all of it shows without scrolling`, b.over, 0);
    await p.click('#m-join .btn[data-close]'); await t.sleep(300);
    t.check(`${width}x${height}: "No thanks" closes it`, [await p.eval(OPEN), await p.eval(`localStorage.getItem('${JOINED}')`)], [false, null]);
    await p.close();
  }
  p = await guest('/', { width: 768, height: 1024 });
  t.ok('it opens at 768', await opens(p));
  await still(p, 'm-join');
  const mid = await p.eval(BOX('m-join'));
  t.ok('768: in the middle, whole', mid.l === mid.r && mid.l >= 8 && mid.top >= 14 && mid.side <= 0 && mid.over <= 0 && mid.btn.every((x) => !x.cut), JSON.stringify(mid));
  await p.close();

  p = await guest('/', { width: 812, height: 375 });
  t.ok('it opens in a low window', await opens(p));
  await still(p, 'm-join');
  t.check('812x375: it opens at its top with the title in view, and the rest can be reached', await p.eval("(() => { const d = document.getElementById('m-join'), b = d.getBoundingClientRect(), shows = (e) => { const r = e.getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom; }; const at = [d.scrollTop, shows(document.getElementById('m-join-h'))]; d.scrollTop = 9999; return [...at, shows([...d.querySelectorAll('.btn')].pop())]; })()"), [0, true, true]);
  await p.close();

  p = await guest('/', { width: 1024, height: 500 });
  await opens(p); await still(p, 'm-join');
  await p.eval("document.querySelector('#m-join [data-contact]').value = 'name@example.com'; document.getElementById('m-join-form').requestSubmit()");
  await t.sleep(900);
  t.check('1024x500: the note after sending is in view', await p.eval("(() => { const r = document.querySelector('#m-join [data-demo-note]').getBoundingClientRect(), d = document.getElementById('m-join').getBoundingClientRect(); return r.height > 0 && r.top >= d.top && r.bottom <= d.bottom; })()"), true);
  await p.close();

  // ---------- never over something else ----------
  p = await guest('/shop/', { after: 2 });
  await p.click('.header-tool--cart');
  await t.sleep(3200);
  t.check('it never opens over an open panel', await p.eval("[...document.querySelectorAll('dialog[open]')].map((d) => d.id)"), ['m-cart']);
  await p.key('Escape'); await t.sleep(1200);
  t.check('nor the moment that panel closes', await p.eval("document.querySelectorAll('dialog[open]').length"), 0);
  t.ok('a little later it does', await opens(p));
  await p.close();

  p = await guest('/', { after: 2 });
  await p.eval("document.querySelector('#h-join-form input').focus()");
  await t.sleep(3200);
  t.check('it never interrupts typing', await p.eval(OPEN), false);
  await p.eval('document.activeElement.blur()');
  t.ok('it opens once the visitor is done', await opens(p));
  await p.close();

  p = await guest('/contact/', { after: 2 });
  await p.eval("document.querySelector('#contact-form input').value = 'Sam Sample'; document.querySelector('#contact-form button[type=submit]').focus()");
  await t.sleep(5500);
  t.check('nor a form that is half filled in', [await p.eval(OPEN), await p.eval('document.activeElement.type')], [false, 'submit']);
  await p.eval("document.querySelector('#contact-form input').value = ''");
  t.ok('with the form empty again it opens', await opens(p));
  await p.close();

  p = await guest('/shop/', { after: 2, width: 375, height: 812 });
  await p.click('[data-nav-toggle]');
  await t.sleep(3200);
  t.check('it never opens over the phone menu', [await p.eval(OPEN), await p.eval("document.documentElement.classList.contains('nav-open')")], [false, true]);
  await p.close();

  p = await guest('/', { after: 2 });
  await p.eval("document.querySelector('.nav__trigger').click()");
  await t.sleep(3000);
  t.check('nor over an open menu of the desktop bar', [await p.eval(OPEN), await p.eval("!!document.querySelector('[data-mega].is-open')")], [false, true]);
  await p.close();

  // ---------- never after a sign-up ----------
  p = await guest('/', { after: 2 });
  await p.eval("document.querySelector('#h-join-form button[type=submit]').click()");
  t.check('the home page\'s rewards form counts as a sign-up', await p.eval(`localStorage.getItem('${JOINED}')`), '1');
  await t.sleep(3000);
  t.check('and the pop-up stays away', await p.eval(OPEN), false);
  await p.close();
  p = await guest('/shop/', { keep: true });
  await t.sleep(2500);
  t.check('on the next visit too', [await p.eval(`localStorage.getItem('${JOINED}')`), await p.eval(OPEN)], ['1', false]);
  await p.close();

  // ---------- nor in the same visit after any other form ----------
  const FORMS = [['/contact/', '#contact-form'], ['/events/', '#insider-form'], ['/deals/', '#s-first-form'], t.on('account') && ['/my-account/', '#sign-in'], t.on('leadMagnets') && ['/shop/', '#m-lead-form']].filter(Boolean);
  const kept = [];
  for (const [where, form] of FORMS) {
    p = await guest(where, { after: 2 });
    await p.eval(`(() => { const f = document.querySelector('${form}'); f.querySelector('input[type=email], [data-contact], input').value = 'name@example.com'; f.requestSubmit(); })()`);
    const sent = await p.eval(`!document.querySelector('${form} [data-demo-note]').hidden`);
    kept.push([where, sent, await p.eval(`sessionStorage.getItem('${SEEN}')`), await p.eval(`localStorage.getItem('${JOINED}')`)]);
    if (form !== FORMS.at(-1)[1]) await p.close();
  }
  t.check('any form that was sent counts for the visit, and only a rewards form for good', kept, FORMS.map(([where]) => [where, true, 'seen', null]));
  await t.sleep(3500);
  const after = [await p.eval(OPEN)];
  await p.pg.goto(t.base + '/about-us/', { settle: 2500 });
  t.check('so it asks neither on that page nor on the next', [...after, await p.eval(OPEN)], [false, false]);
  await p.close();

  p = await guest('/rewards/');
  await t.sleep(2000);
  t.check('nothing opens on /rewards/', await p.eval("document.querySelectorAll('dialog[open]').length"), 0);
  await p.eval("document.querySelector('#join button[type=submit]').click()");
  t.check('its form counts as a sign-up', await p.eval(`localStorage.getItem('${JOINED}')`), '1');
  await p.close();
  if (fs.existsSync(file('/my-account/')) && /id="join-form"/.test(fs.readFileSync(file('/my-account/'), 'utf8'))) {
    p = await t.visit('/my-account/', { popup: true });
    await p.eval("document.querySelector('#join-form button[type=submit]').click()");
    t.check('and the one on /my-account/', await p.eval(`localStorage.getItem('${JOINED}')`), '1');
    await p.close();
  }

  // ---------- its own form ----------
  p = await guest('/');
  await opens(p); await still(p, 'm-join');
  await p.eval("document.querySelector('#m-join [data-contact]').value = '310 555 0123'");
  t.check('selecting what was typed and letting go beside it does not close it', await dragOut(t, p, 'm-join'), true);
  await p.eval("document.querySelector('#m-join [data-contact]').value = ''");
  await p.click('#m-join button[type=submit]');
  t.check('an empty form is not sent and does not count', await p.eval(`[document.querySelector('#m-join [data-demo-note]').hidden, !document.querySelector('#m-join [data-contact-error]').hidden, localStorage.getItem('${JOINED}'), document.activeElement.matches('[data-contact]')]`), [true, true, null, true]);
  await p.eval("document.querySelector('#m-join [data-contact]').value = '(310) 555-0123'");
  await p.click('#m-join button[type=submit]');
  t.check('with a phone number it is, and it counts', await p.eval(`[document.querySelector('#m-join [data-demo-note]').hidden, document.querySelector('#m-join [data-contact-error]').hidden, localStorage.getItem('${JOINED}')]`), [false, true, '1']);
  t.check('"No thanks" is now "Close"', (await p.eval(BOX('m-join'))).btn.map((b) => b.t), [site.rewardsSignup.button, 'Close']);
  t.check('it is still whole', await p.eval("(() => { const d = document.getElementById('m-join').getBoundingClientRect(); return d.top >= 0 && d.bottom <= innerHeight; })()"), true);
  await p.click('#m-join .btn[data-close]'); await t.sleep(300);
  t.check('and closes it', await p.eval(OPEN), false);
  await p.close();
  p = await guest('/', { width: 375, height: 812 });
  await opens(p); await still(p, 'm-join');
  const tops = async () => (await p.eval(BOX('m-join'))).btn.map((b) => b.top), before = await tops();
  await p.eval("document.querySelector('#m-join [data-contact]').value = 'name@example.com'; document.getElementById('m-join-form').requestSubmit()");
  t.check('on a phone the buttons stay under the thumb when the note appears', [await p.eval("document.querySelector('#m-join [data-demo-note]').hidden"), await tops()], [false, before]);
  await p.close();

  // ---------- a browser that keeps nothing: no pop-up, or it would open on every page ----------
  p = await guest('/', { more: "Storage.prototype.setItem = () => { throw new Error('blocked'); };" });
  await t.sleep(2300);
  t.check('where nothing can be remembered it never opens', await p.eval(OPEN), false);
  await p.close();

  // ---------- motion: the opening moves, unless the visitor wants it still ----------
  for (const [how, moves] of [['as it is', true], ['prefers-reduced-motion', false], ['data-a11y-motion', false]]) {
    p = await guest('/', { more: how === 'data-a11y-motion' ? "document.addEventListener('DOMContentLoaded', () => document.documentElement.setAttribute('data-a11y-motion', ''));" : '' });
    if (how === 'prefers-reduced-motion') await p.send('Emulation.setEmulatedMedia', { features: [{ name: how, value: 'reduce' }] });
    await p.eval("window.__ran = 0; document.addEventListener('animationstart', (e) => { if (e.target.closest('#m-join')) window.__ran++; }, true)");
    await opens(p); await t.sleep(900);
    t.check(moves ? 'its opening moves' : `nothing moves with ${how}`, [await p.eval(OPEN), await p.eval('window.__ran') > 0], [true, moves]);
    await p.close();
  }
}

// ---------- the field every form here has ----------
async function field(t) {
  // one of the numbers carries the unseen marks and the dash that a contact card puts in
  const YES = ['3105550123', '(310) 555-0123', '310.555.0123', '310 555 0123', '+1 310 555 0123', '1-310-555-0123', '+310 555 0123', '+44 20 7946 0123', '(+44) 20 7946 0123', '310\u2212555\u22120123', '\u202d+1 (310) 555\u20110123\u202c', 'name@example.com', 'first.last+list@mail.example.co', '  name@example.com '];
  const NO = ['', '   ', 'hello', '555-0123', '1 310 555 012', '+1 310 555 012', '310555012345', '(110) 555-0123', '310 055 0123', '0000000000', '1234567890', '+0000000000', '310+555+0123', '0044 20 7946 0123', '011 44 20 7946 0123', 'tel:+13105550123', 'call 3105550123',
    'name@', '@example.com', 'name@example', 'name@example..com', 'name@example.com.', 'name@example.com)', '"name@example.com"', '<name@example.com>', 'mailto:name@example.com', 'name@example.123', 'two@at@example.com', 'my name@example.com', 'name @example.com'];
  const p = await t.visit('/shop/');
  const tryAll = (list) => p.eval(`${JSON.stringify(list)}.map((v) => {
    const f = document.getElementById('m-lead-form'), i = f.querySelector('[data-contact]'), e = f.querySelector('[data-contact-error]');
    i.value = v; f.requestSubmit();
    return { v, sent: !f.querySelector('[data-demo-note]').hidden, bad: i.getAttribute('aria-invalid'), says: e.hidden ? '' : e.textContent, tied: (i.getAttribute('aria-describedby') || '').split(' ').includes(e.id) };
  })`);
  const yes = await tryAll(YES), no = await tryAll(NO);
  t.check('a phone number or an email is accepted', yes.filter((x) => !x.sent || x.bad || x.says).map((x) => x.v), []);
  t.check('neither is refused, with words tied to the field', no.filter((x) => x.sent || x.bad !== 'true' || x.says.length < 20 || !x.tied).map((x) => x.v), []);
  t.check('asking for the first-customer offer is no rewards sign-up', await p.eval(`localStorage.getItem('${JOINED}')`), null);
  const says = (v) => no.find((x) => x.v === v).says;
  t.ok('an empty field, a short number, half an address and other words each get their own help', new Set([says(''), says('555-0123'), says('name@example'), says('hello')]).size === 4, JSON.stringify([says(''), says('555-0123'), says('name@example'), says('hello')]));
  t.ok('a short number: how many digits', /10 digits/.test(says('555-0123')), says('555-0123'));
  t.ok('half an address: what a whole one looks like', /name@example\.com/.test(says('name@example')), says('name@example'));
  await p.eval("(() => { const i = document.querySelector('#m-lead-form [data-contact]'); i.value = 'name@example.com'; i.dispatchEvent(new Event('input', { bubbles: true })); })()");
  t.check('the words go once it is right', await p.eval("[document.querySelector('#m-lead-form [data-contact-error]').hidden, document.querySelector('#m-lead-form [data-contact]').getAttribute('aria-invalid')]"), [true, null]);
  await p.close();
}

async function reminder(t) {
  const pages = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const a = path.join(d, e.name); if (e.isDirectory()) walk(a); else if (e.name.endsWith('.html') && fs.readFileSync(a, 'utf8').includes('id="m-remind"')) pages.push(path.relative(t.dir, a).split(path.sep).join('/')); } })(t.dir);
  const here = t.on('leadMagnets') && t.on('deals'); // its buttons stand in the week's deals
  t.check('the reminder is on the home page and the Deals page only', pages.sort(), here ? ['deals/index.html', 'index.html'] : []);
  if (!here) return;

  // what the open reminder says: the day, the number, the brands (or the whole store)
  const SAYS = `(() => { const d = document.getElementById('m-remind'); const s = [...d.querySelectorAll('[data-remind-for], [data-remind-sale]')].filter((e) => e.getClientRects().length); if (!d.open || s.length !== 1) return { open: d.open, days: s.length };
    const g = (q) => { const e = s[0].querySelector(q); return e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; };
    return { day: g('[data-remind-day-name]'), pct: g('[data-remind-percent]'), what: [...s[0].querySelectorAll('[data-remind-brands] li')].map((l) => l.textContent.trim()), all: g('[data-remind-all]') }; })()`;
  const expect = (w) => { const d = weekly.days.find((x) => x.weekday === w); return { day: d.day, pct: `${d.percent}% OFF`, what: d.brands, all: '' }; };
  for (const [where, width, height] of [['/deals/', 1440, 900], ['/', 375, 812]]) {
    const p = await t.visit(where + '?today=2026-12-21', { width, height });
    // an opener of our own, so this does not wait for the deals sections
    await p.eval(`document.querySelector('main').insertAdjacentHTML('afterbegin', '<p style="position:relative;z-index:9;padding:20px">' + [0, 1, 2, 3, 4, 5, 6].map((d) => '<button type="button" id="t-remind-' + d + '" data-open="m-remind" data-remind-day="' + d + '">remind ' + d + '</button>').join(' ') + '</p>')`);
    const got = [], want = [];
    for (const d of [4, 0, 1, 2, 3, 5, 6]) {
      await p.click('#t-remind-' + d);
      got.push(await p.eval(SAYS)); want.push(expect(d));
      await p.key('Escape'); await t.sleep(300);
    }
    t.check(`${where} at ${width}: the reminder shows the day it was opened for`, got, want);
    t.check('the focus goes back to its button', await p.eval(FOCUS), 't-remind-6');
    await p.click('#t-remind-2'); await still(p, 'm-remind');
    const b = await p.eval(BOX('m-remind'));
    if (width < 761) t.ok(`at ${width}: a sheet flush with the bottom and both sides, its button full width`, b.l === 0 && b.r === 0 && b.b === 0 && b.top >= 8 && b.side <= 0 && b.btn.every((x) => x.h >= 44 && x.l === x.r && x.l <= 24), JSON.stringify(b));
    else t.ok(`at ${width}: in the middle, whole`, b.l === b.r && b.top >= 14 && b.side <= 0, JSON.stringify(b));
    t.check('no text under 13px in it', b.small, []);
    t.check('a very long brand name breaks onto the next line', await p.eval("(() => { const l = document.querySelector('#m-remind-2 li'), was = l.textContent, x = document.querySelector('#m-remind .m-panel__body'); l.textContent = 'The Sample Apothecary and Botanical Collective of Greater Southern California'; const over = x.scrollWidth - x.clientWidth; l.textContent = was; return over; })()"), 0);
    t.check('the sample note is in it', await p.eval("document.getElementById('m-remind').textContent.includes(" + JSON.stringify(weekly.note) + ')'), true);
    await p.eval("document.querySelector('#m-remind form').requestSubmit()");
    const said = await p.eval("!document.querySelector('#m-remind [data-contact-error]').hidden");
    await p.key('Escape'); await t.sleep(300);
    await p.click('#t-remind-3');
    if (width > 760) {
      t.check('selecting what was typed and letting go beside it does not close it', await dragOut(t, p, 'm-remind'), true);
      for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: 24, y: 450, button: 'left', clickCount: 1 });
      await t.sleep(350);
      const beside = !(await p.eval("document.getElementById('m-remind').open"));
      await p.click('#t-remind-3');
      t.check('a click beside it still does', beside, true);
    }
    t.check('opened again, nothing is left of the last message', [said, await p.eval("document.querySelector('#m-remind [data-contact-error]').hidden"), await p.eval("document.querySelector('#m-remind [data-contact]').getAttribute('aria-invalid')")], [true, true, null]);
    t.check('its form takes a phone number or an email', await p.eval("(() => { const f = document.querySelector('#m-remind form'); f.querySelector('[data-contact]').value = '310 555 0123'; f.requestSubmit(); return [!f.querySelector('[data-demo-note]').hidden, localStorage.getItem('" + JOINED + "')]; })()"), [true, null]);
    await p.close();
  }
  // a day whose coming date is a store-wide sale, also when that date is in the next year
  let p;
  for (const [today, date] of [['2026-12-16', 'Saturday, December 19'], ['2026-12-31', 'Saturday, January 2']]) {
    p = await t.visit('/deals/?today=' + today);
    await p.eval(`document.body.insertAdjacentHTML('beforeend', '<button type="button" data-open="m-remind" data-remind-day="6" id="t-sale">remind</button>'); document.getElementById('t-sale').click()`);
    t.check(`on ${today}, a Saturday that is a store-wide sale says so, with its date`, await p.eval(SAYS), { day: date, pct: `${weekly.storewide.percent}% OFF`, what: [], all: 'The entire store' });
    await p.close();
  }
  // the longest day, on iPhones with the bars of their browser showing
  for (const [width, height] of [[390, 664], [393, 659], [375, 667], [375, 629]]) {
    p = await t.visit('/deals/?today=2026-12-21', { width, height });
    const longest = weekly.days.reduce((a, b) => (b.brands.join().length > a.brands.join().length ? b : a)).weekday;
    await p.eval(`document.querySelector('main [data-open="m-remind"][data-remind-day="${longest}"]').click()`); await still(p, 'm-remind');
    const b = await p.eval(BOX('m-remind'));
    t.ok(`${width}x${height}: its button shows without scrolling`, b.btn.length === 1 && b.btn[0].bottom <= height, JSON.stringify(b));
    await p.close();
  }
  // the buttons of the deals sections, as they are on the page
  for (const where of ['/', '/deals/']) {
    p = await t.visit(where + '?today=2026-12-21');
    const days = await p.eval("[...document.querySelectorAll('main [data-open=\"m-remind\"]')].map((b) => b.getAttribute('data-remind-day'))");
    const wrong = [];
    for (let i = 0; i < days.length; i++) {
      const s = await p.eval(`(() => { const d = document.getElementById('m-remind'); if (d.open) d.close(); document.querySelectorAll('main [data-open="m-remind"]')[${i}].click(); return ${SAYS}; })()`);
      if (JSON.stringify(s) !== JSON.stringify(expect(+days[i]))) wrong.push(`button ${i + 1}, day ${days[i]}: ${JSON.stringify(s)}`);
    }
    t.check(`${where}: every day of the week has a reminder button`, [...new Set(days)].sort(), ['0', '1', '2', '3', '4', '5', '6']);
    t.check(`${where}: each of its ${days.length} reminder buttons opens its own day`, wrong, []);
    await p.close();
  }
}

async function lead(t) {
  const html = t.read('shop/index.html');
  if (!t.on('leadMagnets')) { t.check('switched off: no offer between the rows', html.includes('m-lead'), false); return; }
  for (const width of [1440, 1200, 1024, 768, 375, 320]) {
    const p = await t.visit('/shop/', { width, height: width < 800 ? 812 : 900 });
    const g = await p.eval(`(() => {
      const s = document.querySelector('.m-lead'), n = Math.round, r = s.getBoundingClientRect(), up = s.previousElementSibling, down = s.nextElementSibling;
      const head = up.querySelector('.m-sec__head').getBoundingClientRect(), b = s.querySelector('button[type=submit]').getBoundingClientRect(), i = s.querySelector('[data-contact]').getBoundingClientRect();
      return { between: [up.id, down.id], flush: [n(r.left - head.left), n(head.right - r.right)], above: n(r.top - up.getBoundingClientRect().bottom), below: n(down.querySelector('.m-sec__head').getBoundingClientRect().top - r.bottom), words: s.querySelector('h2').textContent.replace(/\\s+/g, ' ').trim(), kick: s.querySelector('.kicker').textContent.trim(), ground: getComputedStyle(s).backgroundColor, product: !!s.querySelector('[data-p], .m-card'), btn: { h: n(b.height), l: n(b.left - i.left), r: n(i.right - b.right), under: b.top >= i.bottom }, field: n(i.height), inside: s.scrollWidth - s.clientWidth };
    })()`);
    if (width === 1440) {
      t.check('the offer stands between the first two product rows', g.between, site.categories.slice(0, 2).map((c) => c.slug));
      t.check('its words', [g.kick, g.words], [site.firstCustomer.sub, site.firstCustomer.title]);
      t.check('it is no product', g.product, false);
      t.check('one field and one button', await p.eval("[document.querySelectorAll('.m-lead input').length, document.querySelectorAll('.m-lead button').length]"), [1, 1]);
      t.ok('a black card on the white list', /^rgb\((\d|1\d), (\d|1\d), (\d|1\d)\)$/.test(g.ground), g.ground);
    }
    t.check(`${width}: as wide as the rows`, g.flush, [0, 0]);
    t.ok(`${width}: clear of the rows above and below`, g.above >= 20 && g.below >= 20, `${g.above} and ${g.below}px`);
    t.ok(`${width}: field and button of 44px or more`, g.field >= 44 && g.btn.h >= 44, JSON.stringify(g));
    if (width < 761) t.ok(`${width}: the button under the field, as wide as it`, g.btn.under && g.btn.l === 0 && g.btn.r === 0, JSON.stringify(g.btn));
    t.check(`${width}: no sideways scroll`, [await p.eval(SIDEWAYS), g.inside], [0, 0]);
    if (width === 375) { // sent from the foot of the screen, where Sort and Filter float over the list
      const bar = "document.querySelector('.m-filterbtn').getBoundingClientRect().top";
      await p.eval("document.querySelector('.m-lead').scrollIntoView({ block: 'center', behavior: 'instant' })");
      await t.sleep(400);
      await p.eval(`(() => { const b = document.querySelector('.m-lead button').getBoundingClientRect(); window.scrollTo({ top: scrollY + b.bottom - ${bar} + 8, behavior: 'instant' }); document.querySelector('.m-lead [data-contact]').value = 'name@example.com'; document.getElementById('m-lead-form').requestSubmit(); })()`);
      await t.sleep(900);
      t.check('375: the note after sending is clear of Sort and Filter', await p.eval(`(() => { const r = document.querySelector('.m-lead [data-demo-note]').getBoundingClientRect(); return r.height > 0 && r.bottom <= ${bar}; })()`), true);
    }
    await p.close();
  }
}

export async function run(t) {
  // ---------- every field here asks with the consent line ----------
  {
    const p = await t.visit('/deals/');
    const q = await t.visit('/shop/');
    const LINES = "[...document.querySelectorAll('[data-contact-form]')].map((f) => [f.id, f.querySelector('[data-contact-consent]').textContent.trim(), f.hasAttribute('data-demo-form'), !!f.querySelector('[data-demo-note][hidden]'), ...['inputmode', 'autocomplete', 'autocorrect'].map((a) => f.querySelector('[data-contact]').getAttribute(a))])";
    const good = (...ids) => ids.filter(Boolean).map((id) => [id, CONSENT[id], true, true, 'email', 'email', 'off']);
    const join = t.on('rewardsPopup') && 'm-join-form', more = t.on('leadMagnets');
    t.check('/deals/: the reminder and the pop-up ask with their consent lines', await p.eval(LINES), good(more && t.on('deals') && 'm-remind-form', join));
    t.check('/shop/: the offer and the pop-up too', await q.eval(LINES), good(more && 'm-lead-form', join));
    t.check('no field can put what was typed into the address, with scripts off', await q.eval("[...document.querySelectorAll('[data-contact-form] [name]')].map((f) => f.name)"), []);
    await p.close(); await q.close();
  }
  await popup(t);
  if (t.on('leadMagnets')) await field(t);
  await reminder(t);
  await lead(t);
}
