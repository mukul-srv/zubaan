/* M1 Sunnu: landing orchestration. Motion 3 on the landing; every hidden-until-animated state is set here, never in the stylesheet. */
(function (root) {
  'use strict';
  var Z = root.Z, html = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  html.classList.add('js');
  var reduce = !!(root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (reduce) html.classList.add('reduce');
  var gsap = root.gsap, ST = root.ScrollTrigger;
  var haveGsap = !!(gsap && ST);
  if (haveGsap) { gsap.registerPlugin(ST); if (root.Flip) gsap.registerPlugin(Flip); gsap.defaults({ ease: 'power3.out' }); }
  var mobile = function () { return root.matchMedia('(max-width:760px)').matches; };
  var bandEl = $('#band');
  var bandH = function () { return bandEl.offsetHeight || 96; };

  /* ---------- Sunnu: hero and try-it rigs ---------- */
  function stripStatic(svg) { $$('[data-part][transform]', svg).forEach(function (e) { e.removeAttribute('transform'); }); }
  function mountSunnu(svg, initial) {
    stripStatic(svg);
    var r = ZubaanRig.mount(svg, { states: SunnuArt.states, springs: { default: 'smooth' }, gaze: { radius: 9 }, initial: initial });
    r.gazeAuto(true); return r;
  }
  var heroSvg = $('#heroRadio'), trySvg = $('#tryRadio');
  var rigHero = mountSunnu(heroSvg, reduce ? 'attend' : 'sleep');
  var rigTry = mountSunnu(trySvg, 'idle');
  heroSvg.addEventListener('pointerdown', function () { rigHero.boop(); });
  trySvg.addEventListener('pointerdown', function () { rigTry.boop(); });
  var heroState = 'attend';
  function heroSet(s) { heroState = s; rigHero.set(s); }

  /* ---------- text helpers ---------- */
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }
  function setWords(el, text) { el.innerHTML = text.split(' ').map(function (w) { return '<span class="w">' + esc(w) + '</span>'; }).join(' '); }
  function wordsIn(el, delay) {
    if (reduce || !haveGsap) return;
    gsap.fromTo($$('.w', el), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, stagger: 0.055, delay: delay || 0, ease: 'back.out(1.5)', clearProps: 'transform,opacity' });
  }

  /* ---------- the tuning band: stations ---------- */
  var stWrap = $('#stations'), needle = $('#needle'), cur = Z.START, note = $('#tuneNote'), live = $('#live'), noteT = 0;
  stWrap.innerHTML = '';
  var stBtns = Z.LANGS.map(function (L, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'st'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === cur));
    b.setAttribute('lang', L.lang); b.setAttribute('data-i', i); b.tabIndex = i === cur ? 0 : -1;
    if (L.dir) b.setAttribute('dir', L.dir);
    b.textContent = L.name;
    if (L.en) b.setAttribute('aria-label', L.name + ', ' + L.en); else if (L.id === 'hl') b.setAttribute('aria-label', 'Hinglish');
    b.addEventListener('click', function () { tuneTo(i); });
    stWrap.appendChild(b); return b;
  });
  var wall = $('#langWall'); wall.innerHTML = '';
  var wallBtns = Z.LANGS.map(function (L, i) {
    var li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.textContent = L.name; b.setAttribute('lang', L.lang); b.setAttribute('aria-pressed', String(i === cur));
    if (L.dir) b.setAttribute('dir', L.dir);
    b.addEventListener('click', function () { tuneTo(i); });
    li.appendChild(b); wall.appendChild(li); return b;
  });
  var needleX = function (i) { var b = stBtns[i]; return b.offsetLeft + b.offsetWidth / 2; };
  function placeNeedle(i, instant) {
    if (mobile()) return;
    var x = needleX(i);
    if (instant || reduce || !haveGsap) { needle.style.transform = 'translateX(' + x + 'px)'; if (haveGsap) gsap.set(needle, { x: x }); }
    else gsap.to(needle, { x: x, duration: 0.55, ease: 'back.out(1.6)', overwrite: true });
  }
  var programmatic = 0;
  function centerStation(i, smooth) {
    if (!mobile()) return;
    programmatic = Date.now();
    var b = stBtns[i], target = b.offsetLeft + b.offsetWidth / 2 - stWrap.clientWidth / 2;
    stWrap.scrollTo({ left: target, behavior: smooth && !reduce ? 'smooth' : 'auto' });
  }

  function wipe(onMid) {
    var st = $('#static'), band = $('.static-band', st);
    if (reduce || !haveGsap) { onMid(); return; }
    st.style.visibility = 'visible';
    gsap.killTweensOf(band);
    var tl = gsap.timeline({ onComplete: function () { st.style.visibility = 'hidden'; } });
    tl.set(band, { yPercent: -110, opacity: 0.95, backgroundPosition: '0 0, 0 0' })
      .to(band, { yPercent: 320, duration: 0.3, ease: 'none' }, 0)
      .to(band, { x: 'random(-14,14)', duration: 0.035, repeat: 8, yoyo: true, ease: 'none' }, 0)
      .to(band, { backgroundPosition: '0 40px, 120px 90px', duration: 0.3, ease: 'steps(6)' }, 0)
      .call(onMid, null, 0.11)
      .to(band, { opacity: 0, duration: 0.04 }, 0.27);
  }

  function applyLang(i, animate) {
    var L = Z.LANGS[i], T = Z.T[L.id], ready = !!T;
    var main = ready ? T : Z.T.en, mainLang = ready ? L.lang : 'en';
    var subSet, subLang;
    if (L.id === 'en') { subSet = Z.T.hi; subLang = 'hi'; } else if (L.id === 'hi' || ready) { subSet = Z.T.en; subLang = 'en'; } else { subSet = Z.T.hi; subLang = 'hi'; }
    var assumedMain = ready && L.assumed;
    $$('[data-i18n]').forEach(function (el) { setWords(el, main[el.getAttribute('data-i18n')]); el.setAttribute('lang', mainLang); if (assumedMain) el.setAttribute('data-assumed', ''); else el.removeAttribute('data-assumed'); });
    $$('[data-i18n-sub]').forEach(function (el) { el.textContent = subSet[el.getAttribute('data-i18n-sub')]; el.setAttribute('lang', subLang); });
    var badge = $('#stBadge');
    if (badge) { badge.textContent = '· Station: ' + L.name; badge.setAttribute('lang', L.lang); }
    html.setAttribute('data-station', L.id);
    if (Z.app) Z.app.setHi(L.id === 'hi');
    if (animate) $$('[data-i18n]').forEach(function (el) { wordsIn(el); });
  }
  function announce(i) {
    var L = Z.LANGS[i], T = Z.T[L.id], msg;
    if (!T) msg = L.name + ' (' + (L.en || L.name) + ') is on the dial, but only the station name is on air. The programme carries on in English while the translation waits.';
    else if (L.assumed) msg = (L.en || L.name) + ' on air. These headlines are our own translation and are waiting for a native speaker to check them.';
    else msg = L.name + ' on air.';
    clearTimeout(noteT); note.textContent = msg; live.textContent = msg;
    noteT = setTimeout(function () { note.textContent = ''; }, T ? 4200 : 7000);
  }
  function tuneTo(i, o) {
    o = o || {};
    if (i < 0 || i >= Z.LANGS.length) return;
    var same = i === cur; cur = i;
    stBtns.forEach(function (b, k) { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    wallBtns.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
    if (!o.fromDrag) placeNeedle(i);
    if (!o.fromScroll) centerStation(i, true);
    if (same && !o.force) return;
    var prevHero = heroState;
    if (!reduce) { rigHero.set('tune'); rigTry.set('tune'); setTimeout(function () { rigHero.set(prevHero); if (rigTry.state === 'tune') rigTry.set('idle'); }, 620); }
    wipe(function () { applyLang(i, true); });
    announce(i);
  }
  /* keyboard: arrows tune when the stations have focus */
  stWrap.addEventListener('keydown', function (e) {
    var k = e.key, n = cur;
    if (k === 'ArrowRight' || k === 'ArrowDown') n = (cur + 1) % Z.LANGS.length; else if (k === 'ArrowLeft' || k === 'ArrowUp') n = (cur - 1 + Z.LANGS.length) % Z.LANGS.length;
    else if (k === 'Home') n = 0; else if (k === 'End') n = Z.LANGS.length - 1; else return;
    e.preventDefault(); tuneTo(n); stBtns[n].focus();
  });
  /* drag the needle (desktop) */
  (function () {
    var drag = false, last = cur;
    function nearest(clientX) {
      var r = stWrap.getBoundingClientRect(), x = Math.max(0, Math.min(r.width, clientX - r.left)), best = 0, bd = 1e9;
      stBtns.forEach(function (b, k) { var d = Math.abs(needleX(k) - x); if (d < bd) { bd = d; best = k; } });
      return { x: x, i: best };
    }
    needle.addEventListener('pointerdown', function (e) { drag = true; needle.setPointerCapture(e.pointerId); gsap && gsap.killTweensOf(needle); e.preventDefault(); });
    needle.addEventListener('pointermove', function (e) {
      if (!drag) return; var n = nearest(e.clientX);
      gsap ? gsap.set(needle, { x: n.x }) : (needle.style.transform = 'translateX(' + n.x + 'px)');
      if (n.i !== last) { last = n.i; stBtns.forEach(function (b, k) { b.style.background = k === n.i ? 'rgba(255,255,255,.55)' : ''; }); }
    });
    function end(e) { if (!drag) return; drag = false; var n = nearest(e.clientX); stBtns.forEach(function (b) { b.style.background = ''; }); tuneTo(n.i, { force: true }); placeNeedle(n.i); }
    needle.addEventListener('pointerup', end); needle.addEventListener('pointercancel', end);
  })();
  /* swipe to tune (mobile): the scale slides under the fixed needle */
  (function () {
    var t = 0;
    stWrap.addEventListener('scroll', function () {
      if (!mobile() || Date.now() - programmatic < 700) return;
      clearTimeout(t);
      t = setTimeout(function () {
        var r = stWrap.getBoundingClientRect(), c = r.left + r.width / 2, best = 0, bd = 1e9;
        stBtns.forEach(function (b, k) { var br = b.getBoundingClientRect(), d = Math.abs(br.left + br.width / 2 - c); if (d < bd) { bd = d; best = k; } });
        if (best !== cur) tuneTo(best, { fromScroll: true });
      }, 110);
    }, { passive: true });
  })();

  /* station badge in the hero kicker */
  (function () { var k = $('.hero .kicker'), s = document.createElement('span'); s.id = 'stBadge'; s.className = 'kicker-sub'; k.appendChild(s); })();

  /* ---------- try it, the app ---------- */
  var refreshT = 0;
  function refresh() { if (!haveGsap) return; clearTimeout(refreshT); refreshT = setTimeout(function () { ST.refresh(); computeTops(); }, 120); }
  Z.try = Z.initTry(rigTry, { reduce: reduce, scrollToY: function (y) { if (lenis) lenis.scrollTo(y, { duration: 0.8 }); else root.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); }, refresh: refresh, calm: function (v) { rigTry.calm(v); } });
  Z.app = Z.initApp({ reduce: reduce, bandH: bandH, refresh: refresh });
  Z.app.setHi = Z.app.setHi || function () { };

  /* ---------- programmes on the band ---------- */
  var secs = $$('.prog[data-prog]'), links = $$('#progLinks a'), pn = $('#progNeedle'), marks = [], tops = [], activeProg = -1;
  var lenis = null;
  function computeTops() {
    tops = secs.map(function (s) { return s.getBoundingClientRect().top + root.scrollY; });
    var lr = $('#progLinks').getBoundingClientRect();
    marks = links.map(function (a) { return a.getBoundingClientRect().left - lr.left; });
    marks.push(marks[marks.length - 1] + links[links.length - 1].offsetWidth);
  }
  var needleTo = haveGsap ? gsap.quickTo(pn, 'x', { duration: 0.25, ease: 'power3.out' }) : function (x) { pn.style.transform = 'translateX(' + x + 'px)'; };
  function progUpdate() {
    if (!tops.length) return;
    var y = root.scrollY + root.innerHeight * 0.45, i = 0;
    for (var k = 0; k < tops.length; k++) if (tops[k] <= y) i = k;
    var next = i + 1 < tops.length ? tops[i + 1] : tops[i] + secs[i].offsetHeight;
    var f = Math.max(0, Math.min(1, (y - tops[i]) / Math.max(1, next - tops[i])));
    if (i === links.length - 1) f = 0;
    bandEl.style.setProperty('--sp', Math.max(0, Math.min(1, root.scrollY / Math.max(1, document.documentElement.scrollHeight - root.innerHeight))).toFixed(3));
    if (!mobile()) needleTo(marks[i] + (marks[i + 1] - marks[i]) * f);
    if (i !== activeProg) {
      activeProg = i;
      links.forEach(function (a, k2) { a.classList.toggle('on', k2 === i); if (k2 === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      if (haveGsap && !reduce && !mobile()) gsap.fromTo(links[i], { backgroundColor: 'rgba(122,31,26,.2)' }, { backgroundColor: 'rgba(122,31,26,0)', duration: 0.9, ease: 'power2.out', clearProps: 'backgroundColor' });
    }
  }
  function scrollToSec(i) {
    var y = tops[i]; if (y == null) return;
    if (lenis) lenis.scrollTo(y, { duration: 1.3 }); else root.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  }
  links.forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); scrollToSec(+a.getAttribute('data-i')); }); });
  $('#plPrev').addEventListener('click', function () { scrollToSec(Math.max(0, activeProg - 1)); });
  $('#plNext').addEventListener('click', function () { scrollToSec(Math.min(secs.length - 1, activeProg + 1)); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || a.closest('#progLinks')) return;
    var id = a.getAttribute('href').slice(1), idx = secs.map(function (s) { return s.id; }).indexOf(id);
    if (idx > -1) { e.preventDefault(); scrollToSec(idx); history.replaceState(null, '', '#' + id); }
  });

  /* ---------- smooth scroll, pins ---------- */
  if (haveGsap && !reduce && root.Lenis) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  var tickerOn = false;
  root.addEventListener('scroll', function () { progUpdate(); if (Z.app) Z.app.updateLeader(); }, { passive: true });
  if (haveGsap) {
    var mm = gsap.matchMedia();
    mm.add('(min-width: 981px) and (prefers-reduced-motion: no-preference)', function () {
      var n = Z.app.count;
      ST.create({
        trigger: '#appPin', start: 'top 60px', end: function () { return '+=' + Math.round(root.innerHeight * 0.5 * n); },
        pin: true, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: function (self) { Z.app.progress(self.progress); }
      });
      return function () { };
    });
    ST.create({ trigger: '#app', start: 'top bottom', end: 'bottom top', onToggle: function (s) { Z.app.setInView(s.isActive); } });
    ST.addEventListener('refresh', function () { computeTops(); progUpdate(); });
  }

  /* ---------- hero: the sample conversation ---------- */
  var caps = $$('#caps .cap'), seqT = 0, seqI = 0;
  var SEQ = [[0, 'ask-a', 2800], [1, 'ask-b', 3000], [2, 'ask-a', 2400], [-1, 'think', 1300], [-1, 'idle', 2800]];
  function runSeq() {
    var s = SEQ[seqI % SEQ.length]; seqI++;
    caps.forEach(function (c, k) { c.classList.toggle('is-now', k === s[0]); });
    heroSet(s[1]);
    seqT = setTimeout(runSeq, s[2]);
  }
  if (reduce) { caps.forEach(function (c) { c.classList.remove('is-now'); }); heroSet('attend'); }

  /* ---------- count up, reveals ---------- */
  $$('.num[data-count]').forEach(function (el) {
    var to = parseFloat(el.getAttribute('data-count')), dec = +el.getAttribute('data-dec') || 0, node = el.firstChild;
    if (reduce || !haveGsap) return;
    node.nodeValue = (0).toFixed(dec);
    var o = { v: 0 };
    ST.create({ trigger: el, start: 'top 85%', once: true, onEnter: function () { gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', onUpdate: function () { node.nodeValue = o.v.toFixed(dec); } }); } });
  });
  if (haveGsap && !reduce) {
    $$('.prog-head, .reading, .spoken, .limits, .presets, .panels, .get-row, .lang-wall').forEach(function (el) {
      if (el.closest('.hero')) return;
      gsap.set(el, { opacity: 0, y: 26 });
      ST.create({ trigger: el, start: 'top 90%', once: true, onEnter: function () { gsap.to(el, { opacity: 1, y: 0, duration: 0.7, clearProps: 'transform,opacity' }); var t = $('.t-main', el); if (t) wordsIn(t, 0.1); } });
    });
  }

  /* ---------- trust presets ---------- */
  (function () {
    var tabs = $$('.preset'), panels = $$('.tp');
    function pick(i, focus) {
      tabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach(function (p, k) { p.hidden = k !== i; });
      if (focus) tabs[i].focus();
      if (haveGsap && !reduce) gsap.fromTo(panels[i], { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.3, clearProps: 'all' });
      refresh();
    }
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { pick(i); }); });
    $('#presets').addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement), n = i;
      if (e.key === 'ArrowRight') n = (i + 1) % tabs.length; else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length; else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = tabs.length - 1; else return;
      e.preventDefault(); pick(n, true);
    });
  })();

  /* ---------- docker chip ---------- */
  $('#copyDocker').addEventListener('click', function () {
    var s = $('#copyS'), done = function () { s.textContent = 'copied'; setTimeout(function () { s.textContent = 'copy'; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('docker compose up').then(done, function () { s.textContent = 'select it'; });
    else s.textContent = 'select it';
  });

  /* ---------- first paint: placement, preloader, intro ---------- */
  function layout() { placeNeedle(cur, true); centerStation(cur, false); computeTops(); progUpdate(); }
  $$('[data-i18n]').forEach(function (el) { setWords(el, Z.T.hi[el.getAttribute('data-i18n')]); });
  var heroTitle = $('#hero-title .t-main');

  function intro() {
    html.classList.remove('is-loading');
    heroSet('attend');
    if (!haveGsap || reduce) return;
    gsap.set('.top > *', { opacity: 0, y: -12 });
    gsap.set(bandEl, { yPercent: 110 });
    gsap.set('.hero .kicker, .hero .t-sub, .hero-left > *, .cap-tag', { opacity: 0, y: 18 });
    gsap.set('.hero-radio', { opacity: 0, y: 40, scale: 0.94 });
    var tl = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: function () { runSeq(); } });
    tl.to('.top > *', { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, clearProps: 'all' }, 0)
      .to('.hero-radio', { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: 'back.out(1.3)', clearProps: 'all' }, 0.05)
      .to('.hero .kicker', { opacity: 1, y: 0, duration: 0.5, clearProps: 'all' }, 0.2)
      .add(function () { wordsIn(heroTitle); }, 0.3)
      .to('.hero .t-sub', { opacity: 1, y: 0, duration: 0.6, clearProps: 'all' }, 0.75)
      .to('.hero-left > *, .cap-tag', { opacity: 1, y: 0, duration: 0.55, stagger: 0.1, clearProps: 'all' }, 0.85)
      .to(bandEl, { yPercent: 0, duration: 0.7, ease: 'back.out(1.2)', clearProps: 'transform' }, 0.6)
      .add(function () { rigHero.set('listen'); }, 0.9);
    rigHero.calm(true); setTimeout(function () { rigHero.calm(false); }, 1500);
  }
  function preload() {
    var pre = $('#pre');
    if (!pre || reduce || !haveGsap) { if (pre) pre.remove(); intro(); return; }
    var names = $('.pre-names', pre), needleP = $('.pre-needle', pre), say = $('#preSay', pre), win = $('.pre-win', pre);
    var finished = false;
    function finish() {
      if (finished) return; finished = true;
      gsap.to(pre, { opacity: 0, duration: 0.4, onComplete: function () { pre.remove(); } });
      intro();
    }
    pre.addEventListener('click', finish); document.addEventListener('keydown', function k() { finish(); document.removeEventListener('keydown', k); });
    var tl = gsap.timeline({ onComplete: function () { gsap.delayedCall(0.28, finish); } });
    tl.fromTo(needleP, { left: '6%' }, { left: '94%', duration: 0.55, ease: 'power2.inOut' }, 0)
      .to(needleP, { left: '36%', duration: 0.7, ease: 'power2.inOut' }, 0.55)
      .to(names, { x: -615, duration: 1.2, ease: 'power2.inOut' }, 0.1)
      .to(needleP, { left: '50%', duration: 0.3, ease: 'back.out(3)' }, 1.25)
      .add(function () { say.textContent = 'Hindi. Click. Sunnu chalu.'; }, 1.4)
      .fromTo(win, { scale: 1 }, { scale: 1.04, duration: 0.09, yoyo: true, repeat: 1 }, 1.4);
  }

  /* ---------- go ---------- */
  applyLang(cur);
  stBtns[cur].setAttribute('aria-checked', 'true');
  function boot() { layout(); if (haveGsap) ST.refresh(); layout(); }
  boot();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { boot(); });
  root.addEventListener('load', boot);
  root.addEventListener('resize', function () { layout(); });
  if (!reduce) { preload(); } else { var p = $('#pre'); if (p) p.remove(); }
  /* the hero conversation runs once the intro has finished; if the intro never runs (reduced motion) it stays as static captions */
  root.Z.rigs = { hero: rigHero, try: rigTry };
})(window);
