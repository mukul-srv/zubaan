/*! zubaan-rig: SVG character rig engine. Plain JS, no deps. Exposes global ZubaanRig (also module.exports). */
(function (root) {
  'use strict';
  var P = ['x', 'y', 'rotate', 'scale', 'scaleX', 'scaleY', 'opacity'];
  var PI = { x: 0, y: 1, rotate: 2, scale: 3, scaleX: 4, scaleY: 5, opacity: 6 };
  var DV = [0, 0, 0, 1, 1, 1, 1];
  var PRE = {
    smooth: { k: 170, c: 26.1 },  // critically damped, no overshoot
    snap: { k: 340, c: 20.5 },    // zeta ~0.55: slight overshoot (the character)
    soft: { k: 90, c: 19 },
    slow: { k: 50, c: 14 },
    bouncy: { k: 260, c: 11 }
  };
  var NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
  var EMPTY = {};
  var rigs = [], raf = 0, last = 0, lastInput = 0, ptr = { x: 0, y: 0, t: -1e9 }, listening = false;
  var docHidden = function () { return typeof document !== 'undefined' && document.hidden; };

  function now() { return (root.performance || Date).now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function q(v, m) { return Math.round(v * m); }
  function r2(v) { return Math.round(v * 100) / 100; }
  function spec(x) {
    if (!x) return null;
    if (typeof x === 'string') return PRE[x] || PRE.smooth;
    return { k: x.k || x.stiffness || 170, c: x.c || x.damping || 26 };
  }
  function pnums(s) { return (s.match(NUM) || []).map(Number); }
  function tplKey(s) { return s.split(NUM).join('|'); }
  function joinD(tpl, n) {
    var o = tpl[0];
    for (var i = 0; i < n.length; i++) o += r2(n[i]) + tpl[i + 1];
    return o;
  }
  function isMeta(k) { return k.charAt(0) === '$' || k === 'levelMap'; }

  // ---- shared loop ---------------------------------------------------------
  function frame(t) {
    raf = 0;
    var dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;
    var any = false;
    for (var i = 0; i < rigs.length; i++) {
      var r = rigs[i];
      if (r._active()) { r._tick(t, dt); any = true; }
    }
    if (any && !docHidden()) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf && !docHidden() && typeof requestAnimationFrame === 'function') {
      last = now();
      raf = requestAnimationFrame(frame);
    }
  }
  function onInput(e) {
    var t = now();
    lastInput = t;
    if (e && e.type === 'pointermove') { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = t; }
    for (var i = 0; i < rigs.length; i++) { var r = rigs[i]; if (r._asleep) r._wakeUp(); r._rectDirty = true; }
    wake();
  }
  var EVS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll', 'resize'];
  function listen() {
    if (listening) return; listening = true;
    EVS.forEach(function (n) { root.addEventListener(n, onInput, { passive: true, capture: true }); });
    document.addEventListener('visibilitychange', onVis);
  }
  function unlisten() {
    listening = false;
    EVS.forEach(function (n) { root.removeEventListener(n, onInput, true); });
    document.removeEventListener('visibilitychange', onVis);
  }
  function onVis() { if (!document.hidden) { lastInput = now(); wake(); } }

  // ---- parts ----------------------------------------------------------------
  function mkPart(el, name) {
    var o = el.getAttribute('data-origin'), ox = 0, oy = 0;
    if (o) { var a = o.trim().split(/[\s,]+/); ox = +a[0]; oy = +a[1]; }
    else { try { var b = el.getBBox(); ox = b.x + b.width / 2; oy = b.y + b.height / 2; } catch (e) { } }
    var def = DV.slice();
    var op = el.getAttribute('opacity'); if (op != null && op !== '') def[6] = +op;
    return {
      el: el, name: name, ox: ox, oy: oy, base: el.getAttribute('transform') || '', baseOp: op, baseD: el.getAttribute('d'),
      def: def, p: def.slice(), v: [0, 0, 0, 0, 0, 0, 0], t: def.slice(), k: [], c: [],
      add: [0, 0, 0, 0, 0, 0, 0], use: [0, 0, 0, 0, 0, 0, 0], xf: false, key: '', dd: null, ldA: null, ldB: null
    };
  }
  function mergeStates(S) {
    var out = {}, busy = {};
    function res(n) {
      if (out[n]) return out[n];
      if (busy[n]) return S[n];
      busy[n] = 1;
      var s = S[n], par = s.$extends ? res(s.$extends) : null, o = {};
      if (par) for (var k in par) o[k] = isMeta(k) && k !== 'levelMap' ? par[k] : Object.assign({}, par[k]);
      for (var k2 in s) {
        if (k2 === '$extends') continue;
        o[k2] = isMeta(k2) && k2 !== 'levelMap' ? s[k2] : Object.assign({}, o[k2] || {}, s[k2]);
        if (k2 === 'levelMap') o[k2] = Object.assign({}, par && par.levelMap || {}, s.levelMap);
      }
      return (out[n] = o);
    }
    for (var n in S) res(n);
    return out;
  }

  // ---- rig ------------------------------------------------------------------
  function Rig(svg, opts) {
    var s = this;
    s.svg = svg; s.opts = opts;
    s.S = mergeStates(opts.states || { idle: {} });
    if (!s.S.idle) s.S.idle = {};
    s.sp = opts.springs && typeof opts.springs === 'object' && !opts.springs.k ? opts.springs : { default: opts.springs || 'smooth' };
    s.listeners = {};
    s.parts = []; s.by = {}; s.missing = [];
    s.state = null; s.prev = null; s._asleep = false; s._wakeTo = 'idle';
    s.visible = true; s.dead = false; s.dirty = true; s._rectDirty = true;
    var mq = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
    s._mq = mq;
    s.reduced = opts.reducedMotion != null ? !!opts.reducedMotion : !!(mq && mq.matches);
    s._mqFn = function () { if (opts.reducedMotion == null) { s.reduced = mq.matches; if (s.reduced) s._snap(); s.dirty = true; wake(); } };
    if (mq && mq.addEventListener) mq.addEventListener('change', s._mqFn);

    var idle = opts.idle || {}, sleepAfter = idle.sleepAfter != null ? idle.sleepAfter : 60000;
    s.cfg = {
      sleepAfter: sleepAfter,
      breath: idle.breath === false ? null : Object.assign({ part: 'body', amp: 0.012, period: 4.2 }, idle.breath || {}),
      blink: idle.blink === false ? null : Object.assign({ parts: ['lidL', 'lidR'], prop: 'scaleY', closed: 1, min: 3000, max: 6000, double: 0.25 }, idle.blink || {}),
      glance: idle.glance !== false,
      gaze: Object.assign({ pupils: ['pupilL', 'pupilR'], eyes: ['eyeL', 'eyeR'], radius: 6, range: 220, head: { part: 'body', rotate: 3, x: 0 } }, opts.gaze || {}),
      boop: Object.assign({ parts: { body: { scaleX: 0.07, scaleY: -0.09 } }, k: 300, c: 11 }, opts.boop || {})
    };

    // discover parts
    var els = svg.querySelectorAll('[data-part]');
    for (var i = 0; i < els.length; i++) {
      var nm = els[i].getAttribute('data-part'), p = mkPart(els[i], nm);
      s.parts.push(p); (s.by[nm] = s.by[nm] || []).push(p);
    }
    // which props each part ever uses
    function need(name, prop) {
      var ps = s.by[name]; if (!ps) { if (s.missing.indexOf(name) < 0) s.missing.push(name); return; }
      ps.forEach(function (p) { if (prop === 'd') { if (!p.dd && p.baseD != null) p.dd = { tpl: p.baseD.split(NUM), key: tplKey(p.baseD), orig: p.baseD, cur: pnums(p.baseD), from: null, to: null, m: 1, mv: 0, k: 170, c: 26 }; } else { var ix = PI[prop]; if (ix != null) { p.use[ix] = 1; if (ix < 6) p.xf = true; } } });
    }
    var st, pn, pr;
    for (var sn in s.S) {
      st = s.S[sn];
      for (pn in st) {
        if (isMeta(pn)) continue;
        for (pr in st[pn]) need(pn, pr);
      }
      if (st.levelMap) for (pn in st.levelMap) for (pr in st.levelMap[pn]) need(pn, pr);
    }
    var bc = s.cfg.boop.parts; for (pn in bc) for (pr in bc[pn]) need(pn, pr);
    if (s.cfg.breath) need(s.cfg.breath.part, 'scaleY');
    if (s.cfg.blink) s.cfg.blink.parts.forEach(function (n) { need(n, s.cfg.blink.prop); });
    var g = s.cfg.gaze;
    g.pupils.forEach(function (n) { need(n, 'x'); need(n, 'y'); });
    if (g.head) { need(g.head.part, 'rotate'); if (g.head.x) need(g.head.part, 'x'); }
    s.parts.forEach(function (p) { if (p.dd) { p.dd.from = p.dd.cur.slice(); p.dd.to = p.dd.cur.slice(); } p.k = []; p.c = []; });
    // validate path structure
    for (sn in s.S) for (pn in s.S[sn]) {
      if (isMeta(pn) || !s.by[pn]) continue;
      var dstr = s.S[sn][pn].d;
      if (dstr != null) s.by[pn].forEach(function (p) { if (!p.dd || p.dd.key !== tplKey(dstr)) { if (root.console) console.warn('[ZubaanRig] state "' + sn + '" part "' + pn + '": d structure differs, ignored'); delete s.S[sn][pn].d; } });
    }
    // pupils / gaze runtime
    s.pup = g.pupils.map(function (n, ix) { var e = (s.by[g.eyes[ix]] || s.by[n] || [])[0]; return { name: n, eyeEl: e ? e.el : null, cx: 0, cy: 0, ox: 0, oy: 0 }; }).filter(function (p) { return s.by[p.name]; });
    s.gpt = null; s.auto = false; s.gdir = { x: 0, y: 0 }; s.nextGlance = 0; s.hx = 0; s.hy = 0; s.gW = 1; s.rectT = -1e9; s.svgR = null;
    s.lv = 0; s.lvT = 0; s.calmed = false; s.cW = 1; s.bW = 0;
    s.bp = 0; s.bv = 0; s.bq = [];
    s.nextBlink = now() + rnd(1500, 4000); s.blinkQ = [];
    s.lastInputAt = now();

    if (typeof IntersectionObserver === 'function') {
      s.io = new IntersectionObserver(function (es) { s.visible = es[es.length - 1].isIntersecting; if (s.visible) wake(); }, { rootMargin: '120px' });
      s.io.observe(svg); s.visible = false;
    }
    rigs.push(s); listen();
    s.set(opts.initial || 'idle', { instant: true, auto: true });
    wake();
  }

  var RP = Rig.prototype;
  RP.on = function (ev, fn) {
    var L = this.listeners[ev] || (this.listeners[ev] = []); L.push(fn);
    var self = this; return function () { self.off(ev, fn); };
  };
  RP.off = function (ev, fn) { var L = this.listeners[ev]; if (L) { var i = L.indexOf(fn); if (i >= 0) L.splice(i, 1); } };
  RP._emit = function (ev, a, b, c) { var L = this.listeners[ev]; if (L) L.slice().forEach(function (f) { try { f(a, b, c); } catch (e) { if (root.console) console.error(e); } }); };

  RP._springFor = function (part, prop, st) {
    var sp = this.sp, x = (sp.parts && spec(sp.parts[part.name])) || (sp.props && spec(sp.props[prop])) || spec(st && st.$spring) || spec(sp.default) || PRE.smooth;
    if (prop === 'opacity' && !(sp.props && sp.props.opacity) && !(sp.parts && sp.parts[part.name])) x = PRE.smooth;
    return x;
  };

  RP.set = function (name, o) {
    o = o || {};
    var st = this.S[name], s = this;
    if (!st) { if (root.console) console.warn('[ZubaanRig] unknown state "' + name + '"'); return s; }
    if (!o.auto) { s._asleep = false; s.lastInputAt = lastInput = now(); }
    var prev = s.state; s.prev = prev; s.state = name; s.cur = st;
    s.lm = []; s.lmd = [];
    var lmap = st.levelMap || st.$levelMap;
    if (lmap) for (var pn in lmap) (s.by[pn] || []).forEach(function (p) {
      for (var pr in lmap[pn]) {
        var mm = lmap[pn][pr];
        if (pr === 'd') { if (p.dd) s.lmd.push([p, pnums(mm[0]), pnums(mm[1])]); } else if (PI[pr] != null) s.lm.push([p, PI[pr], mm[0], mm[1]]);
      }
    });
    var instant = o.instant || s.reduced;
    s.parts.forEach(function (p) {
      var tg = st[p.name] || EMPTY;
      for (var i = 0; i < 7; i++) {
        if (!p.use[i]) continue;
        var tv = tg[P[i]]; if (tv == null) tv = p.def[i];
        p.t[i] = tv;
        var sp = s._springFor(p, P[i], st); p.k[i] = sp.k; p.c[i] = sp.c;
        if (instant) { p.p[i] = tv; p.v[i] = 0; }
      }
      if (p.dd) {
        var d = p.dd, ds = tg.d != null ? tg.d : d.orig, n = pnums(ds), sp2 = s._springFor(p, 'd', st);
        d.k = sp2.k; d.c = sp2.c;
        d.from = instant ? n : d.cur.slice(); d.to = n; d.m = instant ? 1 : 0; d.mv = 0;
        if (instant) d.cur = n.slice();
      }
    });
    s.dirty = true;
    if (prev !== name || o.force !== false) s._emit('state', name, prev, { auto: !!o.auto });
    wake();
    return s;
  };
  RP._snap = function () {
    this.parts.forEach(function (p) { for (var i = 0; i < 7; i++) { p.p[i] = p.t[i]; p.v[i] = 0; } if (p.dd) { p.dd.cur = p.dd.to.slice(); p.dd.m = 1; } });
  };
  RP.level = function (v) {
    v = clamp(+v || 0, 0, 1); this.lvT = v;
    if (v > 0.08) { lastInput = now(); if (this._asleep) this._wakeUp(); }
    if (this.reduced) { this.lv = v; this.dirty = true; }
    wake(); return this;
  };
  RP.gaze = function (x, y) {
    if (x == null) { this.gpt = null; return this; }
    this.gpt = { x: x, y: y }; this.lastInputAt = now(); this._rectDirty = false; wake(); return this;
  };
  RP.gazeAuto = function (on) { this.auto = on !== false; return this; };
  RP.boop = function (strength) {
    this.lastInputAt = lastInput = now();
    if (this._asleep) this._wakeUp();
    this._emit('boop', strength == null ? 1 : strength);
    if (!this.reduced) { this.bp = strength == null ? 1 : strength; this.bv = 0; wake(); }
    return this;
  };
  RP.calm = function (on) { this.calmed = on !== false; wake(); return this; };
  RP._wakeUp = function () { this._asleep = false; this.set(this._wakeTo || 'idle', { auto: true }); };
  RP._active = function () { return !this.dead && this.visible && (!this.reduced || this.dirty) && !docHidden(); };
  RP.destroy = function () {
    var s = this; s.dead = true;
    var i = rigs.indexOf(s); if (i >= 0) rigs.splice(i, 1);
    if (s.io) s.io.disconnect();
    if (s._mq && s._mq.removeEventListener) s._mq.removeEventListener('change', s._mqFn);
    s.parts.forEach(function (p) {
      if (p.base) p.el.setAttribute('transform', p.base); else p.el.removeAttribute('transform');
      if (p.baseOp != null) p.el.setAttribute('opacity', p.baseOp); else p.el.removeAttribute('opacity');
      if (p.baseD != null) p.el.setAttribute('d', p.baseD);
    });
    s.listeners = {}; delete s.svg.__zubaanRig;
    if (!rigs.length) { unlisten(); if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  };

  RP._rects = function (t) {
    var s = this;
    if (!s._rectDirty && t - s.rectT < 500) return;
    s.rectT = t; s._rectDirty = false;
    var r = s.svg.getBoundingClientRect(); s.svgR = r;
    s.pup.forEach(function (p) { if (p.eyeEl) { var b = p.eyeEl.getBoundingClientRect(); p.cx = b.left + b.width / 2; p.cy = b.top + b.height / 2; } else { p.cx = r.left + r.width / 2; p.cy = r.top + r.height / 2; } });
  };

  RP._tick = function (t, dt) {
    var s = this, st = s.cur, i, j, p, a;
    for (i = 0; i < s.parts.length; i++) { a = s.parts[i].add; a[0] = a[1] = a[2] = a[3] = a[4] = a[5] = a[6] = 0; }
    var red = s.reduced;
    // auto sleep
    {
      if (s.cfg.sleepAfter && !s._asleep && s.state === 'idle' && s.S.sleep && t - Math.max(lastInput, s.lastInputAt) > s.cfg.sleepAfter) {
        s._asleep = true; s._wakeTo = 'idle'; s.set('sleep', { auto: true }); st = s.cur;
      }
    }
    // level (smoothed, only real input)
    if (red) s.lv = s.lvT; else s.lv += (s.lvT - s.lv) * (1 - Math.exp(-dt / (s.lvT > s.lv ? 0.04 : 0.14)));
    if (s.lv < 0.002 && s.lvT === 0) s.lv = 0;
    var lv = s.lv;
    for (i = 0; i < s.lm.length; i++) { var m = s.lm[i]; m[0].add[m[1]] += m[2] + (m[3] - m[2]) * lv; }
    for (i = 0; i < s.lmd.length; i++) { var md = s.lmd[i]; md[0].ldA = md[1]; md[0].ldB = md[2]; }

    if (!red) {
      var calmT = s.calmed ? 0 : 1; s.cW += (calmT - s.cW) * (1 - Math.exp(-dt / 0.3));
      // breath
      var b = s.cfg.breath, bt = st.$breath != null ? +st.$breath : (s.state === 'idle' ? 1 : 0);
      if (b) {
        s.bW += (bt * s.cW - s.bW) * (1 - Math.exp(-dt / 0.5));
        if (Math.abs(s.bW) > 0.001) { var per = st.$breathPeriod || b.period; (s.by[b.part] || []).forEach(function (pp) { pp.add[5] += b.amp * s.bW * Math.sin(2 * Math.PI * t / 1000 / per); }); }
      }
      // blink
      var bl = s.cfg.blink;
      if (bl) {
        if (t > s.nextBlink) {
          s.nextBlink = t + rnd(bl.min, bl.max);
          if (s.cW > 0.5 && st.$blink !== false && s.state !== 'sleep') { s.blinkQ.push(t); if (Math.random() < bl.double) s.blinkQ.push(t + 240); }
        }
        var bv = 0;
        for (i = s.blinkQ.length - 1; i >= 0; i--) {
          var d0 = t - s.blinkQ[i];
          if (d0 > 160) { s.blinkQ.splice(i, 1); continue; }
          if (d0 < 0) continue;
          var x = d0 < 55 ? d0 / 55 : 1 - (d0 - 55) / 105; if (x > bv) bv = x;
        }
        if (bv > 0) { var pi = PI[bl.prop]; bl.parts.forEach(function (n) { (s.by[n] || []).forEach(function (pp) { pp.add[pi] += (bl.closed - pp.p[pi]) * bv; }); }); }
      }
      // gaze
      s._gaze(t, dt, st);
      // boop spring (substepped below with parts)
    }
    // springs
    var n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, moving = false, k, c, pv, pp2;
    if (red) { for (i = 0; i < s.parts.length; i++) { p = s.parts[i]; for (j = 0; j < 7; j++) { p.p[j] = p.t[j]; p.v[j] = 0; } if (p.dd) { p.dd.m = 1; p.dd.cur = p.dd.to.slice(); } } }
    else {
      for (var z = 0; z < n; z++) {
        for (i = 0; i < s.parts.length; i++) {
          p = s.parts[i];
          for (j = 0; j < 7; j++) {
            pv = p.p[j];
            if (pv === p.t[j] && p.v[j] === 0) continue;
            k = p.k[j]; c = p.c[j];
            p.v[j] += (k * (p.t[j] - pv) - c * p.v[j]) * h; p.p[j] = pv + p.v[j] * h;
            if (Math.abs(p.p[j] - p.t[j]) < 0.0005 && Math.abs(p.v[j]) < 0.005) { p.p[j] = p.t[j]; p.v[j] = 0; } else moving = true;
          }
          if (p.dd && (p.dd.m !== 1 || p.dd.mv !== 0)) {
            var dd = p.dd;
            dd.mv += (dd.k * (1 - dd.m) - dd.c * dd.mv) * h; dd.m += dd.mv * h;
            if (Math.abs(1 - dd.m) < 0.0005 && Math.abs(dd.mv) < 0.005) { dd.m = 1; dd.mv = 0; } else moving = true;
          }
        }
        if (s.bp !== 0 || s.bv !== 0) {
          s.bv += (-s.cfg.boop.k * s.bp - s.cfg.boop.c * s.bv) * h; s.bp += s.bv * h;
          if (Math.abs(s.bp) < 0.002 && Math.abs(s.bv) < 0.02) { s.bp = 0; s.bv = 0; } else moving = true;
        }
      }
      if (s.bp !== 0) { var bm = s.cfg.boop.parts; for (var bn in bm) (s.by[bn] || []).forEach(function (pp) { for (var pr in bm[bn]) pp.add[PI[pr]] += bm[bn][pr] * s.bp; }); }
    }
    s.moving = moving;
    for (i = 0; i < s.parts.length; i++) s._render(s.parts[i]);
    s.dirty = false;
  };

  RP._gaze = function (t, dt, st) {
    var s = this, g = s.cfg.gaze, w = st.$gaze != null ? +st.$gaze : (s.state === 'sleep' ? 0 : 1);
    s.gW += (w - s.gW) * (1 - Math.exp(-dt / 0.15));
    if (s.gW < 0.002 && w === 0) s.gW = 0;
    var usePt = null, dir = null;
    if (s.gpt) usePt = s.gpt;
    else if (s.auto && t - ptr.t < 4000) usePt = ptr;
    if (usePt) { s._rects(t); }
    else if (s.cfg.glance && s.state === 'idle' && s.cW > 0.5) {
      if (t > s.nextGlance) { s.nextGlance = t + rnd(1800, 4800); s.gdir = Math.random() < 0.3 ? { x: 0, y: 0 } : { x: rnd(-0.8, 0.8), y: rnd(-0.35, 0.45) }; }
      dir = s.gdir;
    } else dir = { x: 0, y: 0 };
    var f = 1 - Math.exp(-dt / 0.07), rad = g.radius * (st.$gazeRadius || 1), hx = 0, hy = 0;
    for (var i = 0; i < s.pup.length; i++) {
      var p = s.pup[i], tx = 0, ty = 0;
      if (usePt) {
        var dx = usePt.x - p.cx, dy = usePt.y - p.cy, dist = Math.sqrt(dx * dx + dy * dy) || 1, amt = Math.min(1, dist / g.range);
        tx = dx / dist * rad * amt; ty = dy / dist * rad * amt;
      } else { tx = dir.x * rad; ty = dir.y * rad; }
      p.ox += (tx * s.gW - p.ox) * f; p.oy += (ty * s.gW - p.oy) * f;
      (s.by[p.name] || []).forEach(function (pp) { pp.add[0] += p.ox; pp.add[1] += p.oy; });
    }
    if (g.head) {
      if (usePt && s.svgR) { var r = s.svgR; hx = clamp((usePt.x - (r.left + r.width / 2)) / (r.width * 0.9), -1, 1); hy = clamp((usePt.y - (r.top + r.height / 2)) / (r.height * 0.9), -1, 1); }
      else if (dir) { hx = dir.x; hy = dir.y; }
      s.hx += (hx * s.gW - s.hx) * f * 0.6; s.hy += (hy * s.gW - s.hy) * f * 0.6;
      (s.by[g.head.part] || []).forEach(function (pp) { pp.add[2] += s.hx * g.head.rotate; if (g.head.x) pp.add[0] += s.hx * g.head.x; });
    }
  };

  RP._render = function (p) {
    var v = p.p, a = p.add, el = p.el;
    if (p.xf) {
      var x = v[0] + a[0], y = v[1] + a[1], r = v[2] + a[2], sc = v[3] + a[3], sx = sc * (v[4] + a[4]), sy = sc * (v[5] + a[5]);
      var key = q(x, 100) + ',' + q(y, 100) + ',' + q(r, 100) + ',' + q(sx, 2000) + ',' + q(sy, 2000);
      if (key !== p.key) {
        p.key = key;
        var th = r * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
        var A = cs * sx, B = sn * sx, C = -sn * sy, D = cs * sy;
        var E = x + p.ox - (A * p.ox + C * p.oy), F = y + p.oy - (B * p.ox + D * p.oy);
        el.setAttribute('transform', (p.base ? p.base + ' ' : '') + 'matrix(' + r2(A * 1e4) / 1e4 + ' ' + r2(B * 1e4) / 1e4 + ' ' + r2(C * 1e4) / 1e4 + ' ' + r2(D * 1e4) / 1e4 + ' ' + r2(E) + ' ' + r2(F) + ')');
      }
    }
    if (p.use[6]) {
      var o = q(clamp(v[6] + a[6], 0, 1), 1000);
      if (o !== p.lo) { p.lo = o; el.setAttribute('opacity', o / 1000); }
    }
    if (p.dd) {
      var d = p.dd, n = d.cur, i, ch = false;
      if (d.m !== 1 || p.dm !== 1 || d.from !== d.to) {
        for (i = 0; i < n.length; i++) n[i] = d.from[i] + (d.to[i] - d.from[i]) * d.m;
      }
      p.dm = d.m;
      var out = n;
      if (p.ldA) { out = n.slice(); for (i = 0; i < out.length; i++) out[i] += (p.ldB[i] - p.ldA[i]) * this.lv; p.ldA = null; ch = true; }
      var str = joinD(d.tpl, out);
      if (str !== p.ld) { p.ld = str; el.setAttribute('d', str); }
    }
  };

  var api = {
    version: '1.0.0',
    presets: PRE,
    mount: function (svg, opts) {
      if (typeof svg === 'string') svg = document.querySelector(svg);
      if (!svg) throw new Error('ZubaanRig.mount: svg element not found');
      if (svg.__zubaanRig) svg.__zubaanRig.destroy();
      var r = new Rig(svg, opts || {});
      svg.__zubaanRig = r;
      return r;
    }
  };
  root.ZubaanRig = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
