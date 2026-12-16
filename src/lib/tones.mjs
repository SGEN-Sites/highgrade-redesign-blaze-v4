// tones.mjs - the one place that says which sections ("bands") of a page turn white in the black and white build.
// Each page type lists its bands top to bottom: the marker is an exact class token of the band, 'B' stays black and
// 'W' turns white. applyTones changes only the class attribute of the bands that turn white (the first tone token
// becomes band--paper, any other tone token goes) and throws when a page's bands are not the ones listed here, when one
// band sits inside another (bands follow each other; a band in a band would change tone inside its parent), or when one
// sits outside <main id="main">. A band is any element with the exact word "band" in its class list.
// `on` holds the bands a page has when a feature of src/content/features.json is switched on (the first match counts).
export const TONES = [
  { type: 'home',        match: /^\/$/,                 bands: [['h-hero','B'],['h-hours','B'],['h-cats','W'],['h-brands','B'],['h-flowers','W'],['h-deals','B'],['h-guides','W'],['h-insider','B']],
    on: { deals: [['h-week','W'],['h-hero','B'],['h-hours','B'],['h-cats','W'],['h-brands','B'],['h-flowers','W'],['h-insider','B'],['h-guides','W']] } },
  { type: 'notfound',    match: /^\/404\.html$/,        bands: [['d-404','B']] },
  { type: 'shop',        match: /^\/shop\/$/,           bands: [['m-top','B'],['m-main','W']] },
  { type: 'medical',     match: /^\/shop\/medical\/$/,  bands: [['m-top--cat','B'],['m-main','W'],['s-guide','B'],['s-law','W'],['s-more','W']] },
  { type: 'category',    match: /^\/shop\/[^/]+\/$/,    bands: [['m-top--cat','B'],['m-main','W'],['s-guide','B'],['s-more','W']] },
  { type: 'product',     match: /^\/shop\/[^/]+\/[^/]+\/$/, bands: [['m-top--prod','W'],['m-main--more','W']] },
  { type: 'deals',       match: /^\/deals\/$/,          bands: [['m-top--deals','B'],['s-offers','B'],['m-main--more','W']],
    on: { deals: [['m-top--deals','B'],['s-week','W'],['s-offers','B'],['m-main--more','W']] } },
  { type: 'rewards',     match: /^\/rewards\/$/,        bands: [['s-rhero','B'],['s-more','W']],
    on: { rewards: [['s-rhero','B'],['s-earn','W'],['s-redeem','B'],['s-more','W']] } },
  { type: 'account',     match: /^\/my-account\/$/,     bands: [['a-hero','B'],['a-sample','W'],['a-join','B']] },
  { type: 'about',       match: /^\/about-us\/$/,       bands: [['p-hero--about','B'],['p-band--glance','W'],['p-band--menu','W'],['p-band--brands','B'],['p-band--deals','W']] },
  { type: 'blog',        match: /^\/blog\/$/,           bands: [['p-hero--blog','B'],['p-band--posts','W'],['p-band--posts','B']] },
  { type: 'blogcat',     match: /^\/blog\/[^/]+\/$/,    bands: [['p-hero--blogcat','B'],['p-band--posts','W']] },
  { type: 'laws',        match: /^\/cannabis-laws-by-state\/$/, bands: [['p-hero--laws','B'],['p-band--states','W']] },
  { type: 'laws-ca',     match: /^\/cannabis-laws-by-state\/california\/$/, bands: [['p-hero--laws-ca','B'],['p-band--law','W'],['p-band--cta','B']] },
  { type: 'careers',     match: /^\/careers\/$/,        bands: [['p-hero--careers','B'],['p-band--empty','W'],['p-band--application','B']] },
  { type: 'events',      match: /^\/events\/$/,         bands: [['p-hero--events','B'],['p-band--empty','W'],['p-band--insider','B']],
    on: { events: [['p-hero--events','B'],['p-band--calendar','W'],['p-band--insider','B']] } },
  { type: 'faq',         match: /^\/faq\/$/,            bands: [['p-hero--faq','B'],['p-band--faq','W'],['p-band--cta','B']] },
  { type: 'medicalcard', match: /^\/getting-a-medical-card\/$/, bands: [['p-hero--medical','B'],['p-band--law','W'],['p-band--cta','B']] },
  { type: 'contact',     match: /^\/contact\/$/,        bands: [['p-hero--contact','B'],['p-band--contact','W']] },
  { type: 'legal',       match: /^\/(privacy-policy|terms-and-conditions|disclaimer)\/$/, bands: [['p-hero--legal','B'],['p-band--legal','W']] },
  { type: 'sitemap',     match: /^\/site-map\/$/,       bands: [['d-hero--sm','B'],['d-sm','W']] },
];

