// same-build.mjs - does that server serve the build in this folder? A check reads the built files under --dir and drives the
// pages at --base; when the two are not the same build, what it says is about neither. It happens easily: serve.mjs moves on
// to the next free port when its own is taken, and an older server goes on answering at the expected one.
import fs from 'node:fs';
import path from 'node:path';

const list = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

// every page, stylesheet and script, byte for byte, until three are found that differ or do not come. -> '' when they are
// the same, else what is wrong, in words
export async function notSame(base, dir) {
  const files = list(dir).filter((f) => /\.(html|css|js)$/.test(f)), other = [];
  if (!files.includes(path.join(dir, 'index.html'))) return `there is no build in ${dir}`;
  for (const f of files) {
    const name = path.relative(dir, f).split(path.sep).join('/');
    const got = await fetch(`${base}/${name}`, { signal: AbortSignal.timeout(20000) }).then(async (r) => (r.ok ? Buffer.from(await r.arrayBuffer()) : null)).catch(() => null);
    if (!got || !got.equals(fs.readFileSync(f))) other.push(name);
    if (other.length === 3) break;
  }
  return other.length ? `what ${base} serves is not the build in ${dir}: ${other.join(', ')}${other.length === 3 ? ' and perhaps more' : ''} of ${files.length} files` : '';
}
