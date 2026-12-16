// rewards.mjs - /rewards/: how points work and what they get you. What the page says is compared with
// src/content/rewards.json, so the check still holds when High Grade's own numbers replace the sample.
import fs from 'node:fs';
import path from 'node:path';

export const title = 'rewards';
const data = JSON.parse(fs.readFileSync(new URL('../../src/content/rewards.json', import.meta.url), 'utf8'));
const num = (n) => n.toLocaleString('en-US');
const numbersIn = (s) => String(s).match(/\d[\d,.]*\d|\d/g) || [];
const BANDS = ['.s-earn', '.s-redeem'];
const STILL = { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] };

// in the page: how far each bar is filled, in percent
const BARS = "[...document.querySelectorAll('.s-rung__bar')].map((b) => Math.round(b.firstElementChild.getBoundingClientRect().width / b.getBoundingClientRect().width * 100))";

// in the page: the words of every match, spaces tidied
const words = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].map((e) => e.textContent.replace(/\\s+/g, ' ').trim())`;

// in the page: every line of words inside `root` with its colour, its size and the box of its ink. Not the line box: NATS
// has one four times as tall as its digits, so line boxes overlap where nothing touches
function inkIn(root) {
  const g = document.createElement('canvas').getContext('2d'), out = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode.data.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const s = getComputedStyle(walk.currentNode.parentElement), range = document.createRange();
    range.selectNodeContents(walk.currentNode);
    g.font = s.font;
    const m = g.measureText(s.textTransform === 'uppercase' ? t.toUpperCase() : t);
    for (const r of range.getClientRects()) {
      const base = r.top + m.fontBoundingBoxAscent;
      out.push({ t, color: s.color, size: parseFloat(s.fontSize), bold: +s.fontWeight >= 700, left: r.left, right: r.right, top: base - m.actualBoundingBoxAscent, bottom: base + m.actualBoundingBoxDescent });
    }
  }
  return out;
}

// in the page: what is wrong with the boxes and words of one band at this width
function faults(sel) {
  const out = [], band = document.querySelector(sel), col = band.querySelector('.wrap').getBoundingClientRect();
  const say = (e) => '.' + String(e.className.baseVal ?? e.className).split(' ')[0];
  const px = Math.round;
  for (const e of band.querySelectorAll('.wrap *')) {
    const r = e.getBoundingClientRect();
    if (r.width && (r.left < col.left - 1 || r.right > col.right + 1)) out.push(`${say(e)} runs from ${px(r.left)} to ${px(r.right)}, its column from ${px(col.left)} to ${px(col.right)}`);
  }
  for (const list of band.querySelectorAll('.s-steps, .s-ladder')) {
    const all = list.getBoundingClientRect(), rows = [];
    for (const c of list.children) {
      const r = c.getBoundingClientRect(), row = rows.find((x) => Math.abs(x[0].top - r.top) < 2);
      if (row) row.push(r); else rows.push([r]);
    }
    rows.forEach((row, i) => {
      const tall = row.map((r) => r.height), n = `row ${i + 1} of ${say(list)}`;
      if (Math.abs(row[0].left - all.left) > 1 || Math.abs(row.at(-1).right - all.right) > 1) out.push(`${n} does not fill the width`);
      if (Math.max(...tall) - Math.min(...tall) > 1) out.push(`${n}: cards ${tall.map(px).join(', ')} px tall`);
      row.forEach((r, k) => { if (k && r.left - row[k - 1].right < 8) out.push(`${n}: cards closer than 8px`); });
      if (i && row[0].top - rows[i - 1][0].bottom < 8) out.push(`${n} is closer than 8px to the row above`);
    });
  }
  // words: inside their card with room to spare, and not into each other
  for (const card of band.querySelectorAll('.s-step, .s-rung')) {
    const c = card.getBoundingClientRect(), ink = inkIn(card);
    for (const i of ink) if (i.left < c.left + 8 || i.right > c.right - 8 || i.top < c.top + 8 || i.bottom > c.bottom - 8) out.push(`"${i.t}" reaches the edge of its card`);
    ink.forEach((x, n) => ink.slice(n + 1).forEach((y) => {
      if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) out.push(`"${x.t}" and "${y.t}" run into each other`);
    }));
  }
  for (const e of band.querySelectorAll('.s-step__n, .s-rung__n')) if (inkIn(e).length !== 1) out.push(`"${e.textContent}" breaks onto ${inkIn(e).length} lines`);
  // a reward stands beside its points on phones, under them on wider screens, the same way in every card
  const under = [...band.querySelectorAll('.s-rung')].map((c) => c.querySelector('.s-rung__get').getBoundingClientRect().top >= c.querySelector('.s-rung__pts').getBoundingClientRect().bottom - 1);
  if (new Set(under).size > 1) out.push(`rewards under their points: ${under.join(', ')}`);
  // cards under each other start their words at the same place
  for (const what of ['.s-step__h', '.s-step__p', '.s-rung__n']) {
    const by = {};
    for (const e of band.querySelectorAll(what)) { const card = e.closest('.s-step, .s-rung').getBoundingClientRect(); (by[px(card.left)] = by[px(card.left)] || []).push(px(e.getBoundingClientRect().left)); }
    for (const lefts of Object.values(by)) if (Math.max(...lefts) - Math.min(...lefts) > 1) out.push(`${what} starts at ${lefts.join(', ')}`);
  }
  return out;
}

// in the page: the contrast of each text with the picture of its band without words; the worst 2% of the pixels count
async function contrasts(shot, texts) {
  const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob());
  const g = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
  g.drawImage(img, 0, 0);
  const lum = (c) => { const [r, gr, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * gr + 0.0722 * b; };
  return texts.map((t) => {
    const ink = lum(t.color.match(/[\d.]+/g).slice(0, 3).map(Number));
    const d = g.getImageData(Math.round(t.left), Math.round(t.top), Math.max(1, Math.round(t.right - t.left)), Math.max(1, Math.round(t.bottom - t.top))).data, all = [];
    for (let i = 0; i < d.length; i += 4) { const l = lum([d[i], d[i + 1], d[i + 2]]); all.push((Math.max(l, ink) + 0.05) / (Math.min(l, ink) + 0.05)); }
    all.sort((a, b) => a - b);
    return { t: t.t, want: t.size >= 24 || (t.bold && t.size >= 18.66) ? 3 : 4.5, got: Math.round(all[Math.floor(all.length * 0.02)] * 100) / 100 };
  });
}

async function unreadable(page, sel) {
  const { at, texts } = await page.eval(`(() => { ${inkIn}
    for (const e of document.querySelectorAll('body *')) if (/fixed|sticky/.test(getComputedStyle(e).position)) e.style.visibility = 'hidden';
    const band = document.querySelector(${JSON.stringify(sel)}), r = band.getBoundingClientRect();
    const texts = inkIn(band).map((i) => ({ ...i, left: i.left - r.left, right: i.right - r.left, top: i.top - r.top, bottom: i.bottom - r.top }));
    const s = document.createElement('style'); s.id = 'no-words'; s.textContent = ${JSON.stringify(sel + ' .wrap * { color: transparent !important; text-shadow: none !important; }')}; document.head.append(s);
    return { texts, at: { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height } };
  })()`);
  const shot = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...at, scale: 1 } });
  await page.eval("document.getElementById('no-words').remove()");
  const all = await page.eval(`(${contrasts})(${JSON.stringify(shot.data)}, ${JSON.stringify(texts)})`);
  return { read: all.length, low: all.filter((c) => c.got < c.want).map((c) => `"${c.t}" ${c.got}:1, wants ${c.want}:1`) };
}

// in the page: how far the leaf of the hero is from the nearest line of words and from the form. Its picture has a black
// ground that the page hides, so what counts is the part that can be seen, not its box
async function leafGaps() {
  const leaf = document.querySelector('.s-rhero__leaf'), g = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  leaf.loading = 'eager'; await leaf.decode(); await document.fonts.ready;
  const w = g.canvas.width = leaf.naturalWidth, h = g.canvas.height = leaf.naturalHeight; g.drawImage(leaf, 0, 0);
  const d = g.getImageData(0, 0, w, h).data, seen = { x: [w, 0], y: [h, 0] };
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (Math.max(...d.subarray((y * w + x) * 4, (y * w + x) * 4 + 3)) > 24) { seen.x = [Math.min(seen.x[0], x), Math.max(seen.x[1], x)]; seen.y = [Math.min(seen.y[0], y), Math.max(seen.y[1], y)]; }
  const b = leaf.getBoundingClientRect(), k = Math.min(b.width / w, b.height / h), left = b.left + (b.width - w * k) / 2, top = b.top + (b.height - h * k) / 2;
  const i = { left: left + seen.x[0] * k, right: left + seen.x[1] * k, top: top + seen.y[0] * k, bottom: top + seen.y[1] * k };
  const gap = (r) => Math.round(Math.max(r.left - i.right, i.left - r.right, r.top - i.bottom, i.top - r.bottom));
  const lines = [], walk = document.createTreeWalker(document.querySelector('.s-rhero__text'), NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) if (walk.currentNode.data.trim()) { const r = document.createRange(); r.selectNodeContents(walk.currentNode); lines.push(...r.getClientRects()); }
  return { seen: Math.round(i.right - i.left), words: Math.min(...lines.map(gap)), form: gap(document.querySelector('.s-rhero__form').getBoundingClientRect()) };
}

export async function run(t) {
  // ---------- the leaf of the hero, with the switch on or off ----------
  if (t.read('rewards/index.html').includes('/assets/css/paper.css')) for (const [width, text] of [[320, 100], [320, 125], [375, 100], [375, 125], [768, 100], [768, 125], [1024, 100], [1440, 100]]) {
    const p = await t.visit('/rewards/', { width, settle: 200 });
    await p.send('Emulation.setEmulatedMedia', STILL);
    const g = await p.eval(`document.documentElement.style.fontSize = '${text}%'; (${leafGaps})()`);
    t.ok(`the leaf stands clear of the words and the form at ${width}${text > 100 ? ` with text at ${text}%` : ''}`, g.seen > 40 && g.words >= 8 && g.form >= 8, JSON.stringify(g));
    await p.close();
  }

  const LAST = "document.querySelector('main .s-more').classList.contains('s-after-cut')"; // room above the last band for the hero's leaf
  if (!t.on('rewards')) {
    const p = await t.visit('/rewards/');
    t.check('switched off, the sign-up and the last band stand alone, with room for the leaf between them', [await p.eval("[...document.querySelectorAll('main .band')].map((b) => ['s-rhero', 's-more'].find((c) => b.classList.contains(c)))"), await p.eval(LAST)], [['s-rhero', 's-more'], true]);
    t.check('and nothing of the two parts ships', [/s-earn|s-redeem|feat-rewards/.test(t.read('rewards/index.html')), fs.existsSync(path.join(t.dir, 'assets/css/feat-rewards.css'))], [false, false]);
    await p.close();
    return;
  }
  const account = t.on('account');
  const rewards = [...data.rewards].sort((a, b) => a.points - b.points);

  // ---------- what it says ----------
  let p = await t.visit('/rewards/');
  t.check('the two parts stand between the sign-up and the last band', await p.eval("[...document.querySelectorAll('main .band')].map((b) => ['s-rhero', 's-earn', 's-redeem', 's-more'].find((c) => b.classList.contains(c)))"), ['s-rhero', 's-earn', 's-redeem', 's-more']);
  t.check('each part is named by its heading', await p.eval(`${JSON.stringify(BANDS)}.map((s) => document.getElementById(document.querySelector(s).getAttribute('aria-labelledby')).textContent)`), ['How points work', 'What points get you']);
  t.check('three steps, in order', await p.eval(words('.s-earn .s-step h3')), ['Join', 'Earn', 'Redeem']);
  t.check('the numerals of the steps', await p.eval(words('.s-earn .s-step__n')), ['01', '02', '03']);
  t.check('the Earn step is the line of the data', (await p.eval(words('.s-earn .s-step__p')))[1], data.earn.line);
  const low = rewards[0], top = rewards.at(-1), inside = (w) => w.replace(/^[A-Z](?=[a-z ])/, (c) => c.toLowerCase());
  t.check('the Redeem step goes from the first reward of the data to the last', (await p.eval(words('.s-earn .s-step__p')))[2], top === low ? `${low.get} at ${num(low.points)} points.` : `From ${inside(low.get)} at ${num(low.points)} points to ${inside(top.get)} at ${num(top.points)}.`);
  t.check('the last band leaves no room for a leaf that is two bands away', await p.eval(LAST), false);
  t.ok('in the Redeem step no line ends between an amount and its word', await p.eval("(() => { const s = document.querySelectorAll('.s-earn .s-step__p')[2].textContent; return /\\d/.test(s) && !/\\d (points|off)/.test(s); })()"));
  t.check('every reward of the data, the fewest points first', await p.eval(words('.s-redeem .s-rung')), rewards.map((r) => [num(r.points), 'points', r.get, r.line].filter(Boolean).join(' ')));
  for (const b of BANDS) t.check(`the note about the sample numbers, once in ${b}`, await p.eval(words(b + ' .s-note')), data.sample === false ? [] : [data.note]);
  const said = (await p.eval(words(BANDS.map((b) => b + ' .wrap').join(', ')))).join(' ');
  const known = ['01', '02', '03', ...numbersIn(data.earn.line), ...rewards.flatMap((r) => [num(r.points), ...numbersIn(r.get), ...numbersIn(r.line)])];
  t.check('no number that the data does not hold', numbersIn(said).filter((n) => !known.includes(n)), []);
  const theirs = JSON.stringify([data.earn.line, rewards]).toLowerCase();
  t.check('nothing the data does not say', (said.match(/\bfree\b|\bexpir\w*|\btiers?\b|\blevels?\b|\bvip\b|\bbonus\w*|\bbirthday\b|\bdouble\b/gi) || []).filter((w) => !theirs.includes(w.toLowerCase())), []);
  t.check(account ? 'a link to the account page' : 'no link to an account page that is not there', await p.eval("[...document.querySelectorAll('.s-redeem a')].map((a) => [a.textContent.trim(), a.getAttribute('href')])"), account ? [['See your points in My account', '/my-account/']] : []);
  t.check('no script of its own', [...t.read('rewards/index.html').matchAll(/<section class="[^"]*\bs-(?:earn|redeem)\b[\s\S]*?<\/section>/g)].map((m) => /<script|\son\w+=/.test(m[0])), [false, false]);

  // ---------- the look ----------
  const look = await p.eval(`(async () => {
    await document.fonts.ready;
    const css = (s) => getComputedStyle(document.querySelector(s)), face = (s) => css(s).fontFamily.split(',')[0].replace(/["']/g, '');
    return { white: !!document.querySelector('link[href*="/paper.css"]'), grounds: ['.s-earn', '.s-redeem'].map((s) => css(s).backgroundColor), faces: ['.s-step__n', '.s-step h3', '.s-rung__n', '.s-rung__what'].map(face), loaded: document.fonts.check('40px NATS'),
      points: css('.s-rung__n').color, numeral: parseFloat(css('.s-step__n').fontSize) };
  })()`);
  t.check('white, then black', look.grounds, [look.white ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)', 'rgb(0, 0, 0)']);
  t.check('numerals, steps, points and rewards are set in NATS', [look.loaded, ...look.faces], [true, 'NATS', 'NATS', 'NATS', 'NATS']);
  t.check('the points are platinum', look.points, 'rgb(211, 214, 219)');
  t.ok('the numerals of the steps are big', look.numeral >= 72, look.numeral + 'px');

  // ---------- the way back up to the form ----------
  t.ok('the Join button can be clicked', await p.click('.s-earn a[href="#join"]'));
  const arrived = `(() => { const f = document.querySelector('form#join[data-demo-form]'); if (!f) return false; const r = f.getBoundingClientRect(), head = document.querySelector('.site-header').getBoundingClientRect(); return r.top >= head.bottom && r.top < innerHeight / 2; })()`;
  for (let i = 0; i < 16 && !(await p.eval(arrived)); i++) await t.sleep(250);
  t.ok('it brings the sign-up form under the header', await p.eval(arrived));
  await p.close();

  // ---------- every width, and phones with the largest text ----------
  for (const [width, text] of [[320, 100], [320, 125], [375, 100], [375, 125], [768, 100], [768, 125], [1024, 100], [1024, 125], [1200, 100], [1440, 100], [1920, 100]]) {
    const at = `at ${width}${text > 100 ? ` with text at ${text}%` : ''}`;
    p = await t.visit('/rewards/', { width, settle: 300 });
    await p.send('Emulation.setEmulatedMedia', STILL);
    if (text > 100) await p.eval(`document.documentElement.style.fontSize = '${text}%'`);
    await t.sleep(150);
    if (text === 100) t.ok(`no sideways scroll ${at}`, await p.eval('document.documentElement.scrollWidth <= innerWidth && document.querySelector(".site").scrollWidth <= innerWidth'));
    for (const b of BANDS) t.check(`boxes and words of ${b} in their place ${at}`, await p.eval(`(() => { ${inkIn} return (${faults})(${JSON.stringify(b)}); })()`), []);
    if (width < 768) {
      if (text === 100) t.check(`the arrow of a button stands next to its words ${at}`, await p.eval(`(() => { ${inkIn} return [...document.querySelectorAll('.s-earn .btn, .s-redeem .btn')].map((a) => Math.round(a.querySelector('.ico').getBoundingClientRect().left - Math.max(...inkIn(a).map((i) => i.right)))).filter((gap) => gap < 4 || gap > 20); })()`), []);
      t.check(`buttons as wide as the column and 44px tall ${at}`, await p.eval(`[...document.querySelectorAll('.s-earn a, .s-redeem a')].map((a) => { const r = a.getBoundingClientRect(), c = a.closest('.wrap').getBoundingClientRect(); return [Math.abs(r.width - c.width) <= 1, r.height >= 44, a.scrollWidth <= a.clientWidth]; })`), Array(account ? 2 : 1).fill([true, true, true]));
    }
    if (text === 100 && [375, 768, 1440].includes(width)) {
      for (const b of BANDS) { const r = await unreadable(p, b); t.check(`every text of ${b} is readable on what is behind it ${at}`, [r.read > 8, r.low], [true, []]); }
    }
    await p.close();
  }

  // ---------- the bars: each reward's points as a share of the top one's ----------
  const share = rewards.map((r) => Math.round(r.points / rewards.at(-1).points * 100));
  p = await t.visit('/rewards/', { settle: 200 });
  t.check('the bars are empty before the rewards come into view', await p.eval(BARS), share.map(() => 0));
  await p.eval("document.documentElement.setAttribute('data-a11y-motion', '')");
  t.check('with motion stopped they are full at once', await p.eval(BARS), share);
  await p.eval("document.documentElement.removeAttribute('data-a11y-motion'); document.querySelector('.s-ladder').scrollIntoView({ block: 'center', behavior: 'instant' })");
  await t.sleep(2600);
  t.check('they fill when the rewards come into view', await p.eval(BARS), share);
  await p.close();

  // ---------- without scripts ----------
  p = await t.visit('/rewards/', { settle: 300 });
  await p.send('Emulation.setScriptExecutionDisabled', { value: true });
  await p.send('Page.reload'); await t.sleep(1200);
  const seen = `[...document.querySelectorAll('.s-earn [data-reveal], .s-redeem [data-reveal]')].map((e) => +getComputedStyle(e).opacity).filter((o) => o < 1).length`;
  t.check('without scripts everything shows', [await p.eval("document.documentElement.classList.contains('js')"), await p.eval(seen)], [false, 0]);
  t.check('and every bar has its length', await p.eval(BARS), share);
  await p.close();
}
