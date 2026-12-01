/*! speech: Web Speech recognition (interim) + speechSynthesis wrapper. Global Speech. Optional MicLevel hookup. */
(function (root) {
  'use strict';
  var SR = root.SpeechRecognition || root.webkitSpeechRecognition;
  var synth = root.speechSynthesis;
  var CODES = { 'not-allowed': 'denied', 'service-not-allowed': 'denied', 'no-speech': 'no-speech', 'audio-capture': 'no-device', 'network': 'network', 'language-not-supported': 'lang', 'aborted': 'aborted' };

  function pickVoice(lang) {
    if (!synth || !synth.getVoices) return null;
    var vs = synth.getVoices(), l = lang.toLowerCase(), base = l.split('-')[0];
    return vs.filter(function (v) { return v.lang && v.lang.toLowerCase().replace('_', '-') === l; })[0] ||
      vs.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(base) === 0; })[0] || null;
  }

  var Speech = {
    supported: !!SR,
    supportedTTS: !!synth,
    /** listen({lang,onInterim(text),onFinal(text,confidence),onError({code,message,fatal}),onEnd,onLevel(0..1),continuous,level}) -> {stop,abort}
     *  level (default true when MicLevel is loaded and onLevel given): also starts MicLevel and forwards real levels. */
    listen: function (o) {
      o = o || {};
      var err = function (code, message, fatal) { if (o.onError) o.onError({ code: code, message: message || code, fatal: fatal !== false }); };
      var ctl = { stop: function () { }, abort: function () { } };
      if (!SR) { setTimeout(function () { err('unsupported', 'Speech recognition is not available in this browser'); if (o.onEnd) o.onEnd(); }, 0); return ctl; }
      var rec = new SR(), ended = false, finalText = '', offLevel = null, useLevel = !!(o.onLevel && root.MicLevel && o.level !== false);
      rec.lang = o.lang || 'hi-IN'; rec.interimResults = true; rec.continuous = !!o.continuous; rec.maxAlternatives = 1;
      function cleanup() { if (offLevel) { offLevel(); offLevel = null; } if (useLevel) root.MicLevel.stop(); }
      rec.onresult = function (e) {
        var interim = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          var r = e.results[i], t = r[0].transcript;
          if (r.isFinal) { finalText += t; if (o.onFinal) o.onFinal(t.trim(), r[0].confidence); } else interim += t;
        }
        if (interim && o.onInterim) o.onInterim((finalText + interim).trim());
      };
      rec.onerror = function (e) { var c = CODES[e.error] || 'error'; if (c !== 'aborted') err(c, e.message || e.error, c !== 'no-speech'); };
      rec.onend = function () { if (ended) return; ended = true; cleanup(); if (o.onEnd) o.onEnd(); };
      function go() { try { rec.start(); } catch (e) { err('error', e.message); } }
      ctl.stop = function () { try { rec.stop(); } catch (e) { } };
      ctl.abort = function () { ended = true; try { rec.abort(); } catch (e) { } cleanup(); };
      if (useLevel) {
        offLevel = root.MicLevel.onLevel(o.onLevel);
        root.MicLevel.start().then(go, function (e) {
          // a denied mic is fatal; other mic problems must not block recognition (Android Chrome may not share the mic)
          if (e.code === 'denied' || e.code === 'unsupported' || e.code === 'insecure') { err(e.code, e.message); ended = true; cleanup(); if (o.onEnd) o.onEnd(); }
          else { err('level-unavailable', e.message, false); go(); }
        });
      } else go();
      return ctl;
    },
    /** say(text, lang) -> Promise<boolean> (false when unsupported or no voice) */
    say: function (text, lang) {
      return new Promise(function (res) {
        if (!synth || !root.SpeechSynthesisUtterance) return res(false);
        try {
          synth.cancel();
          var u = new SpeechSynthesisUtterance(text); u.lang = lang || 'hi-IN';
          var v = pickVoice(u.lang); if (v) u.voice = v;
          u.rate = 0.95; u.onend = function () { res(true); }; u.onerror = function () { res(false); };
          synth.speak(u);
        } catch (e) { res(false); }
      });
    },
    cancel: function () { if (synth) synth.cancel(); }
  };
  root.Speech = Speech;
  if (typeof module !== 'undefined' && module.exports) module.exports = Speech;
})(typeof globalThis !== 'undefined' ? globalThis : this);
