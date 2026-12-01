/* Sunnu: the radio that listens. Hand-built SVG from primitives, viewBox 400x400.
   Tones: bakelite oxblood, ink, brass, ivory; signal green only for the lamp and the tip light.
   SunnuArt.inner(uid) returns the svg inner markup (clip ids are suffixed with uid so several copies can live on a page).
   SunnuArt.states is the rig state map (named states on a fixed system). */
(function (root) {
  'use strict';
  var OX = '#7A1F1A', INK = '#1E1712', BR = '#B8893B', IV = '#F6F0E4', GL = '#EADFC4', GR = '#1F8A4C';

  function knob(cx, cy, side) {
    var t = '', i, a, r1 = 35.5, r2 = 39.5, x1, y1, x2, y2;
    for (i = 0; i < 16; i++) {
      a = i * Math.PI * 2 / 16;
      x1 = (cx + Math.cos(a) * r1).toFixed(1); y1 = (cy + Math.sin(a) * r1).toFixed(1);
      x2 = (cx + Math.cos(a) * r2).toFixed(1); y2 = (cy + Math.sin(a) * r2).toFixed(1);
      t += 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2;
    }
    return '<g data-part="eye' + side + '" data-origin="' + cx + ' ' + cy + '">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="42" fill="' + BR + '" stroke="' + INK + '" stroke-width="5"/>' +
      '<path d="' + t + '" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".75"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="31" fill="' + IV + '" stroke="' + INK + '" stroke-width="4"/></g>';
  }

  function inner(uid, staticIdle) {
    var u = uid || 'x', i, ticks = '', x;
    for (i = 0; i <= 13; i++) {
      x = 150 + i * 8;
      ticks += 'M' + x + ' ' + (i % 5 === 0 ? 186 : 191) + 'V198';
    }
    var out = '' +
      '<defs>' +
      '<clipPath id="cl' + u + '"><circle cx="88" cy="182" r="31"/></clipPath>' +
      '<clipPath id="cr' + u + '"><circle cx="312" cy="182" r="31"/></clipPath>' +
      '<clipPath id="cw' + u + '"><rect x="138" y="158" width="124" height="48" rx="10"/></clipPath>' +
      '</defs>' +
      '<ellipse cx="200" cy="386" rx="150" ry="8" fill="' + INK + '" opacity=".14"/>' +
      '<g data-part="body" data-origin="200 372">' +
        '<rect x="64" y="354" width="52" height="20" rx="9" fill="' + INK + '"/>' +
        '<rect x="284" y="354" width="52" height="20" rx="9" fill="' + INK + '"/>' +
        '<rect x="28" y="130" width="344" height="232" rx="46" fill="' + OX + '" stroke="' + INK + '" stroke-width="7"/>' +
        '<rect x="41" y="143" width="318" height="206" rx="34" fill="none" stroke="' + BR + '" stroke-width="2.5" opacity=".8"/>' +
        '<path d="M76 136.5H210" stroke="#fff" stroke-opacity=".3" stroke-width="6" stroke-linecap="round"/>' +
        /* tuning window */
        '<rect x="138" y="158" width="124" height="48" rx="10" fill="' + GL + '" stroke="' + INK + '" stroke-width="5"/>' +
        '<path d="' + ticks + '" stroke="' + INK + '" stroke-width="1.8" fill="none" opacity=".7"/>' +
        '<rect data-part="glassOn" x="138" y="158" width="124" height="48" rx="10" fill="' + GR + '" opacity="0" clip-path="url(#cw' + u + ')"/>' +
        '<g clip-path="url(#cw' + u + ')"><g data-part="needle" data-origin="200 182"><path d="M200 160V204" stroke="' + OX + '" stroke-width="3.2" stroke-linecap="round"/><circle cx="200" cy="203" r="3.4" fill="' + OX + '"/></g></g>' +
        /* eyes: knobs */
        knob(88, 182, 'L') + knob(312, 182, 'R') +
        '<circle data-part="pupilL" cx="91" cy="183" r="12" fill="' + INK + '"/>' +
        '<circle data-part="pupilR" cx="315" cy="183" r="12" fill="' + INK + '"/>' +
        '<g clip-path="url(#cl' + u + ')"><rect data-part="lidL" data-origin="88 148" x="52" y="148" width="72" height="68" rx="2" fill="' + BR + '" stroke="' + INK + '" stroke-width="4.5"/></g>' +
        '<g clip-path="url(#cr' + u + ')"><rect data-part="lidR" data-origin="312 148" x="276" y="148" width="72" height="68" rx="2" fill="' + BR + '" stroke="' + INK + '" stroke-width="4.5"/></g>' +
        /* grille = mouth */
        '<g data-part="mouth" data-origin="200 286">' +
          '<circle cx="200" cy="286" r="56" fill="#2A1A14" stroke="' + BR + '" stroke-width="7"/>' +
          '<circle data-part="ring1" data-origin="200 286" cx="200" cy="286" r="43" fill="none" stroke="' + BR + '" stroke-width="3.4" opacity=".92"/>' +
          '<circle data-part="ring2" data-origin="200 286" cx="200" cy="286" r="29" fill="none" stroke="' + BR + '" stroke-width="3.4" opacity=".92"/>' +
          '<circle data-part="ring3" data-origin="200 286" cx="200" cy="286" r="14" fill="' + BR + '"/>' +
        '</g>' +
        /* on-record lamp and a screw */
        '<circle cx="80" cy="330" r="10" fill="#2A1A14" stroke="' + BR + '" stroke-width="3"/>' +
        '<circle data-part="lampOn" data-origin="80 330" cx="80" cy="330" r="6.5" fill="' + GR + '" opacity="0"/>' +
        '<circle cx="320" cy="330" r="7" fill="' + BR + '" stroke="' + INK + '" stroke-width="2.5"/><path d="M315.5 332.5L324.5 327.5" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' +
        /* antenna (signature part) */
        '<g data-part="antenna" data-origin="236 134">' +
          '<g data-part="antennaExt" data-origin="236 134">' +
            '<rect x="230.5" y="86" width="11" height="52" rx="2" fill="' + BR + '" stroke="' + INK + '" stroke-width="3"/>' +
            '<rect x="232.5" y="50" width="7" height="40" rx="2" fill="' + BR + '" stroke="' + INK + '" stroke-width="3"/>' +
            '<rect x="233.8" y="22" width="4.4" height="32" rx="2" fill="' + BR + '" stroke="' + INK + '" stroke-width="2.4"/>' +
          '</g>' +
          '<g data-part="tip" data-origin="236 18"><circle cx="236" cy="18" r="8" fill="#2A1A14" stroke="' + BR + '" stroke-width="3"/></g>' +
          '<g data-part="tipHalo" data-origin="236 18" opacity="0"><circle cx="236" cy="18" r="13" fill="' + GR + '" opacity=".32"/></g>' +
          '<g data-part="tipOn" data-origin="236 18" opacity="0"><circle cx="236" cy="18" r="6" fill="' + GR + '"/></g>' +
        '</g>' +
        '<rect x="224" y="124" width="24" height="14" rx="4" fill="' + BR + '" stroke="' + INK + '" stroke-width="3"/>' +
      '</g>';
    if (staticIdle) {
      var T = {
        lidL: 'translate(88 148) scale(1 .42) translate(-88 -148)', lidR: 'translate(312 148) scale(1 .34) translate(-312 -148)',
        antenna: 'rotate(-84 236 134)', antennaExt: 'translate(236 134) scale(1 .22) translate(-236 -134)',
        tip: 'translate(0 90.5)', tipHalo: 'translate(0 90.5)', tipOn: 'translate(0 90.5)', pupilL: 'translate(4 0)', pupilR: 'translate(4 0)'
      };
      out = out.replace(/data-part="(\w+)"/g, function (m, n) { return T[n] ? m + ' transform="' + T[n] + '"' : m; });
    }
    return out;
  }

  /* ---- states ---- */
  var EXT = 116;
  function ant(ext, rot, lit) {
    var y = (1 - ext) * EXT;
    return {
      antenna: { rotate: rot }, antennaExt: { scaleY: ext }, tip: { y: y },
      tipHalo: { y: y, opacity: lit ? 1 : 0 }, tipOn: { y: y, opacity: lit ? 1 : 0 }
    };
  }
  function lids(a, b, rl, rr) { return { lidL: { scaleY: a, rotate: rl || 0 }, lidR: { scaleY: b == null ? a : b, rotate: rr || 0 } }; }
  function mix() { var o = {}, i, k; for (i = 0; i < arguments.length; i++) for (k in arguments[i]) o[k] = Object.assign(o[k] || {}, arguments[i][k]); return o; }
  function pose(base, extra) { return Object.assign({ $extends: 'idle' }, base, extra || {}); }

  var states = {
    idle: mix(lids(0.42, 0.34), ant(0.22, -84, false), { pupilL: { x: 4 }, pupilR: { x: 4 } }),
    attend: pose(mix(lids(0.14), ant(0.6, -30, false), { body: { y: -4 } }), { $spring: 'snap' }),
    listen: pose(mix(lids(0.04), ant(1, 8, true), { body: { rotate: -2, y: -3 }, eyeL: { scale: 1.04 }, eyeR: { scale: 1.04 }, pupilL: { x: 0 }, pupilR: { x: 0 } }), {
      $spring: 'snap', $gaze: 0.5,
      levelMap: { mouth: { scale: [0, 0.05] }, ring1: { scale: [0, 0.1] }, ring2: { scale: [0, 0.18] }, ring3: { scale: [0, 0.32] }, needle: { x: [-8, 38] }, antenna: { rotate: [0, 7] } }
    }),
    think: pose(mix(lids(0.52, 0.5), ant(0.7, -12, false), { needle: { x: -30 }, pupilL: { x: 5, y: -8 }, pupilR: { x: 5, y: -8 } }), { $gaze: 0.15 }),
    'ask-a': pose(mix(lids(0.08), ant(0.9, -26, true), { body: { rotate: -6, x: -10 }, pupilL: { x: -7 }, pupilR: { x: -7 } }), { $spring: 'snap', $gaze: 0.2 }),
    'ask-b': pose(mix(lids(0.08), ant(0.9, 30, true), { body: { rotate: 6, x: 10 }, pupilL: { x: 7 }, pupilR: { x: 7 } }), { $spring: 'snap', $gaze: 0.2 }),
    sealed: pose(mix(lids(0.2, 0.2, -4, 4), ant(1, 14, true), {
      body: { scaleX: 0.96, scaleY: 1.07, y: -8 }, lampOn: { opacity: 1 }, glassOn: { opacity: 0.38 },
      mouth: { scale: 1.05 }, ring1: { scale: 1.06 }, ring2: { scale: 1.1 }, ring3: { scale: 1.2 }, needle: { x: 40 }, pupilL: { x: 0, y: 1 }, pupilR: { x: 0, y: 1 }
    }), { $spring: 'snap', $gaze: 0.3 }),
    concern: pose(mix(lids(0.5, 0.5, -11, 11), ant(0.45, -58, false), {
      body: { y: 3, rotate: 1.5 }, mouth: { scaleY: 0.88, y: 5 }, pupilL: { x: 0, y: 3 }, pupilR: { x: 0, y: 3 }, needle: { x: -42 }
    }), { $gaze: 0.35 }),
    sleep: pose(mix(lids(1), ant(0.2, -90, false), { body: { y: 8, scaleY: 0.98 }, needle: { x: -44 } }), { $breath: 1.8, $breathPeriod: 5.2, $gaze: 0 }),
    tune: pose(mix(lids(0.2), ant(1, 14, false), { eyeL: { rotate: 150 }, eyeR: { rotate: -150 }, needle: { x: 44 }, body: { rotate: 1.5 } }), { $spring: 'snap', $gaze: 0 })
  };

  var API = { inner: inner, states: states, colours: { OX: OX, INK: INK, BR: BR, GR: GR } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.SunnuArt = API;
})(typeof window !== 'undefined' ? window : globalThis);
