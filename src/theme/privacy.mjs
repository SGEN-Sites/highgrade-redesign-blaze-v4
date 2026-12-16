// privacy.mjs - the privacy policy's text for /privacy-policy/ (pages.mjs renders it in the legal layout).
// CLIENT, 2026-12-09: "Needs a privacy policy page, link to it in footer." Plain-language copy written to the site as
// built: what each form asks for, what the scripts keep in the browser (the site sets no cookies, runs no analytics or ads
// and loads nothing from other sites), the cookie bar, phone numbers and text messages, California rights. What V4's
// additions ask for or keep is in the text while their switch is on (src/content/features.json); with all of them off it is
// the text of 9 December, byte for byte. tools/v4-check.mjs (keys) and tools/v2-revisions-check.mjs (privacy) hold it
// against the built scripts and forms. The business facts come from site.json (the Google Business Profile's name, address
// and phone). Counsel should review it before launch. Once the rewards program and the account page are connected it also
// has to name the points and past orders they hold, and the service that keeps them.
import { esc, linkAttrs } from './util.mjs';
import { on } from './features.mjs';

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const bullets = (items, end = '') => `<ul>\n${items.filter(Boolean).map((x, i, all) => `<li>${x}${end && (i === all.length - 1 ? '.' : end)}</li>`).join('\n')}\n</ul>`;

