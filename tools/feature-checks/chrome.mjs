// chrome.mjs - the announcement bar above the top bar, the Careers link in the footer, the 21+ answer kept for a week.
// Each has its own switch: one that is off must leave nothing behind.
export const title = 'chrome';

const KEY = 'highgrade-blaze-v4-announcement';
const AGE = 'highgrade-age-ok';
const AT = 'highgrade-blaze-v4-age-ok-at';
const DAY = 86400000;

const barShown = (p) => p.eval("(() => { const b = document.querySelector('.announce'); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; })()");
const gateOpen = (p) => p.eval("(() => { const g = document.querySelector('[data-age-gate]'); return !!g && !g.hidden; })()");

export async function run(t) {
  if (t.on('announcement')) { await bar(t); await barAtOtherSizes(t); } else t.check('no announcement bar, and nothing of it', /announce/.test(t.read('shop/index.html')), false);
  if (t.on('careers')) await careers(t); else t.ok('a plain Careers link in the footer', t.read('shop/index.html').includes('<li><a href="/careers/">Careers</a></li>'));
  careersPage(t);
  if (t.on('ageWeek')) await ageWeek(t); else {
    const p = await t.visit('/', { local: { [AGE]: '1', [AT]: String(Date.now() - 8 * DAY) } });
    t.check('a 21+ answer is kept for good', [await gateOpen(p), await p.eval(`localStorage.getItem('${AGE}')`)], [false, '1']);
    await p.close();
  }
}

