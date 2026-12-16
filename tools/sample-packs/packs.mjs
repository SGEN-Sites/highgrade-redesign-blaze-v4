// packs.mjs - step 2 of the sample pack art (see README.md in this folder): draws one unbranded pack per sample product
// of src/content/menu.json as SVG, sets the cut-outs of step 1 beside it, and captures each on a transparent ground.
//   node tools/sample-packs/packs.mjs [--only <product id part>] [--html]
// Output: tmp/packs/png/<product id>.png, 2000 x 2000 (gitignored). --html stops after writing tmp/packs/packs.html.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(ROOT, 'tmp/packs');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '';
const menu = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/menu.json'), 'utf8'));
const TYPE = menu.types;
const b64 = (f, mime) => `data:${mime};base64,` + fs.readFileSync(f).toString('base64');
const BUD = b64(path.join(DIR, 'bud.png'), 'image/png');
const DAB = b64(path.join(DIR, 'dab.png'), 'image/png');
const LEAF = b64(path.join(DIR, 'leaf.png'), 'image/png');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const f1 = (n) => Number(n).toFixed(1);

// one look per strain name: two grounds, the ink, a second motif colour and a motif
const LOOK = {
  'blue-dream': { a: '#2c63e6', b: '#0a2168', c: '#7fb0ff', ink: '#f2f6ff', motif: 'waves' },
  'og-kush': { a: '#3f8a4a', b: '#12351c', c: '#a6d67a', ink: '#f1fbe3', motif: 'hills' },
  'sour-diesel': { a: '#f0d22a', b: '#c08f04', c: '#2a2504', ink: '#14120a', motif: 'stripes' },
  'granddaddy-purple': { a: '#7d3fc9', b: '#2d0f57', c: '#c99bff', ink: '#f8f0ff', motif: 'grapes' },
  'northern-lights': { a: '#15a89a', b: '#0d2f55', c: '#8dffd9', ink: '#eafff9', motif: 'aurora' },
  'jack-herer': { a: '#f07f33', b: '#a03c08', c: '#ffd08a', ink: '#fff6ea', motif: 'rays' },
  'wedding-cake': { a: '#f7e4dc', b: '#dcaea4', c: '#ffffff', ink: '#3b1a1c', motif: 'scallops' },
  gelato: { a: '#f5a3c0', b: '#7c63d8', c: '#ffe3a3', ink: '#1f1038', motif: 'dots' },
  cbd: { a: '#f4efe6', b: '#ddd4c5', c: '#1f8f86', ink: '#14201f', motif: 'band' },
  balance: { a: '#f4efe6', b: '#ddd4c5', c: '#d9738d', ink: '#26151a', motif: 'band' },
  thc: { a: '#f4efe6', b: '#ddd4c5', c: '#26242b', ink: '#17161b', motif: 'band' },
};
// what the rosin cut-out turns into
const TONE = {
  resin: 'saturate(1.35) hue-rotate(-8deg) brightness(0.98)',
  sauce: 'saturate(1.9) hue-rotate(-18deg) brightness(0.86)',
  rosin: 'saturate(0.95)',
  badder: 'saturate(0.55) brightness(1.12)',
  wax: 'saturate(1.25) hue-rotate(-14deg) brightness(0.84)',
  shatter: 'saturate(2.3) hue-rotate(-20deg) brightness(0.74) contrast(1.12)',
};
// bud colours: these matrices move the green of the bud and leave its orange hairs orange
const BUD_MATRIX = {
  purple: '.8 0 0 0 0  0 .56 .2 0 0  -.24 1.1 .3 0 0  0 0 0 1 0',
  dusk: '.9 0 0 0 0  0 .88 .08 0 0  -.12 .74 .5 0 0  0 0 0 1 0',
  cool: '.84 0 0 0 0  0 1 .04 0 0  -.1 .3 .86 0 0  0 0 0 1 0',
};
const BUD_LOOK = { 'granddaddy-purple': ['purple', 'brightness(1.42)'], gelato: ['dusk', 'brightness(1.34)'], 'northern-lights': ['cool', 'brightness(1.22)'], 'wedding-cake': ['', 'saturate(0.72) brightness(1.32)'], 'sour-diesel': ['', 'saturate(1.12) brightness(1.26)'] };
const tint = (look, u) => { const [m, f] = BUD_LOOK[look] || ['', 'brightness(1.18)']; return (m ? `url(#${u}-${m}) ` : '') + f; };

