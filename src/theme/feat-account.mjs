// feat-account.mjs - the My account page: signing in with a phone number or an email and a code, a sample of what a member
// sees (points, the next reward, past orders), and the rewards sign-up for someone new.
// There is no password, and nothing is sent: both forms are demoForm(). Every number of the sample comes from
// src/content/rewards.json, whose note stands above the first of them. Styles: feat-account.css (prefix a-).
import { page, crumbsHtml, icon, LOGO_SRCSET } from './shell.mjs';
import { on } from './features.mjs';
import { ldCrumbs } from './hubs.mjs';
import { esc, escA, linkAttrs, gimg, demoForm, absUrl } from './util.mjs';

const num = (v) => Number(v).toLocaleString('en-US');
const TERMS = 'By asking for a code you agree to get it at this number or address. Message and data rates may apply. Reply STOP to opt out.';

// demoForm's one field takes a phone number as well as an email, so it becomes a text field with the email keyboard, and
// what a text message means stands between the field and the button. Asserted, never guessed
function signInForm() {
  const html = demoForm({ id: 'sign-in', fields: ['Phone number or email'], button: 'Send me a code', cls: 'a-form' });
  const field = '<input class="demo-form__input" type="email" name="phone-number-or-email" autocomplete="email">';
  const button = '<button class="btn btn--sun demo-form__btn"';
  if (!html.includes(field) || !html.includes(button)) throw new Error('feat-account.mjs: demoForm markup changed, cannot make the sign-in field');
  return html
    .replace(field, '<input class="demo-form__input" type="text" name="phone-number-or-email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" aria-describedby="sign-in-terms">')
    .replace(button, `<p class="a-form__terms" id="sign-in-terms">${esc(TERMS)}</p>\n${button}`);
}

// the member card: black in both looks, like the header and the menus
function passCard(member) {
  return `<div class="a-pass" data-reveal>
<span class="a-pass__art" aria-hidden="true">${gimg('g-leaf-cut', { alt: '', cls: 'a-pass__leaf', sizes: '(max-width: 639px) 50vw, 300px' })}</span>
<img class="a-pass__logo" src="/assets/brand/highgrade-logo-310.webp" srcset="${escA(LOGO_SRCSET)}" sizes="112px" alt="" width="1240" height="584" decoding="async" loading="lazy">
<p class="a-pass__points"><strong class="a-pass__num">${num(member.points)}</strong> <span class="a-pass__unit">points</span></p>
<p class="a-pass__name">${esc(member.name)}</p>
</div>`;
}

// the way to the next reward, then every reward: the ones the points reach already, the next one, the rest
function nextReward(member, rewards) {
  const next = rewards.find((r) => r.points > member.points);
  const goal = next || rewards[rewards.length - 1];
  const told = `${num(Math.min(member.points, goal.points))} of ${num(goal.points)} points`;
  const left = (r) => num(r.points - member.points);
  const steps = rewards.map((r) => {
    const ready = r.points <= member.points;
    const state = ready ? `${icon('check')}Ready now` : r === next ? 'Next' : `${left(r)} to go`;
    return `<li class="a-ladder__i${ready ? ' is-ready' : r === next ? ' is-next' : ''}"><span class="a-ladder__at">${num(r.points)} points</span> <strong class="a-ladder__get">${esc(r.get)}</strong> <span class="a-ladder__state">${state}</span></li>`;
  }).join('');
  return `<section class="a-next glass glass--strong glass--lit" aria-labelledby="a-next-h" data-reveal style="--i:1">
<h3 class="kicker a-next__h" id="a-next-h">${next ? 'Next reward' : 'Top reward reached'}</h3>
<p class="a-next__get"><strong>${esc(goal.get)}</strong> <span>${esc(goal.line)}</span></p>
<div class="a-bar" role="progressbar" aria-labelledby="a-next-h" aria-valuemin="0" aria-valuemax="${goal.points}" aria-valuenow="${Math.min(member.points, goal.points)}" aria-valuetext="${escA(told)}"><span class="a-bar__fill" style="--p:${Math.min(100, (member.points / goal.points) * 100).toFixed(2)}%"></span></div>
<p class="a-next__count"><span>${esc(told)}</span>${next ? ` <strong>${left(next)} points to go</strong>` : ''}</p>
<ol class="a-ladder" role="list">${steps}</ol>
</section>`;
}

