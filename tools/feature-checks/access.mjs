// access.mjs - the accessibility button on every page and its panel: larger text, higher contrast, underlined links, no
// motion. What is proven: every control changes what is drawn (black sections, white ones, photo tiles, panels), the
// choices are there at the first paint of the next page, Reset takes them away, the button opens whole and on no word that
// matters and then stands still, and at the largest text no page goes sideways and nothing loses words.
// Two of the tools below are tried on a planted mistake first: a check that cannot see one proves nothing.
import { FEATURES } from '../features-on.mjs';

export const title = 'access';

const KEY = 'highgrade-blaze-v4-accessibility';
const ALL = { text: 2, contrast: true, links: true, motion: true };
const PRODUCT = '/shop/flower/crescendo/';
const BASE_PAGES = ['/', '/shop/', '/shop/flower/', '/shop/medical/', PRODUCT, '/deals/', '/rewards/', '/about-us/', '/blog/', '/blog/product-guides/', '/cannabis-laws-by-state/',
  '/cannabis-laws-by-state/california/', '/careers/', '/events/', '/faq/', '/getting-a-medical-card/', '/contact/', '/privacy-policy/', '/site-map/', '/404.html'];

// ---------- what runs in the page ----------
// the button as it stands right now: is all of it in view, under the header; which words that matter does it cover (a heading,
// the consent lines, the note on sample prices, anything at least 1.3 times as large as the text: names, prices, percentages,
// hours); what that people
// press would get the press if the button were not there
const PLACE = `(() => {
  const btn = document.querySelector('.a11y-btn'), b = btn.getBoundingClientRect(), large = 1.3 * parseFloat(getComputedStyle(document.documentElement).fontSize), words = [], press = new Set();
  const walk = document.createTreeWalker(document.querySelector('.site'), NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement;
    if (!n.data.trim() || e.offsetWidth < 3 || e.closest('.mega, .nav, [inert]') || !e.checkVisibility({ visibilityProperty: true })) continue;
    const size = parseFloat(getComputedStyle(e).fontSize);
    if (size < large && !e.closest('h1, h2, h3, [data-contact-consent], .a-form__terms, .m-sample')) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    // the letters, not the line box around them (the headline font's is twice as tall)
    for (const q of r.getClientRects()) { const mid = (q.top + q.bottom) / 2; if (Math.min(q.right, b.right) - Math.max(q.left, b.left) > 0.5 && Math.min(mid + 0.36 * size, b.bottom) - Math.max(mid - 0.36 * size, b.top) > 0.5) { words.push(n.data.trim().slice(0, 24)); break; } }
  }
  const centre = document.elementFromPoint(b.left + 24, b.top + 24);
  btn.style.pointerEvents = 'none';
  for (let x = b.left + 1; x < b.right; x += 3) for (let y = b.top + 1; y < b.bottom; y += 3) { const at = document.elementFromPoint(x, y), p = at && at.closest('a[href], button, input, select, textarea, summary, label'); if (p) press.add((typeof p.className === 'string' && p.className ? '.' + p.className.split(' ')[0] : p.tagName.toLowerCase()) + ' ' + p.textContent.trim().slice(0, 20)); }
  btn.style.pointerEvents = '';
  return { top: Math.round(b.top), whole: b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight + 0.5 && b.top >= document.querySelector('[data-header]').getBoundingClientRect().bottom - 0.5, answers: !!centre && btn.contains(centre), words, press: [...press] };
})()`;
const BOX = "(() => { const r = document.querySelector('.a11y-btn').getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight }; })()";

