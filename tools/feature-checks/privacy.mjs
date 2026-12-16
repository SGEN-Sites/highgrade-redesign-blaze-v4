// privacy.mjs - what the privacy policy says about the browser, held against one. A new visitor does everything on the site
// that leaves something behind, sending forms included; then the policy's two lists ("from visit to visit", "for one visit")
// must name exactly what is in the browser's two storages, no more and no less, whatever is switched on. Also: nothing is
// there before the visitor has done anything, a form leaves nothing behind when no pop-up needs to know of it, the site sets
// no cookie and loads nothing from another site. (What each form asks for is checked by v2-revisions-check, the names in the
// built scripts by v4-check.)
import { FEATURES } from '../features-on.mjs';

export const title = 'privacy';

const KEPT = "['localStorage', 'sessionStorage'].map((s) => Object.keys(window[s]).filter((k) => k !== '__t').sort())"; // __t is the runner's own
const POPUP = ['highgrade-blaze-v4-rewards-joined', 'highgrade-blaze-v4-rewards-popup'];

export async function run(t) {
  const elsewhere = new Set(), popup = t.on('rewardsPopup');
  const p = await t.visit('/', { age: false, consent: null, popup: true });
  const look = async () => { for (const h of await p.eval("[...performance.getEntriesByType('resource'), ...performance.getEntriesByType('navigation')].map((e) => new URL(e.name).origin).filter((o) => o !== location.origin)")) elsewhere.add(h); };
  const go = async (path) => { await look(); await p.pg.goto(t.base + path, { settle: 700 }); };
  // a step that cannot be done is a failed check, not a name that is missing further down
  const does = async (what, done) => t.ok(what, await done);
  // types an address into the fields of a form and sends it, the way site.js and signup.js hear of it
  const sends = (page, form) => page.eval(`(() => { const f = document.querySelector('${form}'); if (!f) return false; f.querySelectorAll('input').forEach((i) => { i.value = 'name@example.com'; }); f.requestSubmit(); return !f.querySelector('[data-demo-note]').hidden; })()`);

  t.check('a new visitor has nothing in the browser yet', await p.eval(KEPT), [[], []]);
  await does('answers the 21+ question', p.click('[data-age-yes]'));
  await does('makes the cookie choice', p.click('[data-cookie-essential]'));
  if (t.on('announcement')) await does('closes the announcement', p.click('[data-announce-close]'));
  if (t.on('deals') && FEATURES.deals.switcher) await does('looks at the whole week', p.click('[data-deals-to="week"]'));
  if (t.on('access')) {
    await does('opens the accessibility panel', p.click('[data-open="m-access"]'));
    await does('underlines the links', p.click('#m-access [data-a11y-set="links"]'));
    await p.key('Escape');
  }
  if (popup) {
    let open = false;
    for (let ms = 0; !open && ms < FEATURES.rewardsPopup.afterSeconds * 1000 + 8000; ms += 250) { await t.sleep(250); open = await p.eval("!!document.querySelector('#m-join[open]')"); }
    t.ok('gets the rewards sign-up after a while', open);
    await p.key('Escape');
  }
  // every build has these forms: a rewards sign-up, and one that is none
  const before = await p.eval(KEPT);
  await does('sends the rewards sign-up of the home page', sends(p, '#h-join-form'));
  await go('/contact/');
  await does('sends the contact form', sends(p, '#contact-form'));
  await go('/shop/');
  if (t.on('leadMagnets')) await does('sends the offer in the menu', sends(p, '#m-lead-form'));
  if (!popup) t.check('without the pop-up, what was sent leaves nothing in the browser', await p.eval(KEPT), before);
  await does('puts a product into the cart', p.click('.m-main [data-row] [data-add]'));

  // ---------- the policy, read the way a visitor reads it ----------
  await go('/privacy-policy/');
  const says = await p.eval(`(() => {
    const at = document.getElementById('cookies'), lists = [];
    for (let e = at.nextElementSibling; e && e.tagName !== 'H2'; e = e.nextElementSibling) if (e.matches('ul')) lists.push([...e.querySelectorAll('li')].map((li) => (li.textContent.match(/stored as (highgrade-[a-z0-9-]+)/) || [])[1] || li.textContent));
    return lists;
  })()`);
  const kept = await p.eval(KEPT);
  t.check('the policy\'s list of what stays from visit to visit is what the browser keeps', (says[0] || []).sort(), kept[0]);
  t.check('and its list of what stays for one visit', (says[1] || []).sort(), kept[1]);
  t.check('it counts them right', await p.eval("(document.querySelector('.p-legal').textContent.match(/(\\w+) small items/) || [])[1]"), ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][kept.flat().length]);
  t.check('the pop-up\'s two notes are there with it, and only with it', POPUP.filter((k) => kept.flat().includes(k)), popup ? POPUP : []);
  await look();
  t.check('the site has set no cookie', [await p.eval('document.cookie'), (await p.send('Network.getCookies')).cookies.length], ['', 0]);
  t.check('and loaded nothing from another site', [...elsewhere], []);
  await p.close();

  // "a note that the Rewards sign-up has opened, or that you sent a form": a form is enough, and it is no rewards sign-up
  if (popup) {
    const q = await t.visit('/contact/', { popup: true });
    await does('another visitor sends the contact form before any pop-up', sends(q, '#contact-form'));
    t.check('that leaves the note for this visit, not the one on a rewards sign-up', (await q.eval(KEPT)).flat().filter((k) => POPUP.includes(k)), [POPUP[1]]);
    await q.close();
  }
}
