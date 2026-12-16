/* chrome.js - the announcement bar's close button, and the time of a 21+ answer (kept for a week; the check that asks
   again runs before the first paint, see feat-chrome.mjs). Plain JavaScript, no dependencies. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  var BAR_KEY = 'highgrade-blaze-v4-announcement';
  var AT_KEY = 'highgrade-blaze-v4-age-ok-at';

  var bar = doc.querySelector('[data-announce]');
  var close = bar && bar.querySelector('[data-announce-close]');
  if (bar && close) {
    close.addEventListener('click', function () {
      try { window.sessionStorage.setItem(BAR_KEY, bar.getAttribute('data-announce')); } catch (err) { /* blocked: closed for this page only */ }
      root.setAttribute('data-announce-closed', '');
      var next = doc.querySelector('.brand') || doc.getElementById('main');
      if (next && next.focus) next.focus();
    });
    /* the Back button can bring a page back just as it was left. If the bar was closed on another page since then, it goes
       here too */
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      try { if (window.sessionStorage.getItem(BAR_KEY) === bar.getAttribute('data-announce')) root.setAttribute('data-announce-closed', ''); } catch (err) { /* blocked: nothing was kept */ }
    });
  }

  /* the 21+ gate's "Yes" (site.js fires hg-age-ok) writes the shared answer; this adds the moment it was given */
  if (root.hasAttribute('data-age-week')) {
    doc.addEventListener('hg-age-ok', function () {
      try { window.localStorage.setItem(AT_KEY, String(Date.now())); } catch (err) { /* private mode: the answer just is not dated */ }
    });
  }
}());
