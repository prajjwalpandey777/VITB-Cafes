/* ════════════════════════════════════════════════════════════════
   VITB CAFÉS — UI ENHANCEMENTS  (presentation only)

   • Does NOT read, write or call any app logic, API, rating data or
     storage. It only watches the DOM that index.html already builds and
     adds visual behaviour (particles, reveal, tilt, count-up, nav
     indicator, modal focus handling).
   • Every feature is wrapped in safe() — if one fails, the app and the
     other features keep working. Removing this file entirely leaves a
     fully functional site.
   • Respects prefers-reduced-motion and pauses work when off-screen.
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement;
  var $  = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  function safe(name, fn) { try { fn(); } catch (e) { if (window.console) console.warn('[ui-enhance] ' + name + ':', e); } }

  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = mqReduce.matches;
  var onReduceChange = [];
  function watchReduce(e) { reduce = e.matches; onReduceChange.forEach(function (fn) { safe('reduce', function () { fn(reduce); }); }); }
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', watchReduce);
  else if (mqReduce.addListener) mqReduce.addListener(watchReduce);

  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var hasMO = 'MutationObserver' in window;

  /* ───────────────── scroll-linked effects (one rAF-throttled handler) ───────────────── */
  var hero = $('.hero'), heroFx = $('.hero-fx'), navWrap = $('#nav-wrap');
  var progress = $('#scroll-progress'), amb1 = $('.amb.a1'), amb2 = $('.amb.a2');
  var scrollTick = false;

  function onScrollFrame() {
    scrollTick = false;
    var y = window.pageYOffset || root.scrollTop || 0;

    if (progress) {
      var max = Math.max(1, root.scrollHeight - window.innerHeight);
      progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, y / max)).toFixed(4) + ')';
    }
    if (navWrap) {
      var stuck = navWrap.getBoundingClientRect().top <= 1;
      if (stuck !== navWrap.classList.contains('stuck')) navWrap.classList.toggle('stuck', stuck);
    }
    if (!reduce) {
      // uses the independent `translate` property so it never fights the CSS drift animations
      if (amb1) amb1.style.translate = '0 ' + (y * -0.06).toFixed(1) + 'px';
      if (amb2) amb2.style.translate = '0 ' + (y * -0.03).toFixed(1) + 'px';
      if (heroFx && hero && y < hero.offsetHeight) heroFx.style.translate = '0 ' + (y * 0.22).toFixed(1) + 'px';
    }
  }
  function requestScrollFrame() { if (!scrollTick) { scrollTick = true; window.requestAnimationFrame(onScrollFrame); } }
  safe('scroll', function () {
    window.addEventListener('scroll', requestScrollFrame, { passive: true });
    window.addEventListener('resize', requestScrollFrame, { passive: true });
    onScrollFrame();
    onReduceChange.push(function (r) {
      if (r) { [amb1, amb2, heroFx].forEach(function (el) { if (el) el.style.translate = ''; }); }
      else requestScrollFrame();
    });
  });

  /* ───────────────── hero: particles + pause when off-screen ───────────────── */
  var particles = { start: function () {}, stop: function () {} };

  safe('particles', function () {
    var cv = $('#hero-canvas');
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = 0, h = 0, pts = [], raf = 0, running = false, last = 0;
    var heroVisible = true;

    function sprite(rgb) {
      var c = doc.createElement('canvas'); c.width = c.height = 32;
      var g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(' + rgb + ',1)');
      gr.addColorStop(0.25, 'rgba(' + rgb + ',.5)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      return c;
    }
    // mostly orange/amber, green only as an occasional accent
    var sprites = [sprite('255,138,36'), sprite('255,181,71'), sprite('61,220,132')];

    function build() {
      var n = Math.round(Math.min(w < 600 ? 26 : 52, (w * h) / 21000));
      pts = [];
      for (var i = 0; i < n; i++) {
        var r = Math.random();
        pts.push({
          x: Math.random() * w, y: Math.random() * h,
          vx: (Math.random() - 0.5) * 9, vy: -2 - Math.random() * 9,   // px/s, gentle upward drift
          s: 8 + Math.random() * 16,
          a: 0.35 + Math.random() * 0.5,
          k: r < 0.55 ? 0 : (r < 0.88 ? 1 : 2),
          tw: 0.6 + Math.random() * 1.4, ph: Math.random() * 6.28
        });
      }
    }
    function resize() {
      var rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      w = rect.width; h = rect.height;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
      if (!running) draw(0, 0);   // keep a still frame when paused
    }
    function draw(ts, dt) {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < -20) p.x = w + 20; else if (p.x > w + 20) p.x = -20;
        if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
        ctx.globalAlpha = p.a * (0.65 + 0.35 * Math.sin(ts / 1000 * p.tw + p.ph));
        ctx.drawImage(sprites[p.k], p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
      }
      ctx.globalAlpha = 1;
    }
    function tick(ts) {
      if (!running) return;
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
      last = ts;
      draw(ts, dt);
      raf = window.requestAnimationFrame(tick);
    }
    function start() {
      if (running || reduce || doc.hidden || !heroVisible) return;
      running = true; last = 0; raf = window.requestAnimationFrame(tick);
    }
    function stop() { running = false; if (raf) window.cancelAnimationFrame(raf); raf = 0; }
    particles.start = function (v) { if (typeof v === 'boolean') heroVisible = v; start(); };
    particles.stop = function (v) { if (typeof v === 'boolean') heroVisible = v; stop(); };

    var rt = 0;
    function onResize() { clearTimeout(rt); rt = setTimeout(resize, 150); }
    if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(cv);
    else window.addEventListener('resize', onResize);

    doc.addEventListener('visibilitychange', function () { if (doc.hidden) stop(); else start(); });
    onReduceChange.push(function (r) { if (r) { stop(); ctx.clearRect(0, 0, w, h); } else start(); });

    resize();
    start();
  });

  safe('hero-visibility', function () {
    if (!hero || !hasIO) return;
    new IntersectionObserver(function (entries) {
      var vis = entries[0].isIntersecting;
      hero.classList.toggle('is-paused', !vis);
      if (vis) particles.start(true); else particles.stop(false);
    }, { threshold: 0 }).observe(hero);
  });

  /* ───────────────── nav: brand, sliding indicator, tab semantics ───────────────── */
  safe('nav', function () {
    var tabs = $('#cafe-tabs'), ind = $('#nav-indicator'), brand = $('#nav-brand');
    if (!tabs || !navWrap) return;

    if (brand) brand.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });

    tabs.setAttribute('role', 'tablist');

    function syncTabs() {
      $$('.cafe-tab', tabs).forEach(function (t) {
        var on = t.classList.contains('active');
        t.setAttribute('role', 'tab');
        t.setAttribute('tabindex', '0');
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        if (t.dataset && t.dataset.id) t.setAttribute('aria-controls', 'sec_' + t.dataset.id);
      });
    }
    function moveIndicator() {
      if (!ind) return;
      var t = $('.cafe-tab.active', tabs);
      if (!t) { navWrap.classList.remove('has-ind'); return; }
      var wr = navWrap.getBoundingClientRect(), br = tabs.getBoundingClientRect(), tr = t.getBoundingClientRect();
      var pad = 16;
      var left = Math.max(tr.left + pad, br.left), right = Math.min(tr.right - pad, br.right);
      if (right - left < 8) { navWrap.classList.remove('has-ind'); return; }
      ind.style.width = (right - left) + 'px';
      ind.style.transform = 'translateX(' + (left - wr.left) + 'px)';
      navWrap.classList.add('has-ind');
    }
    function revealActive() {
      var t = $('.cafe-tab.active', tabs);
      if (!t || tabs.scrollWidth <= tabs.clientWidth + 1) return;
      var br = tabs.getBoundingClientRect(), tr = t.getBoundingClientRect();
      var delta = (tr.left + tr.width / 2) - (br.left + br.width / 2);
      if (Math.abs(delta) > 4) tabs.scrollBy({ left: delta, behavior: reduce ? 'auto' : 'smooth' });
    }
    var q = 0;
    function schedule() { if (q) return; q = window.requestAnimationFrame(function () { q = 0; moveIndicator(); }); }

    if (hasMO) {
      new MutationObserver(function (recs) {
        var rebuilt = recs.some(function (r) { return r.type === 'childList'; });
        syncTabs();
        schedule();
        if (!rebuilt) revealActive();
      }).observe(tabs, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    tabs.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(schedule);
    // keyboard: Enter/Space activate, arrows move focus between tabs
    tabs.addEventListener('keydown', function (e) {
      var t = e.target.closest && e.target.closest('.cafe-tab');
      if (!t) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t.click(); return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        var list = $$('.cafe-tab', tabs), i = list.indexOf(t);
        var n = list[(i + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
        if (n) { e.preventDefault(); n.focus(); }
      }
    });
    syncTabs();
    schedule();
  });

  /* ───────────────── menu cards: per-café lighting + one-time scroll reveal ───────────────── */
  safe('cards', function () {
    var cc = $('#cafes-container');
    if (!cc || !hasMO) return;

    var seen = Object.create(null);           // card ids that already played their entrance
    function resetSeen() { seen = Object.create(null); }

    // a *user* choosing a café / category / price starts a fresh reveal; programmatic re-renders do not
    doc.addEventListener('click', function (e) {
      if (!e.isTrusted || !e.target.closest) return;
      if (e.target.closest('.cat-btn') || e.target.closest('.cafe-tab')) resetSeen();
    }, true);
    doc.addEventListener('change', function (e) {
      if (e.isTrusted && e.target && e.target.classList && e.target.classList.contains('pf-checkbox')) resetSeen();
    }, true);

    var io = null;
    if (hasIO) {
      io = new IntersectionObserver(function (entries) {
        var vis = entries.filter(function (en) { return en.isIntersecting; });
        vis.sort(function (a, b) {
          var ra = a.boundingClientRect, rb = b.boundingClientRect;
          return (Math.round(ra.top / 8) - Math.round(rb.top / 8)) || (ra.left - rb.left);
        });
        vis.forEach(function (en, i) {
          var c = en.target;
          io.unobserve(c);
          if (c.id) seen[c.id] = 1;
          reveal(c, Math.min(i, 10) * 55);
        });
      }, { rootMargin: '0px 0px -5% 0px', threshold: 0.06 });
    }
    function reveal(c, delay) {
      if (reduce) { c.classList.remove('rv'); return; }
      c.style.setProperty('--d', delay + 'ms');
      c.classList.remove('rv');
      c.classList.add('rv-in');
      var done = function (ev) {
        if (ev && ev.target !== c) return;
        c.classList.remove('rv-in');
        c.style.removeProperty('--d');
        c.removeEventListener('animationend', done);
      };
      c.addEventListener('animationend', done);
      setTimeout(done, delay + 900);   // safety net
    }
    function prep(c) {
      if (!io || reduce || (c.id && seen[c.id])) return;
      c.classList.add('rv');
      io.observe(c);
    }
    function syncAccents() {
      $$('.cafe-section', cc).forEach(function (sec) {
        var h = $('.cafe-hdr', sec);
        var v = h && h.style.getPropertyValue('--cafe-accent');
        if (v) sec.style.setProperty('--cafe-accent', v.trim());
      });
    }

    new MutationObserver(function (recs) {
      recs.forEach(function (r) {
        r.removedNodes.forEach(function (n) {
          if (!io || n.nodeType !== 1) return;
          if (n.matches && n.matches('.item-card')) io.unobserve(n);
          if (n.querySelectorAll) $$('.item-card', n).forEach(function (c) { io.unobserve(c); });
        });
        r.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1) return;
          if (n.matches && n.matches('.item-card')) prep(n);
          else if (n.querySelectorAll) $$('.item-card', n).forEach(prep);
        });
      });
      syncAccents();
    }).observe(cc, { childList: true, subtree: true });

    $$('.item-card', cc).forEach(prep);
    syncAccents();

    onReduceChange.push(function (r) { if (r) $$('.item-card.rv', cc).forEach(function (c) { c.classList.remove('rv'); }); });
  });

  /* ───────────────── pointer light + subtle tilt (mouse/trackpad only) ───────────────── */
  safe('pointer', function () {
    if (!finePointer) return;
    var ev = null, raf = 0, last = null;
    var SEL = '.item-card,.result-card';

    function clear(t) { if (!t) return; t.style.removeProperty('--rx'); t.style.removeProperty('--ry'); }
    function frame() {
      raf = 0;
      var e = ev; if (!e) return;
      var t = e.target && e.target.closest ? e.target.closest(SEL) : null;
      if (last && last !== t) clear(last);
      last = t;
      if (!t) return;
      var r = t.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      t.style.setProperty('--mx', x + 'px');
      t.style.setProperty('--my', y + 'px');
      if (!reduce && t.classList.contains('item-card')) {
        t.style.setProperty('--ry', ((x / r.width - 0.5) * 6).toFixed(2) + 'deg');
        t.style.setProperty('--rx', ((y / r.height - 0.5) * -6).toFixed(2) + 'deg');
      }
    }
    doc.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      ev = e;
      if (!raf) raf = window.requestAnimationFrame(frame);
    }, { passive: true });
    root.addEventListener('pointerleave', function () { clear(last); last = null; });
  });

  /* ───────────────── stats: count-up whenever the live number changes ───────────────── */
  safe('count-up', function () {
    if (!hasMO) return;
    $$('.stat-n').forEach(function (el) {
      var cur = /^\d+$/.test(el.textContent.trim()) ? parseInt(el.textContent, 10) : 0;
      var target = cur, raf = 0, mo;

      function write(v) { el.textContent = String(v); if (mo) mo.takeRecords(); }
      function run(from, to) {
        if (raf) window.cancelAnimationFrame(raf);
        if (reduce || from === to) { cur = to; write(to); return; }
        var dur = Math.min(1500, 450 + Math.abs(to - from) * 2.2), t0 = 0;
        (function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
          cur = Math.round(from + (to - from) * e);
          write(cur);
          if (p < 1) raf = window.requestAnimationFrame(step); else { raf = 0; cur = to; write(to); }
        })(performance.now());
      }
      mo = new MutationObserver(function () {
        var txt = el.textContent.trim();
        if (!/^\d+$/.test(txt)) {                    // placeholder states such as "—" or "…"
          if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
          cur = 0; target = 0; return;
        }
        var n = parseInt(txt, 10);
        if (raf && n === target) return;             // the app re-wrote the same final value mid-animation
        if (!raf && n === cur) return;
        target = n;
        run(cur, n);
      });
      mo.observe(el, { childList: true, characterData: true, subtree: true });
    });
  });

  /* ───────────────── feedback section: reveal on scroll ───────────────── */
  safe('reveal-sections', function () {
    if (!hasIO) return;
    var els = $$('.fb-center, .fb-card');
    if (!els.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        en.target.style.transitionDelay = en.target.classList.contains('fb-card') ? '.12s' : '0s';
        en.target.classList.add('rv-in');
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) {
      if (reduce) return;
      el.classList.add('rv-sec');
      io.observe(el);
    });
  });

  /* ───────────────── modals: Esc, focus handling, steady layout while fading out ───────────────── */
  safe('modals', function () {
    var rate = $('#overlay'), about = $('#about-overlay'), dish = $('#overlay .modal');
    var opener = null;

    function focusables(scope) {
      return $$('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', scope)
        .filter(function (el) { return el.offsetWidth || el.offsetHeight || el.getClientRects().length; });
    }
    function watch(ov, firstSel) {
      if (!ov || !hasMO) return;
      var wasOpen = ov.classList.contains('open');
      new MutationObserver(function () {
        var open = ov.classList.contains('open');
        if (open === wasOpen) return;
        wasOpen = open;
        if (open) {
          opener = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : null;
          var first = $(firstSel, ov);
          if (first) window.setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (_) {} }, 30);
        } else if (opener && doc.contains(opener)) {
          try { opener.focus({ preventScroll: true }); } catch (_) {}
          opener = null;
        }
      }).observe(ov, { attributes: true, attributeFilter: ['class'] });
    }
    watch(rate, '#m-close');
    watch(about, '#about-close');

    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (rate && rate.classList.contains('open')) { var c = $('#m-close'); if (c) c.click(); return; }
        if (about && about.classList.contains('open')) { var a = $('#about-close'); if (a) a.click(); return; }
        var dd = $('#hbg-dd.open'), hb = $('#hbg-btn');
        if (dd && hb) { hb.click(); hb.focus(); }
        return;
      }
      if (e.key !== 'Tab') return;
      var ov = (rate && rate.classList.contains('open')) ? rate : (about && about.classList.contains('open')) ? about : null;
      if (!ov) return;
      var list = focusables(ov);
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (!ov.contains(doc.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // closeModal() drops .view-mode in the same tick it hides the dialog; keep it until the next
    // openModal() so the layout does not jump while the closing animation plays.
    if (dish && rate && hasMO) {
      new MutationObserver(function (recs) {
        recs.forEach(function (r) {
          var had = (r.oldValue || '').split(/\s+/).indexOf('view-mode') > -1;
          if (had && !dish.classList.contains('view-mode') && !rate.classList.contains('open')) dish.classList.add('view-mode');
        });
      }).observe(dish, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    }
  });

  /* ───────────────── history: Back button / swipe-back moves between screens ─────────────────
     The app is a single page, so the browser had no earlier entry to go back to and Back left the
     site. This gives every "screen" its own history entry (state only — the URL does not change):
       • choosing a café tab            • opening the search results
       • the rating / view dialog       • the About dialog
       • the quick-links menu           • the price-range menu
     Back (browser, Android button, iOS/Android swipe) undoes the latest step; Forward redoes
     tabs/search. On the very first screen Back leaves the site, as with any normal website — the
     page deliberately never traps the visitor. App logic is untouched: this only listens to the DOM
     and presses the app's own close/tab/search controls. */
  safe('history', function () {
    if (!window.history || !history.pushState || !hasMO) return;
    var tabsBox = $('#cafe-tabs'), sv = $('#search-view'), si = $('#search-input');
    var ovRate = $('#overlay'), ovAbout = $('#about-overlay'), dd = $('#hbg-dd'), pf = $('#pf-dropdown');
    if (!tabsBox || !sv || !si) return;
    try { history.scrollRestoration = 'manual'; } catch (_) {}

    var busy = false, selfPop = false, queued = false, qTimer = 0, popGuard = 0;

    function activeTab() { var t = $('.cafe-tab.active', tabsBox); return t && t.dataset ? t.dataset.id : ''; }
    function is(el) { return !!el && el.classList.contains('open'); }
    function layerNow() { return is(ovRate) ? 'modal' : is(ovAbout) ? 'about' : is(dd) ? 'menu' : is(pf) ? 'price' : ''; }
    function readUI() { return { tab: activeTab(), q: sv.classList.contains('on') ? (si.value || '').trim() : '', layer: layerNow() }; }
    function cur() { var s = history.state; return s && s.vitb ? s : null; }
    function mk(o, idx, y) { return { vitb: 1, idx: idx, tab: o.tab, q: o.q, layer: o.layer, y: y || 0 }; }
    function upd(h, patch) { var r = {}, k; for (k in h) r[k] = h[k]; for (k in patch) r[k] = patch[k]; return r; }
    function popBack() {
      selfPop = true;
      clearTimeout(popGuard);
      popGuard = setTimeout(function () { selfPop = false; schedule(); }, 700);   // safety net
      history.back();
    }

    function reconcile() {
      queued = false;
      if (busy || selfPop) return;
      var h = cur(); if (!h) return;
      var ui = readUI(); if (!ui.tab) return;            // tabs are mid-rebuild
      var y = window.pageYOffset || 0;

      // overlays: opening pushes an entry, closing from the UI pops it
      if (ui.layer !== h.layer) {
        if (ui.layer && !h.layer) {
          history.replaceState(upd(h, { y: y }), '');
          history.pushState(mk({ tab: h.tab, q: h.q, layer: ui.layer }, h.idx + 1, 0), '');
        } else if (!ui.layer && h.layer) {
          if (h.idx > 0) popBack(); else history.replaceState(mk({ tab: h.tab, q: h.q, layer: '' }, h.idx, h.y), '');
        } else {
          history.replaceState(upd(h, { layer: ui.layer }), '');
        }
        return;
      }
      if (ui.layer) return;                              // a dialog is open: wait for it to close

      var tabChanged = ui.tab !== h.tab, qOpen = !!ui.q, hOpen = !!h.q;
      if (!tabChanged && qOpen === hOpen) {
        if (qOpen && ui.q !== h.q) {                     // still searching: keep the latest query (throttled)
          clearTimeout(qTimer);
          qTimer = setTimeout(function () {
            var h2 = cur(), u2 = readUI();
            if (h2 && !h2.layer && !u2.layer && u2.q && h2.q && u2.tab === h2.tab && u2.q !== h2.q) history.replaceState(upd(h2, { q: u2.q }), '');
          }, 500);
        }
        return;
      }
      if (!tabChanged && !qOpen && hOpen) {              // search cleared on the same café
        if (h.idx > 0) popBack(); else history.replaceState(upd(h, { q: '' }), '');
        return;
      }
      // a new screen: another café, or search results opened
      history.replaceState(upd(h, { y: y }), '');
      history.pushState(mk(ui, h.idx + 1, 0), '');
    }
    function schedule() { if (queued) return; queued = true; Promise.resolve().then(reconcile); }

    function closeLayersExcept(keep) {
      if (is(ovRate) && keep !== 'modal') { var m = $('#m-close'); if (m) m.click(); }
      if (is(ovAbout) && keep !== 'about') { var a = $('#about-close'); if (a) a.click(); }
      if (is(dd) && keep !== 'menu') { var b = $('#hbg-btn'); if (b) b.click(); }
      if (is(pf) && keep !== 'price') doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }
    function apply(T) {
      busy = true;
      try {
        closeLayersExcept(T.layer);
        var ui = readUI();
        if (T.tab && T.tab !== ui.tab) {
          var tb = $('.cafe-tab[data-id="' + T.tab + '"]', tabsBox);
          if (tb) tb.click();                              // the app's own tab handler (also leaves search)
        }
        var qNow = sv.classList.contains('on') ? (si.value || '').trim() : '';
        if ((T.q || '') !== qNow) {
          si.value = T.q || '';
          si.dispatchEvent(new Event('input', { bubbles: true }));   // the app's own search handler
          if (!T.q && si.blur) si.blur();
        }
      } catch (err) { if (window.console) console.warn('[ui-enhance] history apply:', err); }
      setTimeout(function () {
        busy = false;
        var h = cur();
        if (h && h.layer && !layerNow()) history.replaceState(upd(h, { layer: '' }), '');   // dialogs cannot be re-created by Forward
        try { window.scrollTo({ top: T.y || 0, behavior: 'instant' }); } catch (_) { window.scrollTo(0, T.y || 0); }
        schedule();
      }, 0);
    }

    window.addEventListener('popstate', function (e) {
      var T = e.state && e.state.vitb ? e.state : null;
      if (selfPop) { selfPop = false; clearTimeout(popGuard); schedule(); return; }
      if (!T) return;
      apply(T);
    });

    var first = readUI(), prev = cur();
    history.replaceState(mk({ tab: first.tab, q: first.q, layer: '' }, prev ? prev.idx : 0, 0), '');

    var mo = new MutationObserver(schedule);
    mo.observe(tabsBox, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    mo.observe(sv, { attributes: true, attributeFilter: ['class'] });
    [ovRate, ovAbout, dd, pf].forEach(function (el) { if (el) mo.observe(el, { attributes: true, attributeFilter: ['class'] }); });
    si.addEventListener('input', schedule);
  });
   
  /* ───────────────── theme switch: brief cross-fade ───────────────── */
  safe('theme', function () {
    var tg = $('#theme-toggle');
    if (!tg) return;
    var t = 0;
    tg.addEventListener('click', function () {
      if (reduce) return;
      root.classList.add('theme-switching');
      clearTimeout(t);
      t = setTimeout(function () { root.classList.remove('theme-switching'); }, 500);
    }, true);
  });
})();
