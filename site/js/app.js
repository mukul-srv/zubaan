/* Inside the app: the landing's phone shows the REAL app in a same-origin iframe, pointed at its demo routes
   (src/demoRoutes.ts). The screen index, the pinned scroll, the back/next buttons and the swipe dots all drive the same iframe
   by changing its hash. Without JavaScript (or with reduced data) the page shows still pictures of each screen instead.
   The framed app (?embed=1) never speaks by itself; the play button asks it to read the screen on show
   (postMessage, see src/services/speech/synthesis.ts) and pauses it on the next press. */
(function (root) {
  'use strict';
  var Z = root.Z = root.Z || {};
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var ORDER = ['home', 'listening', 'check', 'agree', 'sealed', 'hisaab', 'agreements', 'ask', 'verify'];
  /* landing screen name -> the app's demo route */
  var ROUTE = { home: 'dashboard', listening: 'listening', check: 'check', agree: 'agree', sealed: 'receipt', hisaab: 'hisaab', agreements: 'agreements', ask: 'ask', verify: 'verify' };
  var NAME = { home: 'Home', listening: 'Listening', check: 'Check terms', agree: 'Agree', sealed: 'Sealed receipt', hisaab: 'Hisaab', agreements: 'Agreements', ask: 'Ask', verify: 'Verify' };
  var UX = {
    home: 'Sunnu waits beside the title, ready for the next deal.',
    listening: 'Sunnu fills the screen and his speaker moves with your voice.',
    check: 'Sunnu stays small beside the button, out of the way of the terms.',
    agree: 'Sunnu leans toward whoever’s turn it is.',
    sealed: 'He celebrates once, then goes back beside the title.',
    hisaab: 'Sunnu keeps watch over the account from the corner.',
    agreements: 'Sunnu stays beside the title while you look through your agreements.',
    ask: 'Sunnu stays beside the title while you ask.',
    verify: 'Sunnu perks up when a receipt checks out and frowns when it does not.'
  };
  var CAP = {
    home: ['One figure, one action.', 'What is still to pay is the biggest thing on the screen. The one thing to do here is start talking.'],
    listening: ['The grille follows your real voice.', 'The phone listens and writes the words as you speak. The rings move with the real microphone level, never a made-up one.'],
    check: ['Read back, then fix.', 'The terms are read back in the language each person speaks. Anything wrong can be changed before going on.'],
    agree: ['Each person says yes, once.', 'Each person says haan in their own voice, and the app matches it to that person. Here the screen is shown with sample data.'],
    sealed: ['Sealed, and it can be checked.', 'The agreement is saved with a fingerprint of the terms, the consent and the audio. Sunnu celebrates once, then goes back to the header.'],
    hisaab: ['Every number is computed.', 'Earned, paid, advances, balance and the next payment day are worked out from confirmed rows, never typed in.'],
    agreements: ['Everything stays on this phone.', 'Search by name, work or amount. Sample agreements are tagged SAMPLE and can be removed with one tap.'],
    ask: ['Answers cannot invent a number.', 'Answers are fixed sentences filled from the account on the phone, so the helper cannot say a rupee figure the records do not hold.'],
    verify: ['Check what you were sent.', 'Paste a received receipt. It shows the terms match their fingerprint, that is, were not edited. It does not prove who made them.']
  };

  Z.initApp = function (ctx) {
    var gsap = root.gsap, reduce = ctx.reduce;
    var phone = $('#phone'), phoneScreen = $('#phoneScreen'), screensEl = $('#screens'), pin = $('#appPin');
    var frame = $('#appFrame'), openLink = $('#openScr'), idle = $('#frameGate'), hint = $('#frameHint');
    var shots = {}; ORDER.forEach(function (n) { shots[n] = $('[data-shot="' + n + '"]', screensEl); });
    var mqM = root.matchMedia('(max-width:760px)');
    var mqPin = root.matchMedia('(min-width:981px) and (prefers-reduced-motion: no-preference)');
    var APP = frame.getAttribute('data-app') || '/app';
    var cur = null, loaded = false, started = false, noFrame = false, gateTimer = 0;
    var say = $('#sayScr'), sayState = 'idle';
    var canSay = !!(root.speechSynthesis && root.SpeechSynthesisUtterance);

    /* reduced data or a save-data connection: keep the still pictures, no live app */
    var conn = root.navigator && (navigator.connection || navigator.mozConnection || navigator.webkitConnection);
    var lowData = !!(conn && conn.saveData) || (root.matchMedia && matchMedia('(prefers-reduced-data: reduce)').matches);

    function hashFor(name) { return '#/' + ROUTE[name]; }
    var EMBED = '?embed=1';
    function sendRoute(name) {
      if (!started || !loaded) return;
      try { var w = frame.contentWindow; if (w && w.location.hash !== hashFor(name)) w.location.hash = hashFor(name); }
      catch { frame.src = APP + EMBED + hashFor(name); }
    }
    function start() {
      if (started || noFrame || lowData) return;
      started = true;
      frame.addEventListener('load', function () {
        loaded = true; phone.classList.add('is-live');
        if (say) { say.hidden = !canSay; fit(); }
        setSay('idle');
        sendRoute(cur || 'home');
      });
      frame.src = APP + EMBED + hashFor(cur || 'home');
    }

    /* ---- play / pause: the app reads its current screen aloud only when asked ---- */
    function post(type) { try { frame.contentWindow.postMessage({ type: type }, root.location.origin); } catch { /* not loaded yet */ } }
    function setSay(state) {
      sayState = state;
      if (!say) return;
      var on = state === 'playing';
      say.setAttribute('aria-pressed', on ? 'true' : 'false');
      say.setAttribute('aria-label', on ? 'Pause the reading of this screen' : state === 'paused' ? 'Play: carry on reading this screen' : 'Play: read this screen aloud');
      $('.say-t', say).textContent = on ? 'Pause' : 'Play';
    }
    function stopSay() { if (sayState !== 'idle') { post('zubaan:stop'); setSay('idle'); } }
    if (say) {
      say.addEventListener('click', function () {
        if (!loaded) return;
        if (sayState === 'playing') { post('zubaan:pause'); setSay('paused'); } else { post('zubaan:speak'); setSay('playing'); }
      });
      root.addEventListener('message', function (e) {
        if (e.origin !== root.location.origin || e.source !== frame.contentWindow) return;
        if (e.data && e.data.type === 'zubaan:speech' && /^(idle|playing|paused)$/.test(e.data.state)) setSay(e.data.state);
      });
      /* scrolled away from the phone: stop talking */
      if ('IntersectionObserver' in root) new IntersectionObserver(function (es) { if (!es[0].isIntersecting) stopSay(); }).observe(phone);
    }
    /* start loading the app a little before the section arrives */
    if (lowData) { phone.classList.add('is-still'); frame.hidden = true; if (idle) idle.hidden = true; }
    else if ('IntersectionObserver' in root) {
      var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { start(); io.disconnect(); } }, { rootMargin: '900px 0px' });
      io.observe($('#app'));
    } else start();

    /* the phone is a pinned, scroll-driven demo on large screens: the app only takes the wheel/touch once it is clicked */
    function gateOn() { if (!idle) return; var on = mqPin.matches; idle.hidden = !on || lowData; if (hint) hint.hidden = !on || lowData; frame.classList.toggle('is-gated', on && !lowData); fit(); }
    function gateOff() { if (!idle) return; idle.hidden = true; if (hint) hint.hidden = true; frame.classList.remove('is-gated'); try { frame.contentWindow.focus(); } catch { /* cross-origin never happens here */ } }
    if (idle) {
      idle.addEventListener('click', gateOff);
      phone.addEventListener('pointerleave', function () { clearTimeout(gateTimer); gateTimer = setTimeout(gateOn, 250); });
      if (mqPin.addEventListener) mqPin.addEventListener('change', gateOn);
    }
    gateOn();

    /* ---- navigation ---- */
    function setIndex(i, frac) {
      $$('#idxList button').forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      var lis = $$('#idxList li'), li = lis[i], needle = $('#idxNeedle'), list = $('#idxList');
      if (!li) return;
      var h = li.offsetHeight, top = list.offsetTop + li.offsetTop + h / 2 - 1.5 + (frac || 0) * h;
      if (reduce || !gsap) needle.style.transform = 'translateY(' + top + 'px)'; else gsap.to(needle, { y: top, duration: 0.35, ease: 'back.out(1.8)', overwrite: true });
    }
    function updateCap(name) {
      var i = ORDER.indexOf(name), c = CAP[name];
      $('#capNo').textContent = ('0' + (i + 1)).slice(-2) + ' / 0' + ORDER.length;
      $('#capT').textContent = c[0]; $('#capP').textContent = c[1]; $('#capSlot').textContent = UX[name];
      $('#phoneName').textContent = NAME[name];
      frame.setAttribute('title', 'Zubaan app, live demo: ' + NAME[name] + ' screen, with sample data');
      if (openLink) openLink.setAttribute('href', APP + hashFor(name));
    }
    var dots = $('#swipeDots');
    dots.innerHTML = ORDER.map(function (n) { return '<button type="button" data-dot="' + n + '" aria-label="' + NAME[n] + '"><i></i><span>' + NAME[n] + '</span></button>'; }).join('');
    function updateDots(i) { $$('button', dots).forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
    function go(name, o) {
      o = o || {};
      if (!ROUTE[name] || name === cur) return;
      cur = name;
      stopSay();
      var i = ORDER.indexOf(name);
      ORDER.forEach(function (n) { shots[n].classList.toggle('is-cur', n === name); });
      if (!reduce && !o.fromScroll && gsap) gsap.fromTo(phoneScreen, { opacity: 0.55 }, { opacity: 1, duration: 0.25, ease: 'power2.out', clearProps: 'opacity' });
      sendRoute(name);
      setIndex(i, o.frac); updateCap(name); updateDots(i);
    }

    /* delegated clicks: index and dots */
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-go]'); if (!b) return;
      if (!$('#appIndex').contains(b)) return;
      go(b.getAttribute('data-go'));
    });
    $('#prevScr').addEventListener('click', function () { go(ORDER[Math.max(0, ORDER.indexOf(cur) - 1)]); });
    $('#nextScr').addEventListener('click', function () { go(ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(cur) + 1)]); });
    dots.addEventListener('click', function (e) { var b = e.target.closest('[data-dot]'); if (b) go(b.getAttribute('data-dot')); });
    $('#idxList').addEventListener('keydown', function (e) {
      var k = e.key, i = ORDER.indexOf(cur), n = null;
      if (k === 'ArrowDown') n = Math.min(ORDER.length - 1, i + 1); else if (k === 'ArrowUp') n = Math.max(0, i - 1); else return;
      e.preventDefault(); go(ORDER[n]); $$('#idxList button')[n].focus();
    });

    /* ---- fit the phone to the pinned viewport ---- */
    function fit() {
      if (mqM.matches) { phone.style.removeProperty('--ps'); return; }
      /* leave room for what sits under the phone (back/next, play, the link, the hint) */
      var under = 0;
      $$('#phoneWrap > *').forEach(function (el) { if (el !== phone && el.offsetHeight) under += el.offsetHeight + 14; });
      under = Math.max(54, under);
      var avail = root.innerHeight - 60 - (ctx.bandH ? ctx.bandH() : 96) - 6 - under;
      var ps = Math.max(0.5, Math.min(1, avail / 764));
      var cols = pin.clientWidth; if (cols < 980) ps = Math.min(ps, 0.9);
      if (phone.style.getPropertyValue('--ps') === ps.toFixed(3)) return;
      phone.style.setProperty('--ps', ps.toFixed(3));
      if (ctx.refresh) ctx.refresh();
    }
    root.addEventListener('resize', fit);
    cur = null; go('home');
    fit();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

    return {
      go: go, setHi: function () { }, order: ORDER, count: ORDER.length, fit: fit, updateLeader: function () { },
      current: function () { return cur; },
      setInView: function (v) { if (v) start(); },
      progress: function (p) {
        var n = ORDER.length, pos = Math.min(n - 0.001, Math.max(0, p * n)), i = Math.floor(pos);
        go(ORDER[i], { fromScroll: true, frac: 0 });
        var li = $$('#idxList li')[i], needle = $('#idxNeedle'), list = $('#idxList');
        if (li) { var h = li.offsetHeight, y = list.offsetTop + li.offsetTop + h * (pos - i) + h / 2 - 1.5; if (gsap) { gsap.killTweensOf(needle); gsap.set(needle, { y: y }); } }
      }
    };
  };
})(window);
