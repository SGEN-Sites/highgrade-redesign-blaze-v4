#!/usr/bin/env node
// dark-parity.mjs - proves that with the colour theme off, this branch still builds exactly what version 2 built.
//   node tools/dark-parity.mjs
// Needs tmp/parity/v2, a build of branch v2 made once and never rebuilt from changed source:
//   check out branch v2 (a worktree under tmp/ works), run node src/build.mjs --out tmp/parity/v2 there, and copy the
//   folder into this project's tmp/parity/v2
// Builds this source into tmp/parity/dark with version 2's address, theme and storage keys (--site-overrides), then
// compares both folders: same file list, same bytes. One line per differing, missing or extra file.
// Exit 0 identical, 1 different, 2 the reference folder is missing.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REF = path.join(ROOT, 'tmp/parity/v2');
const OUT = path.join(ROOT, 'tmp/parity/dark');
const OVERRIDES = path.join(ROOT, 'tmp/parity/v2-site.json');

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
}, null, 2) + '\n');

try {
  execFileSync(process.execPath, [path.join(ROOT, 'src/build.mjs'), '--out', 'tmp/parity/dark', '--site-overrides', 'tmp/parity/v2-site.json'], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
} catch (e) { console.error('the dark build failed'); process.exit(1); }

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

if (problems.length) { console.log(problems.join('\n')); console.log(`dark parity: ${problems.length} file(s) differ`); process.exit(1); }
console.log(`dark parity: ${ref.length} files identical`);