export function privacyProse(ctx) {
  const s = ctx.site;
  const need = (v, what) => { if (!v) throw new Error(`privacy: site.json ${what} is missing`); return v; };
  const name = esc(need(s.gbp && s.gbp.name, 'gbp.name'));
  const address = esc(need(s.contact && s.contact.address && s.contact.address.line, 'contact.address.line'));
  const phone = need(s.contact.phone, 'contact.phone');
  const tel = `<a${linkAttrs('tel:' + need(phone.tel, 'contact.phone.tel'))}>${esc(need(phone.display, 'contact.phone.display'))}</a>`;
  const effective = esc(need(s.privacy && s.privacy.effective, 'privacy.effective'));
  const ageKey = esc(need(s.ageGateKey, 'ageGateKey'));
  const cookieKey = esc(need(s.cookieKey, 'cookieKey'));
  const cartKey = esc(need(s.cartKey, 'cartKey')); // the key the build writes into menu.js (var CART)
  // opens the cookie bar (site.js binds every [data-cookie-open]); without JS it is a link to the cookies section
  const settings = `<a${linkAttrs('#cookies', { 'data-cookie-open': true })}>Cookie settings</a>`;
  const cookiesLink = `<a${linkAttrs('#cookies')}>Cookies and browser storage</a>`;

  // ---------- V4's additions: the forms with one field for a phone number or an email address ----------
  const popup = on(ctx, 'rewardsPopup'), offer = on(ctx, 'leadMagnets'), account = on(ctx, 'account'), access = on(ctx, 'access');
  const remind = offer && on(ctx, 'deals'); // the reminder's buttons stand on the week's deals
  const marketing = popup || offer;
  const texts = marketing || account;
  const either = 'your phone number or email address';
  const days = on(ctx, 'ageWeek') ? ctx.features.ageWeek.days : 0;
  const week = days === 7 ? 'a week' : `${days} days`;

  // ---------- what stays in the browser: [what it is, the name it is stored under] - from visit to visit, or for one ----------
  const stored = (what, key, why = '') => `${what} (stored as ${key})${why}`;
  const kept = [
    stored('your answer to the 21+ question', ageKey, ', so you are not asked on every page'),
    days && stored('the time of that answer', 'highgrade-blaze-v4-age-ok-at', `: on your first visit after ${week}, both are removed and we ask again`),
    stored('your cart', cartKey, ': the products and quantities you add'),
    stored('your cookie choice', cookieKey, ': "all" or "essential"'),
    access && stored('your accessibility choices', 'highgrade-blaze-v4-accessibility', ': text size, contrast, underlined links and motion'),
    popup && stored('a note that you sent a Rewards sign-up', 'highgrade-blaze-v4-rewards-joined', ', so it does not open by itself again'),
  ].filter(Boolean);
  const visit = [
    popup && stored('a note that the Rewards sign-up has opened, or that you sent a form', 'highgrade-blaze-v4-rewards-popup', ', so the sign-up does not open by itself again in this visit'),
    on(ctx, 'announcement') && stored('the announcement you closed', 'highgrade-blaze-v4-announcement', ', so it stays closed'),
    on(ctx, 'deals') && ctx.features.deals.switcher && stored("the view of the week's deals you picked, or the one a link you followed opened", 'highgrade-blaze-v4-deals-view', ': one day at a time or the whole week'),
  ].filter(Boolean);
  const count = NUMBER[kept.length + visit.length];
  const keeps = visit.length
    ? `To work, and to remember what you chose, it keeps up to ${count} small items in your browser's storage. They stay on your device and are not sent to us.</p>
<p><strong>Kept from visit to visit</strong> (local storage), until you clear this site's data in your browser${days ? `. The 21+ answer counts for ${week}` : ''}:</p>
${bullets(kept, ';')}
<p><strong>Kept for one visit</strong> (session storage), until you close the tab:</p>
${bullets(visit, ';')}
<p>None of them is used for analytics or advertising, so they are kept whichever button you choose in the cookie bar.</p>`
    : `To work, it keeps ${count} small items in your browser's local storage. They stay on your device and are not sent to us:</p>
${bullets(kept, ';')}`;

  const textMessages = texts ? `
<h2 id="texts">Phone numbers and text messages</h2>
<p>${marketing ? 'Some forms have one field, "Phone number or email": you give one or the other. The line under that field says what signing up means: marketing messages from High Grade, such as deals and offers, at that number or address.' : ''}${marketing && account ? ' ' : ''}${account ? `The sign-in on the My account page ${marketing ? 'is different: it ' : 'takes a phone number or an email address. It '}uses your number or address only to send you a one-time code.` : ''}</p>
${bullets([
    marketing && '<strong>Consent.</strong> We send marketing texts only to people who agreed to get them.',
    '<strong>Cost.</strong> Message and data rates may apply, depending on your phone plan.',
    `<strong>Stopping.</strong> Reply STOP to any of our texts to opt out. You can also call us at ${tel}.`,
    '<strong>Your number stays with us.</strong> We do not sell phone numbers. We do not give them, or your agreement to get texts, to anyone else for their own marketing. The service that sends our texts may use them only to send them for us.',
  ])}
` : '';

  return `<p>This policy explains what information ${name} ("High Grade", "we") collects through this website, how we use and share it, and the choices you have.</p>
<p class="note">Effective ${effective}</p>

<h2>Information we collect</h2>
<p><strong>What you give us.</strong> Each form on this site asks only for what it needs:</p>
${bullets([
    `Rewards sign-up (${account ? 'the home page, the Rewards page and the My account page' : 'the home page and the Rewards page'}): your name, email address and ZIP code.`,
    popup && `Rewards sign-up that opens once per visit: your name, and ${either}.`,
    'Deals and updates sign-up (the Events page): your name, email address and ZIP code.',
    'First-customer offer (the Deals page): your name and email address.',
    offer && `First-customer offer in the menu (the Shop page): ${either}.`,
    remind && `Deal reminder (the home page and the Deals page): ${either}, and the day of the deal.`,
    'Refer a friend (the Deals page): a name, email address and ZIP code.',
    account && `Sign-in (the My account page): ${either}, so we can send you a one-time code. There is no password.`,
    'Contact form: your name, email address and message.',
    'Job application (the Careers page): your name, email address, phone number, the position you are interested in and your message.',
  ])}
<p>If you give us details about someone else, such as a friend you refer, please make sure they are happy for you to share them.</p>
<p><strong>What your browser keeps.</strong> A few items stay in your browser's storage on your device; see ${cookiesLink}.</p>
<p><strong>Technical information.</strong> Like any website, the service that hosts this site may record standard technical details when a page is requested, such as your IP address, your browser type, the page and the time, in server logs used to run and protect the site.</p>
<p>This site does not ask for payment card details, ID documents or medical information.</p>
${textMessages}
<h2 id="cookies">Cookies and browser storage</h2>
<p>This site does not use analytics, advertising or social media cookies, and it loads nothing from other websites. ${keeps}
<p>The cookie bar asks you to choose <strong>Accept</strong> or <strong>Essential only</strong>. If we add analytics to improve the site, it will run only after you choose Accept; Essential only keeps it off. You can change your choice at any time with ${settings}, which is also at the foot of every page.</p>

<h2>How we use information</h2>
${bullets([
    'To answer your messages and questions.',
    'To run Rewards and the offers you sign up for, and to send you the offers and updates you asked for.',
    remind && 'To remind you of the deals you picked.',
    account && 'To sign you in on the My account page.',
    'To consider your job application.',
    'To run, secure and improve this website.',
    'To meet our legal obligations.',
  ])}

<h2>How we share information</h2>
<p><strong>We do not sell personal information</strong>, and we do not share it for targeted (cross-context behavioral) advertising. We share it only:</p>
<ul>
<li>with service providers that help us run this website and our communications, such as our web host and ${texts ? 'the services that send our emails and texts' : 'email provider'}, who may use it only to provide their services to us;</li>
<li>when the law requires it, or to protect the rights, safety and property of our customers, our staff or our business;</li>
<li>with a buyer or successor if our business is sold or reorganized, who must keep to this policy.</li>
</ul>

<h2>Your choices</h2>
${bullets([
    '<strong>Emails.</strong> Every offer or update email has an unsubscribe link, or you can call us and ask to be removed.',
    texts && '<strong>Texts.</strong> Reply STOP to any of our texts, or call us and ask to be removed.',
    `<strong>Cookies.</strong> Choose Accept or Essential only in the cookie bar, and change it any time with ${settings}.`,
    `<strong>Browser storage.</strong> Clearing this site's data in your browser removes all ${count} items: your cart empties${access ? ', your accessibility choices are forgotten' : ''} and the 21+ question comes back.`,
    access && '<strong>Accessibility.</strong> The round blue button at the bottom left of every page makes text larger, raises the contrast, underlines links and stops motion. Only your browser remembers what you choose.',
    '<strong>Forms.</strong> Every form is optional. You can browse the site and the menu without giving us anything.',
  ])}

