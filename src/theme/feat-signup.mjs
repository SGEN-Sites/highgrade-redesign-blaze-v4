// feat-signup.mjs - where V4 asks for a phone number or an email: the rewards sign-up that opens once per visit, the
// reminder for one day's deal, and the first-customer offer between two rows of the shop menu. Nothing is sent.
// Both dialogs are side panels like the cart (menu.js: data-open, data-close, Esc, the scrim); signup.js opens the rewards
// one by itself, gives the reminder the day of its button and checks the field. Styles: feat-signup.css.
import { esc, escA, attrs, gimg, DEMO_NOTE } from './util.mjs';
import { icon, LOGO_SRCSET } from './shell.mjs';
import { on } from './features.mjs';

// the pages where the sign-up never opens by itself: those that ask already, and those someone came to read or apply on.
// They get an empty mark instead (data-rewards-popup), so a form that is sent there counts for it too (signup.js)
const QUIET = ['/rewards/', '/events/', '/careers/', '/privacy-policy/', '/terms-and-conditions/', '/disclaimer/'];
// the pages with a "Remind me of this deal" button, which stands in the week's deals
const WITH_DEALS = ['/', '/deals/'];

// ---------- one form for all three: "Phone number or email", the consent line that goes with it (it names the form's own
// button: `by`, and `get` is what people agree to), the button. demoForm() has a field for each of its names and no consent
// line; the hooks of site.js (data-demo-form, the note) are the same. The fields have no name attribute: with scripts off
// the button would otherwise put what was typed into the address ----------
function contactForm(ctx, { id, button, by, get = 'marketing messages', name = '', after = '' }) {
  return `<form class="demo-form su-form" id="${id}" data-demo-form data-contact-form novalidate>
${name ? `<label class="demo-form__field"><span class="demo-form__label">${esc(name)}</span><input class="demo-form__input" id="${id}-name" type="text" autocomplete="name"></label>\n` : ''}<div class="su-form__contact"><label class="demo-form__field" for="${id}-contact"><span class="demo-form__label">Phone number or email</span><input class="demo-form__input" id="${id}-contact" type="text" inputmode="email" autocomplete="email" autocapitalize="off" autocorrect="off" spellcheck="false" aria-required="true" aria-describedby="${id}-error" data-contact></label><p class="su-form__error" id="${id}-error" role="alert" data-contact-error hidden></p></div>
<p class="su-form__consent" id="${id}-consent" data-contact-consent>By ${by} you agree to get ${get} from ${esc(ctx.site.name)} at this number or address. Message and data rates may apply. Reply STOP to opt out.</p>
<div class="su-form__go"><button class="btn btn--sun" type="submit" aria-describedby="${id}-consent">${esc(button)}</button>${after}</div>
<p class="demo-form__note" data-demo-note hidden role="status">${esc(DEMO_NOTE)}</p>
</form>`;
}
const closeButton = (cls = '') => `<button class="m-x${cls}" type="button" data-close>${icon('close')}<span class="sr-only">Close</span></button>`;

// ---------- "Join High Grade Rewards": black with the raised logo as its middle line, the form on white beside it ----------
export function popup(ctx, path) {
  if (QUIET.includes(path) || path === (ctx.features.account && ctx.features.account.href)) return '<template data-rewards-popup></template>';
  const s = ctx.site;
  const rs = s.rewardsSignup;
  const after = Number(ctx.features.rewardsPopup.afterSeconds);
  if (!(after >= 0)) throw new Error('features.json: rewardsPopup.afterSeconds must be a number of seconds');
  const logo = `<img${attrs({ src: '/assets/brand/highgrade-logo-620.webp', srcset: LOGO_SRCSET, sizes: '(max-width: 760px) 186px, 344px', width: 1240, height: 584, loading: 'lazy', decoding: 'async' })} alt="">`;
  const lines = rs.titleLines.map((l) => (l === s.name ? `<span class="su__logo"><span class="sr-only">${esc(l)}</span>${logo}</span>` : `<span class="su__word">${esc(l)}</span>`)).join(' ');
  return `<dialog class="m-panel m-panel--mid su su--join" id="m-join" aria-labelledby="m-join-h" aria-describedby="m-join-d" data-rewards-popup data-after="${after}">
<div class="su__art"><span class="su__photo" aria-hidden="true">${gimg('g-bud-key', { alt: '', cls: 'su__img', sizes: '(max-width: 760px) 100vw, 840px' })}</span><h2 class="su__h" id="m-join-h" tabindex="-1">${lines}</h2></div>
${closeButton(' su__x')}
<div class="su__body">
<p class="su__line" id="m-join-d">${esc(rs.body.split(/(?<=\.)\s/)[0])}</p>
${contactForm(ctx, { id: 'm-join-form', button: rs.button, by: 'signing up', name: rs.fields[0], after: '<button class="btn btn--ghost" type="button" data-close data-done="Close">No thanks</button>' })}
</div>
</dialog>`;
}

// ---------- "Remind me of this deal": all seven days are in it, signup.js shows the one whose button was pressed (or the
// store-wide sale, when that day's next date is one) ----------
export function reminder(ctx, path) {
  if (!WITH_DEALS.includes(path) || !on(ctx, 'deals')) return '';
  const w = ctx.weekly;
  const deal = (hook, id, day, percent, what) => `<div class="su-day" id="${id}" ${hook} hidden><p class="su-day__day" data-remind-day-name>${esc(day)}</p><p class="su-day__percent" data-remind-percent>${percent}% OFF</p>${what}</div>`;
  const days = w.days.map((d) => deal(`data-remind-for="${d.weekday}"`, 'm-remind-' + d.weekday, d.day, d.percent, `<ul class="su-day__brands" data-remind-brands>${d.brands.map((b) => `<li>${esc(b)}</li>`).join(' ')}</ul>`));
  const sale = deal('data-remind-sale', 'm-remind-sale', w.storewide.title, w.storewide.percent, '<p class="su-day__brands" data-remind-all>The entire store</p>');
  return `<dialog class="m-panel m-panel--mid su su--remind" id="m-remind" aria-labelledby="m-remind-h" data-sale-rule="${escA(JSON.stringify(w.storewide.rule))}">
<div class="m-panel__head"><h2 class="m-panel__h" id="m-remind-h" tabindex="-1">Remind me of this deal</h2>${closeButton()}</div>
<div class="m-panel__body su__body">
${days.join('\n')}
${sale}
${contactForm(ctx, { id: 'm-remind-form', button: 'Remind me', by: 'choosing Remind me', get: 'this reminder and other marketing messages' })}
${w.note ? `<p class="s-note">${esc(w.note)}</p>\n` : ''}</div>
</dialog>`;
}

// ---------- the first-customer offer, a black card as wide as the product rows it stands between ----------
export function menuLead(ctx) {
  const fc = ctx.site.firstCustomer;
  return `<section class="m-lead" aria-label="First customer offer">
<span class="m-lead__art" aria-hidden="true">${gimg('g-gold-dust', { alt: '', cls: 'm-lead__img', sizes: '(max-width: 760px) 120vw, (max-width: 1023px) 56vw, 930px' })}</span>
<div class="m-lead__t"><p class="kicker">${esc(fc.sub)}</p><h2 class="m-lead__h">${esc(fc.title).replace(/\d+% \w+/, '<span class="m-lead__n">$&</span>')}</h2></div>
${contactForm(ctx, { id: 'm-lead-form', button: fc.button, by: 'submitting' })}
</section>`;
}
