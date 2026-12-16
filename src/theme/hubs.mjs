// hubs.mjs - HUBS lane: /404.html, plus the hero and breadcrumb helpers that /site-map/ (sitemap.mjs, rendered last)
// shares. The first build also rendered the area hubs under /dispensaries/, twelve area pages and an area guide; they
// were taken out on 2026-12-07 (owner: High Grade is a storefront), and no page in this lane may come back with them.
// Content rule (BUILD-CONTRACT D2): every visible fact comes from site.json / ia.json as written; the only new words
// are neutral labels and one-line intros. Nothing with status "unconfirmed" is read here.
import { esc, escA, linkAttrs, gimg, absUrl } from './util.mjs';
import { page, crumbsHtml, LOGO_SRCSET } from './shell.mjs';

// Hero art rotation (generated ids, all shot on black; decorative, never captioned as a place - D5).
export const ART = ['g-palms-night', 'g-smoke-beam', 'g-gold-dust'];

const P = { home: '/', shop: '/shop/' };
export const CRUMB = { home: [P.home, 'Home'] };

const btn = (u, label, cls = 'btn btn--sun') => `<a class="${cls}"${linkAttrs(u)}>${esc(label)}</a>`;

export function ldCrumbs(ctx, crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([p, n], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: absUrl(ctx, p) })),
  };
}

// Hero: text straight on the dark ground (D10: no glass box), generated art screen-blended on the right behind a local
// scrim, the key light following the cursor ([data-spot]), the art drifting on scroll ([data-depth]), and at most one
// client cut-out crossing the seam into the next band (.band__clip recipe: the section stays overflow visible).
export function hero({ crumbs = [], kicker = '', title, line = '', lede = '', actions = '', art, cut = '', after = '', cls = '' }) {
  return `<section class="band band--void d-hero${cls ? ' ' + cls : ''}${cut ? ' d-hero--cut' : ''}" data-spot aria-labelledby="d-h1">
  <div class="band__clip" aria-hidden="true">
    <div class="d-hero__art" data-depth="0.12">${gimg(art, { alt: '', cls: 'd-hero__img screen', eager: true, sizes: '(max-width: 767px) 100vw, 72vw' })}</div>
    <span class="d-hero__pool"></span>
    <span class="d-hero__scrim"></span>

  </div>
  <div class="wrap d-hero__inner">
    ${crumbs.length ? `<div class="d-hero__crumbs">${crumbsHtml(crumbs)}</div>` : ''}
    <div class="d-hero__text">
      ${kicker ? `<p class="kicker" data-reveal>${kicker}</p>` : ''}
      <h1 class="display d-hero__title" id="d-h1" data-reveal style="--i:1">${title}</h1>
      ${line ? `<p class="d-hero__line" data-reveal style="--i:2">${line}</p>` : ''}
      ${lede ? `<p class="lede d-hero__lede" data-reveal style="--i:2">${lede}</p>` : ''}
      ${actions ? `<div class="btn-row d-hero__actions" data-reveal style="--i:3">${actions}</div>` : ''}
    </div>
    ${after}
  </div>
  ${cut}
</section>`;
}

function render404(ctx) {
  const path = '/404.html';
  const title = 'Page Not Found | High Grade';
  const description = 'This page does not exist on the High Grade site. Go to the home page or the shop.';
  const main = `
<section class="band band--void d-404" data-spot aria-labelledby="d-h1">
  <div class="band__clip" aria-hidden="true"><span class="d-hero__pool d-404__pool"></span></div>
  <div class="wrap wrap--narrow d-404__inner">
    <img class="d-404__mark" src="/assets/brand/highgrade-logo-620.webp" srcset="${LOGO_SRCSET}" sizes="(max-width: 566px) 170px, (max-width: 1200px) 30vw, 360px" width="1240" height="584" alt="${escA(ctx.site.wordmark)}" decoding="async">
    <h1 class="display d-404__title" id="d-h1">Page <span class="accent">not found</span></h1>
    <p class="d-404__line">This page is not on the menu.</p>
    <div class="btn-row d-404__actions">${btn(P.home, 'Home')}${btn(P.shop, 'Shop', 'btn btn--ghost')}</div>
  </div>
</section>`;
  return {
    path,
    html: page({ ctx, path, title, description, og: { 'og:title': title, 'og:description': description, 'og:type': 'website', 'og:site_name': ctx.site.name }, bodyClass: 'd-page d-page--404', main }),
  };
}

export async function render(ctx) {
  return [render404(ctx)];
}