// in everything people press: words that are cut, broken in the middle or past the edge of the screen, and icon buttons past
// the edge; prices that are broken, anywhere; and the page's own width
const WORDS = `(() => {
  const bad = [], scope = document.querySelector('dialog[open]') || document.body, W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W) bad.push('the page is ' + document.documentElement.scrollWidth + ' wide');
  const shown = (el) => { if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false; for (let n = el; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.clipPath === 'inset(50%)' || (s.overflow !== 'visible' && (n.offsetWidth <= 2 || n.offsetHeight <= 2))) return false; } return true; };
  const slides = (el) => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (/auto|scroll/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth) return n; return null; };
  for (const el of scope.querySelectorAll('a[href], button, summary, label')) {
    if (!shown(el) || el.closest('[aria-hidden="true"], [inert]') || (innerWidth < 1024 && scope === document.body && el.closest('.nav'))) continue;
    const say = (what, t) => bad.push(what + ': "' + t.trim().replace(/\\s+/g, ' ').slice(0, 40) + '" in ' + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).join('.') : el.tagName.toLowerCase()));
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), side = slides(el), box = el.getBoundingClientRect();
    if (!side && !el.matches('.a11y-btn') && (box.right > W + 1 || box.left < -1)) say('past the edge of the screen', el.getAttribute('aria-label') || el.textContent || '');
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const host = t.parentElement;
      if (!t.data.trim() || !shown(host)) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0.5), half = 0.36 * parseFloat(getComputedStyle(host).fontSize), mid = (r) => (r.top + r.bottom) / 2; // the letters of a line
      if (!side && !el.closest('dialog') && rects.some((r) => r.right > W + 1 || r.left < -1)) { say('past the edge of the screen', t.data); continue; }
      for (let n = host; n && n !== document.body && n !== side; n = n.parentElement) {
        const s = getComputedStyle(n), c = n.getBoundingClientRect();
        if (/auto|scroll/.test(s.overflowY)) break;
        if ((/hidden|clip/.test(s.overflowX) && rects.some((r) => r.right > c.right + 1 || r.left < c.left - 1)) || (/hidden|clip/.test(s.overflowY) && rects.some((r) => mid(r) + half > c.bottom + 1 || mid(r) - half < c.top - 1))) { say('cut', t.data); break; }
      }
      if (/^\\s*[\\w.-]+\\.\\w{2,}\\/\\S+\\s*$/.test(t.data)) continue; // a web address may go over two lines
      for (const m of t.data.matchAll(/[^\\s\\-\\u2013\\/.,@&]{4,}/g)) {
        const w = document.createRange(); w.setStart(t, m.index); w.setEnd(t, m.index + m[0].length);
        const tops = [...w.getClientRects()].filter((r) => r.width > 0.5).map((r) => r.top);
        if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 3) { say('broken word ' + m[0], t.data); break; }
      }
    }
  }
  const all = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let t = all.nextNode(); t; t = all.nextNode()) for (const m of /\\$\\d/.test(t.data) && shown(t.parentElement) ? t.data.matchAll(/\\$[\\d.,]+\\d/g) : []) {
    const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
    const tops = [...r.getClientRects()].filter((q) => q.width > 0.5).map((q) => q.top);
    if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 3) bad.push('broken price ' + m[0]);
  }
  const cv = document.createElement('canvas').getContext('2d');
  for (const f of scope.querySelectorAll('select')) { // the longest choice has to fit beside its arrow
    if (!shown(f)) continue;
    const s = getComputedStyle(f); cv.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
    const room = f.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    for (const o of f.options) if (cv.measureText(o.text).width > room + 1) bad.push('does not fit its list: "' + o.text + '"');
  }
  return [...new Set(bad)];
})()`;

// contrast of an element's words with the solid ground behind them (the nearest ancestor with an opaque fill)
const TONES = `(window.tones = (sel) => {
  const num = (s) => { const n = (s.match(/[\\d.]+/g) || []).map(Number); return /^color\\(srgb/.test(s) ? [n[0] * 255, n[1] * 255, n[2] * 255, n.length > 3 ? n[3] : 1] : [n[0], n[1], n[2], n.length > 3 ? n[3] : 1]; };
  const lum = (c) => [0.2126, 0.7152, 0.0722].reduce((a, k, i) => { const v = c[i] / 255; return a + k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
  if (!el) return null;
  let g = el; while (g && num(getComputedStyle(g).backgroundColor)[3] < 0.99) g = g.parentElement;
  const ground = num(getComputedStyle(g || document.body).backgroundColor), s = getComputedStyle(el), ink = num(s.color);
  let out = el.parentElement; while (out && num(getComputedStyle(out).backgroundColor)[3] < 0.99) out = out.parentElement;
  const around = num(getComputedStyle(out || document.body).backgroundColor);
  return { text: +ratio(ink, ground).toFixed(2), ink: ink.slice(0, 3).join(), ground: ground.slice(0, 3).join(), edge: parseFloat(s.borderTopWidth) ? +ratio(num(s.borderTopColor).map((v, i, a) => (i < 3 ? v * a[3] + around[i] * (1 - a[3]) : 1)), around).toFixed(2) : null, fill: num(s.backgroundColor)[3], blur: s.backdropFilter };
}) && 1`;
const html = "(() => { const r = document.documentElement; return ['text', 'contrast', 'links', 'motion'].filter((n) => r.hasAttribute('data-a11y-' + n)).map((n) => n + (n === 'text' ? r.getAttribute('data-a11y-text') : '')).join(' '); })()";

