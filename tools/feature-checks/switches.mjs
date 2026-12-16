// switches.mjs - the switches of src/content/features.json. The site is built once as it is set, once without each feature
// that is on, once without each group that shares a stylesheet or a script, once without all of them, and once in each way the
// week's deals can be set that it is not set to now: the whole week, one day at a time, or both with the preview control.
// Every such build has to work, lose what belongs to the features it is without (their parts, their lines in the privacy
// policy, and the files nothing else needs), keep what belongs to the others, have no dead link and no button or panel
// without its other half, and pass the publish gate's checks of the built files.
// It needs no server. It works on a copy of src/ and tools/ in a folder of its own under tmp/, so an edit in between cannot
// mix two states, and takes the folder away again. What belongs to a feature is written here, never read from
// src/theme/features.mjs. A new feature fails until it has its place here and its own checks.
// scratch() and another(), at the end, are for the other check files: the site in one more state, built and served.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { NAMES } from '../features-on.mjs';
import { checkDist } from '../link-check.mjs';

export const title = 'switches';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// ---------- what belongs to a feature ----------
const only = (...at) => (p) => at.includes(p), but = (...at) => (p) => !at.includes(p), every = () => true;
const POLICY = only('/privacy-policy/'), DEALS = only('/', '/deals/'), ACCOUNT = '/my-account/';
// the pop-up stays away where a sign-up stands on the page already, and where people came to apply or to read the small print
const NO_POPUP = ['/rewards/', ACCOUNT, '/events/', '/careers/', '/privacy-policy/', '/terms-and-conditions/', '/disclaimer/'];
// what else has to be so: another feature it stands on or leads to, or a setting beside the switch
const beside = (name) => (site) => site.has.includes(name), switcher = (site) => !!site.set.deals.switcher;
// the week's deals one day at a time: on the page when that view is picked, or while a preview shows both
const carousel = (site) => switcher(site) || site.set.deals.view !== 'week';
// [the feature it belongs to, the pages it is on, what stands in their HTML, what else has to be so]
const MARKS = [
  ['deals', only('/'), 'class="h-week band'], ['deals', only('/deals/'), 'id="this-week"'], ['deals', DEALS, 'data-week-days'],
  ['deals', only('/'), 'data-deals-days', carousel],
  ['deals', only('/shop/'), 'm-slide--week"'], ['deals', only('/shop/'), 'm-slide--storewide"'],
  ['deals', only('/'), 'data-deals-switch', switcher], ['deals', only('/', '/privacy-policy/'), 'highgrade-blaze-v4-deals-view', switcher],
  ['dealStrip', but('/'), 'class="deal-strip'],
  ['announcement', every, 'data-announce="'], ['announcement', every, 'highgrade-blaze-v4-announcement'],
  ['careers', every, 'class="footer__career-tag"'],
  ['rewardsPopup', but(...NO_POPUP), 'id="m-join"'], ['rewardsPopup', POLICY, 'Rewards sign-up that opens once per visit'],
  ['rewardsPopup', POLICY, 'highgrade-blaze-v4-rewards-popup'], ['rewardsPopup', POLICY, 'highgrade-blaze-v4-rewards-joined'],
  ['leadMagnets', only('/shop/'), 'class="m-lead"'], ['leadMagnets', POLICY, 'First-customer offer in the menu'],
  ['leadMagnets', DEALS, 'id="m-remind"', beside('deals')], ['leadMagnets', DEALS, 'data-open="m-remind"', beside('deals')], ['leadMagnets', POLICY, 'Deal reminder (', beside('deals')],
  ['rewards', only('/rewards/'), 's-earn"'], ['rewards', only('/rewards/'), 's-redeem"'],
  ['access', every, 'id="m-access"'], ['access', every, 'data-open="m-access"'], ['access', every, 'highgrade-blaze-v4-accessibility'],
  ['account', every, 'href="/my-account/"'], ['account', only(ACCOUNT), 'id="join-form"'], ['account', POLICY, 'Sign-in (the My account page)'],
  ['account', only('/rewards/'), 'See your points in My account', beside('rewards')],
  ['events', only('/events/'), 'p-band--calendar"'],
  ['doctor', only('/getting-a-medical-card/'), 'class="p-doctor'],
  ['ageWeek', every, 'highgrade-blaze-v4-age-ok-at'],
].map(([name, where, text, also = () => true]) => ({ name, where, text, also }));
// the files that ship only for features, and for which: any one of them is enough, or the setting beside it
const FILES = {
  'css/feat-deals.css': ['deals', 'dealStrip'], 'css/feat-deals-days.css': ['deals'], 'css/feat-chrome.css': ['announcement', 'careers'],
  'css/feat-signup.css': ['rewardsPopup', 'leadMagnets'], 'css/feat-rewards.css': ['rewards'], 'css/feat-account.css': ['account'],
  'css/feat-events.css': ['events', 'doctor'], 'css/feat-access.css': ['access'],
  'js/dates.js': ['deals', 'dealStrip', 'events'], 'js/deals.js': ['deals', 'dealStrip'], 'js/deals-days.js': ['deals'],
  'js/chrome.js': ['announcement', 'ageWeek'], 'js/access.js': ['access'], 'js/signup.js': ['rewardsPopup', 'leadMagnets'], 'js/calendar.js': ['events'],
};
const ONLY_WITH = { 'css/feat-deals-days.css': carousel, 'js/deals-days.js': carousel };
const ALWAYS = ['js/menu.js', 'js/site.js']; // and the stylesheets that are not named feat-*
// the check file (tools/feature-checks/) that looks after each feature
const CHECKS = { deals: 'deals-week', dealStrip: 'deals-week', announcement: 'chrome', careers: 'chrome', rewardsPopup: 'signup', leadMagnets: 'signup', rewards: 'rewards', access: 'access', account: 'account', events: 'events', doctor: 'events', ageWeek: 'chrome' };
const OPENS_ITSELF = ['m-join']; // a panel no button leads to