async function bar(t) {
  // ---------- the bar at 1440 ----------
  let p = await t.visit('/shop/');
  t.ok('the bar is on the page', await barShown(p));
  t.check('the bar is the first thing on the page, above the top bar', await p.eval("(() => { const s = document.querySelector('.site'); return [s.firstElementChild.className.split(' ')[0], s.children[1].className.split(' ')[0]]; })()"), ['announce', 'utility']);
  t.check('it is a region with a name', await p.eval("(() => { const b = document.querySelector('.announce'); return [b.getAttribute('role'), !!b.getAttribute('aria-label')]; })()"), ['region', true]);
  t.check('its words and its link', await p.eval("(() => { const b = document.querySelector('.announce'); const a = b.querySelector('a'); return [b.textContent.replace(/\\s+/g, ' ').trim(), a.getAttribute('href')]; })()"), ['High Grade is now hiring. Apply here', '/careers/#application']);
  const look = await p.eval("(() => { const b = document.querySelector('.announce'); const c = getComputedStyle(b); const a = b.querySelector('a'); const x = b.querySelector('[data-announce-close]').getBoundingClientRect(); return { h: Math.round(b.getBoundingClientRect().height), bg: c.backgroundColor, fg: c.color, under: getComputedStyle(a).textDecorationLine, arrow: !!a.querySelector('svg'), closeW: Math.round(x.width), closeH: Math.round(x.height), name: b.querySelector('[data-announce-close]').textContent.trim() + '|' + (b.querySelector('[data-announce-close]').getAttribute('aria-label') || '') }; })()");
  t.check('platinum ground', look.bg, 'rgb(211, 214, 219)');
  t.ok('black text', /^rgb\(([0-9]|1[0-9]|2[0-9]|3[0-9]), /.test(look.fg), look.fg);
  t.check('40px high on desktop', look.h, 40);
  t.check('the link is underlined and has an arrow', [look.under, look.arrow], ['underline', true]);
  t.ok('the close button is a 44px target', look.closeW >= 44 && look.closeH >= 44, `${look.closeW} x ${look.closeH}`);
  t.ok('the close button has a name', /Close/i.test(look.name), look.name);
  for (const [w, least] of [[1440, 40], [375, 44], [320, 44]]) { // how much of the bar around the link's words answers a press
    const q = await t.visit('/shop/', { width: w });
    const area = await q.eval("(() => { const a = document.querySelector('.announce__link'), r = [...a.getClientRects()].pop(), x = r.left + r.width / 2, bar = document.querySelector('.announce').getBoundingClientRect(); let n = 0; for (let y = 0; y < Math.ceil(bar.bottom); y++) { const e = document.elementFromPoint(x, y); if (e && a.contains(e)) n++; } return { n, close: document.querySelector('[data-announce-close]').contains(document.elementFromPoint(Math.round(document.querySelector('[data-announce-close]').getBoundingClientRect().left + 22), Math.round(bar.top + bar.height / 2))) }; })()");
    t.ok(`the link answers a press over ${least}px of height at ${w}`, area.n >= least, area.n);
    t.ok(`and leaves the close button alone at ${w}`, area.close);
    await q.close();
  }
  await p.eval('window.scrollTo(0, 900)');
  await t.sleep(250);
  t.check('it scrolls away while the header stays', await p.eval("(() => [document.querySelector('.announce').getBoundingClientRect().bottom <= 0, Math.round(document.querySelector('.site-header').getBoundingClientRect().top)])()"), [true, 0]);
  await p.eval('window.scrollTo(0, 0)');
  t.check('no sideways scroll', await p.eval('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), true);

  // ---------- closing it ----------
  t.ok('the close button works', await p.click('[data-announce-close]'));
  t.check('closing hides it at once', await barShown(p), false);
  t.check('and remembers the message', await p.eval(`sessionStorage.getItem('${KEY}')`), 'hiring');
  await p.pg.goto(t.base + '/about-us/', { settle: 700 });
  t.check('another page of the visit has no bar', await barShown(p), false);
  t.check('and no flash: the bar was hidden before the first paint', await p.eval("document.documentElement.hasAttribute('data-announce-closed')"), true);
  await p.close();

  p = await t.visit('/shop/');
  t.ok('a new visit shows it again', await barShown(p));
  await p.close();

  p = await t.visit('/shop/', { session: { [KEY]: 'an-older-message' } });
  t.ok('a different message id shows again', await barShown(p));
  await p.close();

  p = await t.visit('/shop/', { session: { [KEY]: 'hiring' } });
  t.check('the same message id stays closed on arrival', await barShown(p), false);
  await p.close();

  // closed on the second page, then Back: the browser may bring the first page back as it was left, with its bar
  p = await t.visit('/shop/');
  await p.eval("document.querySelector('.footer__links a[href=\"/faq/\"]').click()");
  for (let i = 0; i < 40 && (await p.eval('location.pathname').catch(() => '')) !== '/faq/'; i++) await t.sleep(125);
  await t.sleep(600);
  t.ok('the bar is closed on the second page', await p.click('[data-announce-close]'));
  await p.eval('history.back()').catch(() => {});
  for (let i = 0; i < 40 && (await p.eval('location.pathname').catch(() => '')) !== '/shop/'; i++) await t.sleep(125);
  await t.sleep(600);
  t.check('Back on the first page it is closed too', [await p.eval('location.pathname'), await barShown(p)], ['/shop/', false]);
  await p.close();
  // the same for sure: a page that kept its bar is told that it came back from the browser's memory
  p = await t.visit('/shop/');
  await p.eval(`sessionStorage.setItem('${KEY}', 'hiring'); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))`);
  t.check('a page brought back from memory looks again whether the bar was closed', await barShown(p), false);
  await p.close();

  // ---------- a keyboard visitor ----------
  p = await t.visit('/shop/');
  const order = await p.eval("(() => { const f = [...document.querySelectorAll('a[href], button')].filter((e) => e.getClientRects().length); const i = f.findIndex((e) => e.closest('.announce')); return i; })()");
  t.ok('the bar comes right after the skip link in the tab order', order <= 2 && order >= 1, order);
  await p.close();

}

async function careers(t) {
  // ---------- the footer ----------
  let p = await t.visit('/shop/');
  const f = await p.eval(`(() => {
    const links = [...document.querySelectorAll('.footer__links a')];
    const c = links.find((a) => a.getAttribute('href') === '/careers/');
    const n = links.find((a) => a.getAttribute('href') === '/events/');
    const li = c.closest('li');
    const tag = li.querySelector('.footer__career-tag');
    const left = (e) => Math.round(e.getBoundingClientRect().left);
    const w = (e) => Number(getComputedStyle(e).fontWeight);
    const ct = li.querySelector('.footer__career-link') || c;
    return { text: c.textContent.trim(), tag: tag && tag.textContent.trim(), icon: !!c.querySelector('svg'), wC: w(c), wN: w(n), colC: getComputedStyle(c).color, colN: getComputedStyle(n).color, same: left(li) === left(n.closest('li')), textLeft: left(c.querySelector('span') || c), nLeft: left(n), tagBg: tag && getComputedStyle(tag).backgroundColor, tagFs: tag && parseFloat(getComputedStyle(tag).fontSize), tagInList: !!tag && li.parentElement.classList.contains('footer__links'), h: Math.round(li.getBoundingClientRect().height), nh: Math.round(n.closest('li').getBoundingClientRect().height), app: links.some((a) => a.getAttribute('href') === '/careers/#application') };
  })()`);
  t.check('the Careers link keeps its word', f.text.replace(/\s+/g, ' '), 'Careers');
  t.check('and is followed by the tag', f.tag, 'Now hiring');
  t.ok('with an icon', f.icon);
  t.ok('bolder than its neighbours', f.wC >= 700 && f.wC > f.wN, `${f.wC} vs ${f.wN}`);
  t.ok('and brighter', f.colC !== f.colN, `${f.colC} vs ${f.colN}`);
  t.ok('the tag is at least 13px', f.tagFs >= 13, f.tagFs);
  t.ok('the word lines up with its neighbours', f.same && f.textLeft === f.nLeft, `${f.textLeft} vs ${f.nLeft}`);
  t.ok('the row is no shorter than a neighbour', f.h >= f.nh, `${f.h} vs ${f.nh}`);
  t.ok('the other Careers link (Application) is a plain one', f.app);
  await p.close();
  // on phones: a finger's height, and the words of the column keep their step of 44px, the tag right under its own
  for (const width of [320, 375, 720]) {
    p = await t.visit('/shop/', { width, settle: 200 });
    const c = await p.eval(`(() => {
      const li = document.querySelector('.footer__career'), r = (e) => e.getBoundingClientRect(), mid = (e) => { const w = document.createRange(); w.selectNodeContents(e); const q = w.getBoundingClientRect(); return (q.top + q.bottom) / 2; };
      const a = li.querySelector('a'), tag = r(li.querySelector('.footer__career-tag')), word = mid(a.querySelector('span'));
      return { h: r(a).height, w: r(a).width, next: r(li.previousElementSibling.querySelector('a')).height, step: Math.round(word - mid(li.previousElementSibling.querySelector('a'))), tag: Math.round((tag.top + tag.bottom) / 2 - word), clear: tag.top >= r(a).bottom - 0.5 || tag.left >= r(a).right };
    })()`);
    t.ok(`the link is as tall as its neighbours at ${width}`, c.h >= 44 && c.h === c.next && c.w >= 44, JSON.stringify(c));
    t.ok(`the column keeps its step there, and the tag its place`, c.step === 44 && c.tag >= -1 && c.tag <= 36 && c.clear, JSON.stringify(c));
    await p.close();
  }
}

// ---------- the page the footer's "Now hiring" leads to: it may not say the opposite. It follows the careers switch alone;
// the bar above the top bar may carry another message one day ----------
function careersPage(t) {
  const html = t.read('careers/index.html'), hiring = t.on('careers');
  const find = (re) => (re.exec(html) || ['', ''])[1];
  t.check('what the Careers page says under "Open positions", and to search engines', [find(/<p class="p-empty__line">([^<]*)<\/p>/), find(/<meta name="description" content="([^"]*)">/), find(/<meta property="og:description" content="([^"]*)">/)], hiring
    ? ['High Grade is hiring. Send the application below and name the position that interests you.', ...Array(2).fill('Careers at High Grade: send your name, email, phone, position of interest and a message with the application form.')]
    : ['No openings are posted yet.', ...Array(2).fill('Careers at High Grade: no openings are posted yet. Send your name, email, phone, position of interest and a message with the application form.')]);
  t.check('"no openings" stands on it only while the Careers link does not say "Now hiring"', /no openings/i.test(html), !hiring);
  t.ok('the application it speaks of is below that line', html.indexOf('id="application"') > html.indexOf('class="p-empty__line"') && html.includes('id="application-form"'));
}

async function ageWeek(t) {

  // ---------- the 21+ answer for a week ----------
  const now = Date.now();
  let p = await t.visit('/', { local: { [AGE]: '1', [AT]: String(now - 8 * DAY) } });
  t.ok('an 8-day-old answer asks again', await gateOpen(p));
  t.check('and removes both keys', await p.eval(`[localStorage.getItem('${AGE}'), localStorage.getItem('${AT}')]`), [null, null]);
  t.ok('Yes is pressed', await p.click('[data-age-yes]'));
  t.check('it closes the gate', await gateOpen(p), false);
  const saved = await p.eval(`[localStorage.getItem('${AGE}'), Number(localStorage.getItem('${AT}'))]`);
  t.check('and keeps the answer', saved[0], '1');
  t.ok('with the time (this moment)', Math.abs(saved[1] - Date.now()) < 15000, saved[1]);
  await p.close();

  p = await t.visit('/', { local: { [AGE]: '1', [AT]: String(now - 6 * DAY) } });
  t.check('a 6-day-old answer does not ask', await gateOpen(p), false);
  t.check('and keeps its date', await p.eval(`localStorage.getItem('${AT}')`), String(now - 6 * DAY));
  await p.close();

  p = await t.visit('/', { local: { [AGE]: '1' } });
  t.check('an undated answer does not ask', await gateOpen(p), false);
  const dated = await p.eval(`Number(localStorage.getItem('${AT}'))`);
  t.ok('it counts from today', Math.abs(dated - Date.now()) < 15000, dated);
  await p.close();

  p = await t.visit('/', { local: { [AGE]: '1', [AT]: String(now + 3 * DAY) } });
  t.check('an answer dated in the future does not ask', await gateOpen(p), false);
  const redated = await p.eval(`Number(localStorage.getItem('${AT}'))`);
  t.ok('it is dated again today', Math.abs(redated - Date.now()) < 15000, redated);
  await p.close();

  p = await t.visit('/', { age: false });
  t.ok('a new visitor is asked', await gateOpen(p));
  t.check('and nothing is stored before they answer', await p.eval(`localStorage.getItem('${AT}')`), null);
  await p.close();

}

async function barAtOtherSizes(t) {
  let p;
  // ---------- larger text and a long message: the bar grows, nothing is clipped or overlapped ----------
  const long = 'High Grade is now hiring for the store: budtenders, shift leads and a friendly crew at the pick-up desk. Apply here today.'.slice(0, 120);
  for (const w of [1440, 768]) {
    p = await t.visit('/shop/', { width: w });
    await p.eval(`document.documentElement.setAttribute('data-a11y-text', '2'); document.documentElement.style.fontSize = '125%'; document.querySelector('.announce__text > span').textContent = ${JSON.stringify(long)};`);
    await t.sleep(300);
    const g = await p.eval(`(() => { const b = document.querySelector('.announce'); const r = b.getBoundingClientRect(); const u = document.querySelector('.utility'); const next = (u && u.getBoundingClientRect().height ? u : document.querySelector('.site-header')).getBoundingClientRect(); const s = b.querySelector('.announce__text > span').getBoundingClientRect(); const a = b.querySelector('a').getBoundingClientRect(); const x = b.querySelector('[data-announce-close]').getBoundingClientRect(); return { h: Math.round(r.height), words: s.top >= r.top - 2 && s.bottom <= r.bottom + 2 && a.top >= r.top - 2 && a.bottom <= r.bottom + 2, clear: r.bottom <= next.top + 0.5, centred: Math.abs((x.top + x.bottom) / 2 - (r.top + r.bottom) / 2) <= 1.5, inside: x.right <= r.right + 0.5 && a.right <= r.right + 0.5, scroll: document.documentElement.scrollWidth <= document.documentElement.clientWidth, len: b.textContent.replace(/\\s+/g, ' ').trim().length }; })()`);
    t.ok(`at ${w} with 125% text and a 120-character message the bar is at least 40px and shows all its words`, g.h >= 40 && g.words && g.len >= 120, JSON.stringify(g));
    t.ok(`at ${w} it does not overlap the bar below it`, g.clear, JSON.stringify(g));
    t.ok(`at ${w} the close button stays centred and inside`, g.centred && g.inside, JSON.stringify(g));
    t.ok(`at ${w} no sideways scroll`, g.scroll);
    await p.close();
  }

  // ---------- a phone ----------
  p = await t.visit('/shop/', { width: 375, height: 800 });
  t.ok('the bar shows on a phone', await barShown(p));
  const ph = await p.eval("(() => { const b = document.querySelector('.announce'); const r = b.getBoundingClientRect(); const x = b.querySelector('[data-announce-close]').getBoundingClientRect(); const lines = Math.round(r.height / parseFloat(getComputedStyle(b.querySelector('p')).lineHeight)); const small = [...b.querySelectorAll('p, a')].map((e) => parseFloat(getComputedStyle(e).fontSize)); return { h: Math.round(r.height), w: Math.round(r.width), x: Math.round(x.width) + 'x' + Math.round(x.height), min: Math.min(...small), right: Math.round(x.right), scroll: document.documentElement.scrollWidth, lines }; })()");
  t.check('it is as wide as the phone', [ph.w, ph.scroll <= 375], [375, true]);
  t.ok('two lines at most', ph.h <= 40 + 2 * 24, JSON.stringify(ph));
  t.ok('the close button is a 44px target', /^(4[4-9]|[5-9]\d)x(4[4-9]|[5-9]\d)$/.test(ph.x), ph.x);
  t.ok('the close button stays on screen', ph.right <= 375, ph.right);
  t.ok('text is at least 13px', ph.min >= 13, ph.min);
  t.ok('the menu button still opens the drawer', await p.click('[data-nav-toggle]'));
  t.check('drawer open', await p.eval("document.documentElement.classList.contains('nav-open')"), true);
  await p.close();

  p = await t.visit('/shop/', { width: 375, height: 800, consent: null });
  t.check('with the cookie bar too, both are in reach', await p.eval("(() => { const c = document.querySelector('[data-cookie-bar]'); const b = document.querySelector('.announce'); return [!c.hidden, document.documentElement.classList.contains('cookie-bar-open'), Math.round(c.getBoundingClientRect().bottom) <= 800, b.getBoundingClientRect().bottom <= c.getBoundingClientRect().top]; })()"), [true, true, true, true]);
  t.ok('the cookie bar height is kept', await p.eval("parseInt(document.documentElement.style.getPropertyValue('--cookie-bar-h')) > 40"));
  await p.close();
}
