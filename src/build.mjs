// build.mjs - High Grade redesign pitch: src/content/*.json -> static site in dist/ (or --out <dir> for a lane).
//   MSYS_NO_PATHCONV=1 node src/build.mjs [--out dist] [--site-overrides <json file>] [--features-off | --feature-off <name,name>]
// --site-overrides: a JSON object shallow-merged over site.json before anything renders (tools/dark-parity.mjs uses it).
// Node builtins + cwebp (webpmux optional) on PATH. Theme modules in src/theme/index.mjs MODULES each export
// render(ctx) -> [{ path, html }]; path "/x/" writes x/index.html, "/404.html" writes 404.html. Exit 1 on an unknown
// theme or a missing stylesheet of the theme, a missing image, a template error, a duplicate path or any built file that
// says or suggests delivery (the storefront guard, below). Warnings: h1 count != 1, no <main id="main">, empty description.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/paths.mjs';
import { loadAll } from './lib/data.mjs';
import { scanGenerated, writeVariants, imageErrors } from './lib/images.mjs';
import { minifyCss } from './lib/minify-css.mjs';
import { MODULES } from './theme/index.mjs';
import { applyTones } from './lib/tones.mjs';
import { CSS_ORDER, THEME_CSS } from './theme/shell.mjs';
import { FEATURE_SHEETS, FEATURE_SCRIPTS, sheetsFor, scriptsFor, applyToLinks } from './theme/features.mjs';

const argv = process.argv.slice(2);
const argOf = (n, d) => { const i = argv.indexOf('--' + n); return i === -1 ? d : argv[i + 1]; };
const OUT = path.resolve(ROOT, argOf('out', 'dist'));
if (!OUT.startsWith(ROOT + path.sep)) { console.error('refusing --out outside the project: ' + OUT); process.exit(2); }
const t0 = Date.now();
const fail = (msg) => { console.error('BUILD FAILED: ' + msg); process.exit(1); };

const data = loadAll();
const overrides = argOf('site-overrides', '');
if (overrides) {
  let o;
  try { o = JSON.parse(fs.readFileSync(path.resolve(ROOT, overrides), 'utf8')); } catch (e) { fail('cannot read --site-overrides ' + overrides + ': ' + e.message); }
  if (!o || typeof o !== 'object' || Array.isArray(o)) fail('--site-overrides must hold a JSON object: ' + overrides);
  data.site = { ...data.site, ...o };
}
// the colour theme: "dark" or no theme at all is the dark site, any other has to be in THEME_CSS with all its stylesheets in
// place. Checked before the old output goes: a misspelled name would build the dark site, a missing file a half-white one
const theme = data.site.theme;
if (theme !== undefined && theme !== 'dark' && !Object.keys(THEME_CSS).includes(theme)) fail(`site.json "theme" is ${JSON.stringify(theme)}, which is no theme: use ${Object.keys(THEME_CSS).map((t) => `"${t}"`).join(', ')} or "dark"`);
const themeCss = THEME_CSS[theme] || [];
// V4's switchable additions (src/content/features.json): --features-off builds without all of them, --feature-off without
// the ones named, as if their switches were false
if (argv.includes('--features-off')) data.features = {};
for (const n of argOf('feature-off', '').split(',').filter(Boolean)) {
  if (!data.features[n]) fail('--feature-off ' + n + ': no such feature in src/content/features.json');
  data.features[n].on = false;
}
applyToLinks(data.features, data.ia);
const featureCss = sheetsFor(data.features);
const featureJs = scriptsFor(data.features);
const noSheet = themeCss.filter((f) => !fs.existsSync(path.join(ROOT, 'src/styles', f + '.css')));
if (noSheet.length) fail(`the theme "${theme}" is missing ${noSheet.map((f) => `src/styles/${f}.css`).join(', ')}`);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

function copyDir(src, dst, filter = () => true) {
  const s = path.join(ROOT, src);
  if (!fs.existsSync(s)) return 0;
  let n = 0;
  for (const e of fs.readdirSync(s, { withFileTypes: true })) {
    if (e.isDirectory()) { n += copyDir(path.join(src, e.name), path.join(dst, e.name), filter); continue; }
    if (!filter(e.name)) continue;
    fs.mkdirSync(path.join(OUT, dst), { recursive: true });
    fs.copyFileSync(path.join(s, e.name), path.join(OUT, dst, e.name));
    n++;
  }
  return n;
}