<h2>Your California privacy rights</h2>
<p>If you live in California, the California Consumer Privacy Act, as amended by the California Privacy Rights Act, may give you the right to:</p>
<ul>
<li>know what personal information we have collected about you, where it came from, why we collected it and whom we disclosed it to, and get a copy of it;</li>
<li>ask us to correct inaccurate personal information;</li>
<li>ask us to delete personal information we collected from you, with some exceptions the law allows;</li>
<li>opt out of the sale of your personal information, or of its sharing for cross-context behavioral advertising (we do neither);</li>
<li>limit the use of sensitive personal information (this site does not collect it);</li>
<li>use these rights without being treated differently for it.</li>
</ul>
<p>The personal information this site collects falls into these categories: identifiers (name, email address, phone number and IP address), your ZIP code, ${remind ? 'the deals you ask us to remind you of, ' : ''}what you write in messages and job applications (including professional information), and technical information in server logs. We use it for the purposes above; we do not sell it, or share it for cross-context behavioral advertising.</p>
<p><strong>How to ask.</strong> Call us at ${tel}, or write to us or visit us at ${address}. We will confirm that we received your request within 10 business days and answer within 45 days; if we need more time, up to 45 more days, we will tell you why.</p>
<p><strong>Verification.</strong> To protect your information, we will ask for details that match what we hold, such as the name and ${texts ? 'the email address or phone number' : 'email address'} you used, before we act on a request.</p>
<p><strong>Authorized agents.</strong> Someone you authorize may make a request for you with your signed permission. We may still ask you to confirm your identity with us directly.</p>
<p><strong>Shine the Light.</strong> California Civil Code section 1798.83 lets California residents ask whether a business has disclosed their personal information to third parties for those third parties' own direct marketing. We do not disclose personal information for that purpose.</p>

<h2>Do Not Track signals</h2>
<p>Some browsers can send a "Do Not Track" signal. There is no common standard for how websites should respond to it, so this site does not change what it does when it receives one. This site does not track you across other websites. Because we do not sell personal information, or share it for cross-context behavioral advertising, a Global Privacy Control signal has nothing to opt you out of; if that changes, we will honor it as an opt-out request.</p>

<h2>Adults 21 and older</h2>
<p>This website is for adults 21 and older, which is why it asks your age when you first visit${days ? `, and again once your answer is ${week} old` : ''}. We do not knowingly collect personal information from anyone under 21. If you believe someone under 21 has given us personal information, contact us and we will delete it.</p>

<h2>How long we keep information</h2>
<p>We keep personal information only as long as we need it for the reason it was given: ${remind ? 'Rewards, offer and reminder sign-ups' : 'Rewards and offer sign-ups'} until you unsubscribe or ask us to delete them; messages for as long as it takes to answer them and keep a reasonable record; job applications for as long as employment law requires; server logs for a limited time. ${marketing ? 'Replying STOP ends our texts, not your sign-up; we keep your number so that we do not text it again. ' : ''}The items in your browser's storage stay on your device ${visit.length || days ? `for as long as ${cookiesLink} says` : 'until you clear them'}.</p>

<h2>Security</h2>
<p>We use reasonable safeguards to protect the personal information we hold, including encrypted (HTTPS) connections to this site. No website or storage system is completely secure, so we cannot promise that information will never be accessed without permission.</p>

<h2>Links to other websites</h2>
<p>This site links to other websites, such as California's official cannabis pages. Those sites have their own privacy practices, which this policy does not cover; please read their policies.</p>

<h2>Changes to this policy</h2>
<p>We may update this policy as the site or the law changes. The effective date at the top shows when it last changed. If we make a significant change, such as adding analytics, we will say so on this page.</p>

<h2>Contact us</h2>
<p>Questions about this policy, or a request about your information:</p>
<p><strong>${name}</strong><br>${address}<br>${tel}</p>`;
}
