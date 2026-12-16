// features.mjs - the slots for V4's switchable additions (src/content/features.json). The page templates call a slot where
// an addition goes; a slot whose feature is off returns '' (or an empty list), so the page is exactly the page without
// it. The parts themselves live in feat-*.mjs, their styles in feat-*.css, their behaviour in the scripts listed below.
// Those modules import from shell.mjs, which imports this file: that circle is fine as long as nothing runs at load time.
import * as deals from './feat-deals.mjs';
import * as chrome from './feat-chrome.mjs';
import * as access from './feat-access.mjs';
import * as signup from './feat-signup.mjs';
import * as rewards from './feat-rewards.mjs';
import * as events from './feat-events.mjs';
import { linkAttrs, esc } from './util.mjs';

export const on = (ctx, name) => !!(ctx.features && ctx.features[name] && ctx.features[name].on);
// the week's deals one day at a time: on the page when it is the picked view, or while a preview shows both
export const carousel = (features) => !!(features && features.deals && features.deals.on && (features.deals.switcher || features.deals.view !== 'week'));
const anyOn = (features, names) => (typeof names === 'function' ? names(features) : names.some((n) => features && features[n] && features[n].on));
const slot = (name, fn) => (ctx, ...rest) => (on(ctx, name) ? fn(ctx, ...rest) : '');
// markup on a line of its own, after what stands before it; nothing at all when the slot is empty
export const line = (s) => (s ? '\n' + s : '');

// what ships only with which feature (shell.mjs links them, build.mjs copies them). Order matters in both lists
const SHEETS = [
  ['feat-deals', ['deals', 'dealStrip']],
  ['feat-deals-days', carousel],
  ['feat-chrome', ['announcement', 'careers']],
  ['feat-signup', ['rewardsPopup', 'leadMagnets']],
  ['feat-rewards', ['rewards']],
  ['feat-account', ['account']],
  ['feat-events', ['events', 'doctor']],
  ['feat-access', ['access']], // last: its settings outrank every other sheet
];
const SCRIPTS = [
  ['dates.js', ['deals', 'dealStrip', 'events']],
  ['deals.js', ['deals', 'dealStrip']],
  ['deals-days.js', carousel],
  ['chrome.js', ['announcement', 'ageWeek']],
  ['access.js', ['access']],
  ['signup.js', ['rewardsPopup', 'leadMagnets']],
  ['calendar.js', ['events']],
];
export const FEATURE_SHEETS = SHEETS.map(([f]) => f);
export const FEATURE_SCRIPTS = SCRIPTS.map(([f]) => f);
export const sheetsFor = (features) => SHEETS.filter(([, names]) => anyOn(features, names)).map(([f]) => f);
export const scriptsFor = (features) => SCRIPTS.filter(([, names]) => anyOn(features, names)).map(([f]) => f);

// changes that are only a link: every "My account" link of ia.json leads to the account page when there is one
export function applyToLinks(features, ia) {
  if (!anyOn(features, ['account'])) return;
  const to = features.account.href;
  ia.utility.account.href = to;
  for (const c of ia.footer.columns) for (const l of c.links || []) if (l[1] === 'My account') l[0] = to;
}

// ---------- every page (shell.mjs) ----------
// runs in <head> before the first paint: what a visitor closed or chose must not flash
export function prePaint(ctx, path) {
  const parts = [access.prePaint(ctx, path), chrome.prePaint(ctx, path), deals.prePaint(ctx, path)].filter(Boolean);
  return parts.length ? `\n<script>${parts.join('\n')}</script>` : '';
}
export const announcement = slot('announcement', chrome.announcement);                          // above the top bar
export const dealStrip = (ctx, path) => (on(ctx, 'dealStrip') && path !== '/' ? deals.strip(ctx, path) : ''); // under the header
export function dialogs(ctx, path) {                                                              // after the side panels
  return [
    on(ctx, 'leadMagnets') ? signup.reminder(ctx, path) : '',
    on(ctx, 'rewardsPopup') ? signup.popup(ctx, path) : '',
    on(ctx, 'access') ? access.accessPanel(ctx, path) : '',
  ].filter(Boolean).map((s) => '\n' + s).join('');
}
export const scriptTags = (ctx) => (ctx.featureJs || []).map((f) => `\n<script src="/assets/js/${f}" defer></script>`).join('');
export function footerLink(ctx, u, l) {
  return on(ctx, 'careers') && u === '/careers/' ? chrome.careersLink(ctx, u, l) : `<li><a${linkAttrs(u)}>${esc(l)}</a></li>`;
}

// ---------- single pages ----------
export const homeDeals = slot('deals', deals.homeDeals);          // "/": the first band, above the hero
export const dealsWeek = slot('deals', deals.weekBand);           // /deals/: after the deal cards
export const bannerSlides = (ctx) => (on(ctx, 'deals') ? deals.bannerSlides(ctx) : []); // /shop/: the banner's first slides
export const menuLead = slot('leadMagnets', signup.menuLead);     // /shop/: between two product rows
export const rewardsBands = slot('rewards', rewards.bands);       // /rewards/: after the hero (two bands)
export const eventsCalendar = slot('events', events.calendarBand); // /events/: instead of the empty state
export const doctorSpot = slot('doctor', events.doctorSpot);      // /getting-a-medical-card/: after the facts
