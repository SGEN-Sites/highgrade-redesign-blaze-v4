#!/usr/bin/env node
// features-check.mjs - checks of V4's switchable additions (src/content/features.json) in headless Chrome. Every file in
// tools/feature-checks/ checks one part and exports: export const title = '...'; export async function run(t) { ... }
//   node tools/features-check.mjs --base http://127.0.0.1:<port> [--only deals-days,signup] [--dir dist]
//                                 [--features-off | --feature-off <name,name>]
// One line per check (ok / FAIL), last line "features-check: <n> checks, <m> failed". Exit 1 on a failure (a file that
// checks nothing is one), 2 on bad usage or when --base serves another build than the one in --dir. A build made with
// --feature-off is checked with the same --feature-off.
//
// What a check file gets (t):
//   t.on('rewardsPopup')          is that feature on in this build? What a switch has taken out is not there to check
//   t.check(name, got, want)      compares with JSON.stringify; t.ok(name, truthy, detail) for a condition
//   t.visit(path, opts) -> page   a fresh visitor's page, loaded; opts: width 1440, height 900 (phones: width < 800 get
//                                 touch and mobile), age true, consent 'essential' (null: no choice yet), popup false
//                                 (true: the rewards pop-up may open), local {k: v}, session {k: v} extra storage, keep
//                                 false (true: do not clear storage first), settle 700 ms. Script errors count as FAIL
//   page.eval(js), page.send(method, params), page.click(selector), page.key('Tab'), page.shot(file), page.close()
//   t.sleep(ms), t.dir (the built folder), t.read('shop/index.html') (a built file's text), t.base
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from './cdp.mjs';
import { featuresOn } from './features-on.mjs';
import { notSame } from './same-build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const on = featuresOn(argv);
const arg = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const BASE = String(arg('base', '')).replace(/\/$/, '');
const DIR = path.resolve(ROOT, arg('dir', 'dist'));
const FOLDER = path.join(ROOT, 'tools/feature-checks');
const all = fs.existsSync(FOLDER) ? fs.readdirSync(FOLDER).filter((f) => f.endsWith('.mjs')).map((f) => f.replace(/\.mjs$/, '')).sort() : [];
const only = arg('only') ? String(arg('only')).split(',').map((s) => s.trim()).filter(Boolean) : all;
const bad = only.filter((n) => !all.includes(n));
if (!/^https?:\/\//.test(BASE) || bad.length) {
  console.error(`${bad.length ? 'no such check file: ' + bad.join(', ') + '\n' : ''}usage: node tools/features-check.mjs --base http://127.0.0.1:<port> [--only ${all.join(',') || '<names>'}] [--dir dist] [--features-off | --feature-off <name,name>]`);
  process.exit(2);
}

let done = 0, failed = 0, part = '';
const line = (good, name, detail = '') => { done++; if (!good) failed++; console.log(`${good ? 'ok  ' : 'FAIL'} ${part}: ${name}${good || !detail ? '' : '\n       ' + detail}`); };
const check = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); line(a === b, name, `got ${a}\n       want ${b}`); };
const ok = (name, good, detail = '') => line(!!good, name, String(detail));

const wrong = await notSame(BASE, DIR);
if (wrong) { console.error('features-check: ' + wrong); process.exit(2); }
const browser = await launch({ port: 0 });
async function visit(p, o = {}) {
  const width = o.width || 1440;
  const pg = await browser.newPage({ width, height: o.height || 900, mobile: width < 800 });
  const errors = [];
  browser.on((m) => {
    if (m.sessionId !== pg.sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; errors.push(((d.exception && d.exception.description) || d.text).split('\n')[0]); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error ' + m.params.args.map((a) => a.value || a.description).join(' ').slice(0, 160));
  });
  if (width < 800) await pg.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  if (!o.keep) await pg.send('Storage.clearDataForOrigin', { origin: new URL(BASE).origin, storageTypes: 'local_storage,session_storage' }).catch(() => {});
  const local = { ...(o.age === false ? {} : { 'highgrade-age-ok': '1' }), ...(o.consent === null ? {} : { 'highgrade-blaze-v4-cookie-consent': o.consent || 'essential' }), ...(o.local || {}) };
  const session = { ...(o.popup ? {} : { 'highgrade-blaze-v4-rewards-popup': 'seen' }), ...(o.session || {}) };
  await pg.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{if(!sessionStorage.getItem('__t')){sessionStorage.setItem('__t','1');const l=${JSON.stringify(local)},s=${JSON.stringify(session)};for(const k in l)localStorage.setItem(k,l[k]);for(const k in s)sessionStorage.setItem(k,s[k]);}}catch(e){}` });
  await pg.goto(BASE + p, { settle: o.settle === undefined ? 700 : o.settle });
  const at = async (sel) => pg.eval(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => { const r = x.getBoundingClientRect(); return r.width && r.height && getComputedStyle(x).visibility !== 'hidden'; }); if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const page = {
    errors, pg, width,
    eval: (js) => pg.eval(js),
    send: (m, params) => pg.send(m, params),
    shot: (f) => pg.screenshot(f),
    // a real click (or tap) in the middle of the first visible match; false when there is none
    click: async (sel) => {
      const xy = await at(sel); if (!xy) return false;
      await sleep(80);
      const [x, y] = (await at(sel)) || xy;
      if (width < 800) { await pg.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await pg.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else {
        await pg.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
        for (const type of ['mousePressed', 'mouseReleased']) await pg.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      }
      await sleep(350); return true;
    },
    key: async (key, code = key) => { const vk = { Tab: 9, Escape: 27, Enter: 13, ArrowLeft: 37, ArrowRight: 39, ' ': 32 }[key] || 0; for (const type of ['keyDown', 'keyUp']) await pg.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk }); await sleep(120); },
    close: async () => { if (errors.length) ok(`no script errors on ${p} at ${width}`, false, errors.join(' | ')); await browser.send('Target.closeTarget', { targetId: pg.targetId }).catch(() => {}); },
  };
  return page;
}
const t = { check, ok, on, visit, sleep, base: BASE, dir: DIR, read: (f) => fs.readFileSync(path.join(DIR, f), 'utf8') };
try {
  for (const n of only) {
    const mod = await import(pathToFileURL(path.join(FOLDER, n + '.mjs')).href), before = done;
    part = mod.title || n;
    try { await mod.run(t); } catch (e) { ok('the check ran to its end', false, e.stack || e); }
    if (done === before) ok('it checked something', false, n + '.mjs ran without a single check');
  }
} finally { await browser.close(); }
if (!done) { console.log('features-check: nothing was checked'); process.exit(1); }
console.log(`features-check: ${done} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