const TONE_TOKEN = /^band--(void|lit|beam|rose|sun)$/;
// the start tag of any element, up to the end of its class list: [1] the tag name, [2] the list with its quotes. It steps
// over whole attributes, so a ">" or a "class=" inside the value of another one does not mislead it
const CLASS_LIST = /<([a-z][\w-]*)(?:\s+(?!class\s*=)[^\s"'>=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s+class\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+)/gi;

// where the element of that tag name closes whose class list ends at `from`; -1 when it never does
function closeOf(html, tagName, from) {
  const tag = new RegExp(`<(/?)${tagName}(?![\\w-])`, 'gi');
  tag.lastIndex = from;
  for (let depth = 1, m; (m = tag.exec(html));) {
    depth += m[1] ? -1 : 1;
    if (!depth) return m.index;
  }
  return -1;
}

export function applyTones(html, pagePath, features = {}) {
  const entry = TONES.find((t) => t.match.test(pagePath));
  if (!entry) throw new Error(`tones: ${pagePath}: no page type in the tone map`);
  const start = html.search(/<main id="main"/);
  const end = html.indexOf('</main>', start);
  if (start === -1 || end === -1) throw new Error(`tones: ${pagePath}: no <main id="main"> ... </main>`);

  // every band of the page, in order: its class list, where that list starts and ends, and where the element closes
  const found = [];
  for (const m of html.matchAll(CLASS_LIST)) {
    const tokens = m[2].replace(/["']/g, '').split(/\s+/).filter(Boolean);
    if (!tokens.includes('band')) continue;
    if (m.index <= start || m.index > end) throw new Error(`tones: ${pagePath} (${entry.type}): band "${tokens.join(' ')}" sits outside <main id="main">`);
    const to = m.index + m[0].length;
    found.push({ tokens, at: m.index, from: to - m[2].length, to, end: closeOf(html, m[1], to) });
  }
  found.forEach((b, i) => {
    const before = found[i - 1];
    if (before && (before.end === -1 || b.at < before.end)) {
      throw new Error(`tones: ${pagePath} (${entry.type}): band "${b.tokens.join(' ')}" sits inside band "${before.tokens.join(' ')}"`);
    }
  });
  const feature = Object.keys(entry.on || {}).find((n) => features[n] && features[n].on);
  const want = feature ? entry.on[feature] : entry.bands;
  if (found.length !== want.length) {
    throw new Error(`tones: ${pagePath} (${entry.type}): found ${found.length} bands [${found.map((b) => b.tokens.join(' ')).join(' | ')}], the map expects ${want.length} [${want.map((b) => b[0]).join(', ')}]`);
  }
  let out = '', pos = 0;
  found.forEach((b, i) => {
    const [marker, tone] = want[i];
    if (!b.tokens.includes(marker)) {
      throw new Error(`tones: ${pagePath} (${entry.type}): band ${i + 1} has class "${b.tokens.join(' ')}" and no "${marker}" token`);
    }
    if (tone !== 'W') return;
    if (!b.tokens.some((t) => TONE_TOKEN.test(t))) {
      throw new Error(`tones: ${pagePath} (${entry.type}): band "${marker}" has no tone class (band--void, lit, beam, rose or sun) to turn white`);
    }
    let first = true;
    const next = [];
    for (const t of b.tokens) {
      if (!TONE_TOKEN.test(t)) next.push(t);
      else if (first) { next.push('band--paper'); first = false; }
    }
    out += html.slice(pos, b.from) + `"${next.join(' ')}"`;
    pos = b.to;
  });
  return out + html.slice(pos);
}