// ---------- static assets ----------
const THEME_FILES = Object.values(THEME_CSS).flat();
const cssFiles = [...CSS_ORDER, ...themeCss, ...featureCss].filter((f) => fs.existsSync(path.join(ROOT, 'src/styles', f + '.css')));
fs.mkdirSync(path.join(OUT, 'assets/css'), { recursive: true });
for (const f of cssFiles) fs.writeFileSync(path.join(OUT, 'assets/css', f + '.css'), minifyCss(fs.readFileSync(path.join(ROOT, 'src/styles', f + '.css'), 'utf8')));
const extraCss = fs.readdirSync(path.join(ROOT, 'src/styles')).filter((f) => f.endsWith('.css') && ![...CSS_ORDER, ...THEME_FILES, ...FEATURE_SHEETS].includes(f.replace(/\.css$/, '')));
if (extraCss.length) console.warn('warning: stylesheets not in CSS_ORDER are not linked: ' + extraCss.join(', '));
fs.mkdirSync(path.join(OUT, 'assets/js'), { recursive: true });
const jsFiles = fs.readdirSync(path.join(ROOT, 'src/scripts')).filter((f) => f.endsWith('.js') && (!FEATURE_SCRIPTS.includes(f) || featureJs.includes(f)));
const noScript = featureJs.filter((f) => !jsFiles.includes(f));
if (noScript.length) console.warn('warning: feature scripts not written yet: ' + noScript.join(', '));
// {{name}} in a script is replaced by the string site.json holds under that name
for (const f of jsFiles) {
  const text = fs.readFileSync(path.join(ROOT, 'src/scripts', f), 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => {
    const v = data.site[k];
    if (typeof v !== 'string' || !v) fail(`src/scripts/${f} uses ${m} but site.json has no non-empty string "${k}"`);
    return v;
  });
  fs.writeFileSync(path.join(OUT, 'assets/js', f), text);
}
const copied = {
  brand: copyDir('assets/brand', 'assets/brand', (n) => /\.(png|webp|svg|jpg|ico)$/i.test(n)),
  fonts: copyDir('assets/fonts', 'assets/fonts', (n) => /\.(woff2?|ttf)$/i.test(n)),
  media: copyDir('assets/media', 'assets/media', (n) => /\.(mp4|webm|webp|jpg|png)$/i.test(n)),
  menu: copyDir('assets/menu', 'assets/menu', (n) => /\.webp$/i.test(n)),
  photos: copyDir('assets/photos', 'assets/photos', (n) => /\.(webp|jpe?g|png|avif|svg)$/i.test(n)),
};
for (const f of ['favicon.ico', 'favicon-32.png', 'favicon-48.png', 'apple-touch-icon.png']) {
  const s = path.join(ROOT, 'assets/brand', f);
  if (fs.existsSync(s)) fs.copyFileSync(s, path.join(OUT, f));
}
fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\n');
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

// ---------- images ----------
fs.mkdirSync(path.join(ROOT, 'assets/generated'), { recursive: true });
scanGenerated();

