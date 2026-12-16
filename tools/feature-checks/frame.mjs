// frame.mjs - the shared parts of V4's additions: the store's calendar (dates.js), the slots, the forms (what is typed
// stays out of the address), and how pages print.
import fs from 'node:fs';
import path from 'node:path';
import { NAMES as ALL } from '../features-on.mjs';

export const title = 'frame';

const FORM = /<form\b[^>]*\sdata-demo-form\b[\s\S]*?<\/form>/g;

// Nothing is sent from a form. With scripts off the browser still reloads the page, with every named field behind a "?" in
// the address, where it stays in the history: so the fields have no names (src/build.mjs)
async function forms(t) {
  const pages = [], kinds = new Map(); // each form of the site by its id, with one page that has it
  (function walk(d) {
    for (const f of fs.readdirSync(path.join(t.dir, d), { withFileTypes: true })) {
      if (f.isDirectory()) walk(d + f.name + '/');
      else if (f.name.endsWith('.html')) pages.push(d + f.name);
    }
  })('');
  const named = [];
  for (const f of pages) {
    const html = t.read(f), at = '/' + f.replace(/(^|\/)index\.html$/, '$1');
    for (const m of html.matchAll(FORM)) {
      const id = (m[0].match(/^<form\b[^>]*\sid="([^"]+)"/) || [])[1];
      if (/<(?:input|select|textarea|button)\b[^>]*\sname=/.test(m[0])) named.push(`${at} #${id}`);
      const inDialog = html.lastIndexOf('<dialog', m.index) > html.lastIndexOf('</dialog>', m.index); // opens with scripts only
      if (!inDialog && !kinds.has(id)) kinds.set(id, at);
    }
  }
  t.check(`no field of a form has a name that would carry it into the address, on ${pages.length} pages`, named, []);
  t.ok(`${kinds.size} forms stand on the pages`, kinds.size >= 8 && ![...kinds.keys()].includes(undefined), [...kinds].join(' '));

  const typed = 'typed.by.a.visitor@example.com';
  for (const [id, at] of kinds) {
    const p = await t.visit(at, { settle: 0 }), type = `(() => { const f = document.getElementById(${JSON.stringify(id)}); for (const i of f.querySelectorAll('input, textarea')) i.value = ${JSON.stringify(typed)}; return f.querySelectorAll('input, textarea').length; })()`;
    // scripts on: the note answers and the page stays. Labels, the kind of field and what the browser may fill in are there
    await p.eval(type);
    const pressed = await p.click(`#${id} [type=submit]`);
    t.check(`${at} #${id}: the form works with scripts on`, await p.eval(`(() => {
      const f = document.getElementById(${JSON.stringify(id)}), all = [...f.querySelectorAll('input, textarea')], note = f.querySelector('[data-demo-note]');
      const mail = all.filter((i) => /email/i.test(i.labels[0] ? i.labels[0].textContent : ''));
      return [location.pathname + location.search, all.length > 0 && all.every((i) => i.labels.length === 1 && i.labels[0].textContent.trim().length > 2), mail.every((i) => i.autocomplete === 'email' && (i.type === 'email' || i.inputMode === 'email')), note.checkVisibility() && /nothing is sent/.test(note.textContent)];
    })()`), [at, true, true, true]);
    // scripts off: a real click, and the page the browser shows then
    await p.send('Emulation.setScriptExecutionDisabled', { value: true });
    await p.pg.goto(t.base + at, { settle: 300 });
    await p.eval(type);
    await p.click(`#${id} [type=submit]`);
    let now = '';
    for (let i = 0; i < 24 && !now.includes('?'); i++) { await t.sleep(125); now = await p.eval('location.href').catch(() => ''); }
    t.check(`${at} #${id}: with scripts off its button leaves what was typed out of the address`, [pressed, now.replace(t.base, '').replace(/\?$/, ''), await p.eval('location.search')], [true, at, '']);
    await p.close();
  }
}

export async function run(t) {
  let p = await t.visit('/?today=2026-12-16');
  if (['deals', 'dealStrip', 'events'].some((n) => t.on(n))) { // the parts that need the calendar
    t.check('today can be set in the address', await p.eval('hgDates.today()'), { y: 2026, m: 12, d: 16, weekday: 3 });
    const rule = '[{"nth":1,"weekday":6},{"nth":3,"weekday":6}]';
    t.check('the next store-wide sale after Dec 16, 2026', await p.eval(`hgDates.label(hgDates.next(${rule}, hgDates.today()))`), 'Saturday, December 19');
    t.check('sale days of January 2027', await p.eval(`hgDates.daysOf(${rule}, 2027, 1).map((a) => a.d)`), [2, 16]);
    t.check('a fifth weekday that a month does not have', await p.eval('hgDates.daysOf([{"nth":5,"weekday":6}], 2026, 12).length'), 0);
  }
  t.check(`the ${t.on('deals') ? 'deals lead' : 'hero leads'} the home page`, await p.eval("[...document.querySelector('main .band').classList].find((c) => c.startsWith('h-'))"), t.on('deals') ? 'h-week' : 'h-hero');
  await p.close();

  // version 2 itself, the dark look without one addition, keeps its pages as they were
  const white = t.read('index.html').includes('/assets/css/paper.css');
  if (white || ALL.some((n) => t.on(n))) await forms(t);

  // ---------- printing ----------
  // a page printed right after it opened, with nothing scrolled to yet: every block is there, in its place and in full
  // light, and what only works on a screen stays off the paper (paper.css; the dark look prints as version 2 does)
  if (!white) return;
  let waiting = 0;
  const product = fs.readdirSync(path.join(t.dir, 'shop/flower'), { withFileTypes: true }).find((e) => e.isDirectory()).name;
  // one page of each kind: home, a form, the menu, a product, text to read, the rewards and the account page
  for (const at of ['/', '/contact/', '/shop/', `/shop/flower/${product}/`, '/getting-a-medical-card/', '/rewards/', ...(t.on('account') ? ['/my-account/'] : [])]) {
    p = await t.visit(at, { settle: 0, consent: null }); // the cookie card is still up
    waiting += await p.eval("document.querySelectorAll('[data-reveal]:not(.is-in)').length");
    await p.send('Emulation.setEmulatedMedia', { media: 'print' });
    const paper = await p.eval(`(() => {
      const all = [...document.querySelectorAll('[data-reveal]')], s = all.map((e) => getComputedStyle(e)), still = (v) => v === 'none' || /^0px( 0px)*$/.test(v);
      return { off: all.filter((e, i) => s[i].opacity !== '1' || !still(s[i].translate) || !['none', '1'].includes(s[i].scale) || s[i].filter !== 'none').concat([...document.querySelectorAll('[data-depth]')].filter((e) => getComputedStyle(e).transform !== 'none')).map((e) => e.className), seen: ['.skip', '.announce', '.a11y-btn', '.cookie-bar', '.dv-bar'].filter((c) => [...document.querySelectorAll(c)].some((e) => getComputedStyle(e).display !== 'none')), empty: getComputedStyle(document.body).paddingBottom };
    })()`);
    t.check(`${at} prints every block in its place, and no bar or button that only works on a screen`, [paper.off, paper.seen, paper.empty], [[], [], '0px']);
    await p.close();
  }
  t.ok('and there were blocks nobody had scrolled to yet', waiting > 10, waiting);
}