// ---------- motifs: drawn over the ground of a label or pouch, inside a clip of x, y, w, h ----------
function motif(L, x, y, w, h) {
  const out = [];
  const cx = x + w / 2;
  if (L.motif === 'waves') for (let i = 0; i < 9; i++) { const yy = y + h * 0.42 + i * h * 0.075; const a = h * 0.035; out.push(`<path d="M${x - 20},${f1(yy)} q${w / 8},${-a} ${w / 4},0 t${w / 4},0 t${w / 4},0 t${w / 4},0 t${w / 4},0" fill="none" stroke="${L.c}" stroke-opacity="${f1(0.14 + i * 0.07)}" stroke-width="${6 + i * 1.3}"/>`); }
  if (L.motif === 'hills') for (let i = 0; i < 5; i++) out.push(`<ellipse cx="${f1(x + w * (0.1 + 0.22 * i))}" cy="${f1(y + h * 1.04)}" rx="${f1(w * 0.36)}" ry="${f1(h * (0.5 - i * 0.055))}" fill="${L.c}" fill-opacity="${f1(0.1 + i * 0.035)}" stroke="${L.c}" stroke-opacity="0.35" stroke-width="3"/>`);
  if (L.motif === 'stripes') for (let i = -4; i < 14; i++) out.push(`<path d="M${f1(x + i * w * 0.11)},${y + h + 20} l${f1(h * 0.62)},${-h - 40} h${f1(w * 0.042)} l${f1(-h * 0.62)},${h + 40} z" fill="${L.c}" fill-opacity="0.13"/>`);
  if (L.motif === 'grapes') { const r = w * 0.075; for (let row = 0; row < 7; row++) for (let i = 0; i < 9; i++) { const gx = x + (i + (row % 2) / 2) * r * 2.05 - r; const gy = y + h * 0.5 + row * r * 1.78; out.push(`<circle cx="${f1(gx)}" cy="${f1(gy)}" r="${f1(r * 0.94)}" fill="${L.c}" fill-opacity="${f1(0.07 + row * 0.035)}"/>`); } }
  if (L.motif === 'aurora') for (let i = 0; i < 7; i++) { const ax = x + w * (0.04 + i * 0.155); out.push(`<path d="M${f1(ax)},${y + h} C${f1(ax + w * 0.12)},${f1(y + h * 0.66)} ${f1(ax - w * 0.1)},${f1(y + h * 0.34)} ${f1(ax + w * 0.06)},${y} h${f1(w * 0.075)} C${f1(ax - 0.02 * w)},${f1(y + h * 0.34)} ${f1(ax + w * 0.2)},${f1(y + h * 0.66)} ${f1(ax + w * 0.075)},${y + h} z" fill="${L.c}" fill-opacity="${i % 2 ? 0.2 : 0.12}"/>`); }
  if (L.motif === 'rays') for (let i = 0; i < 15; i++) { const t0 = Math.PI + (i * Math.PI) / 15; const t1 = t0 + Math.PI / 32; const R = h * 1.5; const oy = y + h; out.push(`<path d="M${cx},${oy} L${f1(cx + R * Math.cos(t0))},${f1(oy + R * Math.sin(t0))} L${f1(cx + R * Math.cos(t1))},${f1(oy + R * Math.sin(t1))} z" fill="${L.c}" fill-opacity="0.24"/>`); }
  if (L.motif === 'scallops') { const r = w * 0.1; for (let row = 0; row < 8; row++) for (let i = -1; i < 7; i++) out.push(`<circle cx="${f1(x + (i + (row % 2) / 2) * r * 2 + r)}" cy="${f1(y + h * 0.46 + row * r * 0.82)}" r="${f1(r)}" fill="${row % 2 ? '#ffffff' : '#e9c2b9'}" fill-opacity="0.42" stroke="#c98f85" stroke-opacity="0.4" stroke-width="2.5"/>`); }
  if (L.motif === 'dots') { const r = w * 0.028; for (let row = 0; row < 13; row++) for (let i = 0; i < 12; i++) out.push(`<circle cx="${f1(x + (i + (row % 2) / 2) * w * 0.092)}" cy="${f1(y + h * 0.5 + row * h * 0.046)}" r="${f1(r * (0.35 + row * 0.07))}" fill="${L.c}" fill-opacity="0.62"/>`); }
  if (L.motif === 'band') out.push(`<rect x="${x}" y="${f1(y + h * 0.76)}" width="${w}" height="${f1(h * 0.24)}" fill="${L.c}"/>`);
  return out.join('');
}

// light across a round body: a key light from the left, a thin return on the right edge
const cyl = (id, hi = 0.5, lo = 0.6) => `<linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="${lo}"/><stop offset=".07" stop-color="#fff" stop-opacity=".06"/><stop offset=".17" stop-color="#fff" stop-opacity="${hi}"/><stop offset=".29" stop-color="#fff" stop-opacity=".05"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset=".86" stop-color="#000" stop-opacity="${lo * 0.8}"/><stop offset=".955" stop-color="#000" stop-opacity="${lo}"/><stop offset="1" stop-color="#fff" stop-opacity=".28"/></linearGradient>`;
const ground = (id, L, v = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0.25 : 1}" y2="1"><stop offset="0" stop-color="${L.a}"/><stop offset="1" stop-color="${L.b}"/></linearGradient>`;

// name lines in NATS, fitted to a width by the page script ([data-fit] = max width)
function nameLines(lines, { x, y, w, size, lh = 0.82, ink, anchor = 'middle' }) {
  return lines.map((t, i) => `<text x="${x}" y="${f1(y + i * size * lh)}" data-fit="${w}" font-family="NATS" font-size="${size}" text-anchor="${anchor}" fill="${ink}">${esc(t.toUpperCase())}</text>`).join('');
}
const small = (t, { x, y, size = 22, ink, track = 3, anchor = 'middle', w = 400, weight = 600 }) => `<text x="${x}" y="${y}" data-fit="${w}" font-family="Poppins" font-weight="${weight}" font-size="${size}" letter-spacing="${track}" text-anchor="${anchor}" fill="${ink}">${esc(t.toUpperCase())}</text>`;

