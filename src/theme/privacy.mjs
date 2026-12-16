// privacy.mjs - the privacy policy's text for /privacy-policy/ (pages.mjs renders it in the legal layout).
// CLIENT, 2026-12-09: "Needs a privacy policy page, link to it in footer." Plain-language copy written to the site as
// built that day: what each form asks for, the three items the scripts keep in the browser (the site sets no cookies,
// runs no analytics or ads and loads nothing from other sites), the cookie bar, California rights. The business facts
// come from site.json (the Google Business Profile's name, address and phone). Counsel should review it before launch.
import { esc, linkAttrs } from './util.mjs';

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

  return `<p>This policy explains what information ${name} ("High Grade", "we") collects through this website, how we use and share it, and the choices you have.</p>
<p class="note">Effective ${effective}</p>

<h2>Information we collect</h2>
<p><strong>What you give us.</strong> Each form on this site asks only for what it needs:</p>
<ul>
<li>Rewards sign-up (the home page and the Rewards page): your name, email address and ZIP code.</li>
<li>Deals and updates sign-up (the Events page): your name, email address and ZIP code.</li>
<li>First-customer offer (the Deals page): your name and email address.</li>
<li>Refer a friend (the Deals page): a name, email address and ZIP code.</li>
<li>Contact form: your name, email address and message.</li>
<li>Job application (the Careers page): your name, email address, phone number, the position you are interested in and your message.</li>
</ul>
<p>If you give us details about someone else, such as a friend you refer, please make sure they are happy for you to share them.</p>
<p><strong>What your browser keeps.</strong> A few items stay in your browser's storage on your device; see <a${linkAttrs('#cookies')}>Cookies and browser storage</a>.</p>
<p><strong>Technical information.</strong> Like any website, the service that hosts this site may record standard technical details when a page is requested, such as your IP address, your browser type, the page and the time, in server logs used to run and protect the site.</p>
<p>This site does not ask for payment card details, ID documents or medical information.</p>

<h2 id="cookies">Cookies and browser storage</h2>
<p>This site does not use analytics, advertising or social media cookies, and it loads nothing from other websites. To work, it keeps three small items in your browser's local storage. They stay on your device and are not sent to us:</p>
<ul>
<li>your answer to the 21+ question (stored as ${ageKey}), so you are not asked on every page;</li>
<li>your cart (stored as ${cartKey}): the products and quantities you add;</li>
<li>your cookie choice (stored as ${cookieKey}): "all" or "essential".</li>
</ul>
<p>The cookie bar asks you to choose <strong>Accept</strong> or <strong>Essential only</strong>. If we add analytics to improve the site, it will run only after you choose Accept; Essential only keeps it off. You can change your choice at any time with ${settings}, which is also at the foot of every page.</p>

<h2>How we use information</h2>
<ul>
<li>To answer your messages and questions.</li>
<li>To run Rewards and the offers you sign up for, and to send you the offers and updates you asked for.</li>
<li>To consider your job application.</li>
<li>To run, secure and improve this website.</li>
<li>To meet our legal obligations.</li>
</ul>

<h2>How we share information</h2>
<p><strong>We do not sell personal information</strong>, and we do not share it for targeted (cross-context behavioral) advertising. We share it only:</p>
<ul>
<li>with service providers that help us run this website and our communications, such as our web host and email provider, who may use it only to provide their services to us;</li>
<li>when the law requires it, or to protect the rights, safety and property of our customers, our staff or our business;</li>
<li>with a buyer or successor if our business is sold or reorganized, who must keep to this policy.</li>
</ul>

<h2>Your choices</h2>
<ul>
<li><strong>Emails.</strong> Every offer or update email has an unsubscribe link, or you can call us and ask to be removed.</li>
<li><strong>Cookies.</strong> Choose Accept or Essential only in the cookie bar, and change it any time with ${settings}.</li>
<li><strong>Browser storage.</strong> Clearing this site's data in your browser removes all three items: your cart empties and the 21+ question comes back.</li>
<li><strong>Forms.</strong> Every form is optional. You can browse the site and the menu without giving us anything.</li>
</ul>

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
<p>The personal information this site collects falls into these categories: identifiers (name, email address, phone number and IP address), your ZIP code, what you write in messages and job applications (including professional information), and technical information in server logs. We use it for the purposes above; we do not sell it, or share it for cross-context behavioral advertising.</p>
<p><strong>How to ask.</strong> Call us at ${tel}, or write to us or visit us at ${address}. We will confirm that we received your request within 10 business days and answer within 45 days; if we need more time, up to 45 more days, we will tell you why.</p>
<p><strong>Verification.</strong> To protect your information, we will ask for details that match what we hold, such as the name and email address you used, before we act on a request.</p>
<p><strong>Authorized agents.</strong> Someone you authorize may make a request for you with your signed permission. We may still ask you to confirm your identity with us directly.</p>
<p><strong>Shine the Light.</strong> California Civil Code section 1798.83 lets California residents ask whether a business has disclosed their personal information to third parties for those third parties' own direct marketing. We do not disclose personal information for that purpose.</p>

<h2>Do Not Track signals</h2>
<p>Some browsers can send a "Do Not Track" signal. There is no common standard for how websites should respond to it, so this site does not change what it does when it receives one. This site does not track you across other websites. Because we do not sell personal information, or share it for cross-context behavioral advertising, a Global Privacy Control signal has nothing to opt you out of; if that changes, we will honor it as an opt-out request.</p>

<h2>Adults 21 and older</h2>
<p>This website is for adults 21 and older, which is why it asks your age when you first visit. We do not knowingly collect personal information from anyone under 21. If you believe someone under 21 has given us personal information, contact us and we will delete it.</p>

<h2>How long we keep information</h2>
<p>We keep personal information only as long as we need it for the reason it was given: Rewards and offer sign-ups until you unsubscribe or ask us to delete them; messages for as long as it takes to answer them and keep a reasonable record; job applications for as long as employment law requires; server logs for a limited time. The items in your browser's storage stay on your device until you clear them.</p>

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