export async function run(t) {
  const files = ['index.html', 'shop/index.html', 'privacy-policy/index.html', '404.html'];
  if (!t.on('access')) {
    for (const f of files) t.check(`${f}: nothing of it while its switch is off`, /a11y|m-access|feat-access|access\.js/.test(t.read(f)), false);
    return;
  }
  const PAGES = [...BASE_PAGES, ...(t.on('account') ? ['/my-account/'] : [])];
  const open = async (p) => { await p.click('.a11y-btn'); await t.sleep(250); };

  // ---------- in the built pages ----------
  for (const f of files) {
    const s = t.read(f), sheets = [...s.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
    t.check(`${f}: one button, one panel`, [(s.match(/class="a11y-btn"/g) || []).length, (s.match(/<dialog class="m-panel m-panel--left" id="m-access"/g) || []).length], [1, 1]);
    t.ok(`${f}: its stylesheet is the last one`, /feat-access\.css$/.test(sheets.pop()));
    t.ok(`${f}: the choices are read in <head>`, s.indexOf(KEY) > 0 && s.indexOf(KEY) < s.indexOf('</head>'));
  }

  // ---------- the button ----------
  for (const width of [1440, 768, 375]) {
    const p = await t.visit('/about-us/', { width });
    const b = await p.eval(BOX);
    const size = width < 1024 ? 48 : 36;
    t.check(`${width}: ${size}px, in the bottom left corner`, [Math.round(b.w), Math.round(b.h), b.left >= 0 && b.left <= 32, b.bottom <= b.vh && b.vh - b.bottom <= 32 + (width < 1024 ? 160 : 0)], [size, size, true, true]);
    await p.close();
  }
  // on a desktop it stands in the page's margin: never on a word, a number or a card, wherever the visitor has scrolled to
  for (const width of [1024, 1280, 1440, 1536]) {
    const p = await t.visit('/deals/', { width, height: 760 });
    const at = await p.eval("(() => { const b = document.querySelector('.a11y-btn').getBoundingClientRect(); const w = [...document.querySelectorAll('main .wrap, main .wrap--wide')].map((e) => e.getBoundingClientRect().left + parseFloat(getComputedStyle(e).paddingLeft)); return { left: b.left, right: b.right, content: Math.min(...w) }; })()");
    t.ok(`${width}: whole, and clear of the content`, at.left >= 2 && at.right + 2 <= at.content + 0.5, `${at.left}-${at.right}, the content starts at ${at.content}`);
    await p.close();
  }
  let p = await t.visit('/about-us/');
  await p.eval(TONES);
  const look = await p.eval("(() => { const b = document.querySelector('.a11y-btn'), s = getComputedStyle(b); return { name: b.textContent.trim(), round: parseFloat(s.borderTopLeftRadius) >= 24 || s.borderTopLeftRadius === '50%', fill: s.backgroundColor, symbol: b.querySelectorAll('svg circle').length >= 2 && !!b.querySelector('svg path'), color: s.color }; })()");
  t.check('its name, its shape, its symbol', [look.name, look.round, look.symbol], ['Accessibility options', true, true]);
  const on = (a, b) => p.eval(`(() => { const d = document.createElement('div'); d.style.cssText = 'color:${a};background:${b}'; document.body.append(d); const r = tones(d).text; d.remove(); return r; })()`);
  t.ok('a blue that shows the white symbol at 4.5:1 and itself on white and on black at 3:1', await on(look.color, look.fill) >= 4.5 && await on(look.fill, '#fff') >= 3 && await on(look.fill, '#000') >= 3, look.fill);
  await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await p.key('Tab');
  const onButton = "document.activeElement.matches('.a11y-btn')";
  t.check('the second stop of the Tab key, right after the skip link', await p.eval(onButton), true);
  t.ok('with a ring', await p.eval("parseFloat(getComputedStyle(document.activeElement).outlineWidth) >= 2"));

  // ---------- the panel ----------
  for (const type of ['keyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) });
  await t.sleep(450);
  t.check('Enter opens the panel, named Accessibility', await p.eval("(() => { const d = document.querySelector('#m-access'); return [d.open, document.getElementById(d.getAttribute('aria-labelledby')).textContent, d.contains(document.activeElement)]; })()"), [true, 'Accessibility', true]);
  await p.key('Escape'); await t.sleep(350);
  t.check('Esc closes it and the focus is back on the button', await p.eval(`[document.querySelector('#m-access').open, ${onButton}]`), [false, true]);
  await open(p);
  const parts = await p.eval(`(() => { const d = document.querySelector('#m-access'); const name = (e) => (e.getAttribute('aria-label') || (e.labels && e.labels[0] ? e.labels[0].textContent : '') || (e.getAttribute('aria-labelledby') ? document.getElementById(e.getAttribute('aria-labelledby')).textContent : e.textContent)).trim().replace(/\\s+/g, ' '); return {
    sizes: [...d.querySelectorAll('input[type=radio]')].map((e) => [name(e).replace(/^Aa /, ''), e.checked]), group: (d.querySelector('fieldset legend') || {}).textContent,
    switches: [...d.querySelectorAll('[role=switch]')].map((e) => [name(e), e.getAttribute('aria-checked')]),
    phone: (d.querySelector('a[href^="tel:"]') || {}).textContent, small: [...d.querySelectorAll('button, label, a')].map((e) => e.getBoundingClientRect()).filter((r) => r.height < 44).length }; })()`);
  t.check('three text sizes, the first one on', parts.sizes, [['Normal', true], ['Larger', false], ['Largest', false]]);
  t.check('they are a group with a name', parts.group, 'Text size');
  t.check('three switches, all off', parts.switches, [['Higher contrast', 'false'], ['Underline links', 'false'], ['Stop motion', 'false']]);
  t.ok("the store's phone number", /\(\d{3}\) \d{3}-\d{4}/.test(parts.phone || ''), parts.phone);
  t.check('nothing in it is under 44px tall', parts.small, 0);
  await p.close();

  // ---------- every control changes what is drawn ----------
  p = await t.visit('/');
  await p.eval(TONES);
  const size = () => p.eval("['.site-footer', '.demo-form__input', '#m-access .a11y-switch__l'].map((s) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize))");
  const before = await size();
  await open(p);
  await p.click('#m-access label:has(input[value="1"])');
  const larger = await size();
  t.ok('"Larger" sets the page, its fields and the panel 12.5% larger', larger.every((v, i) => Math.abs(v / before[i] - 1.125) < 0.005), JSON.stringify([before, larger]));
  await p.click('#m-access label:has(input[value="2"])');
  const largest = await size();
  t.ok('"Largest" 25% larger', largest.every((v, i) => Math.abs(v / before[i] - 1.25) < 0.005), JSON.stringify([before, largest]));
  t.check('the choice is shown', await p.eval("[...document.querySelectorAll('#m-access input[type=radio]')].map((e) => e.checked)"), [false, false, true]);
  await p.key('ArrowLeft');
  t.check('the arrow keys choose, too', (await size())[0] / before[0], 1.125);
  await p.click('#m-access label:has(input[value="0"])');
  t.check('"Normal" goes back', await size(), before);

  // a black section, a white one, a photo tile on white, the panel
  const spots = { 'a black section (footer)': ['.footer__name', '.footer__copy'], 'a white section': ['.h-guides .display, .h-cats .display, main .band .display', null], 'a photo tile': ['.h-guide__t', '.h-guide__go'], 'the panel': ['#m-access .m-panel__h', '#m-access .a11y-switch__d'] };
  const tones = () => p.eval(`(() => { const o = ${JSON.stringify(spots)}, out = {}; for (const k in o) out[k] = o[k].map((s) => (s ? tones(s) : null)); return out; })()`);
  const glass = () => p.eval("[...document.querySelectorAll('main .glass')].filter((e) => e.checkVisibility()).map((e) => tones(e)).map((x) => [x.fill, x.blur])");
  const plain = await tones(), smoke = await glass();
  await p.click('#m-access [data-a11y-set="contrast"]'); await t.sleep(200);
  const high = await tones(), solid = await glass();
  t.check('"Higher contrast" says it is on', await p.eval("document.querySelector('#m-access [data-a11y-set=contrast]').getAttribute('aria-checked')"), 'true');
  for (const k of Object.keys(spots)) {
    const [main, second] = high[k];
    t.ok(`higher contrast, ${k}: text in full black or white`, main && /^(0,0,0|255,255,255)$/.test(main.ink) && main.text > 19, JSON.stringify(main));
    if (second) t.ok(`higher contrast, ${k}: secondary text at 12:1 or more, and more than before`, second.text >= 12 && second.text > plain[k][1].text, `${plain[k][1].text} -> ${second.text}`);
  }
  t.ok('higher contrast: every pane is solid', solid.length > 3 && solid.every(([a, blur]) => a === 1 && (blur === 'none' || !blur)), `${JSON.stringify(smoke.slice(0, 3))} -> ${JSON.stringify(solid.filter(([a, b2]) => a < 1 || (b2 && b2 !== 'none')).slice(0, 5))}`);
  await p.click('#m-access [data-a11y-set="contrast"]'); await t.sleep(200);
  t.check('and off again', await tones(), plain);

  const lines = () => p.eval("['.footer__links a', '.footer__legal-links a', '.nav__link[href]', '.h-guide__go', '.h-guide__t', 'main .btn[href]'].map((s) => { for (let n = document.querySelector(s); n; n = n.matches('a') ? null : n.parentElement) if (/underline/.test(getComputedStyle(n).textDecorationLine)) return true; return false; })");
  const bare = await lines();
  await p.click('#m-access [data-a11y-set="links"]');
  t.check('"Underline links": the footer, the menu, and in a card the words that lead on, not its title; a button gets none', [bare, await lines()], [[false, false, false, false, false, false], [true, true, true, true, false, false]]);
  await p.close();

  // ---------- stop motion ----------
  p = await t.visit('/', { settle: 1500 });
  const moving = "(() => ({ running: document.getAnimations().filter((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().duration > 1).length, video: [...document.querySelectorAll('main video')].map((v) => v.paused), toggle: [...document.querySelectorAll('.motion-toggle')].map((b) => b.getAttribute('aria-pressed')) }))()";
  const lively = await p.eval(moving);
  t.ok('before: the hero film plays', lively.video.length > 0 && lively.video.every((x) => x === false), JSON.stringify(lively));
  await p.eval("document.addEventListener('hg-motion', (e) => { (window.__motion = window.__motion || []).push(document.documentElement.hasAttribute('data-a11y-motion')); })");
  await open(p);
  await p.click('#m-access [data-a11y-set="motion"]'); await t.sleep(400);
  const still = await p.eval(moving);
  t.check('"Stop motion": nothing runs, the film is paused, the page\'s own button says so', [still.running, still.video.every(Boolean), still.toggle.every((x) => x === 'true')], [0, true, true]);
  t.check('it tells the page (hg-motion, the attribute already set)', await p.eval('window.__motion'), [true]);
  await p.eval("document.querySelector('#m-access').close()");
  await p.eval("document.querySelector('.footer__mark').scrollIntoView({ block: 'center' })"); await t.sleep(400);
  t.check('nothing runs at the foot of the page either', (await p.eval(moving)).running, 0);
  const picture = () => p.eval("(() => { scrollTo(0, 0); return [...document.querySelectorAll('main .band')].slice(0, 2).map((b) => [...b.querySelectorAll('[aria-current], .is-active, [data-day].is-on, [aria-selected=true], [aria-pressed=true]')].map((e) => e.textContent.trim().slice(0, 20) + e.className + (e.getAttribute('aria-controls') || '')).join('|') + [...b.querySelectorAll('*')].map((e) => e.scrollLeft).filter(Boolean).join()).join('#'); })()");
  const one = await picture(); await t.sleep(8200);
  t.check('every carousel stands still (8 seconds)', await picture(), one);
  await open(p); await p.click('#m-access [data-a11y-set="motion"]'); await t.sleep(400);
  const again = await p.eval(moving);
  t.check('off again: the film plays and the page is told', [again.video.every((x) => x === false), await p.eval('window.__motion')], [true, [true, false]]);
  await p.close();
  p = await t.visit('/', { settle: 1500, local: { [KEY]: '{"motion":true}' } });
  t.check('chosen on an earlier page: the film never starts', await p.eval("[...document.querySelectorAll('main video')].map((v) => [v.paused, v.currentTime < 0.2])"), [[true, true]]);
  t.ok('and "Play motion" still plays it for who wants it', await p.click('.motion-toggle') && (await p.eval(moving)).video.every((x) => x === false));
  await p.close();
  p = await t.visit('/faq/');
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await p.pg.goto(t.base + '/about-us/', { settle: 400 });
  t.ok('a device that asks for less motion: the panel says so', /device/i.test(await p.eval("document.getElementById('a11y-motion-d').textContent")));
  await p.close();

  // ---------- kept, without a flash ----------
  p = await t.visit('/about-us/', { width: 375, height: 812 });
  await open(p);
  await p.click('#m-access label:has(input[value="2"])');
  for (const k of ['contrast', 'links', 'motion']) await p.click(`#m-access [data-a11y-set="${k}"]`);
  t.check('all four on', await p.eval(html), 'text2 contrast links motion');
  t.check('kept under its key', JSON.parse(await p.eval(`localStorage.getItem('${KEY}')`)), ALL);
  // what the next page has at the moment its <body> begins, before anything can be painted
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "new MutationObserver((m, o) => { if (document.body) { o.disconnect(); window.__first = [...document.documentElement.attributes].map((a) => a.name).filter((n) => /^data-a11y/.test(n)).sort().join(' ') + ' ' + getComputedStyle(document.documentElement).fontSize; } }).observe(document, { childList: true, subtree: true });" });
  await p.pg.goto(t.base + '/shop/', { settle: 700 });
  t.check('the next page has them before its first paint', await p.eval('window.__first'), 'data-a11y-contrast data-a11y-links data-a11y-motion data-a11y-text 20px');
  await open(p);
  t.check('and its panel shows them', await p.eval("[[...document.querySelectorAll('#m-access input[type=radio]')].map((e) => e.checked), [...document.querySelectorAll('#m-access [role=switch]')].map((e) => e.getAttribute('aria-checked'))]"), [[false, false, true], ['true', 'true', 'true']]);

  // ---------- Reset ----------
  t.ok('Reset is there', await p.click('#m-access [data-a11y-reset]'));
  t.check('Reset clears the page, the panel and the browser', [await p.eval(html), await p.eval(`localStorage.getItem('${KEY}')`), await p.eval("[[...document.querySelectorAll('#m-access input[type=radio]')].map((e) => e.checked), [...document.querySelectorAll('#m-access [role=switch]')].map((e) => e.getAttribute('aria-checked'))]")], ['', null, [[true, false, false], ['false', 'false', 'false']]]);
  t.ok('and says so', /\w/.test(await p.eval("document.querySelector('#m-access [role=status]').textContent")));
  await p.pg.goto(t.base + '/faq/', { settle: 500 });
  t.check('the next page is normal again', [await p.eval(html), await p.eval("getComputedStyle(document.documentElement).fontSize")], ['', '16px']);
  await p.close();
  p = await t.visit('/faq/');
  const other = await t.visit('/about-us/', { keep: true });
  await open(other);
  await other.click('#m-access [data-a11y-set="contrast"]');
  t.check('a choice in one tab reaches the other', [await p.eval(html), await p.eval("document.querySelector('#m-access [data-a11y-set=contrast]').getAttribute('aria-checked')")], ['contrast', 'true']);
  await other.close();
  await p.eval(`(() => { localStorage.setItem('${KEY}', '{"links":true}'); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); })()`);
  t.check('a page the Back button brings back as it was left catches up', await p.eval(html), 'links');
  await p.close();
  p = await t.visit('/faq/', { local: { [KEY]: '{"text":7,"contrast":"yes"' } });
  t.check('a broken entry in the browser does nothing', [await p.eval(html), await p.eval("document.querySelector('.a11y-btn').checkVisibility()")], ['', true]);
  await p.close();

  // ---------- where it stands ----------
  p = await t.visit('/faq/', { width: 375, height: 812 });
  const planted = await p.eval(`(() => { const r = document.querySelector('.a11y-btn').getBoundingClientRect(), d = document.createElement('div'); d.innerHTML = '<button>press</button><h2 style="font-size:24px;line-height:1;margin:0">planted</h2>'; d.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px'; document.querySelector('.site').append(d); const out = ${PLACE}; d.remove(); return [out.words.includes('planted'), out.press.some((x) => /press/.test(x))]; })()`);
  t.check('(the tool sees a planted heading and a planted button under it)', planted, [true, true]);
  await p.close();

  // a phone: it opens whole and on no word that matters, then no scrolling moves it, and at the end of the page the last links
  // come clear of it. Every place it takes while the page scrolls is written down, not only where it ends
  const TEN = ['/?today=2026-12-16', '/?today=2026-12-19', '/contact/', '/about-us/', '/faq/', t.on('account') ? '/my-account/' : '/careers/', PRODUCT,
    '/shop/medical/sample-apothecary-cbd-tincture/', '/shop/flower/watermelon-sherbert/', '/shop/concentrates/sample-extracts-blue-dream-wax/'];
  const WATCH = "(() => { window.__tops = new Set(); const tick = () => { window.__tops.add(Math.round(document.querySelector('.a11y-btn').getBoundingClientRect().top)); requestAnimationFrame(tick); }; tick(); })()";
  for (const [width, height] of [[375, 812], [390, 664], [390, 844]]) {
    const words = [], cut = [], moved = [], end = [];
    for (const path of TEN) {
      p = await t.visit(path, { width, height, settle: 500 });
      const at = await p.eval(PLACE);
      if (at.words.length) words.push(`${path}: ${at.words.join(', ')}`);
      if (!at.whole || !at.answers) cut.push(path);
      await p.eval(WATCH);
      for (let i = 1; i <= 10; i++) { await p.eval(`scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * ${i / 10}, behavior: 'instant' })`); await t.sleep(height === 844 ? 40 : 200); }
      await t.sleep(400);
      const tops = await p.eval('[...window.__tops]');
      if (tops.length !== 1) moved.push(`${path}: ${tops.join(', ')}`);
      const last = await p.eval(PLACE);
      if (last.press.length) end.push(`${path}: ${last.press.join(', ')}`);
      await p.close();
    }
    t.check(`${width}x${height}: it opens on no heading, name, price, percentage, hour or consent line, on ten pages`, words, []);
    t.check(`${width}x${height}: it opens whole and answers a press`, cut, []);
    t.check(`${width}x${height}: ten scroll stops on ten pages never move it`, moved, []);
    t.check(`${width}x${height}: the last links of the page come clear of it`, end, []);
  }
  p = await t.visit('/shop/', { width: 375, height: 812 });
  const hits = [];
  for (let i = 0; i < 4; i++) {
    await p.send('Input.synthesizeScrollGesture', { x: 220, y: 560, yDistance: -380, speed: 1800 }); await t.sleep(300);
    const b = await p.eval(BOX);
    await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.left + 24, y: b.top + 24 }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await t.sleep(400);
    hits.push(await p.eval("(() => { const d = document.querySelector('#m-access'), was = d.open; d.close(); return was; })()"));
  }
  t.check('a press 0.3 seconds after a swipe opens the panel, four times', hits, [true, true, true, true]);
  await p.close();

  // from 1024px up it is simply in its corner, on every page: in the margin of 40px (2px, the button, 2px)
  for (const [width, height] of [[1024, 768], [1440, 900]]) {
    const off = [];
    for (const path of PAGES) { p = await t.visit(path, { width, height, settle: 120 }); const b = await p.eval(BOX); if (b.left !== 2 || b.vh - b.bottom !== 16) off.push(`${path}: ${b.left}, ${b.vh - b.bottom}`); await p.close(); }
    t.check(`${width}: in its corner on ${PAGES.length} page types`, off, []);
  }

  // a first visit: between the header and the cookie bar, and where a low window has no room for that, on top of the bar
  const low = [];
  for (const [width, height] of [[375, 812], [375, 667], [320, 568], [568, 320], [667, 375], [844, 390], [427, 341], [320, 256], [1440, 900]]) for (const path of ['/', '/shop/', PRODUCT, '/deals/']) {
    p = await t.visit(path, { width, height, consent: null, settle: 200 });
    const at = await p.eval(PLACE), over = await p.eval("(() => { const c = document.querySelector('.cookie-bar__card').getBoundingClientRect(), b = document.querySelector('.a11y-btn').getBoundingClientRect(); return b.right > c.left && b.bottom > c.top; })()");
    if (!at.whole || !at.answers || (over && height > 400)) low.push(`${width}x${height} ${path}: ${JSON.stringify({ whole: at.whole, answers: at.answers, over })}`);
    await p.close();
  }
  t.check('cookie bar up, in nine windows down to 320x256: the whole button in view, and a press on it arrives', low, []);
  p = await t.visit('/', { width: 375, height: 812, consent: null });
  const up = (await p.eval(BOX)).top;
  await p.click('[data-cookie-essential]'); await t.sleep(300);
  const soon = (await p.eval(BOX)).top; await t.sleep(1100);
  t.check('the cookie bar answered with a tap: it stays put for a second, then goes down to its place', [soon === up, (await p.eval(BOX)).top > up + 100], [true, true]);
  await p.close();

  // the keyboard: whatever has the focus is never under it
  p = await t.visit('/faq/', { width: 375, height: 812, local: { [KEY]: '{"motion":true}' } });
  const under = []; let walked = 0;
  for (let i = 0; i < 60; i++) {
    await p.key('Tab'); await t.sleep(260);
    const r = await p.eval("(() => { const a = document.activeElement, b = document.querySelector('.a11y-btn'); if (!a || a === b || a === document.body || !a.closest('.site')) return null; const q = a.getBoundingClientRect(), p = b.getBoundingClientRect(); return { on: Math.min(q.right, p.right) - Math.max(q.left, p.left) > 0.5 && Math.min(q.bottom, p.bottom) - Math.max(q.top, p.top) > 0.5, what: a.textContent.trim().slice(0, 24), last: !!a.closest('.footer__legal-links li:last-child') }; })()");
    if (!r) continue;
    walked++; if (r.on) under.push(r.what); if (r.last) break;
  }
  t.check('the Tab key through a whole page: the focus is never under it', [walked > 30, under], [true, []]);
  await p.close();

  // the message pill stands beside it, also on the smallest phone with the largest text
  for (const [width, text] of [[375, 0], [320, 2]]) {
    p = await t.visit('/shop/', { width, height: 640, local: { [KEY]: `{"text":${text}}` } });
    await p.eval("document.dispatchEvent(new CustomEvent('hg-toast', { detail: 'Added to cart: a product with quite a long name, 3.5 g' }))"); await t.sleep(700);
    t.check(`${width}${text ? ', largest text' : ''}: the message pill does not touch it`, await p.eval("(() => { const a = document.querySelector('.toast').getBoundingClientRect(), b = document.querySelector('.a11y-btn').getBoundingClientRect(); return [document.querySelector('.toast').classList.contains('is-on'), b.bottom <= a.top || b.top >= a.bottom || b.right <= a.left]; })()"), [true, true]);
    await p.close();
  }
  // the open phone menu covers it; the 21+ question does not
  p = await t.visit('/', { width: 375, height: 812 });
  await p.click('[data-nav-toggle]'); await t.sleep(500);
  t.check('the open phone menu lies over it', await p.eval("(() => { const r = document.querySelector('.a11y-btn').getBoundingClientRect(), e = document.elementFromPoint(r.left + 24, r.top + 24); return !e.closest('.a11y-btn'); })()"), true);
  await p.close();
  p = await t.visit('/', { width: 375, height: 812, age: false });
  const round = [];
  for (let i = 0; i < 4; i++) { round.push(await p.eval("(document.activeElement.textContent || '').trim()")); await p.key('Tab'); }
  t.check('at the 21+ question the Tab key goes round its two answers and the button', round, ['Yes', 'No', 'Accessibility options', 'Yes']);
  t.ok('and the panel opens over the question', await p.click('.a11y-btn') && await p.eval("document.querySelector('#m-access').open && !document.querySelector('[data-age-gate]').hidden"));
  await p.close();

  // ---------- the largest text ----------
  p = await t.visit('/faq/', { width: 375, height: 812, local: { [KEY]: '{"text":2}' } });
  const cut = await p.eval(`(() => { const a = document.createElement('a'); a.href = '#x'; a.className = 'btn btn--sun'; a.style.cssText = 'white-space:nowrap;width:120px'; a.textContent = 'a planted label that cannot fit'; document.querySelector('main .wrap').append(a); const out = ${WORDS}; a.remove(); return out; })()`);
  t.ok('(the tool sees a planted label that is cut)', cut.some((x) => /planted/.test(x)), JSON.stringify(cut));
  await p.close();
  for (const [width, height] of [[320, 568], [375, 812]]) {
    const bad = [];
    for (const path of PAGES) {
      p = await t.visit(path, { width, height, settle: 250, local: { [KEY]: '{"text":2,"motion":true}' } });
      for (const f of await p.eval(WORDS)) bad.push(`${path}: ${f}`);
      if (['/', '/shop/', PRODUCT, '/deals/'].includes(path)) {
        for (const id of await p.eval("[...document.querySelectorAll('dialog[id]')].map((d) => d.id)")) {
          await p.eval(`document.getElementById('${id}').showModal()`); await t.sleep(80);
          for (const f of await p.eval(WORDS)) bad.push(`${path} #${id}: ${f}`);
          await p.eval(`document.getElementById('${id}').close()`);
        }
      }
      await p.close();
    }
    t.check(`${width}, largest text: no page goes sideways, no button loses words`, bad, []);
  }

  // a filled cart and search results on the smallest phone: whole words, and the price beside no word
  p = await t.visit('/shop/', { width: 320, height: 568, local: { [KEY]: '{"text":2,"motion":true}' } });
  const clash = (line) => `[...document.querySelectorAll('${line}')].filter((l) => { const of = (s) => [...l.querySelectorAll(s)].flatMap((e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; }); return of('[class*="name"], [class*="brand"]').some((a) => of('[class*="price"]').some((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3)); }).map((l) => l.textContent.trim().slice(0, 40))`;
  await p.eval("(() => { const long = (s) => Math.max(...s.split(/\\s+/).map((w) => w.length)), all = new Map([...document.querySelectorAll('[data-p]')].map((e) => [e.getAttribute('data-p'), e.querySelector('.m-card__name').textContent])), cart = {}; [...all].sort((a, b) => long(b[1]) - long(a[1])).slice(0, 6).forEach(([id]) => { cart[id] = 2; }); localStorage.setItem('highgrade-blaze-v4-cart', JSON.stringify(cart)); })()");
  await p.pg.goto(t.base + '/shop/', { settle: 300 });
  await p.eval("document.querySelector('[data-open=\"m-cart\"]').click()"); await t.sleep(500);
  t.check('320, largest text, six products in the cart: whole words, no price on a name', [await p.eval("document.querySelectorAll('[data-cart-lines] .m-line').length"), await p.eval(WORDS), await p.eval(clash('[data-cart-lines] .m-line'))], [6, [], []]);
  await p.eval("document.querySelector('#m-cart').close(); document.querySelector('[data-open=\"m-search\"]').click()"); await t.sleep(200);
  await p.eval("(() => { const f = document.querySelector('#m-search-q'); f.value = 'flower'; f.dispatchEvent(new Event('input', { bubbles: true })); })()"); await t.sleep(400);
  t.check('320, largest text, six search results: the same', [await p.eval("document.querySelectorAll('.m-hit').length"), await p.eval(WORDS), await p.eval(clash('.m-hit'))], [6, [], []]);
  await p.close();
  const smaller = [];
  for (const [path, sel] of [['/', '.h-cat__name'], ['/about-us/', '.p-cat__name'], ['/blog/', '.p-post__title'], ['/deals/', '.m-deal__t']]) {
    const sizes = [];
    for (const text of [0, 1, 2]) { p = await t.visit(path, { width: 320, height: 568, settle: 100, local: { [KEY]: `{"text":${text}}` } }); sizes.push(await p.eval(`(() => { const e = document.querySelector('${sel}'); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; })()`)); await p.close(); }
    if (!sizes[0] || sizes[1] < sizes[0] || sizes[2] < sizes[0]) smaller.push(`${sel}: ${sizes.join(', ')}`);
  }
  t.check('320: no tile name gets smaller with larger text', smaller, []);

  // ---------- two corners of the other choices ----------
  if (t.on('deals')) { // red words keep their strength with higher contrast, on white and on the dark look's black
    const { view, switcher } = FEATURES.deals, week = '.dw__pct, .dw__pct span'; // the home page shows the view that was picked, or both
    for (const [path, sel] of [...(switcher || view !== 'week' ? [['/?today=2026-12-16&deals=days', '.dd__big']] : []), ...(switcher || view === 'week' ? [['/?today=2026-12-16&deals=week', week]] : []), ['/deals/?today=2026-12-16', week]]) {
      p = await t.visit(path, { local: { [KEY]: '{"contrast":true}' } });
      await p.eval(TONES);
      const r = await p.eval(`[...document.querySelectorAll('${sel}')].filter((e) => e.checkVisibility({ visibilityProperty: true }) && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => tones(e).text)`);
      t.ok(`higher contrast, ${path.split('?')[0]} ${sel.split(',')[0]}: the percentages at 7:1 or more`, r.length > 0 && Math.min(...r) >= 7, r.join());
      await p.close();
    }
  }
  if (t.on('events')) {
    p = await t.visit('/events/?today=2026-12-19', { width: 375, height: 812, local: { [KEY]: '{"contrast":true}' } });
    await p.eval(TONES);
    const ring = await p.eval("(() => { const n = document.querySelector('.p-cal__tile--today .p-cal__n'); return n && tones(n).edge; })()");
    t.ok('higher contrast, a sale day that is today: its ring shows on the page (3:1)', ring >= 3, ring);
    await p.close();
  }
  const lands = [];
  for (const motion of [false, true]) { // scrolls that jump while motion is stopped end where the gliding ones end
    p = await t.visit('/shop/', { local: { [KEY]: JSON.stringify(motion ? { motion: true } : {}) } });
    const ends = [];
    for (const sel of ['.m-row__nav--next', '.m-banner__nav--next']) { await p.click(sel); await t.sleep(1300); ends.push(await p.eval(`Math.round(document.querySelector('${sel}').parentElement.querySelector('[data-row-list], [data-banner-track]').scrollLeft)`)); }
    lands.push(ends.join()); await p.close();
  }
  t.ok('the arrows of a row and of the banner lead to the same place with and without motion', lands[0] === lands[1] && !/^0|,0/.test(lands[0]), lands.join(' | '));
}
