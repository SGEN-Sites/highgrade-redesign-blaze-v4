// feat-rewards.mjs - the rewards program on /rewards/: how points work, and what they get you (src/content/rewards.json,
// sample numbers). The sign-up form above it and the "Deals & the menu" band below it are shop.mjs's.
// Every number comes from the data file. Its note stands under each part until the file says "sample": false.
import { icon } from './shell.mjs';
import { on } from './features.mjs';
import { esc, gimg, linkAttrs } from './util.mjs';

const num = (n) => n.toLocaleString('en-US');
const inSentence = (s) => s.replace(/^[A-Z](?=[a-z ])/, (c) => c.toLowerCase()); // "Name" -> "name", "ZIP code" stays
const joinList = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

function dataOf(ctx) {
  const r = ctx.rewards || {};
  const rewards = [...(r.rewards || [])].sort((a, b) => a.points - b.points);
  if (!r.earn || !r.earn.line || !rewards.length || rewards.some((x) => !(x.points > 0) || !x.get)) throw new Error('rewards: src/content/rewards.json needs earn.line and rewards with points and get');
  const sample = r.sample !== false;
  if (sample && !r.note) throw new Error('rewards: sample numbers in src/content/rewards.json need their note');
  return { line: r.earn.line, rewards, note: sample ? `<p class="s-note">${esc(r.note)}</p>` : '' };
}

const head = (id, kicker, title) => `<header class="s-band-head" data-reveal><p class="kicker">${kicker}</p><h2 class="display" id="${id}">${title}</h2></header>`;
const foot = (...parts) => (parts.some(Boolean) ? `\n<div class="s-foot">${parts.join('')}</div>` : '');

export function bands(ctx) {
  const { line, rewards, note } = dataOf(ctx);
  const low = rewards[0], top = rewards[rewards.length - 1];
  const steps = [
    ['Join', `Sign up above with your ${joinList(ctx.site.rewardsSignup.fields.map(inSentence))}.`],
    ['Earn', line],
    ['Redeem', top === low ? `${low.get} at ${num(low.points)} points.` : `From ${inSentence(low.get)} at ${num(low.points)} points to ${inSentence(top.get)} at ${num(top.points)}.`],
  ];
  // a number keeps the word after it on its line: "$5 off", "100 points"
  const step = ([h, p], i) => `<li class="s-step glass glass--lit" data-reveal style="--i:${i}"><span class="s-step__n" aria-hidden="true">0${i + 1}</span><h3 class="s-step__h">${h}</h3><p class="s-step__p">${esc(p).replace(/(\d) /g, '$1&nbsp;')}</p></li>`;
  // the bar: these points as a share of the top reward's
  const rung = (r, i) => `<div class="s-rung glass glass--sun glass--lit" data-reveal style="--i:${i}"><dt class="s-rung__pts"><span class="s-rung__n">${num(r.points)}</span> points<span class="s-rung__bar" aria-hidden="true"><span style="width:${Math.round((r.points / top.points) * 1000) / 10}%"></span></span></dt>
<dd class="s-rung__get"><span class="s-rung__what">${esc(r.get)}</span> ${esc(r.line || '')}</dd></div>`;

  return `<section class="band band--void s-earn" aria-labelledby="s-earn-h">
<div class="wrap wrap--wide">
${head('s-earn-h', 'Three steps', 'How points <span class="accent">work</span>')}
<ol class="s-steps" role="list">
${steps.map(step).join('\n')}
</ol>${foot(note, `<a class="btn btn--sun s-foot__btn s-foot__btn--up" href="#join">Join rewards${icon('arrow')}</a>`)}
</div>
</section>

<section class="band band--beam s-redeem" aria-labelledby="s-redeem-h">
<div class="band__clip" aria-hidden="true">${gimg('g-gold-dust', { alt: '', cls: 'band__bg s-redeem__dust', sizes: '100vw' })}<span class="band__veil s-redeem__veil"></span></div>
<div class="wrap wrap--wide">
${head('s-redeem-h', 'Redeem', 'What points <span class="accent">get you</span>')}
<dl class="s-ladder" style="--n:${rewards.length > 5 ? 3 : rewards.length}">
${rewards.map(rung).join('\n')}
</dl>${foot(note, on(ctx, 'account') ? `<a class="btn btn--ghost s-foot__btn"${linkAttrs(ctx.features.account.href)}>See your points in My account${icon('arrow')}</a>` : '')}
</div>
</section>`;
}
