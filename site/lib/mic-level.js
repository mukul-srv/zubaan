/*! mic-level: real microphone level 0..1 via Web Audio. Never synthesises levels. Global MicLevel. */
(function (root) {
  'use strict';
  var subs = [], ctx = null, stream = null, an = null, buf = null, timer = 0, startP = null;
  var floor = 0.004, level = 0, calib = 0, lastT = 0;

  function fail(code, msg, err) { var e = new Error(msg || code); e.code = code; if (err) e.cause = err; return e; }
  function emit(v) { for (var i = 0; i < subs.length; i++) { try { subs[i](v); } catch (e) { } } }

  function sample() {
    if (!an) return;
    var t = performance.now(), dt = Math.min(0.1, (t - lastT) / 1000 || 0.033); lastT = t;
    an.getFloatTimeDomainData(buf);
    var s = 0; for (var i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    var rms = Math.sqrt(s / buf.length);
    // noise floor: follows the quiet envelope (drops fast, rises very slowly)
    if (calib < 12) { floor = calib === 0 ? rms : Math.min(floor, rms) * 0.5 + floor * 0.5; calib++; }
    else if (rms < floor) floor += (rms - floor) * 0.2; else floor += (rms - floor) * 0.0015;
    var x = Math.max(0, rms - floor * 1.6 - 0.003);
    var target = Math.min(1, Math.pow(x / 0.09, 0.7));   // gentle gain: ~speaking at arm's length reaches 0.5-0.9
    level += (target - level) * (1 - Math.exp(-dt / (target > level ? 0.035 : 0.12)));
    if (level < 0.004) level = 0;
    emit(level);
  }

  var MicLevel = {
    get level() { return level; },
    get running() { return !!an; },
    supported: !!(root.navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (root.AudioContext || root.webkitAudioContext)),
    onLevel: function (fn) { subs.push(fn); return function () { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; },
    /** Resolves {sampleRate} when audio flows. Rejects with Error whose .code is one of:
     *  unsupported | insecure | denied | no-device | busy | error */
    start: function () {
      if (startP) return startP;
      if (!MicLevel.supported) return Promise.reject(fail('unsupported', 'Microphone or Web Audio is not available in this browser'));
      if (root.isSecureContext === false) return Promise.reject(fail('insecure', 'Microphone needs https or localhost'));
      startP = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } }).then(function (s) {
        stream = s;
        var AC = root.AudioContext || root.webkitAudioContext;
        ctx = new AC();
        var src = ctx.createMediaStreamSource(s);
        an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0;
        buf = new Float32Array(an.fftSize);
        src.connect(an);
        s.getAudioTracks().forEach(function (tr) { tr.addEventListener('ended', function () { MicLevel.stop(); }); });
        floor = 0.004; level = 0; calib = 0; lastT = performance.now();
        timer = setInterval(sample, 33);
        return ctx.resume ? ctx.resume().then(function () { return { sampleRate: ctx.sampleRate }; }) : { sampleRate: ctx.sampleRate };
      }).catch(function (e) {
        startP = null; MicLevel.stop();
        var n = e && e.name, code = 'error';
        if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') code = 'denied';
        else if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') code = 'no-device';
        else if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') code = 'busy';
        throw e && e.code ? e : fail(code, (e && e.message) || code, e);
      });
      return startP;
    },
    stop: function () {
      if (timer) clearInterval(timer); timer = 0;
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null;
      if (ctx && ctx.close) { try { ctx.close(); } catch (e) { } } ctx = null; an = null; buf = null; startP = null;
      if (level !== 0) { level = 0; emit(0); }
    }
  };
  root.MicLevel = MicLevel;
  if (typeof module !== 'undefined' && module.exports) module.exports = MicLevel;
})(typeof globalThis !== 'undefined' ? globalThis : this);
