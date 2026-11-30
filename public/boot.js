// Runs before the app bundle (external, so the CSP needs no inline script).
//
// 1. Timestamp for main.jsx's minimum loader time; the pageshow reload handles
//    bfcache restores (back nav on mobile) where the loader was already gone.
// 2. Which site this is (same rules as src/shared/utils/site.js): it picks the
//    loading screen. collector.akashjames.com keeps the classic one; the
//    Versus sites (akashjames.com, gamify., veronica.) get the arcade one.
// 3. Real progress for the loading screen. The heavy first assets start here,
//    in parallel with the bundle: the loader's display face and, on the
//    design pages, the two portrait layers every screen draws first (plate +
//    subject of the shot the stage will pick). The stage then finds them in
//    the cache. Steps (weights): font 1, photo 2, app 2 (main.jsx ran),
//    stage 3 (all the stage's layers, via main.jsx), chat 3 (veronica: the
//    chat has mounted). main.jsx calls
//    __loaderStep('done') when it dismisses the loader.
(function () {
  'use strict';
  window.__LOADER_START = Date.now();
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
  if (window.__PRERENDER) return; // the snapshot keeps a clean loader

  var root = document.documentElement;
  var forced = location.search.match(/[?&]site=(gamify|collector|veronica)\b/);
  var host = location.hostname.match(/^(collector|veronica|gamify)\.akashjames\.com$/);
  var site = forced ? forced[1] : host ? host[1] : 'gamify';
  root.setAttribute('data-site', site);

  var hash = location.hash;
  var chat = site === 'veronica' || hash.indexOf('#/chat') === 0;
  var labIndex = /^#\/lab(\/bench)?\/?$/.test(hash);
  var design = !chat && !/^#\/(lab|classic)/.test(hash);

  var weights = { font: 1, app: 2 };
  if (site === 'veronica') weights.chat = 3;
  if (design) weights.photo = 2;
  if (!chat && !labIndex) weights.stage = 3;
  root.setAttribute('data-ld', Object.keys(weights).join(' '));
  var got = {};
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var queued = false;
  function paint() {
    queued = false;
    var el = document.getElementById('loader');
    if (!el) return;
    var sum = 0, total = 0;
    for (var k in weights) { total += weights[k]; sum += weights[k] * Math.min(1, got[k] || 0); }
    var p = total ? sum / total : 0;
    el.style.setProperty('--ld-p', p.toFixed(3));
    var n = el.querySelector('.ld-vs-pct');
    if (n) n.textContent = ('00' + Math.round(p * 100)).slice(-3);
    var bar = el.querySelector('.loader-bar-fill');
    if (bar) { bar.style.animation = 'none'; bar.style.width = (p * 100).toFixed(1) + '%'; }
    var rows = el.querySelectorAll('[data-step]');
    for (var i = 0; i < rows.length; i++) {
      if ((got[rows[i].getAttribute('data-step')] || 0) >= 1) rows[i].classList.add('is-ok');
    }
  }
  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || setTimeout)(paint);
  }

  // Returns how long main.jsx should hold the finished screen (the FIGHT! beat).
  window.__loaderStep = function (step, value) {
    if (step === 'done') {
      for (var k in weights) got[k] = 1;
      paint();
      var el = document.getElementById('loader');
      if (el) el.classList.add('is-done');
      return site === 'collector' || reduced ? 0 : 420;
    }
    if (!(step in weights)) return 0;
    got[step] = Math.max(got[step] || 0, value || 0);
    schedule();
    return 0;
  };
  document.addEventListener('DOMContentLoaded', paint);

  // The display face: the Versus loader's, or Clash Display for the classic
  // loader (collector) and the classic page. Versus never uses Clash.
  var classic = site === 'collector' || hash.indexOf('#/classic') === 0;
  var face = site === 'collector' ? '600 1em "Clash Display"' : '900 1em "VS Loader"';
  function preload(href) {
    var l = document.createElement('link');
    l.rel = 'preload'; l.as = 'font'; l.type = 'font/woff2'; l.crossOrigin = 'anonymous'; l.href = href;
    document.head.appendChild(l);
  }
  if (site !== 'collector') preload('/fonts/versus/BigShouldersDisplay-Variable-latin.woff2');
  if (classic) preload('/fonts/ClashDisplay-Variable.woff2');
  var fontDone = function () { window.__loaderStep('font', 1); };
  if (document.fonts && document.fonts.load) document.fonts.load(face).then(fontDone, fontDone);
  else fontDone();
  setTimeout(fontDone, 3000);

  // The portrait shot the stage will pick (portraitSets.js: tall below the
  // two shots' mean aspect ratio, 1.1544), its first two layers.
  if (design) {
    var set = window.innerWidth / Math.max(1, window.innerHeight) < 1.1544 ? 'tall' : 'wide';
    ['plate.webp', 'subject.webp'].forEach(function (f) {
      var img = new Image();
      var one = function () { got.photo = (got.photo || 0) + 0.5; schedule(); };
      img.onload = one; img.onerror = one;
      img.src = '/portrait/' + set + '/' + f;
    });
  }
})();
