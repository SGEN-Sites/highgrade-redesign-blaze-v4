// account.mjs - the My account page: every "My account" link of the site leads there, signing in asks for a phone number or
// an email and never for a password, nothing is sent, the sample of what a member sees says it is one, past orders are a
// table on desktop and cards on phones, and the way to join works.
// The numbers it expects come from src/content/rewards.json, so the check still holds when the store sets its program.
import fs from 'node:fs';
import path from 'node:path';

export const title = 'account';

const PAGE = '/my-account/';
const WIDTHS = [320, 375, 768, 1024, 1200, 1440];
const J = (v) => JSON.stringify(v);
const content = (f) => JSON.parse(fs.readFileSync(new URL('../../src/content/' + f, import.meta.url), 'utf8'));
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// what runs in the page: short names for reading it
const TOOLS = `window.A = {
  one: (s) => document.querySelector(s), all: (s) => [...document.querySelectorAll(s)],
  words: (e) => (e ? e.textContent.replace(/\\s+/g, ' ').trim() : null),
  box: (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top + scrollY), b: Math.round(r.bottom + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; },
  // on the page for the eye: not hidden, and not cut down to nothing (words kept for screen readers only)
  seen: (e) => { if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; const r = e.getBoundingClientRect(); if (r.width <= 2 || r.height <= 2) return false; for (let n = e; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).clipPath === 'inset(50%)') return false; return true; },
  // the elements of a part whose own words are exactly these
  saying: (s, w) => [...document.querySelectorAll(s + ' *')].filter((e) => e.textContent.replace(/\\s+/g, ' ').trim() === w && ![...e.children].some((c) => c.textContent.replace(/\\s+/g, ' ').trim() === w)),
}; true`;

