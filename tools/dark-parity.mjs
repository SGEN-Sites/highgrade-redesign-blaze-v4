#!/usr/bin/env node
// dark-parity.mjs - proves that with the colour theme and every switchable addition off, this branch still builds exactly
// what version 2 built.
//   node tools/dark-parity.mjs
// Needs tmp/parity/v2, a build of branch v2 made once and never rebuilt from changed source:
//   check out branch v2 (a worktree under tmp/ works), run node src/build.mjs --out tmp/parity/v2 there, and copy the
//   folder into this project's tmp/parity/v2
// Builds this source with version 2's address, theme, storage keys and policy date (--site-overrides) and without the
// additions of src/content/features.json (--features-off) into a folder of its own, tmp/parity/dark-<process id>, so runs at
// the same time do not build over each other. Then compares both folders: same file list, same bytes. One line per
// differing, missing or extra file. The folder goes when the two are identical and stays to be looked at when not.
// Exit 0 identical, 1 different, 2 the reference folder is missing.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REF = path.join(ROOT, 'tmp/parity/v2');
const OUT = path.join(ROOT, `tmp/parity/dark-${process.pid}`);
const OVERRIDES = OUT + '.json';

if (!fs.existsSync(path.join(REF, 'index.html'))) {
  console.error('no reference build in tmp/parity/v2. Build branch v2 once (check it out, run node src/build.mjs --out tmp/parity/v2 there) and copy that folder to tmp/parity/v2 here.');
  process.exit(2);
}

fs.mkdirSync(path.dirname(OVERRIDES), { recursive: true });
fs.writeFileSync(OVERRIDES, JSON.stringify({
  origin: 'https://sgen-sites.github.io/highgrade-redesign-blaze-v2',
  theme: 'dark',
  cookieKey: 'highgrade-cookie-consent',
  cartKey: 'highgrade-blaze-cart',
  privacy: { effective: 'December 9, 2026' }, // version 2's policy; version 4's has changed since
}, null, 2) + '\n');

const clean = () => fs.rmSync(OUT, { recursive: true, force: true });
let built = true;
try {
  execFileSync(process.execPath, [path.join(ROOT, 'src/build.mjs'), '--out', path.relative(ROOT, OUT), '--site-overrides', path.relative(ROOT, OVERRIDES), '--features-off'], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
} catch (e) { built = false; }
fs.rmSync(OVERRIDES, { force: true });
if (!built) { clean(); console.error('the dark build failed'); process.exit(1); }

const list = (dir) => {
  const out = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const a = path.join(d, e.name); if (e.isDirectory()) walk(a); else out.push(path.relative(dir, a).split(path.sep).join('/')); } })(dir);
  return out.sort();
};
const ref = list(REF), got = new Set(list(OUT)), refSet = new Set(ref);
const problems = [];
for (const f of ref) {
  if (!got.has(f)) problems.push(`missing: ${f}`);
  else if (!fs.readFileSync(path.join(REF, f)).equals(fs.readFileSync(path.join(OUT, f)))) problems.push(`differs: ${f}`);
}
for (const f of got) if (!refSet.has(f)) problems.push(`extra: ${f}`);

if (problems.length) { console.log(problems.join('\n')); console.log(`dark parity: ${problems.length} file(s) differ (${path.relative(ROOT, OUT)} against ${path.relative(ROOT, REF)})`); process.exit(1); }
clean();
console.log(`dark parity: ${ref.length} files identical`);