// a real table; on phones each row is drawn as a card, and the roles keep it a table for screen readers there too
function pastOrders(orders) {
  const row = (o) => `<tr role="row"><th scope="row" role="rowheader">${esc(o.date)}</th><td role="cell">${esc(o.items)}</td><td role="cell">${esc(o.total)}</td><td role="cell">+${num(o.points)}<span class="a-table__unit"> points</span></td></tr>`;
  return `<section class="a-orders glass glass--strong glass--lit" aria-labelledby="a-orders-h" data-reveal>
<h3 class="a-orders__h" id="a-orders-h">Past orders</h3>
<table class="a-table" role="table" aria-labelledby="a-orders-h">
<thead role="rowgroup"><tr role="row">${['Date', 'Items', 'Total', 'Points'].map((h) => `<th scope="col" role="columnheader">${h}</th>`).join('')}</tr></thead>
<tbody role="rowgroup">
${orders.map(row).join('\n')}
</tbody>
</table>
</section>`;
}

function shortcuts(ctx) {
  const to = [
    ['/shop/', 'bag', 'Shop', 'Order ahead, pick up in store'],
    ['/deals/', 'tag', 'Deals', on(ctx, 'deals') ? "This week's deals" : 'Deals and offers'],
    ['/rewards/', 'gift', 'Rewards', on(ctx, 'rewards') ? 'How points work' : 'Special offers and limited editions'],
  ];
  return `<nav class="a-go" aria-label="Shortcuts" data-reveal style="--i:1">
${to.map(([h, ico, label, line]) => `<a class="a-go__l glass glass--lit glass--lift"${linkAttrs(h)}>${icon(ico, 'a-go__ico')}<span class="a-go__t"><strong>${esc(label)}</strong> <span>${esc(line)}</span></span>${icon('arrow', 'a-go__arrow')}</a>`).join('\n')}
</nav>`;
}

export function accountPage(ctx) {
  const path = ctx.features.account.href;
  const crumbs = [['/', 'Home'], [path, 'My account']];
  const { member, rewards, note } = ctx.rewards;
  const join = ctx.site.rewardsSignup;
  if (!join || join.titleLines.join(' ') !== join.title) throw new Error('my-account: site.json rewardsSignup.titleLines must be its title in lines');
  const joinTitle = join.titleLines.map((l, i) => `<span class="a-join__line${i === 1 ? ' accent--rose' : ''}">${esc(l)}</span>`).join(' ');

  const main = `<section class="band band--void a-hero" aria-labelledby="a-h">
<div class="band__clip" aria-hidden="true"><span class="a-hero__bg">${gimg('g-gold-dust', { alt: '', eager: true, cls: 'screen', sizes: '(min-width: 1024px) 80vw, 100vw' })}</span><span class="a-hero__scrim"></span><span class="grain"></span></div>
<div class="wrap wrap--wide a-hero__in">
<div class="a-hero__text">
${crumbsHtml(crumbs)}
<h1 class="display" id="a-h">My <span class="accent">account</span></h1>
<p class="lede">Your points, your next reward and your past orders, in one place.</p>
</div>
<div class="a-sign glass glass--strong glass--lit" data-reveal>
<h2 class="a-sign__h">Sign in</h2>
<p class="a-sign__line">Sign in with a code instead of a password.</p>
${signInForm()}
<p class="a-sign__new"><span>New here?</span> <a class="link-arrow" href="#join">Join rewards</a></p>
</div>
</div>
</section>
<section class="band band--lit a-sample" aria-labelledby="a-sample-h">
<div class="wrap wrap--wide">
<header class="a-sample__head" data-reveal>
<p class="a-tag">${icon('info')}Sample account</p>
<h2 class="display" id="a-sample-h">What members <span class="accent">see</span></h2>
${note ? `<p class="a-sample__note">${esc(note)}</p>` : ''}
</header>
<div class="a-grid">
${passCard(member)}
${nextReward(member, rewards)}
${pastOrders(member.orders)}
${shortcuts(ctx)}
</div>
</div>
</section>
<section class="band band--beam a-join" id="join" aria-labelledby="a-join-h">
<div class="band__clip" aria-hidden="true"><span class="a-join__rose"></span><span class="grain"></span></div>
<div class="wrap wrap--wide a-join__in">
<div class="a-join__text" data-reveal><p class="kicker">New here?</p><h2 class="display" id="a-join-h">${joinTitle}</h2><p class="lede">${esc(join.body)}</p></div>
<div class="a-join__form glass glass--rose glass--lit" data-reveal style="--i:1"><p class="kicker">Sign up</p>
${demoForm({ id: 'join-form', fields: join.fields, button: join.button, cls: 'a-form' })}
</div>
</div>
</section>`;

  const title = `My account | ${ctx.site.name}`;
  const description = `${ctx.site.name} account: sign in or join, and see your points and past orders.`;
  const url = absUrl(ctx, path);
  return { path, html: page({ ctx, path, title, description, canonical: url, og: { 'og:title': title, 'og:description': description, 'og:url': url, 'og:type': 'website', 'og:site_name': ctx.site.name }, jsonld: [ldCrumbs(ctx, crumbs)], bodyClass: 's-page a-page', main, crumbs, heroCrumbs: true }) };
}