// ---------- render ----------
// The forms send nothing, but with scripts off the browser reloads the page with every named field in the address
// (?name=...&email=...), where it stays in the history. So the fields of a [data-demo-form] lose their names at the very
// end: the templates find a field by its name, and nothing else needs one (labels, autofill and the browser's own checks
// work without). Version 2 itself, the dark look without one addition, keeps its pages byte for byte.
const isV2 = !themeCss.length && !Object.values(data.features).some((f) => f && f.on);
const nameless = (html) => html.replace(/<form\b[^>]*\sdata-demo-form\b[\s\S]*?<\/form>/g, (form) => form.replace(/(<(?:input|select|textarea|button)\b[^>]*?)\sname="[^"]*"/g, '$1'));
const pages = new Map();
const ctx = { ...data, cssFiles, jsFiles, featureJs: featureJs.filter((f) => jsFiles.includes(f)), out: OUT, pages };
for (const name of MODULES) {
  const file = path.join(ROOT, 'src/theme', name + '.mjs');
  if (!fs.existsSync(file)) { console.warn('warning: template module not written yet: ' + name); continue; }
  let mod;
  try { mod = await import('./theme/' + name + '.mjs'); } catch (e) { fail(`template ${name} failed to load: ${e.stack || e}`); }
  if (typeof mod.render !== 'function') fail('template ' + name + ' exports no render(ctx)');
  let out;
  try { out = await mod.render(ctx); } catch (e) { fail(`template ${name} threw: ${e.message}${/missing image/.test(e.message) ? '' : '\n' + e.stack}`); }
  for (const p of out || []) {
    if (!p || typeof p.path !== 'string' || typeof p.html !== 'string') fail('template ' + name + ' returned a page without path/html');
    if (pages.has(p.path)) fail(`duplicate page path ${p.path} (${pages.get(p.path).from} and ${name})`);
    let html = p.html;
    if (data.site.theme === 'bw') { try { html = applyTones(html, p.path, data.features); } catch (e) { fail(e.message); } }
    if (!isV2) html = nameless(html);
    pages.set(p.path, { ...p, html, from: name });
  }
}
const errs = imageErrors();
if (errs.length) fail([...new Set(errs)].join('\n  '));

const warnings = [];
for (const [p, { html, from }] of pages) {
  const rel = p.endsWith('/') ? p.slice(1) + 'index.html' : p.slice(1);
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) warnings.push(`${p} (${from}): ${h1} <h1>`);
  if (!/<main id="main"/.test(html)) warnings.push(`${p} (${from}): no <main id="main">`);
  if (!/<meta name="description" content="[^"]+"/.test(html)) warnings.push(`${p} (${from}): empty meta description`);
}
if (!pages.has('/404.html')) warnings.push('no /404.html page rendered');

const iv = await writeVariants(OUT);
const errs2 = imageErrors();
if (errs2.length) fail([...new Set(errs2)].join('\n  '));

// ---------- storefront guard: High Grade is a storefront and does not deliver (owner, 2026-12-07) ----------
// No built file may say or suggest delivery (words, comments and strings included: scripts ship as written), no file
// name may carry it, and none of the pages taken out that day may come back: the area hubs and area pages under
// /dispensaries/ (the deals page that sat among them moved to /deals/ the same day, so nothing under /dispensaries/
// is built any more), the area guide and the blog's delivery category.
const NOT_SAID = [
  /deliver/i, /door ?step/i, /\b(at|to) your door/i, /\b45 min/i, /\bdrop[- ]?offs?\b/i, /\bdrivers?\b/i, /\bcouriers?\b/i,
  /\bdispatch(ed|es|ing)?\b/i, /\bsame[- ]day\b/i, /\bservice areas?\b/i, /\bareas we serve\b/i, /\bon (its|the|your) way\b/i,
  /\bshipping\b/i, /\bships? to\b/i, /\btruck/i,
];
const GONE = /(^|\/)(dispensary-guides|blog\/delivery)(\/|$)|^dispensaries(\/|$)/;
const said = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    const rel = path.relative(OUT, abs).split(path.sep).join('/');
    if (e.isDirectory()) { walk(abs); continue; }
    if (/deliver|door ?step/i.test(rel)) said.push(rel + ': the file name says it');
    else if (GONE.test(rel)) said.push(rel + ': a page that was taken out');
    if (!/\.(html|css|js|json|xml|txt|svg|webmanifest)$/i.test(e.name)) continue;
    const s = fs.readFileSync(abs, 'utf8');
    for (const re of NOT_SAID) { const m = re.exec(s); if (m) said.push(`${rel}: ...${s.slice(Math.max(0, m.index - 50), m.index + 50).replace(/\s+/g, ' ')}...`); }
  }
})(OUT);
if (said.length) fail(`High Grade is a storefront and does not deliver, but ${said.length} thing(s) in the build say otherwise:\n  ${said.slice(0, 40).join('\n  ')}${said.length > 40 ? '\n  ...' : ''}`);

for (const w of warnings) console.warn('warning: ' + w);
console.log(`built ${pages.size} pages -> ${path.relative(ROOT, OUT) || '.'} | css ${cssFiles.join(',')} | js ${jsFiles.join(',')} | brand ${copied.brand}, fonts ${copied.fonts}, media ${copied.media}, photos ${copied.photos}, menu ${copied.menu} | img variants ${iv.copied} (encoded ${iv.encoded}, ai-label ${iv.labelled ? 'yes' : 'no'}) | ${((Date.now() - t0) / 1000).toFixed(1)}s`);
