/* menu.js - the demo menu's behaviour: side panels, cart, search, order bar, card rows, offers banner, Sort + Filter.
   Every page loads it (the header's cart and search are everywhere); it runs after site.js. No dependencies.
   Contract D6: no string literal in this file starts with a slash; every URL is read from HTML attributes.
   Nothing is sent or ordered. The cart is a list of product ids and quantities in this browser; names, prices and
   pictures are always read from the cards of the menu page, so they exist once. */
(function () {
  'use strict';
  var doc = document;
  var root = doc.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var $ = function (sel, el) { return (el || doc).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); };
  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  var money = function (cents) { return usd.format(cents / 100); };
  var count = function (n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); };
  var text = function (el, s) { if (el && el.textContent !== s) el.textContent = s; };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9./:]+/g, ' ').trim(); };
  var toast = function (s) { doc.dispatchEvent(new CustomEvent('hg-toast', { detail: s })); };
  var plain = function (e) { return !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button); };

  /* every SGEN-Sites preview shares one browser origin, so the key carries this pitch's name */
  var CART = 'highgrade-blaze-v4-cart';
  var MAX = 20;
  var load = function (key) { try { var v = JSON.parse(window.localStorage.getItem(key)); return v && typeof v === 'object' ? v : {}; } catch (err) { return {}; } };
  var save = function (key, v) { try { window.localStorage.setItem(key, JSON.stringify(v)); } catch (err) { /* private mode: kept for this page only */ } };
  /* an earlier version of this preview kept an order choice in this browser. Orders are pick-up only now and the
     cart's order line is written in the page, so that old entry is cleared and never read */
  try { window.localStorage.removeItem('highgrade-blaze-order'); } catch (err) { /* storage blocked: nothing was kept */ }

  /* ---------------- panels: <dialog> elements opened by [data-open="id"], closed by [data-close], Esc or the scrim ---- */
  var onOpen = {};
  function openPanel(dlg) {
    if (dlg.open) return;
    root.style.setProperty('--m-sbw', (window.innerWidth - root.clientWidth) + 'px');
    root.classList.add('m-lock');
    dlg.showModal();
    if (onOpen[dlg.id]) onOpen[dlg.id]();
  }
  function closePanel(dlg) {
    if (!dlg.open || dlg.classList.contains('is-closing')) return;
    if (reduce) { dlg.close(); return; }
    dlg.classList.add('is-closing');
    setTimeout(function () { dlg.classList.remove('is-closing'); dlg.close(); }, 200);
  }
  $$('dialog.m-panel').forEach(function (dlg) {
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); closePanel(dlg); });
    dlg.addEventListener('close', function () { if (!$('dialog[open]')) root.classList.remove('m-lock'); });
    dlg.addEventListener('click', function (e) {
      if (e.target !== dlg) return; /* the scrim is the dialog itself, outside its own box */
      var r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closePanel(dlg);
    });
  });
  doc.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    if (!t) return;
    var opener = t.closest('[data-open]');
    if (opener && plain(e)) {
      var dlg = doc.getElementById(opener.getAttribute('data-open'));
      if (dlg && dlg.showModal) { e.preventDefault(); openPanel(dlg); }
      return;
    }
    var closer = t.closest('[data-close]');
    if (closer) { var d = closer.closest('dialog'); if (d) closePanel(d); }
  });

  /* ---------------- the catalogue: read from the cards of the menu page (this page, or fetched once when needed) ---- */
  var isHome = !!$('[data-menu-home]');
  var cartLink = $('[data-open="m-cart"]');
  var pending = null;
  function readCards(d) {
    var all = {};
    $$('[data-p]', d).forEach(function (el) {
      var id = el.getAttribute('data-p');
      if (all[id]) return;
      var img = $('img', el);
      var a = $('.m-card__name a', el);
      all[id] = {
        id: id, n: +el.getAttribute('data-n'), price: +el.getAttribute('data-price'), was: +(el.getAttribute('data-was') || 0), q: ' ' + el.getAttribute('data-q'),
        name: a.textContent, href: a.getAttribute('href'), brand: $('.m-card__brand', el).textContent, unit: $('.m-card__unit', el).textContent,
        src: img.getAttribute('src'), srcset: img.getAttribute('srcset')
      };
    });
    return all;
  }
  function catalog() {
    if (!pending) {
      pending = isHome ? Promise.resolve(readCards(doc)) : fetch(cartLink.getAttribute('href')).then(function (r) {
        if (!r.ok) throw new Error('menu page: ' + r.status);
        return r.text();
      }).then(function (html) { return readCards(new DOMParser().parseFromString(html, 'text/html')); });
      pending.catch(function () { pending = null; }); /* try again next time */
    }
    return pending;
  }
  var byMenu = function (all) { return Object.keys(all).map(function (k) { return all[k]; }).sort(function (a, b) { return a.n - b.n; }); };
  var FAILED = 'The menu could not be loaded. Please try again.';

  /* ---------------- cart ---------------- */
  var panel = $('[data-cart]');
  var cart = load(CART);
  Object.keys(cart).forEach(function (id) { var n = Math.min(MAX, Math.floor(cart[id])); if (n > 0) cart[id] = n; else delete cart[id]; });
  var units = function () { return Object.keys(cart).reduce(function (s, id) { return s + cart[id]; }, 0); };

  function paintBadges() {
    var n = units();
    $$('[data-cart-count]').forEach(function (b) { b.hidden = !n; text(b, n ? String(n) : ''); });
    if (cartLink) text($('.sr-only', cartLink), n ? 'Cart, ' + count(n, 'item') : 'Cart');
    $$('[data-p]').forEach(function (el) {
      var b = $('[data-in]', el);
      var q = cart[el.getAttribute('data-p')] || 0;
      if (b) { b.hidden = !q; text(b, q ? String(q) : ''); }
    });
  }
  function put(id, qty) {
    if (qty > 0) cart[id] = Math.min(MAX, qty); else delete cart[id];
    save(CART, cart);
    paintBadges();
  }
  function makeLine(p, inCart) {
    var li = doc.getElementById('m-line-t').content.firstElementChild.cloneNode(true);
    li.setAttribute('data-line', p.id);
    var img = $('img', li);
    img.setAttribute('sizes', '84px');
    img.setAttribute('srcset', p.srcset);
    img.setAttribute('src', p.src);
    text($('.m-line__brand', li), p.brand);
    var a = $('.m-line__name a', li);
    a.setAttribute('href', p.href);
    text(a, p.name);
    text($('.m-line__unit', li), p.unit);
    if (inCart) {
      $('.m-line__add', li).remove();
      $('.m-step', li).setAttribute('aria-label', 'Quantity of ' + p.name);
      text($('[data-remove] .sr-only', li), 'Remove ' + p.name);
      paintLine(li, p);
    } else {
      $('.m-line__act', li).remove();
      $('.m-line__add', li).setAttribute('aria-label', 'Add ' + p.name);
      linePrice(li, p, 1);
    }
    return li;
  }
  function linePrice(li, p, q) {
    text($('.m-line__price strong', li), money(p.price * q));
    text($('.m-line__price s', li), p.was ? money(p.was * q) : '');
  }
  function paintLine(li, p) {
    var q = cart[p.id] || 1;
    text($('[data-qty-n]', li), String(q));
    $('[data-qty="-1"]', li).disabled = q <= 1;
    $('[data-qty="1"]', li).disabled = q >= MAX;
    linePrice(li, p, q);
  }
  function paintTotals(all) {
    var sum = 0, saved = 0;
    Object.keys(cart).forEach(function (id) { var p = all[id]; if (p) { sum += p.price * cart[id]; if (p.was) saved += (p.was - p.price) * cart[id]; } });
    text($('[data-cart-sum]', panel), money(sum));
    var s = $('[data-cart-save]', panel);
    s.hidden = !saved;
    text($('strong', s), money(saved));
    $('[data-checkout]', panel).disabled = !sum;
    text($('[data-checkout-note]', panel), '');
  }
  function paintCart(all) {
    Object.keys(cart).forEach(function (id) { if (!all[id]) put(id, 0); }); /* a product that left the menu */
    var list = byMenu(all);
    var lines = $('[data-cart-lines]', panel);
    lines.replaceChildren.apply(lines, Object.keys(cart).map(function (id) { return makeLine(all[id], true); }));
    $('[data-cart-empty]', panel).hidden = !!units();
    var offers = list.filter(function (p) { return p.was && !cart[p.id]; }).slice(0, 4);
    var box = $('[data-cart-sale-list]', panel);
    box.replaceChildren.apply(box, offers.map(function (p) { return makeLine(p, false); }));
    $('[data-cart-sale]', panel).hidden = !offers.length;
    paintTotals(all);
  }
  function cartFailed() { text($('[data-cart-empty]', panel), FAILED); $('[data-cart-empty]', panel).hidden = false; }
  if (panel) {
    onOpen['m-cart'] = function () { catalog().then(paintCart, cartFailed); };
    panel.addEventListener('click', function (e) {
      var li = e.target.closest('[data-line]');
      var id = li && li.getAttribute('data-line');
      if (e.target.closest('[data-checkout]')) {
        text($('[data-checkout-note]', panel), $('[data-checkout]', panel).getAttribute('data-note'));
        return;
      }
      if (!li) return;
      var step = e.target.closest('[data-qty]');
      var rm = e.target.closest('[data-remove]');
      var add = e.target.closest('[data-line-add]');
      if (!step && !rm && !add) return;
      catalog().then(function (all) {
        if (step) {
          put(id, Math.max(1, (cart[id] || 1) + (+step.getAttribute('data-qty'))));
          paintLine(li, all[id]);
          paintTotals(all);
          if (step.disabled) $('[data-qty="' + (cart[id] <= 1 ? '1' : '-1') + '"]', li).focus(); /* the pressed button just switched off */
          return;
        }
        put(id, rm ? 0 : (cart[id] || 0) + 1);
        paintCart(all);
        var next = rm ? $('[data-remove]', panel) : $('[data-line="' + id + '"] [data-qty="1"]', panel);
        (next || $('[data-close]', panel)).focus();
      }, cartFailed);
    });
  }
  /* [data-add]: the round button of a card, the big one of a product page, the "+" of the home page */
  doc.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-add]') : null;
    if (!b || !plain(e)) return;
    e.preventDefault();
    var id = b.getAttribute('data-add');
    var buy = b.closest('[data-buy]');
    var n = buy ? +$('[data-qty-n]', buy).textContent : 1;
    var had = cart[id] || 0;
    put(id, had + n);
    if (had >= MAX) { toast('That is the most this cart takes: ' + MAX + ' of one product.'); return; }
    toast('Added to cart: ' + (b.getAttribute('data-name') || count(n, 'item')));
    b.classList.remove('is-added');
    void b.offsetWidth;
    b.classList.add('is-added');
    var label = $('[data-add-label]', b);
    if (label) {
      var words = b.getAttribute('data-words') || label.textContent;
      b.setAttribute('data-words', words);
      text(label, 'Added');
      clearTimeout(b.hgTimer);
      b.hgTimer = setTimeout(function () { text(label, words); }, 1600);
    }
  });
  window.addEventListener('storage', function (e) { if (e.key === CART) { cart = load(CART); paintBadges(); if (panel && panel.open) catalog().then(paintCart, cartFailed); } });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { cart = load(CART); paintBadges(); } });

  /* ---------------- product page: the stepper and its sum ---------------- */
  var buy = $('[data-buy]');
  if (buy) {
    var price = +buy.getAttribute('data-price');
    var out = $('[data-qty-n]', buy);
    var setQty = function (n) {
      text(out, String(n));
      $('[data-qty="-1"]', buy).disabled = n <= 1;
      $('[data-qty="1"]', buy).disabled = n >= MAX;
      text($('[data-buy-sum]', buy), count(n, 'unit') + ' x ' + money(price) + ' = ' + money(price * n));
    };
    setQty(1);
    buy.addEventListener('click', function (e) {
      var b = e.target.closest('[data-qty]');
      if (b) setQty(Math.max(1, Math.min(MAX, +out.textContent + (+b.getAttribute('data-qty')))));
    });
  }

  /* ---------------- search: every typed word must start a word of the product ---------------- */
  var search = $('[data-search]');
  var hit = function (q, words) { return words.every(function (w) { return q.indexOf(' ' + w) !== -1; }); };
  var wordsOf = function (s) { var n = norm(s); return n ? n.split(' ') : []; };
  if (search) {
    var field = $('#m-search-q', search);
    var msg = $('[data-search-msg]', search);
    var hits = $('[data-search-hits]', search);
    var find = function () {
      var words = wordsOf(field.value);
      if (!words.length) { hits.replaceChildren(); text(msg, ''); return; }
      catalog().then(function (all) {
        var found = byMenu(all).filter(function (p) { return hit(p.q, words); });
        text(msg, found.length ? count(found.length, 'product') + (found.length > 6 ? ', the first 6 shown' : '') : 'No products match.');
        hits.replaceChildren.apply(hits, found.slice(0, 6).map(function (p) {
          var li = doc.getElementById('m-hit-t').content.firstElementChild.cloneNode(true);
          var img = $('img', li);
          img.setAttribute('sizes', '72px');
          img.setAttribute('srcset', p.srcset);
          img.setAttribute('src', p.src);
          $('a', li).setAttribute('href', p.href);
          text($('.m-hit__brand', li), p.brand);
          text($('.m-hit__name', li), p.name);
          text($('.m-hit__price', li), money(p.price));
          return li;
        }));
      }, function () { text(msg, FAILED); });
    };
    onOpen['m-search'] = function () { field.focus(); field.select(); find(); };
    field.addEventListener('input', find);
  }

  /* the order bar needs nothing of its own: orders are picked up in store, and its link opens #m-where through
     [data-open] (panels, above) */

  /* ---------------- sideways rows and the banner: arrows appear only when there is something to scroll to ---------- */
  function scroller(list, prev, next, stepOf, onMove) {
    var tick = false;
    var update = function () {
      tick = false;
      var max = list.scrollWidth - list.clientWidth;
      var noPrev = list.scrollLeft <= 4;
      var noNext = list.scrollLeft >= max - 4;
      /* a focused arrow that is about to go hands its focus to the other one */
      if (noNext && doc.activeElement === next && !noPrev) { prev.hidden = false; prev.focus(); }
      if (noPrev && doc.activeElement === prev && !noNext) { next.hidden = false; next.focus(); }
      prev.hidden = noPrev;
      next.hidden = noNext;
      if (onMove) onMove();
    };
    var queue = function () { if (!tick) { tick = true; window.requestAnimationFrame(update); } };
    var go = function (dir) { list.scrollBy({ left: dir * stepOf(), behavior: reduce ? 'auto' : 'smooth' }); };
    prev.addEventListener('click', function () { go(-1); });
    next.addEventListener('click', function () { go(1); });
    list.addEventListener('scroll', queue, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(queue).observe(list);
    else window.addEventListener('resize', queue, { passive: true });
    update();
    return queue;
  }
  var rows = $$('[data-row]').map(function (r) {
    var list = $('[data-row-list]', r);
    var queue = scroller(list, $('[data-row-go="-1"]', r), $('[data-row-go="1"]', r), function () {
      var a = list.children[0], b = list.children[1];
      var w = b ? b.offsetLeft - a.offsetLeft : list.clientWidth; /* a card and the gap after it; the last card in view has no gap */
      return Math.max(1, Math.floor((list.clientWidth + w - a.offsetWidth) / w)) * w;
    });
    return { list: list, refresh: queue };
  });
  $$('[data-banner]').forEach(function (b) {
    var track = $('[data-banner-track]', b);
    if (track.children.length < 2) return;
    var dots = $('[data-banner-dots]', b);
    var width = function () { return track.children[1].offsetLeft - track.children[0].offsetLeft; };
    dots.hidden = false;
    scroller(track, $('[data-banner-go="-1"]', b), $('[data-banner-go="1"]', b), width, function () {
      var at = Math.round(track.scrollLeft / Math.max(1, width()));
      $$('[data-slide-to]', dots).forEach(function (d, i) { if (i === at) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    });
    dots.addEventListener('click', function (e) {
      var d = e.target.closest('[data-slide-to]');
      if (d) track.scrollTo({ left: (+d.getAttribute('data-slide-to')) * width(), behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* narrow screens: the pill of this page starts in view */
  $$('.m-pills__list').forEach(function (list) {
    var on = $('[aria-current]', list);
    if (!on || list.scrollWidth <= list.clientWidth) return;
    var a = on.getBoundingClientRect(), b = list.getBoundingClientRect();
    list.scrollLeft += a.left - b.left - (b.width - a.width) / 2;
  });

  /* ---------------- Sort + Filter. The address keeps the choice (?type=sativa&order=price), so a list can be shared
     and survives going back. On the menu home a sort reorders every row; a filter or a search shows one list. ------ */
  var menu = $('[data-menu]');
  var form = $('[data-filter-form]');
  if (menu && form) {
    var grid = $('[data-grid]', menu);
    var results = $('[data-results]', menu);
    var sections = $('[data-sections]', menu);
    var sorter = $('[data-sort]', menu);
    var checks = $$('input[type="checkbox"]', form);
    var GROUPS = checks.reduce(function (a, c) { if (a.indexOf(c.name) < 0) a.push(c.name); return a; }, []);
    var ranges = $$('[data-range]', form).map(function (box) {
      return {
        key: box.getAttribute('data-range'), lo: +box.getAttribute('data-lo'), hi: +box.getAttribute('data-hi'), box: box,
        pre: box.getAttribute('data-pre') || '', post: box.getAttribute('data-post') || '', label: box.getAttribute('data-label'),
        nums: [$('[data-num="lo"]', box), $('[data-num="hi"]', box)], sliders: [$('[data-slide-end="lo"]', box), $('[data-slide-end="hi"]', box)]
      };
    });
    var has = function (arr, v) { return arr.indexOf(v) !== -1; };
    var itemOf = function (el) {
      var g = function (k) { return el.getAttribute('data-' + k) || ''; };
      return {
        el: el, n: +g('n'), cat: [g('cat')], sub: g('sub').split(' '), brand: [g('brand')], type: [g('type')], weight: [g('weight')], sale: g('was') ? ['1'] : [],
        price: +g('price') / 100, thc: g('thc') ? +g('thc') : null, q: ' ' + g('q'), name: norm($('.m-card__name a', el).textContent)
      };
    };
    var items = $$(isHome ? '.m-sec:not(#recommended) [data-p]' : '[data-p]', isHome ? sections : grid).map(itemOf);
    var state = { q: '', order: '', lists: {}, spans: {} };
    GROUPS.forEach(function (k) { state.lists[k] = []; });

    var span = function (r, lo, hi) {
      lo = Math.max(r.lo, Math.min(r.hi, Math.round(lo)));
      hi = Math.max(r.lo, Math.min(r.hi, Math.round(hi)));
      if (isNaN(lo)) lo = r.lo;
      if (isNaN(hi)) hi = r.hi;
      if (lo > hi) { var t = lo; lo = hi; hi = t; }
      return lo === r.lo && hi === r.hi ? null : [lo, hi];
    };
    var fromAddress = function () {
      var u = new URLSearchParams(window.location.search);
      state.q = (u.get('q') || '').trim().slice(0, 80);
      var ord = u.get('order') || '';
      state.order = $$('option', sorter).some(function (o) { return o.value === ord; }) ? ord : '';
      GROUPS.forEach(function (k) {
        var want = (u.get(k) || '').split(',');
        state.lists[k] = checks.filter(function (c) { return c.name === k && has(want, c.value); }).map(function (c) { return c.value; });
      });
      ranges.forEach(function (r) { var m = /^(\d+)-(\d+)$/.exec(u.get(r.key) || ''); state.spans[r.key] = m ? span(r, +m[1], +m[2]) : null; });
      /* the header's brand links lead to #brand-<slug>: same as choosing that brand */
      var b = /^#brand-(.+)$/.exec(window.location.hash);
      if (isHome && b && checks.some(function (c) { return c.name === 'brand' && c.value === b[1]; })) { state.lists.brand = [b[1]]; toAddress(); }
    };
    var toAddress = function () {
      var u = new URLSearchParams();
      if (state.q) u.set('q', state.q);
      GROUPS.forEach(function (k) { if (state.lists[k].length) u.set(k, state.lists[k].join(',')); });
      ranges.forEach(function (r) { if (state.spans[r.key]) u.set(r.key, state.spans[r.key].join('-')); });
      if (state.order) u.set('order', state.order);
      var qs = u.toString().replace(/%2C/g, ',');
      window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : ''));
    };
    var filters = function () {
      return (state.q ? 1 : 0) + GROUPS.reduce(function (s, k) { return s + state.lists[k].length; }, 0) + ranges.filter(function (r) { return state.spans[r.key]; }).length;
    };
    var matches = function (it) {
      return hit(it.q, wordsOf(state.q)) && GROUPS.every(function (k) { var want = state.lists[k]; return !want.length || it[k].some(function (v) { return has(want, v); }); }) &&
        ranges.every(function (r) { var s = state.spans[r.key]; return !s || (it[r.key] != null && it[r.key] >= s[0] && it[r.key] <= s[1]); });
    };
    var compare = function () {
      var key = state.order.replace('-', '');
      var dir = state.order.charAt(0) === '-' ? -1 : 1;
      if (!key) return function (a, b) { return a.n - b.n; };
      return function (a, b) {
        var x = a[key], y = b[key];
        if (x === y) return a.n - b.n;
        if (x == null) return 1; /* no THC number on the label: always last */
        if (y == null) return -1;
        return (x < y ? -1 : 1) * dir;
      };
    };
    var chip = function (words, drop) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'chip m-active__x';
      b.innerHTML = $('[data-close] svg', form).outerHTML;
      b.insertBefore(doc.createTextNode(words), b.firstChild);
      b.setAttribute('aria-label', 'Remove filter: ' + words);
      b.addEventListener('click', function () {
        var at = $$('button', chips).indexOf(b);
        drop();
        change();
        var left = $$('button', chips);
        (left[Math.min(at, left.length - 1)] || $('[data-open="m-filter"]', menu)).focus();
      });
      return b;
    };
    var chips = $('[data-active]', menu);
    var paint = function () {
      var n = filters();
      var list = items.filter(matches).sort(compare());
      if (isHome) {
        root.classList.toggle('m-filtering', n > 0);
        results.hidden = !n;
        sections.hidden = n > 0;
        if (n) grid.replaceChildren.apply(grid, list.map(function (it) { return it.copy || (it.copy = it.el.cloneNode(true)); }));
        else rows.forEach(function (r) {
          var by = compare();
          var sorted = Array.prototype.slice.call(r.list.children).map(itemOf).sort(by).map(function (it) { return it.el; });
          if (sorted.some(function (el, i) { return r.list.children[i] !== el; })) { r.list.append.apply(r.list, sorted); r.list.scrollLeft = 0; }
          r.refresh();
        });
      } else {
        grid.replaceChildren.apply(grid, list.map(function (it) { return it.el; }));
      }
      text($('[data-count]', menu), count(list.length, 'product'));
      $('[data-none]', menu).hidden = list.length > 0;
      grid.hidden = !list.length;
      text($('[data-show]', form), list.length ? 'Show ' + count(list.length, 'product') : 'No products match');
      text($('[data-menu-status]', menu), count(isHome && !n ? items.length : list.length, 'product'));
      $$('[data-filter-count]').forEach(function (b) { b.hidden = !n; text(b, n ? String(n) : ''); });
      /* the controls follow the state, wherever the change came from */
      sorter.value = state.order;
      checks.forEach(function (c) { c.checked = has(state.lists[c.name], c.value); });
      ranges.forEach(function (r) {
        var s = state.spans[r.key] || [r.lo, r.hi];
        [0, 1].forEach(function (i) { r.nums[i].value = s[i]; r.sliders[i].value = s[i]; });
        r.box.style.setProperty('--from', ((s[0] - r.lo) / (r.hi - r.lo || 1) * 100) + '%');
        r.box.style.setProperty('--to', ((s[1] - r.lo) / (r.hi - r.lo || 1) * 100) + '%');
      });
      $$('[data-sub-link]').forEach(function (a) {
        var k = a.getAttribute('data-sub-link');
        var on = k === 'all' ? !state.lists.sub.length : has(state.lists.sub, k);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      /* what is on, as chips that take it off again (a format chosen by its pill is already shown by the pill) */
      var bits = [];
      if (state.q) bits.push(chip('“' + state.q + '”', function () { state.q = ''; }));
      checks.forEach(function (c) { if (c.checked && c.name !== 'sub') bits.push(chip(c.getAttribute('data-label'), function () { state.lists[c.name] = state.lists[c.name].filter(function (v) { return v !== c.value; }); })); });
      ranges.forEach(function (r) { var s = state.spans[r.key]; if (s) bits.push(chip(r.label + ' ' + r.pre + s[0] + r.post + ' to ' + r.pre + s[1] + r.post, function () { state.spans[r.key] = null; })); });
      chips.replaceChildren.apply(chips, bits);
      chips.hidden = !bits.length;
      paintBadges();
    };
    var change = function () { toAddress(); paint(); };
    /* after a change made away from the list, the list comes into view; closing a panel unchanged never moves the page */
    var toList = function () {
      var top = menu.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.5) menu.scrollIntoView({ behavior: 'auto', block: 'start' });
    };
    var clear = function () {
      state.q = '';
      GROUPS.forEach(function (k) { state.lists[k] = []; });
      ranges.forEach(function (r) { state.spans[r.key] = null; });
    };

    sorter.addEventListener('change', function () { state.order = sorter.value; change(); });
    form.addEventListener('change', function (e) {
      var c = e.target;
      if (c.type === 'checkbox') {
        state.lists[c.name] = checks.filter(function (x) { return x.name === c.name && x.checked; }).map(function (x) { return x.value; });
        change();
        toList();
      }
    });
    ranges.forEach(function (r) {
      var read = function (pair, i) {
        var v = [parseFloat(pair[0].value), parseFloat(pair[1].value)];
        if (v[0] > v[1]) v[i] = v[1 - i]; /* the handle being moved stops at the other one */
        state.spans[r.key] = span(r, v[0], v[1]);
        change();
        toList();
      };
      r.sliders.forEach(function (s, i) { s.addEventListener('input', function () { read(r.sliders, i); }); });
      r.nums.forEach(function (s, i) { s.addEventListener('change', function () { read(r.nums, i); }); });
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); closePanel(form.closest('dialog')); });
    doc.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : e.target.parentElement;
      if (!t) return;
      if (t.closest('[data-clear]')) { clear(); change(); toList(); if (!form.contains(t)) $('[data-open="m-filter"]', menu).focus({ preventScroll: true }); return; }
      var sub = t.closest('[data-sub-link]');
      var brand = t.closest('[data-brand-link]');
      if (!(sub || brand) || !plain(e)) return;
      e.preventDefault();
      if (sub) state.lists.sub = sub.getAttribute('data-sub-link') === 'all' ? [] : [sub.getAttribute('data-sub-link')];
      else state.lists.brand = [brand.getAttribute('data-brand-link')];
      change();
      if (brand) { toList(); $('[data-open="m-filter"]', menu).focus({ preventScroll: true }); }
    });
    /* a search on the menu home stays on the page */
    if (isHome && search) {
      $('[data-search-form]', search).addEventListener('submit', function (e) {
        e.preventDefault();
        clear();
        state.q = field.value.trim().slice(0, 80);
        change();
        closePanel(search);
        toList();
      });
    }
    window.addEventListener('hashchange', function () { if (/^#brand-/.test(window.location.hash)) { fromAddress(); paint(); toList(); } });
    var byBrand = /^#brand-/.test(window.location.hash);
    fromAddress();
    if (filters() || state.order) paint();
    if (byBrand && filters()) toList();
  }

  paintBadges();
  root.classList.add('m-ready');
})();