// ---------- builds ----------
const list = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(path.join(d, e.name)) : [path.join(d, e.name)]));
const some = (at) => `${at.length} page${at.length === 1 ? '' : 's'} (${at.slice(0, 3).join(' ')}${at.length > 3 ? ' ...' : ''})`;

// src/ and tools/ as they are now, with the pictures and their encoded copies from the project
function copyOf(root) {
  for (const d of ['src', 'tools']) fs.cpSync(path.join(ROOT, d), path.join(root, d), { recursive: true });
  fs.mkdirSync(path.join(root, 'tmp'), { recursive: true });
  for (const d of ['assets', 'tmp/img-cache']) if (fs.existsSync(path.join(ROOT, d))) fs.symlinkSync(path.join(ROOT, d), path.join(root, d), 'junction');
  return root;
}

// the options that build, and check, a site without the features in `off`
const without = (off) => (off.length === NAMES.length ? ['--features-off'] : off.length ? ['--feature-off', off.join(',')] : []);

// the site of that copy without the features in `off`
function build(root, off) {
  const node = (...args) => { const r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' }); return { code: r.status, out: r.stdout || '', err: (r.stderr || '').trim() }; };
  const flags = without(off);
  const dir = path.join(root, 'dist'), made = node('src/build.mjs', ...flags), said = made.err.split('\n').filter(Boolean);
  if (made.code) return { said: said.slice(0, 3) };
  const pages = list(dir).filter((f) => f.endsWith('.html')).map((f) => ({ at: ('/' + path.relative(dir, f).split(path.sep).join('/')).replace(/\/index\.html$/, '/'), html: fs.readFileSync(f, 'utf8') }));
  const files = ['css', 'js'].flatMap((k) => fs.readdirSync(path.join(dir, 'assets', k)).map((f) => `${k}/${f}`)).filter((f) => f.startsWith('js/') || f.startsWith('css/feat-')).sort();
  const { broken, control } = checkDist(dir);
  const gate = [['tools/v4-check.mjs', '--only', 'tones,keys'], ['tools/v2-revisions-check.mjs']].flatMap(([tool, ...rest]) => {
    const r = node(tool, ...rest, ...flags);
    return r.code ? r.out.match(/^FAIL.*$/gm) || [`${tool} stopped: ${r.err.split('\n')[0]}`] : [];
  });
  return { said, pages, files, links: [...broken.map((b) => `${b.file}: ${b.kind} ${b.attr}=${b.value}`), ...(control.fired ? [] : ['the link check did not see its planted faults'])], gate };
}

// what is wrong with a build of a site that should have the features `site.has`, set as `site.set`: lists of findings, all
// empty when nothing is
function faults(b, site, paths) {
  const marks = MARKS.map(({ name, where, text, also }) => {
    const at = b.pages.filter((p) => p.html.includes(text)).map((p) => p.at), has = site.has.includes(name);
    const want = has && also(site) ? paths.filter((p) => where(p) && (p !== ACCOUNT || site.has.includes('account'))) : [];
    const more = at.filter((p) => !want.includes(p)), less = want.filter((p) => !at.includes(p));
    return { has, words: [...(more.length ? [`${name}: ${text} is on ${some(more)}`] : []), ...(less.length ? [`${name}: ${text} is missing on ${some(less)}`] : [])] };
  });
  const want = [...ALWAYS, ...Object.keys(FILES).filter((f) => FILES[f].some((n) => site.has.includes(n)) && (!ONLY_WITH[f] || ONLY_WITH[f](site)))], links = new Map();
  for (const p of b.pages) {
    const files = [...p.html.matchAll(/(?:href|src)="\/assets\/((?:css\/feat-|js\/)[\w.-]+)"/g)].map((m) => m[1]);
    for (const f of b.files.filter((x) => files.filter((y) => y === x).length !== 1)) links.set(f, [...(links.get(f) || []), p.at]);
  }
  return {
    said: b.said,
    left: marks.filter((m) => !m.has).flatMap((m) => m.words),
    kept: marks.filter((m) => m.has).flatMap((m) => m.words),
    files: [...b.files.filter((f) => !want.includes(f)).map((f) => f + ' ships and nothing needs it'), ...want.filter((f) => !b.files.includes(f)).map((f) => f + ' does not ship'), ...[...links].map(([f, at]) => `${f} ships and is not linked once on ${some(at)}`)],
    links: b.links,
    // a panel and its button come together: the link check finds a button without its panel, this the panel without a button
    alone: b.pages.flatMap((p) => [...p.html.matchAll(/<dialog\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]).filter((id) => !OPENS_ITSELF.includes(id) && !p.html.includes(`data-open="${id}"`)).map((id) => `#${id} on ${p.at}`)),
    gate: b.gate,
  };
}

export async function run(t) {
  t.check('every feature of features.json has its place in this check', [NAMES.filter((n) => !MARKS.some((m) => m.name === n)), NAMES.filter((n) => !CHECKS[n])], [[], []]);
  const checks = Object.fromEntries([...new Set(Object.values(CHECKS))].map((f) => { const p = path.join(ROOT, 'tools/feature-checks', f + '.mjs'); return [f, fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null]; }));
  t.check('and a file of checks of its own', Object.keys(checks).filter((f) => checks[f] === null), []);
  // else a feature that was switched off on purpose would stop the publish gate at the checks of its missing parts
  t.check('which asks t.on(...) first, so a feature that is switched off does not stop the publish gate', NAMES.filter((n) => CHECKS[n] && checks[CHECKS[n]] && !checks[CHECKS[n]].includes(`t.on('${n}')`)).map((n) => `${CHECKS[n]}.mjs: ${n}`), []);
  const on = NAMES.filter((n) => t.on(n)), off = NAMES.filter((n) => !t.on(n));
  fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
  const dir = fs.mkdtempSync(path.join(ROOT, 'tmp/switches-'));
  try {
    const root = copyOf(dir), file = path.join(root, 'src/content/features.json'), set = JSON.parse(fs.readFileSync(file, 'utf8'));
    const full = build(root, off);
    if (!full.pages) { t.check('as it is set: the site builds', full.said, []); return; }
    const paths = full.pages.map((p) => p.at), known = faults(full, { has: on, set }, paths);
    const report = (say, f, some) => {
      t.check(`${say}: it builds, without a warning`, f.said, []);
      if (some) t.check(`${say}: nothing of it is left on a page`, f.left, []);
      t.check(`${say}: the parts of ${some ? 'the others' : 'every feature'} are where they belong`, f.kept, []);
      t.check(`${say}: the stylesheets and scripts that ship are the ones it needs, each linked once on every page`, f.files, []);
      t.check(`${say}: no dead link, no button without its panel`, f.links, []);
      t.check(`${say}: no panel without its button`, f.alone, []);
      if (f !== known) t.check(`${say}: the gate's checks of the built files take it`, f.gate, []);
    };
    report('as it is set', known, false);
    // A fault the site has as it is set is reported above, once; every other build reports what is new
    const look = (say, out, now = set) => {
      const b = build(root, [...off, ...out]);
      if (!b.pages) { t.check(`${say}: it builds`, b.said, []); return; }
      const f = faults(b, { has: on.filter((n) => !out.includes(n)), set: now }, paths);
      report(say, Object.fromEntries(Object.entries(f).map(([k, found]) => [k, found.filter((x) => !known[k].includes(x))])), out.length > 0);
    };

    // ---------- each one alone, each group that shares a file, all of them ----------
    const groups = [...new Set(Object.values(FILES).map((names) => names.filter((n) => on.includes(n)).join(',')).filter((s) => s.includes(',')))].map((s) => s.split(','));
    for (const out of [...on.map((n) => [n]), ...groups, ...(on.length > 1 ? [on] : [])]) look(out.length === on.length ? 'without all of them' : 'without ' + out.join(', '), out);

    // ---------- the ways to show the week's deals that it is not set to ----------
    const is = set.deals.switcher ? 'both' : set.deals.view === 'week' ? 'week' : 'days';
    const WAYS = { week: 'with the whole week on the home page for good', days: 'with the deals one day at a time for good', both: 'with both views and the preview control' };
    if (on.includes('deals')) for (const way of Object.keys(WAYS).filter((w) => w !== is)) {
      const picked = { ...set, deals: { ...set.deals, view: way === 'both' ? set.deals.view : way, switcher: way === 'both' } };
      fs.writeFileSync(file, JSON.stringify(picked, null, 2));
      look(WAYS[way], [], picked);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// A copy as above for a check that has to see the site in one more state, or the build refuse one. edit(file, (data) => { ... })
// changes one file of src/content, always from what it was at the start; build() builds without what this run is without
// -> '' or the first line it complains with; serve() -> the address of that build; end() stops the server and takes the copy away
export function scratch(t) {
  fs.mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
  const root = copyOf(fs.mkdtempSync(path.join(ROOT, 'tmp/switches-'))), flags = without(NAMES.filter((n) => !t.on(n))), first = new Map();
  let server = null;
  return {
    root, flags, dir: path.join(root, 'dist'),
    edit(name, change) {
      const f = path.join(root, 'src/content', name);
      if (!first.has(f)) first.set(f, fs.readFileSync(f, 'utf8'));
      const data = JSON.parse(first.get(f));
      change(data);
      fs.writeFileSync(f, JSON.stringify(data, null, 2));
    },
    build() { const r = spawnSync(process.execPath, ['src/build.mjs', ...flags], { cwd: root, encoding: 'utf8' }); return r.status ? (r.stderr || '').split('\n').find((x) => /\w/.test(x) && !/^(file:|node:|\s)/.test(x)) || 'no word' : ''; },
    serve() {
      server = spawn(process.execPath, ['tools/serve.mjs', '--root', 'dist', '--port', '0', '--not-found', '404.html'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] });
      return new Promise((res, rej) => {
        let said = '';
        const late = setTimeout(() => rej(new Error('the server of the copy did not start')), 15000);
        server.stdout.on('data', (d) => { said += d; const at = /http:\/\/127\.0\.0\.1:\d+/.exec(said); if (at) { clearTimeout(late); res(at[0]); } });
        server.on('exit', () => { clearTimeout(late); rej(new Error('the server of the copy stopped')); });
      });
    },
    end() { if (server) server.kill(); fs.rmSync(root, { recursive: true, force: true }); },
  };
}
// the same, changed, built and served in one go -> { base, root, dir, flags, end }
export async function another(t, change) {
  const site = scratch(t);
  try {
    change(site.edit);
    const wrong = site.build();
    if (wrong) throw new Error('the copy does not build: ' + wrong);
    return { ...site, base: await site.serve() };
  } catch (e) { site.end(); throw e; }
}
