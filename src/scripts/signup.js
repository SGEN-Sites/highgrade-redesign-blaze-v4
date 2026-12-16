/* signup.js - the places that ask for a phone number or an email (feat-signup.mjs). It tells a phone number from an email
   and says what is missing, opens the rewards sign-up once per visit, and gives the reminder the day of the button that
   opened it. It runs after site.js, which stops every form and shows its note, and after menu.js, which opens and closes
   the panels. Nothing is sent. No dependencies. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  var $ = function (sel, el) { return (el || doc).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); };

  var SEEN = 'highgrade-blaze-v4-rewards-popup'; /* session, 'seen': the sign-up has opened in this visit, or a form was sent */
  var JOINED = 'highgrade-blaze-v4-rewards-joined'; /* local, '1': a rewards form was sent, so it never opens again */
  var read = function (store, key) { try { return window[store].getItem(key); } catch (err) { return null; } };
  var keep = function (store, key, value) { /* false when this browser keeps nothing */
    try { window[store].setItem(key, value); } catch (err) { return false; }
    return read(store, key) === value;
  };
  /* the rewards sign-up is switched on: feat-signup.mjs leaves its mark on every page, also where it never opens by
     itself. Without it neither key is written */
  var live = !!$('[data-rewards-popup]');
  var seen = function () { return read('sessionStorage', SEEN) === 'seen'; };
  /* a link opened in a new tab is the same visit, but a tab has a session of its own: the open tabs ask and tell each
     other. Nothing is kept for it, and no tab listens while it is left (that would keep it out of the browser's cache
     for going back) */
  var tabs = null;
  var listen = function () {
    if (!live || !window.BroadcastChannel) return;
    tabs = new window.BroadcastChannel(SEEN);
    tabs.onmessage = function (e) {
      if (e.data === 'seen') keep('sessionStorage', SEEN, 'seen');
      else if (seen()) tabs.postMessage('seen');
    };
    tabs.postMessage(seen() ? 'seen' : 'seen?');
  };
  var enough = function () { /* not again in this visit; false where that cannot be remembered */
    if (!keep('sessionStorage', SEEN, 'seen')) return false;
    if (tabs) tabs.postMessage('seen');
    return true;
  };
  listen();
  window.addEventListener('pagehide', function () { if (tabs) tabs.close(); tabs = null; });
  window.addEventListener('pageshow', function (e) { if (e.persisted) listen(); });

  /* ---------------- "Phone number or email": what is wrong with it, in words; '' when it is fine ---------------- */
  function problem(value) {
    var s = value.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '').trim(); /* a number copied from a contact card brings unseen marks */
    if (!s) return 'Please enter your phone number or email.';
    if (s.indexOf('@') !== -1) {
      return /^[^\s@,;:<>()"\/]+@([^\s@,;:<>()"\/.?!]+\.)+[^\s\d@,;:<>()"\/.?!]{2,}$/.test(s) ? '' : 'Please check the email. It should look like name@example.com.';
    }
    if (!/\d/.test(s) || /\d.*\+/.test(s) || /[^\d\s+().\/\u2010-\u2015\u2212-]/.test(s)) return 'Please enter a phone number with its area code, or an email like name@example.com.';
    var d = s.replace(/\D/g, '');
    /* a number of the US or Canada, with or without its 1, or a + and a country code */
    if (/^1?[2-9]\d\d[2-9]\d{6}$/.test(d) || (/^\(?\+/.test(s) && /^[2-9]\d{7,14}$/.test(d))) return '';
    return 'Please check the phone number. It needs 10 digits, area code first, or a + and the country code.';
  }
  function say(form, words) { /* '' takes them away */
    var field = $('[data-contact]', form);
    var error = $('[data-contact-error]', form);
    error.hidden = !words;
    error.textContent = words;
    if (words) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid');
  }
  doc.addEventListener('input', function (e) {
    var t = e.target;
    if (t.matches && t.matches('[data-contact][aria-invalid]') && !problem(t.value)) say(t.form, '');
  });

  /* before site.js hears of it (capture): a form with neither stops here. Whoever sends one, any form of the site, is not
     asked again in this visit; a rewards form counts for good */
  var joined = false; /* on this page, also where nothing can be kept */
  doc.addEventListener('submit', function (e) {
    var form = e.target;
    if (form.matches('[data-contact-form]')) {
      var field = $('[data-contact]', form);
      var note = $('[data-demo-note]', form);
      var words = problem(field.value);
      say(form, words);
      if (words) {
        e.preventDefault();
        e.stopPropagation();
        note.hidden = true;
        field.focus();
        return;
      }
      setTimeout(function () { note.scrollIntoView({ block: 'nearest' }); }, 0); /* site.js shows it next: it is the answer, also in a low window */
    }
    if (!live || !form.matches('[data-demo-form]')) return;
    enough();
    if (!form.matches('form#join, #join form, #h-join-form, #m-join-form')) return;
    joined = true;
    keep('localStorage', JOINED, '1');
    var no = $('[data-done]', form); /* "No thanks" makes no sense any more */
    if (no) no.textContent = no.getAttribute('data-done');
  }, true);

  /* ---------------- the reminder: the deal of the day whose button opened it ---------------- */
  var remind = doc.getElementById('m-remind');
  var mouse = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  if (remind) {
    var rule = JSON.parse(remind.getAttribute('data-sale-rule'));
    doc.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-open="m-remind"]') : null;
      if (!b || !remind.open) return; /* menu.js has opened it by now */
      var day = b.getAttribute('data-remind-day') || root.getAttribute('data-dow');
      var cal = window.hgDates;
      var sale = null;
      if (cal) {
        var today = cal.today();
        var date = cal.addDays(today, (day - today.weekday + 7) % 7);
        if (cal.same(cal.next(rule, date), date)) sale = date;
      }
      $$('.su-day', remind).forEach(function (el) {
        var on = sale ? el.hasAttribute('data-remind-sale') : el.getAttribute('data-remind-for') === day;
        el.hidden = !on;
        if (on) remind.setAttribute('aria-describedby', el.id);
      });
      if (sale) $('[data-remind-sale] [data-remind-day-name]', remind).textContent = cal.label(sale);
      /* nothing is left from the last time it was open, but what was typed */
      say($('form', remind), '');
      $('[data-demo-note]', remind).hidden = true;
      $('.m-panel__body', remind).scrollTop = 0;
      /* a keyboard that slides up would cover half of it: on a touch screen the field waits for a tap */
      $(mouse ? '[data-contact]' : '#m-remind-h', remind).focus({ preventScroll: true });
    });
  }

  /* ---------------- closing either of the two ---------------- */
  /* nothing had the focus when it opened: the browser would go on from the end of the page, where the dialogs stand. The
     first heading in view takes the focus (the last one above, when none is in view) until the visitor moves on */
  var land = function () {
    if (doc.activeElement && doc.activeElement !== doc.body) return;
    var bar = $('[data-header]');
    var top = bar ? bar.getBoundingClientRect().bottom : 0;
    var here = null;
    var above = null;
    $$('main h1, main h2, main h3').forEach(function (h) {
      var r = h.getBoundingClientRect();
      if (r.height < 2) return; /* not shown, or for screen readers only */
      if (r.top < top) above = h; else if (!here && r.top < window.innerHeight) here = h;
    });
    var to = here || above;
    if (!to) return;
    var gone = function () { to.removeEventListener('blur', gone); to.removeAttribute('tabindex'); to.classList.remove('su-landing'); };
    to.setAttribute('tabindex', '-1');
    to.classList.add('su-landing');
    to.addEventListener('blur', gone);
    to.focus({ preventScroll: true });
  };
  $$('.su').forEach(function (d) {
    d.addEventListener('close', land);
    /* menu.js closes a panel on a click beside it. Selecting what was typed and letting go out there ends in such a click
       too, so a press that began inside does not count */
    var inside = false;
    d.addEventListener('pointerdown', function (e) {
      var r = d.getBoundingClientRect();
      inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    d.addEventListener('click', function (e) { if (e.target === d && inside) e.stopImmediatePropagation(); }, true);
  });

  /* ---------------- the rewards sign-up: once per visit, some seconds after the 21+ answer and the cookie choice, and
     only in a quiet moment. Not for someone who has signed up, nor where nothing can be remembered: there it would open
     on every page. ---------------- */
  var pop = doc.getElementById('m-join');
  var done = function () { return joined || read('localStorage', JOINED) === '1' || seen(); };
  if (pop && pop.showModal && !done()) {
    var gate = $('[data-age-gate]');
    var CALM = 6; /* looks, half a second apart, that must find nothing in the way after something was */
    var calm = CALM;
    var started = false;
    var typed = function (f) { return /^(text|email|tel|textarea)$/.test(f.type) && !!f.value.trim(); }; /* not the numbers of the Filter panel, which are never empty */
    var busy = function () {
      var a = doc.activeElement;
      return doc.hidden || !!$('dialog[open], [data-mega].is-open') || /(^|\s)(nav-open|gate-open|cookie-bar-open)(\s|$)/.test(root.className) ||
        !!(a && a.matches('input, select, textarea, [contenteditable]')) || $$('main input, main textarea').some(typed);
    };
    var open = function () {
      if (!enough()) return;
      /* opened the way menu.js opens a panel; menu.js closes it and lets the page scroll again */
      root.style.setProperty('--m-sbw', (window.innerWidth - root.clientWidth) + 'px');
      root.classList.add('m-lock');
      pop.showModal();
      $('#m-join-h', pop).focus({ preventScroll: true }); /* it came unasked: the title, not a field */
    };
    var look = function () {
      if (done()) return;
      calm = busy() ? 0 : calm + 1;
      if (calm > CALM) open(); else setTimeout(look, 500);
    };
    var start = function () {
      if (started || (gate && !gate.hidden) || !root.hasAttribute('data-consent')) return;
      started = true;
      $$('img', pop).forEach(function (img) { img.loading = 'eager'; }); /* there when it opens, not fetched before */
      setTimeout(look, pop.getAttribute('data-after') * 1000);
    };
    doc.addEventListener('hg-age-ok', start);
    doc.addEventListener('hg-consent', start);
    start();
  }
})();