export async function run(t) {
  const { member, rewards, note } = content('rewards.json');
  const join = content('site.json').rewardsSignup;
  const next = rewards.find((r) => r.points > member.points);
  const n = (v) => v.toLocaleString('en-US');

  // a visit with everything at its final place: the tools loaded, no reveal under way
  const open = async (p, o) => {
    const pg = await t.visit(p, o);
    await pg.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await pg.eval(TOOLS);
    return pg;
  };

  // Contrast as it is painted, from two pictures of a part, with and without its words: every line's colour against what is
  // behind its letters, in squares of 10px (the worst one counts), and every field's line against what is outside and inside
  // it. Returns what falls short
  const faint = async (pg, part) => {
    const here = await pg.eval(`(async () => {
      const st = document.createElement('style'); st.textContent = 'body > :not(.site), .site > :not(main) { visibility: hidden !important }'; document.head.append(st); // what floats over the page would be in the picture
      const e = A.one(${J(part)}); e.scrollIntoView({ block: 'start', behavior: 'instant' });
      await Promise.all([...e.querySelectorAll('img')].map((i) => { i.loading = 'eager'; return i.decode().catch(() => 0); })); // both pictures show the same images
      const o = e.getBoundingClientRect();
      const lines = [], walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.data.trim() || !A.seen(n.parentElement)) continue;
        const s = getComputedStyle(n.parentElement), size = parseFloat(s.fontSize), r = document.createRange(); r.selectNodeContents(n);
        for (const b of r.getClientRects()) lines.push({ w: n.data.trim().slice(0, 30), c: s.color.match(/[\\d.]+/g).slice(0, 3).map(Number), need: size >= 24 || (size >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5, x: b.left - o.left, y: b.top - o.top, W: b.width, H: b.height });
      }
      const fields = [...e.querySelectorAll('input')].map((i) => { const b = i.getBoundingClientRect(); return { w: A.words(i.labels[0]), x: b.left - o.left, y: b.top - o.top + b.height / 2 }; });
      return { lines, fields, clip: { x: o.left + scrollX, y: o.top + scrollY, width: o.width, height: o.height, scale: 1 } };
    })()`);
    const picture = async () => { await t.sleep(250); return (await pg.send('Page.captureScreenshot', { format: 'png', clip: here.clip, captureBeyondViewport: true })).data; };
    const withWords = await picture();
    await pg.eval(`document.head.lastElementChild.textContent += ${J(part + ' * { -webkit-text-fill-color: transparent !important }')}; true`);
    const without = await picture();
    const out = await pg.eval(`(async () => {
      const read = async (data) => { const im = new Image(); im.src = 'data:image/png;base64,' + data; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g; };
      const full = await read('${withWords}'), g = await read('${without}'), im = g.canvas;
      const letters = (x, y) => { const a = full.getImageData(x, y, 10, 10).data, b = g.getImageData(x, y, 10, 10).data; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 90) return true; return false; };
      const lum = (p) => [0.2126, 0.7152, 0.0722].reduce((s, k, i) => { const v = p[i] / 255; return s + k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0);
      const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const mean = (x, y, w, h) => { const d = g.getImageData(x, y, w, h).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return lum(s.map((v) => v / (d.length / 4))); };
      const { lines, fields } = ${J(here)}, bad = []; let seen = 0;
      for (const l of lines) {
        let worst = 99;
        for (let x = Math.max(0, l.x); x + 10 <= Math.min(im.width, l.x + l.W); x += 5) for (let y = Math.max(0, l.y); y + 10 <= Math.min(im.height, l.y + l.H); y += 5) if (letters(x, y)) worst = Math.min(worst, ratio(lum(l.c), mean(x, y, 10, 10)));
        if (worst < 99) seen++;
        if (worst < l.need) bad.push('"' + l.w + '" ' + worst.toFixed(2) + ':1, needs ' + l.need);
      }
      for (const f of fields) {
        const x = Math.round(f.x), y = Math.round(f.y), out = mean(x - 6, y, 3, 3), inside = mean(x + 6, y, 3, 3);
        const line = Math.max(...[-1, 0, 1].map((k) => mean(x + k, y, 1, 3)));
        if (ratio(line, out) < 3 || ratio(line, inside) < 3) bad.push('the line of "' + f.w + '" ' + ratio(line, out).toFixed(2) + ' outside, ' + ratio(line, inside).toFixed(2) + ' inside, needs 3');
      }
      return lines.length && seen >= lines.length * 0.9 ? bad : [...bad, 'only ' + seen + ' of ' + lines.length + ' lines could be read'];
    })()`);
    await pg.eval(`document.head.lastElementChild.remove(); scrollTo({ top: 0, behavior: 'instant' }); true`);
    return out;
  };

  // ---------- the built files ----------
  const pages = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (f.endsWith('.html')) pages.push({ at: path.relative(t.dir, f).split(path.sep).join('/'), html: fs.readFileSync(f, 'utf8') });
    }
  })(t.dir);
  if (!t.on('account')) {
    t.check('switched off, the page and its stylesheet are gone and no page leads there', [...['my-account', 'assets/css/feat-account.css'].filter((f) => fs.existsSync(path.join(t.dir, f))), ...pages.filter((p) => p.html.includes(PAGE)).map((p) => p.at)], []);
    return;
  }
  const toAccount = (html) => [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].filter((m) => /my account/i.test(text(m[2]))).map((m) => (/\shref="([^"]*)"/.exec(m[1]) || [])[1]);
  t.check(`all "My account" links on ${pages.length} pages lead to ${PAGE}`, pages.flatMap((p) => toAccount(p.html).filter((h) => h !== PAGE).map((h) => p.at + ': ' + h)), []);
  const PLACES = { 'top bar': /<a class="utility__link"[^>]*href="\/my-account\/"/, header: /<a class="header-tool header-tool--account"[^>]*href="\/my-account\/"/, 'phone menu': /<a class="nav__foot-link"[^>]*href="\/my-account\/"/, footer: /<footer[\s\S]*<a href="\/my-account\/"/ };
  t.check('every page has the link in its top bar, header, phone menu and footer', pages.flatMap((p) => Object.keys(PLACES).filter((k) => !PLACES[k].test(p.html)).map((k) => p.at + ': ' + k)), []);
  t.check('no page has a password field', pages.filter((p) => /type\s*=\s*["']?password|autocomplete\s*=\s*["'][^"']*password/i.test(p.html)).map((p) => p.at), []);

  const html = t.read('my-account/index.html');
  const main = html.slice(html.indexOf('<main id="main">'), html.indexOf('</main>'));
  const white = html.includes('/assets/css/paper.css');
  t.check('three parts, in order: sign in, what members see (white in the black-and-white look), join', [...main.matchAll(/<section class="(band [^"]*)"/g)].map((m) => m[1].split(' ').filter((c) => /^a-|^band--paper$/.test(c)).join(' ')), ['a-hero', (white ? 'band--paper ' : '') + 'a-sample', 'a-join']);
  t.check('one title on the page', [...main.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => text(m[1])), ['My account']);
  t.ok('its stylesheet ships and is linked', html.includes('/assets/css/feat-account.css') && fs.existsSync(path.join(t.dir, 'assets/css/feat-account.css')));
  const map = t.read('site-map/index.html');
  const listed = [...map.slice(map.indexOf('<main')).matchAll(/<section class="[^"]*d-sm__group[\s\S]*?<\/section>/g)].filter((m) => m[0].includes(`href="${PAGE}"`));
  t.check('the site map lists it once, under Deals & rewards', listed.map((m) => [text((/<h2[^>]*>([\s\S]*?)<span/.exec(m[0]) || [])[1] || ''), [...m[0].matchAll(/<a href="\/my-account\/"[^>]*>([\s\S]*?)<\/a>/g)].map((a) => text(a[1]))]), [['Deals & rewards', ['My account']]]);

  // ---------- a visitor gets there: a real click or tap on each of the four links ----------
  const leads = async (name, width, scope, first) => {
    const p = await open('/faq/', { width });
    if (first) await p.click(first);
    await p.eval(`(() => { const a = A.all(${J(scope + ' a')}).find((x) => A.words(x) === 'My account'); if (a) a.setAttribute('data-here', ''); })()`);
    const hit = await p.click('[data-here]');
    let at = '';
    for (let i = 0; i < 40 && at !== PAGE; i++) { await t.sleep(125); at = await p.eval('location.pathname').catch(() => ''); }
    t.check(`${name} at ${width}: "My account" opens the page`, [hit, at], [true, PAGE]);
    await p.close();
  };
  await leads('the top bar', 1440, '.utility');
  await leads('the header', 1440, '.header-tools');
  await leads('the phone menu', 375, '.nav__drawer-foot', '[data-nav-toggle]');
  await leads('the footer', 1440, '.site-footer');
  await leads('the footer', 375, '.site-footer');

  for (const width of [1440, 768, 375]) {
    const at = ` at ${width}`, phone = width < 640;
    const p = await open(PAGE, { width, height: phone ? 812 : 900 });

    t.check('words and field edges stand out from what is painted behind them, on the black parts' + at, [...await faint(p, '.a-hero'), ...await faint(p, '.a-pass'), ...await faint(p, '.a-join')], []);
    t.check('no id is used twice' + at, await p.eval(`A.all('[id]').map((e) => e.id).filter((id, i, all) => all.indexOf(id) !== i)`), []);

    // ---------- sign in ----------
    const sign = await p.eval(`(() => {
      const f = A.one('.a-hero form'); if (!f) return null;
      const i = [...f.querySelectorAll('input, select, textarea')], b = f.querySelector('[type=submit]'), note = f.querySelector('[data-demo-note]');
      return { asks: i.map((x) => A.words(x.labels[0]) + ' / ' + x.type), button: A.words(b), demo: f.hasAttribute('data-demo-form'), target: f.getAttribute('action'), note: A.seen(note),
        told: (i[0].getAttribute('aria-describedby') || '').split(' ').map((id) => { const e = document.getElementById(id); return A.seen(e) ? A.words(e) : ''; }).join(' '), low: A.box(b).b, full: A.box(b).w >= A.box(i[0]).w - 1 };
    })()`);
    t.check('sign in asks one thing' + at, sign && [sign.asks, sign.button, sign.demo, sign.target], [['Phone number or email / text'], 'Send me a code', true, null]);
    t.ok('the field says what texts mean, with STOP to opt out' + at, sign && /rates may apply/i.test(sign.told) && /Reply STOP to opt out/.test(sign.told), J(sign && sign.told));
    t.ok('field and button are on the first screen' + at, sign && sign.low <= (phone ? 812 : 900), sign && `the button ends at ${sign.low}px`);
    if (phone || white) t.ok('the button is as wide as its field' + at, sign && sign.full);
    t.check('and it promises nothing that does not happen yet' + at, await p.eval(`(A.words(A.one('.a-sign')).match(/we (will )?send|we('ll)? text|on its way/i) || []).length`), 0);
    const sent = `performance.getEntriesByType('resource').filter((e) => !/^(img|css|link|script)$/.test(e.initiatorType)).length`; // not the pictures that load on the way
    const before = await p.eval(sent);
    await p.click('.a-hero form [type=submit]');
    t.check('asking for a code sends nothing and says so' + at, await p.eval(`(() => { const x = A.one('.a-hero [data-demo-note]'); return [location.pathname + location.search, ${sent}, A.seen(x) && /nothing is sent/.test(A.words(x))]; })()`), [PAGE, before, true]);

    // ---------- the way to join ----------
    const link = await p.eval(`A.words(A.one('.a-hero a[href="#join"]'))`);
    const went = await p.click('.a-hero a[href="#join"]');
    await t.sleep(400);
    const place = await p.eval(`(() => { const j = A.one('#join').getBoundingClientRect(), h = A.one('.site-header').getBoundingClientRect(); return { off: Math.round(j.top - h.bottom), hash: location.hash }; })()`);
    t.ok('"Join rewards" goes to the sign-up, right under the header' + at, link === 'Join rewards' && went && place.hash === '#join' && Math.abs(place.off) <= 2, J({ link, went, place }));
    t.check('the sign-up is the rewards form' + at, await p.eval(`(() => { const f = A.one('#join form#join-form[data-demo-form]'); return f && [[...f.querySelectorAll('input')].map((i) => A.words(i.labels[0])), A.words(f.querySelector('[type=submit]'))]; })()`), [join.fields, join.button]);
    await p.click('#join-form [type=submit]');
    t.check('joining sends nothing and says so' + at, await p.eval(`(() => { const x = A.one('#join-form [data-demo-note]'); return [location.pathname + location.search, ${sent}, A.seen(x) && /nothing is sent/.test(A.words(x))]; })()`), [PAGE, before, true]);

    // ---------- the sample ----------
    const s = await p.eval(`(() => {
      const num = A.one('.a-pass__num'), bar = A.one('.a-sample [role=progressbar]'), fill = bar && bar.firstElementChild;
      const tag = A.saying('.a-sample', 'Sample account').filter(A.seen), notes = A.saying('.a-sample', ${J(note)}).filter(A.seen);
      return { tags: tag.length, notes: notes.length, before: !!tag[0] && !!notes[0] && !!num && Math.max(A.box(tag[0]).b, A.box(notes[0]).b) <= A.box(num).t,
        points: A.words(num), size: num && parseFloat(getComputedStyle(num).fontSize), face: num && getComputedStyle(num).fontFamily.split(',')[0].replace(/["']/g, ''), name: A.saying('.a-pass', ${J(member.name)}).filter(A.seen).length,
        bar: bar && [bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax'), bar.getAttribute('aria-valuetext')], named: !!bar && !!(bar.getAttribute('aria-label') || (document.getElementById(bar.getAttribute('aria-labelledby')) || {}).textContent),
        full: bar && Math.round((fill.getBoundingClientRect().width / bar.clientWidth) * 1000) / 10, next: A.words(A.one('.a-next')),
        steps: A.all('.a-ladder > li').map((li) => [A.words(li), li.classList.contains('is-ready'), li.classList.contains('is-next')]) };
    })()`);
    t.check('the sample says so before its first number: the tag and the note, once each' + at, [s.tags, s.notes, s.before], [1, 1, true]);
    t.ok(`the member's points are the loudest thing on the card` + at, s.points === n(member.points) && s.size >= (phone ? 80 : 110) && s.face === 'NATS' && s.name === 1, J([s.points, s.size, s.face, s.name]));
    t.check('the bar tells how far the next reward is' + at, [s.bar, s.named], [[String(member.points), String(next.points), `${n(member.points)} of ${n(next.points)} points`], true]);
    t.ok('and is filled that far' + at, Math.abs(s.full - (member.points / next.points) * 100) <= 0.6, `${s.full}% filled`);
    t.ok('the next reward is named, with what is missing' + at, [next.get, next.line, `${n(next.points - member.points)} points to go`].every((w) => (s.next || '').toLowerCase().includes(w.toLowerCase())), J(s.next));
    t.check('all rewards are listed, the ones in reach and the next one marked' + at, s.steps.map(([w, ready, nxt], i) => [!!rewards[i] && w.includes(n(rewards[i].points)) && w.includes(rewards[i].get), ready, nxt]), rewards.map((r) => [true, r.points <= member.points, r === next]));

    // ---------- past orders ----------
    const o = await p.eval(`(() => {
      const table = A.one('.a-orders table'); if (!table) return null;
      const rows = [...table.tBodies[0].rows], list = A.box(table);
      return { heads: [...table.tHead.rows[0].cells].map(A.words), headSeen: A.seen(table.tHead.rows[0].cells[0]), shown: getComputedStyle(table).display, rowShown: getComputedStyle(rows[0]).display,
        rows: rows.map((r) => ({ ...A.box(r), words: [...r.cells].map(A.words), seen: [...r.cells].every(A.seen), small: Math.min(...[...r.cells].map((c) => parseFloat(getComputedStyle(c).fontSize))), lefts: [...r.cells].map((c) => A.box(c).l), edge: getComputedStyle(r).borderTopStyle })), list };
    })()`);
    t.ok('past orders are a table' + at, o && o.heads.length === 4 && o.rows.length === member.orders.length, J(o && [o.heads, o.rows.length]));
    if (o) {
      t.check('with every order of the sample' + at, o.rows.map((r, i) => [member.orders[i].date, member.orders[i].items, member.orders[i].total, String(member.orders[i].points)].every((w, k) => r.words[k].includes(w))), member.orders.map(() => true));
      t.ok('nothing in it is hidden or smaller than 13px' + at, o.rows.every((r) => r.seen && r.small >= 13), J(o.rows.map((r) => [r.seen, r.small])));
      if (phone) {
        t.ok('each order is a card of its own: the full width, 8px or more apart' + at, o.rowShown !== 'table-row' && o.rows.every((r, i) => r.edge !== 'none' && r.l === o.list.l && r.r === o.list.r && (!i || r.t - o.rows[i - 1].b >= 8)), J(o.rows.map((r) => [r.l, r.r, r.t, r.b, r.edge])));
        t.ok('its points say what they are, without the table head' + at, !o.headSeen && o.rows.every((r) => r.words[3].endsWith('points')), J(o.rows.map((r) => r.words[3])));
      } else {
        t.ok('its head shows and its columns line up' + at, o.headSeen && o.shown === 'table' && o.rows.every((r) => J(r.lefts) === J(o.rows[0].lefts) && r.lefts.every((l, i) => !i || l > r.lefts[i - 1])), J([o.headSeen, o.shown, o.rows.map((r) => r.lefts)]));
      }
      const { nodes } = await p.send('Accessibility.getFullAXTree');
      const role = (w) => nodes.filter((x) => !x.ignored && x.role && x.role.value === w);
      t.check('a screen reader hears a table with a name, rows and column heads' + at, [role('table').map((x) => x.name.value.toLowerCase()), role('row').length, role('columnheader').length, role('rowheader').length + role('cell').length], [['past orders'], member.orders.length + 1, 4, member.orders.length * 4]);
    }

    // ---------- where to next ----------
    const go = await p.eval(`A.all('.a-sample nav a').map((a) => ({ href: a.getAttribute('href'), ...A.box(a) }))`);
    t.check('shortcuts to the shop, the deals and the rewards' + at, go.map((a) => a.href), ['/shop/', '/deals/', '/rewards/']);
    if (phone) t.ok('under each other, the full width, 44px or taller, 8px or more apart' + at, go.length === 3 && go.every((a, i) => a.w === go[0].w && a.w >= width - 34 && a.h >= 44 && (!i || a.t - go[i - 1].b >= 8)), J(go));
    else t.ok('of one size' + at, go.length === 3 && go.every((a) => a.w === go[0].w && Math.abs(a.h - go[0].h) <= 1), J(go));
    await p.close();
  }

  // ---------- it fits, at every width and with larger text ----------
  for (const width of WIDTHS) {
    const p = await open(PAGE, { width });
    const probe = `(() => {
      const W = document.documentElement.clientWidth, out = [];
      const name = (e) => e.tagName.toLowerCase() + (e.classList.length ? '.' + e.classList[0] : '');
      for (const e of A.all('main *')) {
        if (!A.seen(e) || e.closest('.band__clip, [aria-hidden=true]')) continue;
        const b = e.getBoundingClientRect();
        if (b.left < -0.5 || b.right > W + 0.5) out.push(name(e) + ' reaches ' + Math.round(b.left) + '..' + Math.round(b.right));
        if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline') out.push(name(e) + ' is ' + (e.scrollWidth - e.clientWidth) + 'px too narrow for what is in it');
      }
      if (document.documentElement.scrollWidth > W) out.push('the page scrolls sideways: ' + document.documentElement.scrollWidth);
      const pane = A.all('.a-grid > *').map(A.box).filter((b) => b.w > 0);
      pane.forEach((a, i) => pane.slice(i + 1).forEach((b) => { const gapX = Math.max(a.l, b.l) - Math.min(a.r, b.r), gapY = Math.max(a.t, b.t) - Math.min(a.b, b.b); if (gapX < 8 && gapY < 8) out.push('two boxes are ' + Math.max(gapX, gapY) + 'px apart'); if (a.t === b.t && Math.abs(a.h - b.h) > 1) out.push('two boxes of a row are ' + a.h + ' and ' + b.h + 'px tall'); }));
      return out.slice(0, 6);
    })()`;
    t.check(`nothing sticks out, is cut off or touches at ${width}`, await p.eval(probe), []);
    if (width <= 375) {
      t.check(`every link, field and button is 44px or taller at ${width}`, await p.eval(`A.all('main a, main button, main input').filter(A.seen).filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((e) => A.words(e) || e.name)`), []);
    }
    const ladder = `(() => { const at = A.all('.a-ladder > li').map((li) => A.box(li).t), rows = [...new Set(at)].map((y) => at.filter((v) => v === y).length); return rows.every((r) => r === rows[0]) && A.all('.a-ladder__get').every((e) => e.getBoundingClientRect().height < parseFloat(getComputedStyle(e).fontSize) * 1.5); })()`; // full rows, every reward on one line
    t.ok(`the rewards fill their rows, each on one line, at ${width}`, await p.eval(ladder));
    await p.eval(`document.documentElement.style.fontSize = '125%'; true`);
    await t.sleep(200);
    t.check(`nothing sticks out, is cut off or touches at ${width} with the text at 125%`, [await p.eval(probe), await p.eval(ladder)], [[], true]);
    await p.close();
  }

  // ---------- the bar fills when it comes into view, and stands still for who asked for that ----------
  let m = await t.visit(PAGE, { width: 1440 });
  await m.eval(TOOLS);
  const clip = `getComputedStyle(A.one('.a-bar__fill')).clipPath`;
  const empty = await m.eval(clip);
  await m.eval(`A.one('.a-next').scrollIntoView({ block: 'center', behavior: 'instant' }); true`);
  await t.sleep(2400);
  t.check('the bar starts empty and fills once it is on the screen', [/100%/.test(empty), /100%/.test(await m.eval(clip)), await m.eval(`getComputedStyle(A.one('.a-next')).opacity`)], [true, false, '1']);
  await m.close();
  m = await t.visit(PAGE, { width: 1440 });
  await m.eval(TOOLS);
  await m.send('Emulation.setEmulatedMedia', { media: 'print' });
  t.check('on paper it is full, also when nobody scrolled to it', await m.eval(`[A.one('.a-next').classList.contains('is-in'), ${clip}]`), [false, 'none']);
  await m.send('Emulation.setEmulatedMedia', { media: '' });
  t.check('with motion stopped it is simply there', await m.eval(`(() => { document.documentElement.setAttribute('data-a11y-motion', ''); const s = getComputedStyle(A.one('.a-bar__fill')); return [s.clipPath, parseFloat(s.transitionDuration) < 0.01]; })()`), ['none', true]);
  await m.close();

  // ---------- without scripts ----------
  const p = await t.visit(PAGE, { width: 1440 });
  await p.send('Emulation.setScriptExecutionDisabled', { value: true });
  await p.send('Page.reload');
  for (let i = 0; i < 40; i++) { await t.sleep(250); if (await p.eval(`performance.getEntriesByType('navigation')[0].type === 'reload' && document.readyState === 'complete'`).catch(() => false)) break; }
  await p.eval(TOOLS);
  const bare = await p.eval(`({ js: document.documentElement.classList.contains('js'), parts: ['.a-hero form', '.a-pass__num', '.a-next', '.a-orders table', '.a-sample nav', '#join-form'].filter((s) => !A.seen(A.one(s))), full: (() => { const b = A.one('.a-sample [role=progressbar]'); return b && Math.round((b.firstElementChild.getBoundingClientRect().width / b.clientWidth) * 100); })() })`);
  t.check('without scripts everything is there, the bar filled', bare, { js: false, parts: [], full: Math.round((member.points / next.points) * 100) });
  await p.close();
}
