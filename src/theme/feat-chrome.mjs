// feat-chrome.mjs - what V4 adds around every page: the announcement bar above the top bar, the Careers link that stands
// out in the footer, and the 21+ answer that is remembered for a week.
import { esc, linkAttrs } from './util.mjs';
import { icon } from './shell.mjs';

const KEYS = { announcement: 'highgrade-blaze-v4-announcement', ageAt: 'highgrade-blaze-v4-age-ok-at' };
const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const live = (ctx, name) => !!(ctx.features && ctx.features[name] && ctx.features[name].on);

// runs in <head> before the first paint. The closed message stays closed; a 21+ answer that is older than a week (or
// has no date) is dealt with before site.js reads it
export function prePaint(ctx) {
  let s = '';
  if (live(ctx, 'announcement')) {
    s += `try{if(sessionStorage.getItem(${js(KEYS.announcement)})===${js(String(ctx.features.announcement.id))})document.documentElement.setAttribute('data-announce-closed','')}catch(e){}`;
  }
  if (live(ctx, 'ageWeek')) {
    const key = (ctx.site && ctx.site.ageGateKey) || 'highgrade-age-ok';
    const days = Number(ctx.features.ageWeek.days) || 7;
    s += `try{var d=document.documentElement,l=localStorage,n=Date.now(),t=parseInt(l.getItem(${js(KEYS.ageAt)}),10);d.setAttribute('data-age-week',${days});if(l.getItem(${js(key)})==='1'){if(!(t>0)||t>n)l.setItem(${js(KEYS.ageAt)},String(n));else if(n-t>${days}*864e5){l.removeItem(${js(key)});l.removeItem(${js(KEYS.ageAt)})}}else if(t)l.removeItem(${js(KEYS.ageAt)})}catch(e){}`;
  }
  return s;
}

export const announcement = (ctx) => {
  const a = ctx.features.announcement;
  return `<div class="announce" role="region" aria-label="Announcement" data-announce="${esc(a.id)}">
<div class="announce__inner wrap wrap--wide">
<p class="announce__text"><span>${esc(a.text)}</span> <a class="announce__link"${linkAttrs(a.href)}><span>${esc(a.cta)}</span>${icon('arrow')}</a></p>
<button class="announce__close" type="button" data-announce-close aria-label="Close announcement">${icon('close')}</button>
</div>
</div>\n`;
};

const BRIEFCASE = '<svg class="ico footer__career-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>';
export const careersLink = (ctx, u, l) => `<li class="footer__career"><a class="footer__career-link"${linkAttrs(u)}><span>${esc(l)}</span>${BRIEFCASE}</a><span class="footer__career-tag">${esc(ctx.features.careers.tag)}</span></li>`;