const budImg = (u, x, y, w, look, rot = 0) => `<image href="${BUD}" x="${x}" y="${y}" width="${w}" height="${f1(w * 718 / 796)}" style="filter:${tint(look, u)}" transform="rotate(${rot} ${f1(x + w / 2)} ${f1(y + w / 2.2)})"/>`;
const dabImg = (x, y, w, tone, rot = 0) => `<image href="${DAB}" x="${x}" y="${y}" width="${w}" height="${f1(w * 436 / 508)}" style="filter:${TONE[tone]}" transform="rotate(${rot} ${f1(x + w / 2)} ${f1(y + w / 2.3)})"/>`;
// shatter: thin glassy shards (the rosin cut-out would be the wrong texture)
function shards(u, x, y, w, rot = 0) {
  const g = (pts, fill, o, st = 0) => `<polygon points="${pts}" fill="${fill}" fill-opacity="${o}" stroke="#fff0c2" stroke-opacity="${st}" stroke-width="3" stroke-linejoin="round"/>`;
  const amber = `url(#${u}-sh)`;
  return `<g transform="translate(${x} ${y}) scale(${f1(w / 3.4) / 100}) rotate(${rot} 160 130)">${g('24,150 70,52 188,18 286,64 304,150 214,214 90,206', amber, 0.97, 0.6)}${g('70,52 188,18 160,92 96,112', '#fff0b8', 0.6)}${g('188,18 286,64 232,118 160,92', '#ffcf6a', 0.45)}${g('286,64 304,150 232,118', '#fff6d6', 0.5)}${g('24,150 96,112 130,170 90,206', '#a65305', 0.4)}${g('130,170 232,118 304,150 214,214', '#7d3a02', 0.36)}
${g('-16,216 34,156 122,178 142,238 46,264', amber, 0.97, 0.65)}${g('34,156 122,178 66,208', '#fff3c6', 0.62)}${g('66,208 142,238 46,264', '#8a4203', 0.34)}${g('198,216 262,176 330,210 304,262 224,260', amber, 0.97, 0.65)}${g('262,176 330,210 256,220', '#fff3c6', 0.6)}${g('198,216 256,220 224,260', '#8a4203', 0.34)}</g>`;
}
const pieceOf = (u, x, y, w, tone, rot = 0) => (tone === 'shatter' ? shards(u, x, y + w * 0.02, w, rot > 90 ? rot - 180 : rot) : dabImg(x, y, w, tone, rot));
const shadowUnder = (id, cx, cy, rx, ry, o = 0.55) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" fill-opacity="${o}" filter="url(#${id})"/>`;

// a ribbed screw lid seen from the front
function lid(u, { x, w, y, h, col = '#17171a', top = '#3a3b40', ry = 26, ribs = 46 }) {
  const cx = x + w / 2, R = w / 2;
  const r = [];
  for (let i = 0; i <= ribs; i++) { const t = -Math.PI / 2 + (i * Math.PI) / ribs; const rx = cx + R * Math.sin(t); const dy = ry * Math.cos(t); r.push(`<path d="M${f1(rx)},${f1(y + dy + 14)} V${f1(y + h + dy - 12)}" stroke="#000" stroke-opacity=".5" stroke-width="${f1(3.4 * Math.cos(t) + 0.6)}"/><path d="M${f1(rx + 3)},${f1(y + dy + 14)} V${f1(y + h + dy - 12)}" stroke="#fff" stroke-opacity=".1" stroke-width="${f1(2 * Math.cos(t) + 0.3)}"/>`); }
  const body = `M${x},${y} V${y + h} a${R},${ry} 0 0 0 ${w},0 V${y} z`;
  return `<path d="${body}" fill="${col}"/>${r.join('')}<path d="${body}" fill="url(#${u}-cyl)"/><ellipse cx="${cx}" cy="${y}" rx="${R}" ry="${ry}" fill="${top}"/><ellipse cx="${cx}" cy="${y}" rx="${R - 5}" ry="${ry - 4}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2"/><ellipse cx="${f1(cx - R * 0.35)}" cy="${y - 3}" rx="${f1(R * 0.42)}" ry="${f1(ry * 0.42)}" fill="#fff" fill-opacity=".2"/>`;
}

// a pre-roll standing on its filter tip: (x, y) = the middle of the tip's foot, L = length, r = foot radius
function joint(u, x, y, len, r, rot = 0, tip = '#d8c7a4') {
  const top = r * 1.55;
  return `<g transform="rotate(${rot} ${x} ${y})"><path d="M${x - r},${y} L${f1(x - top)},${f1(y - len * 0.9)} Q${f1(x - top * 0.6)},${f1(y - len * 0.965)} ${f1(x - top * 0.16)},${f1(y - len)} L${f1(x + top * 0.2)},${f1(y - len * 0.995)} Q${f1(x + top * 0.7)},${f1(y - len * 0.96)} ${f1(x + top)},${f1(y - len * 0.9)} L${x + r},${y} z" fill="url(#${u}-paper)"/>
<path d="M${f1(x - r * 0.2)},${y} L${f1(x + top * 0.28)},${f1(y - len * 0.9)}" stroke="#8c877b" stroke-opacity=".5" stroke-width="2"/>
<path d="M${f1(x - top * 0.8)},${f1(y - len * 0.895)} q${f1(top * 0.8)},${f1(len * 0.014)} ${f1(top * 1.6)},0" stroke="#6d685c" stroke-opacity=".65" stroke-width="3" fill="none"/>
<path d="M${f1(x - top * 0.5)},${f1(y - len * 0.935)} l${f1(top * 0.5)},${f1(len * 0.03)} M${f1(x + top * 0.1)},${f1(y - len * 0.97)} l${f1(top * 0.2)},${f1(len * 0.05)}" stroke="#7d776a" stroke-opacity=".6" stroke-width="2.4"/>
<path d="M${x - r},${y} L${f1(x - r - (top - r) * 0.13)},${f1(y - len * 0.13)} h${f1(2 * (r + (top - r) * 0.13))} L${x + r},${y} z" fill="${tip}"/><path d="M${x - r},${y} L${f1(x - r - (top - r) * 0.13)},${f1(y - len * 0.13)} h${f1(2 * (r + (top - r) * 0.13))} L${x + r},${y} z" fill="url(#${u}-cyl)" opacity=".55"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f1(r * 0.2)}" fill="#b9a780"/></g>`;
}

const defs = (u, L) => `${cyl(u + '-cyl')}${cyl(u + '-soft', 0.28, 0.42)}${ground(u + '-g', L)}
<linearGradient id="${u}-paper" x1="0" x2="1"><stop offset="0" stop-color="#9b968b"/><stop offset=".2" stop-color="#fffdf6"/><stop offset=".5" stop-color="#ece7da"/><stop offset=".85" stop-color="#a9a396"/><stop offset="1" stop-color="#cfcabd"/></linearGradient>
<linearGradient id="${u}-oil" x1="0" x2="1"><stop offset="0" stop-color="#7a3403"/><stop offset=".24" stop-color="#ffc35a"/><stop offset=".5" stop-color="#e38a17"/><stop offset=".82" stop-color="#8f4504"/><stop offset="1" stop-color="#f0a53a"/></linearGradient>
<linearGradient id="${u}-steel" x1="0" x2="1"><stop offset="0" stop-color="#4c4e54"/><stop offset=".2" stop-color="#ffffff"/><stop offset=".42" stop-color="#8d9097"/><stop offset=".66" stop-color="#d9dbe0"/><stop offset=".88" stop-color="#45474d"/><stop offset="1" stop-color="#a5a7ac"/></linearGradient>
<linearGradient id="${u}-amber" x1="0" x2="1"><stop offset="0" stop-color="#2c0f02"/><stop offset=".12" stop-color="#7c3a0a"/><stop offset=".24" stop-color="#c9782a"/><stop offset=".5" stop-color="#6a2d06"/><stop offset=".85" stop-color="#2b1002"/><stop offset="1" stop-color="#a65e1e"/></linearGradient>
${Object.entries(BUD_MATRIX).map(([k, v]) => `<filter id="${u}-${k}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${v}"/></filter>`).join('')}
<linearGradient id="${u}-sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffdf86"/><stop offset=".45" stop-color="#f0a326"/><stop offset="1" stop-color="#b25b08"/></linearGradient>
<filter id="${u}-b6" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="${u}-b14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>`;

// ---------- the packs (1000 x 1000 each) ----------
const KIND = {
  jar(u, p, L, t) {
    const body = 'M196,322 C164,326 150,346 150,380 V806 C150,852 176,872 232,878 C332,890 432,890 532,878 C588,872 614,852 614,806 V380 C614,346 600,326 568,322 C470,338 294,338 196,322 Z';
    const label = 'M151,432 Q382,476 613,432 V742 Q382,790 151,742 Z';
    return `<clipPath id="${u}-cb"><path d="${body}"/></clipPath><clipPath id="${u}-cl"><path d="${label}"/></clipPath>
<path d="${body}" fill="#0f1110" fill-opacity=".82"/>
<g clip-path="url(#${u}-cb)"><g opacity=".95">${budImg(u, 140, 300, 270, p.look, -18)}${budImg(u, 360, 296, 270, p.look, 24)}${budImg(u, 130, 700, 260, p.look, 12)}${budImg(u, 370, 696, 260, p.look, -14)}</g></g>
<path d="${body}" fill="#fff" fill-opacity=".05"/>
<path d="${label}" fill="url(#${u}-g)"/><g clip-path="url(#${u}-cl)">${motif(L, 151, 432, 462, 340)}<path d="${label}" fill="url(#${u}-soft)"/></g>
${small(t.brand, { x: 382, y: 506, ink: L.ink, w: 300 })}
${nameLines(t.lines, { x: 382, y: t.lines.length > 1 ? 590 : 650, w: 396, size: t.lines.length > 1 ? 108 : 150, ink: L.ink })}
${small(t.foot, { x: 382, y: 739, size: 21, ink: L.ink, w: 330 })}
<path d="${body}" fill="url(#${u}-cyl)" opacity=".5"/><path d="${body}" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="3"/>
<path d="M190,352 C176,360 172,376 172,396 V420" stroke="#fff" stroke-opacity=".85" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M174,764 V806 C174,830 186,842 206,850" stroke="#fff" stroke-opacity=".6" stroke-width="7" stroke-linecap="round" fill="none"/>
<path d="M214,296 h336 v26 q-168,18 -336,0 z" fill="#c9ccd1" fill-opacity=".35"/>
${lid(u, { x: 168, w: 428, y: 182, h: 112 })}
${shadowUnder(u + '-b14', 720, 896, 190, 20)}${budImg(u, 540, 566, 400, p.look, 4)}`;
  },
  pouch(u, p, L, t) {
    const body = 'M172,96 H652 C654,300 666,640 686,862 C688,892 664,900 630,904 C490,922 334,922 194,904 C160,900 136,892 138,862 C158,640 170,300 172,96 Z';
    return `<clipPath id="${u}-cb"><path d="${body}"/></clipPath><path d="${body}" fill="url(#${u}-g)"/>
<g clip-path="url(#${u}-cb)">${motif(L, 130, 120, 566, 800)}
<path d="M172,96 H652 V164 H172 Z" fill="#000" fill-opacity=".16"/>${Array.from({ length: 9 }, (_, i) => `<path d="M160,${104 + i * 7} H664" stroke="#fff" stroke-opacity=".16" stroke-width="2"/>`).join('')}
<path d="M172,206 H654" stroke="#000" stroke-opacity=".28" stroke-width="5"/><path d="M172,212 H654" stroke="#fff" stroke-opacity=".3" stroke-width="3"/>
<path d="M186,230 C176,420 168,640 158,850 L236,868 C232,660 232,430 232,230 Z" fill="#fff" fill-opacity=".34" filter="url(#${u}-b14)"/>
<path d="M300,236 C286,330 296,430 280,520 L316,520 C326,420 330,330 336,236 Z" fill="#fff" fill-opacity=".14" filter="url(#${u}-b14)"/>
<path d="M610,220 C624,420 640,640 660,880 L700,900 V200 Z" fill="#000" fill-opacity=".5" filter="url(#${u}-b14)"/>
<path d="M136,862 Q412,772 690,862 V930 H136 Z" fill="#000" fill-opacity=".26"/><path d="M140,858 Q412,768 684,858" stroke="#fff" stroke-opacity=".3" stroke-width="3" fill="none"/>
<path d="M590,560 C540,620 560,700 520,800" stroke="#000" stroke-opacity=".22" stroke-width="16" fill="none" filter="url(#${u}-b14)"/></g>
<rect x="374" y="116" width="76" height="26" rx="13" fill="#050505"/><rect x="374" y="116" width="76" height="26" rx="13" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
<path d="M170,176 l16,10 -16,10 z M654,176 l-16,10 16,10 z" fill="#050505"/>
${small(t.brand, { x: 412, y: 306, size: 25, ink: L.ink, w: 380 })}
${nameLines(t.lines, { x: 412, y: t.lines.length > 2 ? 404 : 426, w: 430, size: t.lines.length > 2 ? 136 : 168, ink: L.ink })}
${small(t.foot, { x: 412, y: t.lines.length > 2 ? 700 : t.lines.length > 1 ? 630 : 494, size: 24, ink: L.ink, w: 380 })}
<path d="${body}" fill="none" stroke="#fff" stroke-opacity=".26" stroke-width="2.5"/>
${p.ground ? '' : shadowUnder(u + '-b14', 770, 910, 170, 18) + budImg(u, 590, 628, 350, p.look, 4)}${p.ground ? `${shadowUnder(u + '-b14', 770, 908, 180, 18)}<g style="filter:${tint(p.look, u)}">${Array.from({ length: 190 }, (_, i) => { const a = (i * 137.5 * Math.PI) / 180; const d = Math.sqrt(i / 190); const gx = 770 + Math.cos(a) * d * 172; const gy = 900 - (1 - d) * 92 - Math.abs(Math.sin(a * 3)) * 12; const r = 9 + ((i * 7) % 9); const col = ['#6f7d33', '#8c9a45', '#4e5a24', '#a8b25d', '#8a5a26', '#5d6a2b'][i % 6]; return `<path d="M${f1(gx - r)},${f1(gy)} q${f1(r * 0.6)},${f1(-r * 1.2)} ${f1(r * 1.5)},${f1(-r * 0.4)} q${f1(r * 0.7)},${f1(r * 0.9)} ${f1(-r * 0.4)},${f1(r * 0.9)} z" fill="${col}"/>`; }).join('')}</g>` : ''}`;
  },
  tube(u, p, L, t) {
    const body = 'M362,236 H528 V838 C528,894 496,916 445,916 C394,916 362,894 362,838 Z';
    const label = 'M362,372 Q445,388 528,372 V742 Q445,760 362,742 Z';
    return `${shadowUnder(u + '-b14', 520, 912, 260, 20)}<g transform="rotate(-11 445 600)">
<path d="${body}" fill="#15171a" fill-opacity=".6"/>${joint(u, 445, 884, 590, 27)}
<clipPath id="${u}-cl"><path d="${label}"/></clipPath><path d="${label}" fill="url(#${u}-g)"/><g clip-path="url(#${u}-cl)">${motif(L, 340, 372, 210, 380)}<path d="${label}" fill="url(#${u}-soft)"/></g>
<g transform="rotate(-90 445 557)">${nameLines([t.lines.join(' ')], { x: 445, y: 584, w: 320, size: 104, ink: L.ink })}</g>
<path d="${body}" fill="url(#${u}-cyl)" opacity=".62"/><path d="${body}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="3"/><path d="M384,262 V360" stroke="#fff" stroke-opacity=".85" stroke-width="8" stroke-linecap="round"/><path d="M384,768 V846" stroke="#fff" stroke-opacity=".7" stroke-width="7" stroke-linecap="round"/>
${lid(u, { x: 350, w: 190, y: 132, h: 96, ry: 15, ribs: 26 })}</g>
${joint(u, 606, 896, 700, 31, 17)}`;
  },
  tin(u, p, L, t) {
    const n = p.count || 5;
    const js = Array.from({ length: n }, (_, i) => { const k = i - (n - 1) / 2; return joint(u, 500 + k * (n > 5 ? 62 : 82), 700, n > 5 ? 430 : 520, n > 5 ? 22 : 27, k * (n > 5 ? 3.2 : 4.4)); }).join('');
    return `${shadowUnder(u + '-b14', 500, 900, 350, 20)}${js}
<rect x="150" y="520" width="700" height="376" rx="44" fill="url(#${u}-g)"/><clipPath id="${u}-cl"><rect x="150" y="520" width="700" height="376" rx="44"/></clipPath>
<g clip-path="url(#${u}-cl)">${motif(L, 150, 480, 700, 420)}<path d="M150,520 H850 V560 H150 Z" fill="#000" fill-opacity=".25"/><path d="M150,563 H850" stroke="#fff" stroke-opacity=".4" stroke-width="4"/>
<path d="M190,520 L330,520 L230,900 L90,900 Z" fill="#fff" fill-opacity=".2" filter="url(#${u}-b14)"/><path d="M760,520 H860 V900 H700 Z" fill="#000" fill-opacity=".36" filter="url(#${u}-b14)"/></g>
<rect x="150" y="520" width="700" height="376" rx="44" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="3"/>
${small(t.brand, { x: 500, y: 626, size: 24, ink: L.ink, w: 420 })}${nameLines([t.lines.join(' ')], { x: 500, y: 774, w: 600, size: 190, ink: L.ink })}${small(t.foot, { x: 500, y: 846, size: 24, ink: L.ink, w: 480 })}`;
  },
  box(u, L, t, { x, w, d = 74 }) {
    const y0 = 150, y1 = 892;
    return `${shadowUnder(u + '-b14', x + w / 2 + 40, y1 + 6, w * 0.72, 18)}<path d="M${x + w},${y0} l${d},34 V${y1 - 26} l${-d},26 z" fill="${L.b}"/><path d="M${x + w},${y0} l${d},34 V${y1 - 26} l${-d},26 z" fill="#000" fill-opacity=".46"/>
<rect x="${x}" y="${y0}" width="${w}" height="${y1 - y0}" fill="url(#${u}-g)"/><clipPath id="${u}-cl"><rect x="${x}" y="${y0}" width="${w}" height="${y1 - y0}"/></clipPath><g clip-path="url(#${u}-cl)">${motif(L, x, y0 + 40, w, y1 - y0 - 40)}<path d="M${x - 40},${y0} h${w * 0.5} L${x + w * 0.1},${y1} h${-w * 0.4} z" fill="#fff" fill-opacity=".16" filter="url(#${u}-b14)"/></g>
<path d="M${x},${y0} H${x + w} V${y1}" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="2.5"/><path d="M${x + 1},${y0} V${y1}" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>
${small(t.brand, { x: x + 28, y: y0 + 62, size: 20, ink: L.ink, anchor: 'start', w: w - 56 })}${nameLines(t.lines, { x: x + 26, y: y0 + 168, w: w - 50, size: 128, ink: L.ink, anchor: 'start' })}<rect x="${x}" y="${y1 - 76}" width="${w}" height="76" fill="${L.b}"/><rect x="${x}" y="${y1 - 76}" width="${w}" height="76" fill="#000" fill-opacity=".22"/>${small(t.foot, { x: x + 28, y: y1 - 30, size: 21, ink: L.ink, anchor: 'start', w: w - 56 })}`;
  },
  cartridge(u, p, L, t) {
    const cx = 742;
    return `${KIND.box(u, L, t, { x: 150, w: 360 })}${shadowUnder(u + '-b14', cx, 898, 96, 16)}
<path d="M${cx - 34},330 C${cx - 36},300 ${cx - 20},286 ${cx},286 C${cx + 20},286 ${cx + 36},300 ${cx + 34},330 L${cx + 50},470 H${cx - 50} Z" fill="#141417"/><path d="M${cx - 34},330 C${cx - 36},300 ${cx - 20},286 ${cx},286 C${cx + 20},286 ${cx + 36},300 ${cx + 34},330 L${cx + 50},470 H${cx - 50} Z" fill="url(#${u}-cyl)" opacity=".8"/>
<rect x="${cx - 56}" y="466" width="112" height="18" rx="5" fill="url(#${u}-steel)"/>
<rect x="${cx - 54}" y="484" width="108" height="252" rx="8" fill="#1a1206" fill-opacity=".7"/><rect x="${cx - 46}" y="524" width="92" height="206" rx="6" fill="url(#${u}-oil)"/><ellipse cx="${cx}" cy="524" rx="46" ry="8" fill="#ffd98c"/><rect x="${cx - 11}" y="484" width="22" height="246" fill="url(#${u}-steel)" opacity=".85"/><circle cx="${cx + 26}" cy="560" r="7" fill="#ffe9b8" fill-opacity=".8"/>
<rect x="${cx - 54}" y="484" width="108" height="252" rx="8" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><path d="M${cx - 40},498 V720" stroke="#fff" stroke-opacity=".8" stroke-width="7" stroke-linecap="round"/>
<rect x="${cx - 56}" y="734" width="112" height="66" rx="6" fill="url(#${u}-steel)"/>${Array.from({ length: 7 }, (_, i) => `<rect x="${cx - 34}" y="${802 + i * 10}" width="68" height="7" rx="3" fill="url(#${u}-steel)"/>`).join('')}<rect x="${cx - 30}" y="872" width="60" height="18" rx="4" fill="url(#${u}-steel)"/>`;
  },
  disposable(u, p, L, t) {
    const x = 662, w = 168, y = 250, h = 642;
    return `${KIND.box(u, L, t, { x: 140, w: 360 })}${shadowUnder(u + '-b14', x + w / 2, 898, 120, 16)}
<path d="M${x + 34},${y} C${x + 36},${y - 66} ${x + 56},${y - 84} ${x + w / 2},${y - 84} C${x + w - 56},${y - 84} ${x + w - 36},${y - 66} ${x + w - 34},${y} Z" fill="#141417"/><path d="M${x + 34},${y} C${x + 36},${y - 66} ${x + 56},${y - 84} ${x + w / 2},${y - 84} C${x + w - 56},${y - 84} ${x + w - 36},${y - 66} ${x + w - 34},${y} Z" fill="url(#${u}-cyl)" opacity=".7"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="46" fill="url(#${u}-g)"/><clipPath id="${u}-cd"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="46"/></clipPath><g clip-path="url(#${u}-cd)">${motif(L, x, y + 200, w, h - 200)}</g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="46" fill="url(#${u}-cyl)" opacity=".8"/>
<rect x="${x + 52}" y="${y + 70}" width="${w - 104}" height="180" rx="20" fill="#120903"/><rect x="${x + 58}" y="${y + 104}" width="${w - 116}" height="140" rx="14" fill="url(#${u}-oil)"/><rect x="${x + 52}" y="${y + 70}" width="${w - 104}" height="180" rx="20" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3"/>
<circle cx="${x + w / 2}" cy="${y + h - 70}" r="9" fill="#eafff4"/><circle cx="${x + w / 2}" cy="${y + h - 70}" r="18" fill="#eafff4" fill-opacity=".25"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="46" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2.5"/>`;
  },
  extract(u, p, L, t) {
    const base = 'M170,640 H650 V806 C650,858 610,878 410,878 C210,878 170,858 170,806 Z';
    return `${shadowUnder(u + '-b14', 470, 892, 340, 20)}<clipPath id="${u}-cb"><path d="${base}"/></clipPath>
<path d="${base}" fill="#1c1e20" fill-opacity=".75"/><g clip-path="url(#${u}-cb)"><rect x="214" y="650" width="392" height="150" rx="26" fill="#2b1804" fill-opacity=".5"/>${pieceOf(u, 196, 636, 260, p.tone, 8)}${pieceOf(u, 370, 640, 250, p.tone, 190)}</g>
<path d="${base}" fill="#fff" fill-opacity=".08"/><path d="${base}" fill="url(#${u}-cyl)" opacity=".6"/><path d="${base}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3.5"/><path d="M194,668 V800 C194,826 206,840 232,848" stroke="#fff" stroke-opacity=".85" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M214,820 Q410,858 606,820" stroke="#fff" stroke-opacity=".4" stroke-width="6" fill="none"/>
<path d="M150,330 V640 a260,34 0 0 0 520,0 V330 z" fill="url(#${u}-g)"/><clipPath id="${u}-cl"><path d="M150,330 V640 a260,34 0 0 0 520,0 V330 z"/></clipPath><g clip-path="url(#${u}-cl)">${motif(L, 150, 330, 520, 350)}</g><path d="M150,330 V640 a260,34 0 0 0 520,0 V330 z" fill="url(#${u}-cyl)" opacity=".72"/>
<ellipse cx="410" cy="330" rx="260" ry="34" fill="${L.a}"/><ellipse cx="410" cy="330" rx="260" ry="34" fill="#fff" fill-opacity=".22"/><ellipse cx="410" cy="330" rx="252" ry="29" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.5"/>
${small(t.brand, { x: 410, y: 428, size: 22, ink: L.ink, w: 340 })}${nameLines(t.lines, { x: 410, y: t.lines.length > 1 ? 506 : 552, w: 420, size: t.lines.length > 1 ? 104 : 150, ink: L.ink })}${small(t.foot, { x: 410, y: 644, size: 21, ink: L.ink, w: 360 })}
${pieceOf(u, 600, 640, 300, p.tone, -6)}`;
  },
  dropper(u, p, L, t) {
    const body = 'M300,470 C300,432 330,420 366,404 V360 H494 V404 C530,420 560,432 560,470 V850 C560,884 540,896 506,896 H354 C320,896 300,884 300,850 Z';
    return `<image href="${LEAF}" x="420" y="150" width="560" height="${f1(560 * 908 / 703)}" transform="rotate(20 700 500)" opacity=".95"/>${shadowUnder(u + '-b14', 430, 900, 190, 18)}
<path d="${body}" fill="url(#${u}-amber)"/><path d="M322,520 V840" stroke="#ffd7a0" stroke-opacity=".7" stroke-width="9" stroke-linecap="round"/>
<path d="M300,540 H560 V810 H300 Z" fill="url(#${u}-g)"/><clipPath id="${u}-cl"><path d="M300,540 H560 V810 H300 Z"/></clipPath><g clip-path="url(#${u}-cl)">${motif(L, 300, 540, 260, 270)}</g><path d="M300,540 H560 V810 H300 Z" fill="url(#${u}-soft)"/>
${small(t.brand, { x: 430, y: 580, size: 16, ink: L.ink, track: 2, w: 220 })}${nameLines([t.lines[0]], { x: 430, y: 706, w: 210, size: 170, ink: L.ink })}${small(t.foot, { x: 430, y: 784, size: 19, ink: '#ffffff', w: 200 })}
<path d="${body}" fill="none" stroke="#fff" stroke-opacity=".26" stroke-width="2.5"/>
${lid(u, { x: 352, w: 156, y: 282, h: 84, ry: 12, ribs: 24 })}<path d="M384,284 C382,200 376,150 400,120 C414,104 446,104 460,120 C484,150 478,200 476,284 Z" fill="#101013"/><path d="M384,284 C382,200 376,150 400,120 C414,104 446,104 460,120 C484,150 478,200 476,284 Z" fill="url(#${u}-cyl)" opacity=".85"/>`;
  },
  softgels(u, p, L, t) {
    const body = 'M214,360 C214,326 240,312 280,306 H520 C560,312 586,326 586,360 V838 C586,880 560,896 520,896 H280 C240,896 214,880 214,838 Z';
    const gel = (x, y, rot, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><rect x="-62" y="-32" width="124" height="64" rx="32" fill="url(#${u}-gel)"/><path d="M-40,-14 Q0,-26 40,-14" stroke="#fff6d8" stroke-opacity=".95" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M-62,4 H62" stroke="#8a4a05" stroke-opacity=".25" stroke-width="2"/></g>`;
    return `<linearGradient id="${u}-gel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd277"/><stop offset=".55" stop-color="#e9931c"/><stop offset="1" stop-color="#9a5206"/></linearGradient>
${shadowUnder(u + '-b14', 480, 900, 330, 18)}<path d="${body}" fill="#1b1b1f"/><path d="${body}" fill="url(#${u}-cyl)" opacity=".9"/>
<path d="M214,430 H586 V800 H214 Z" fill="url(#${u}-g)"/><clipPath id="${u}-cl"><path d="M214,430 H586 V800 H214 Z"/></clipPath><g clip-path="url(#${u}-cl)">${motif(L, 214, 430, 372, 370)}</g><path d="M214,430 H586 V800 H214 Z" fill="url(#${u}-soft)"/>
${small(t.brand, { x: 400, y: 486, size: 20, ink: L.ink, w: 310 })}${nameLines([t.lines[0]], { x: 400, y: 598, w: 310, size: 150, ink: L.ink })}${nameLines([t.lines[1]], { x: 400, y: 676, w: 270, size: 84, ink: L.ink })}${small(t.foot, { x: 400, y: 768, size: 23, ink: '#ffffff', w: 300 })}
${lid(u, { x: 236, w: 328, y: 190, h: 118, ry: 20, ribs: 40, col: '#e9e6df', top: '#ffffff' })}
${gel(690, 856, -8)}${gel(806, 862, 14)}${gel(742, 800, 24, 0.96)}${gel(644, 806, -30, 0.9)}`;
  },
  balm(u, p, L, t) {
    return `${shadowUnder(u + '-b14', 490, 800, 390, 30)}<image href="${LEAF}" x="430" y="60" width="500" height="${f1(500 * 908 / 703)}" transform="rotate(38 680 380)" opacity=".95"/>
<path d="M110,520 V690 a370,150 0 0 0 740,0 V520 z" fill="url(#${u}-steel)"/><path d="M110,600 a370,150 0 0 0 740,0" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="5"/><path d="M110,607 a370,150 0 0 0 740,0" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
<ellipse cx="480" cy="520" rx="370" ry="150" fill="url(#${u}-steel)"/><ellipse cx="480" cy="518" rx="344" ry="136" fill="url(#${u}-g)"/><clipPath id="${u}-cl"><ellipse cx="480" cy="518" rx="344" ry="136"/></clipPath><g clip-path="url(#${u}-cl)"><path d="M120,566 H840 V680 H120 Z" fill="${L.c}"/><path d="M60,360 H330 L210,680 H-40 Z" fill="#fff" fill-opacity=".3" filter="url(#${u}-b14)"/></g><ellipse cx="480" cy="518" rx="344" ry="136" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="3"/>
<g transform="translate(480 520) scale(1 .56)">${small(t.brand, { x: 0, y: -148, size: 25, ink: L.ink, w: 330 })}${nameLines([t.lines.join(' ')], { x: 0, y: 34, w: 500, size: 210, ink: L.ink })}${small(t.foot, { x: 0, y: 158, size: 27, ink: '#ffffff', w: 360 })}</g>`;
  },
};

// the words on a pack: brand, name in one or two or three lines, "type / unit"
function words(p) {
  const brand = menu.brands.find((b) => b.slug === p.brand).name;
  let lines = p.pack.title;
  if (!lines) {
    const base = p.pack.look.split('-').map((w) => (w === 'og' ? 'OG' : w)).join(' ');
    lines = base.split(' ');
    if (p.pack.ground) lines = ['Ground', ...lines];
  }
  const unit = p.unit.replace(/^1\/2 gram$/, '0.5 g').replace(/^1 gram$/, '1 g').replace(/^1\/8 oz$/, '3.5 g').replace(/^1\/4 oz$/, '7 g').replace(/^1\/2 oz$/, '14 g');
  const sub = { extract: menu.subcategories.concentrates.find(([s]) => s === p.sub[0])?.[1] }[p.pack.kind];
  const foot = [sub || (p.type ? TYPE[p.type] : ''), unit].filter(Boolean).join(' / ');
  return { brand, lines, foot };
}

const list = menu.products.filter((p) => p.pack && p.id.includes(only));
const svgs = list.map((p, i) => {
  const L = LOOK[p.pack.look];
  if (!L || !KIND[p.pack.kind]) throw new Error('no look or kind for ' + p.id);
  const u = 'p' + i;
  return `<svg id="${p.id}" width="1000" height="1000" viewBox="0 0 1000 1000" xmlns="http://www.w3.org/2000/svg"><defs>${defs(u, L)}</defs>${KIND[p.pack.kind](u, p.pack, L, words(p))}</svg>`;
});
const font = (f) => b64(path.join(ROOT, 'assets/fonts', f), 'font/woff2');
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:NATS;src:url(${font('nats-400.woff2')})}@font-face{font-family:Poppins;font-weight:600;src:url(${font('poppins-600.woff2')})}
html,body{margin:0;background:transparent}svg{display:block}</style>${svgs.join('\n')}
<script>document.fonts.load('40px NATS').then(()=>document.fonts.load('600 20px Poppins')).then(()=>document.fonts.ready).then(()=>{for(const t of document.querySelectorAll('[data-fit]')){const max=+t.dataset.fit,w=t.getComputedTextLength();if(w>max){const k=max/w;t.setAttribute('font-size',(parseFloat(t.getAttribute('font-size'))*k).toFixed(1));if(t.getAttribute('letter-spacing'))t.setAttribute('letter-spacing',(parseFloat(t.getAttribute('letter-spacing'))*k).toFixed(2));}}document.documentElement.dataset.ready='1'})</script>`;
fs.mkdirSync(path.join(DIR, 'png'), { recursive: true });
fs.writeFileSync(path.join(DIR, 'packs.html'), html);
if (args.includes('--html')) process.exit(0);

const b = await launch({});
try {
  const pg = await b.newPage({ width: 1000, height: 1000 });
  await pg.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 1000, deviceScaleFactor: 2, mobile: false });
  await pg.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await pg.goto('file://' + path.join(DIR, 'packs.html'), { waitFor: 'document.documentElement.dataset.ready === "1"', settle: 600 });
  for (let i = 0; i < list.length; i++) {
    const r = await pg.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: i * 1000, width: 1000, height: 1000, scale: 1 } });
    fs.writeFileSync(path.join(DIR, 'png', list[i].id + '.png'), Buffer.from(r.data, 'base64'));
    await sleep(20);
  }
  console.log('captured', list.length, 'packs');
} finally { await b.close(); }
