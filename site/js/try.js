/* Try it: speak (real mic through Web Speech), tap a sample, or type. Four terms, two haans, a seal, a ticket out of the radio.
   Sunnu's grille follows the REAL mic level only. No permission or no support: concern, then the tap and type path. */
(function (root) {
  'use strict';
  var Z = root.Z = root.Z || {};
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var money = function (n) { return '₹' + Number(n).toLocaleString('en-IN'); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  Z.initTry = function (rig, ctx) {
    var reduce = ctx.reduce, gsap = root.gsap;
    var steps = {}; $$('.step', $('#tryPanel')).forEach(function (s) { steps[s.getAttribute('data-step')] = s; });
    var micBtn = $('#micBtn'), micLbl = $('#micLbl'), micNote = $('#micNote'), ticker = $('#ticker'), live = $('#tryLive');
    var lampWrap = $('#onRecord'), lampT = $('#onRecordT'), ticket = $('#ticket'), receipt = $('#receipt');
    var NOTE0 = micNote.textContent;
    var lang = 'hi-IN', listener = null, parsed = null, turn = 0, typing = null, timers = [], busy = false;
    var turnsEl = $$('.turn');

    function say(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); }
    function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; if (typing) { clearInterval(typing); typing = null; } }

    var shown = false;
    function show(name, focus) {
      Object.keys(steps).forEach(function (k) {
        var on = k === name, el = steps[k];
        if (on && el.hidden) {
          el.hidden = false;
          if (!reduce) gsap.fromTo(el, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', clearProps: 'all' });
        } else if (!on) el.hidden = true;
      });
      if (ctx.refresh) ctx.refresh();
      if (shown && root.innerWidth <= 860 && ctx.scrollToY) setTimeout(function () { ctx.scrollToY(Math.max(0, $('#tryPanel').getBoundingClientRect().top + root.scrollY - 70)); }, 60);
      shown = true;
    }

    /* ---------- the ticker (tuning window) ---------- */
    function typeInto(text, done) {
      clearInterval(typing); var i = 0; ticker.classList.remove('is-interim');
      if (reduce) { ticker.textContent = text; if (done) done(); return; }
      typing = setInterval(function () {
        i = Math.min(text.length, i + 2); ticker.textContent = text.slice(0, i);
        if (i >= text.length) { clearInterval(typing); typing = null; if (done) done(); }
      }, 26);
    }

    /* ---------- parse ---------- */
    function payText(r) {
      if (r.rate == null) return null;
      return money(r.rate) + (r.unit === 'day' ? ' per day' : r.unit === 'month' ? ' per month' : ' for the job');
    }
    function renderTerms(r, raw) {
      var rows = {
        work: r.work, pay: payText(r), days: r.days != null ? r.days + (r.days === 1 ? ' day' : ' days') : null, payday: r.payday
      };
      $$('#terms .term').forEach(function (row, i) {
        var dd = $('dd', row), k = dd.getAttribute('data-k'), v = rows[k];
        dd.classList.toggle('miss', v == null);
        dd.textContent = v == null ? 'Not said: ask again' : v;
        row.classList.remove('is-new');
      });
      $('#heardLine').textContent = 'Heard: “' + raw + '”';
      $('#totalLine').textContent = r.unit === 'day' && r.total != null ? 'Works out to ' + money(r.total) + ' for ' + r.days + ' days.'
        : r.unit === 'total' ? 'Total ' + money(r.rate) + ' for the whole job.' : r.unit === 'month' ? 'Monthly pay, so there is no single total.' : '';
      $('#okBtn').disabled = r.rate == null;
      if (!reduce) {
        var dds = $$('#terms dd'); gsap.fromTo(dds, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.32, stagger: 0.16, ease: 'back.out(1.6)', clearProps: 'all' });
      }
    }

    function accept(text) {
      text = (text || '').trim();
      if (!text) return;
      parsed = DealParse.parse(text);
      var any = parsed.work || parsed.rate != null || parsed.days != null || parsed.payday;
      if (!any) {
        rig.set('concern'); later(function () { rig.set('idle'); }, 1800);
        micNote.textContent = 'Sunnu could not find a deal in that: “' + text + '”. Try one of the samples, or say the work, the pay, the days and the payday.';
        say('Could not find a deal in that. Try a sample or say it again.');
        return;
      }
      rig.set('think');
      renderTerms(parsed, text);
      show('terms');
      say('Four terms read: ' + [parsed.work, payText(parsed), parsed.days != null ? parsed.days + ' days' : null, parsed.payday].filter(Boolean).join(', ') + '.');
      later(function () { rig.set('attend'); }, 900);
    }

    /* ---------- speak ---------- */
    function stopListening() {
      if (listener) { try { listener.stop(); } catch (e) { } listener = null; }
      micBtn.setAttribute('aria-pressed', 'false'); micLbl.textContent = 'Speak a deal'; rig.level(0);
    }
    function problem(msg) {
      stopListening(); rig.set('concern'); ctx.calm(false);
      micNote.textContent = msg + ' Tap a sample or type one: you get the same result.';
      say(msg);
      later(function () { rig.set('idle'); }, 2200);
    }
    function startListening() {
      clearTimers();
      if (!root.Speech || !Speech.supported) { problem('This browser has no speech recognition, so Sunnu cannot read your words.'); return; }
      rig.set('listen'); ticker.textContent = ''; ticker.classList.add('is-interim');
      micBtn.setAttribute('aria-pressed', 'true'); micLbl.textContent = 'Listening… tap to stop';
      micNote.textContent = 'Listening. Say something like: “800 roz, 6 din, paisa Shanivar ko, putai ka kaam”.';
      var got = false;
      listener = Speech.listen({
        lang: lang,
        onLevel: function (v) { rig.level(v); },
        onInterim: function (t) { ticker.classList.add('is-interim'); ticker.textContent = t; },
        onFinal: function (t) { got = true; ticker.classList.remove('is-interim'); ticker.textContent = t; $('#dealIn').value = t; stopListening(); accept(t); },
        onError: function (e) {
          if (e.code === 'no-speech') { problem('Nothing was heard.'); return; }
          if (e.code === 'denied') { problem('The microphone is blocked for this page.'); return; }
          if (e.code === 'no-device') { problem('No microphone was found.'); return; }
          if (e.code === 'network') { problem('The browser’s speech service is not reachable.'); return; }
          if (e.code === 'lang') { problem('This browser does not offer that speech language.'); return; }
          problem('The microphone did not start (' + e.code + ').');
        },
        onEnd: function () { if (!got && listener) { stopListening(); if (rig.state === 'listen') rig.set('idle'); } }
      });
    }
    micBtn.addEventListener('click', function () {
      if (micBtn.getAttribute('aria-pressed') === 'true') { stopListening(); rig.set('idle'); ticker.classList.remove('is-interim'); return; }
      startListening();
    });
    $$('.seg-b').forEach(function (b) {
      b.addEventListener('click', function () {
        lang = b.getAttribute('data-lang');
        $$('.seg-b').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        $('#dealIn').setAttribute('lang', lang === 'hi-IN' ? 'hi-Latn' : 'en');
      });
    });
    var hasSpeech = !!(root.Speech && Speech.supported);
    if (!hasSpeech) { NOTE0 = micNote.textContent = 'This browser has no speech recognition, so the mic path is off here. The tap and type paths make the same programme card.'; micBtn.setAttribute('aria-describedby', 'micNote'); }

    /* ---------- tap and type ---------- */
    function viaText(text) {
      clearTimers(); stopListening(); rig.set('listen');
      micNote.textContent = NOTE0;
      typeInto(text, function () { later(function () { accept(text); }, 350); });
    }
    $$('#samples .chip').forEach(function (c) { c.addEventListener('click', function () { viaText(c.getAttribute('data-deal')); }); });
    $('#typeForm').addEventListener('submit', function (e) { e.preventDefault(); var v = $('#dealIn').value; if (v.trim()) viaText(v); });

    $('#againBtn').addEventListener('click', function () { reset(); });
    $('#againBtn2').addEventListener('click', function () { reset(); });
    $('#okBtn').addEventListener('click', function () { turn = 0; setTurns(); show('haan'); rig.set('ask-a'); say('Karigar, please say haan.'); });

    /* ---------- two haans ---------- */
    function setTurns() {
      turnsEl.forEach(function (t, i) {
        var done = i < turn, wait = i > turn, b = $('button', t);
        t.classList.toggle('is-done', done); t.classList.toggle('is-wait', wait);
        b.disabled = wait || done;
        $('[data-s]', t).textContent = done ? 'said haan' : (wait ? 'waits' : 'says haan');
      });
    }
    function doHaan(i) {
      if (i !== turn) return;
      turn++; setTurns();
      if (turn === 1) {
        rig.set('listen'); later(function () { rig.set('ask-b'); }, 650);
        say('Karigar said haan. Malik, please say haan.');
        var nb = $('button:not([disabled])', turnsEl[1]); if (nb) setTimeout(function () { nb.focus({ preventScroll: true }); }, 700);
      } else seal();
    }
    $$('[data-haan]').forEach(function (b) { b.addEventListener('click', function () { doHaan(b.getAttribute('data-haan') === 'a' ? 0 : 1); }); });
    var sayBtn = $('#sayHaan');
    if (hasSpeech) {
      sayBtn.hidden = false;
      sayBtn.addEventListener('click', function () {
        if (listener) { stopListening(); return; }
        rig.set('listen');
        listener = Speech.listen({
          lang: lang, onLevel: function (v) { rig.level(v); },
          onFinal: function (t) {
            stopListening();
            if (/h[aā]+n|हाँ|हां|हाँ|\byes\b|theek|ठीक|\bji\b|\bha\b/i.test(t)) { doHaan(turn); }
            else { rig.set('concern'); say('Did not hear a clear haan. Tap the button or try again.'); later(function () { rig.set(turn === 0 ? 'ask-a' : 'ask-b'); }, 1500); }
          },
          onError: function () { stopListening(); rig.set('concern'); later(function () { rig.set(turn === 0 ? 'ask-a' : 'ask-b'); }, 1500); },
          onEnd: function () { if (listener) stopListening(); }
        });
      });
    }

    /* ---------- the seal ---------- */
    function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
    function fingerprint(str) {
      if (root.crypto && crypto.subtle && root.TextEncoder) return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(hex);
      var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      return Promise.resolve(('00000000' + (h >>> 0).toString(16)).slice(-8).repeat(8));
    }
    function seal() {
      var r = parsed, when = new Date(), hhmm = ('0' + when.getHours()).slice(-2) + ':' + ('0' + when.getMinutes()).slice(-2);
      var data = JSON.stringify({ work: r.work, rate: r.rate, unit: r.unit, days: r.days, payday: r.payday, haan: ['karigar', 'malik'], at: when.toISOString() });
      fingerprint(data).then(function (fp) {
        var short = fp.slice(0, 16).replace(/(.{4})/g, '$1 ').trim().toUpperCase();
        $('#rFp').textContent = 'ZB1-DEMO ' + short;
        var tag = '#ZBN-DEMO-' + fp.slice(0, 4).toUpperCase();
        var items = [['Kaam', r.work || 'Not said'], ['Paisa', r.rate != null ? money(r.rate) + '<small> ' + (r.unit === 'day' ? 'per day' : r.unit === 'month' ? 'per month' : 'for the job') + '</small>' : 'Not said'],
          ['Din', r.days != null ? r.days + ' days' : 'Not said'], ['Paisa kab', r.payday || 'Not said']];
        $('#rTerms').innerHTML = items.map(function (it) { return '<div><dt>' + it[0] + '</dt><dd>' + (it[0] === 'Paisa' ? it[1] : esc(it[1])) + '</dd></div>'; }).join('');
        $('#rHaan').textContent = 'Karigar said haan · Malik said haan · ' + hhmm + ' (this browser’s clock)';
        $('.r-code', receipt).innerHTML = tag + ' <span class="tag">SAMPLE</span>';
        buildTicket(items, tag, hhmm);
        rig.set('sealed'); ctx.calm(true);
        lampWrap.classList.add('is-on'); $('.tuning-window').classList.add('is-done'); lampT.textContent = 'ON RECORD'; $('.lamp', lampWrap).classList.add('on');
        show('sealed');
        slideTicket();
        say('Sealed. On record. A receipt slid out of the radio.');
        later(function () { receipt.focus({ preventScroll: true }); ctx.calm(false); }, 1300);
      });
    }
    function buildTicket(items, tag, hhmm) {
      ticket.innerHTML = '<div class="receipt"><p class="r-top"><span class="r-lamp"></span><b>ON RECORD</b></p><dl class="r-terms">' +
        items.map(function (it) { return '<div><dt>' + it[0] + '</dt><dd>' + (it[0] === 'Paisa' ? it[1] : esc(it[1])) + '</dd></div>'; }).join('') +
        '</dl><p class="r-haan">Haan × 2 · ' + hhmm + '</p></div>';
    }
    function slideTicket() {
      ticket.style.display = '';
      if (reduce) { gsap.set(ticket, { y: 0, opacity: 1, rotate: 0 }); return; }
      gsap.killTweensOf(ticket);
      gsap.fromTo(ticket, { y: 190, opacity: 0, rotate: 0 }, { y: 0, opacity: 1, rotate: -1.6, duration: 1.15, ease: 'power3.out', delay: 0.25 });
    }

    function reset() {
      clearTimers(); stopListening(); parsed = null; turn = 0;
      micNote.textContent = NOTE0; ticker.textContent = ''; $('#dealIn').value = '';
      lampWrap.classList.remove('is-on'); $('.tuning-window').classList.remove('is-done'); lampT.textContent = 'STANDBY'; $('.lamp', lampWrap).classList.remove('on');
      if (!reduce) gsap.to(ticket, { y: 190, opacity: 0, duration: 0.4, ease: 'power2.in', onComplete: function () { ticket.innerHTML = ''; } }); else ticket.innerHTML = '';
      rig.set('idle'); ctx.calm(false);
      show('speak'); setTurns();
      say('Ready for another deal.');
    }

    /* initial state: script hides the later steps (the page without JS shows sample 1 filled in) */
    $('#ticker').textContent = '';
    ticket.innerHTML = '';
    show('speak'); setTurns();
    $('#againBtn') && ($('#againBtn').disabled = false);
    return { reset: reset, rig: rig };
  };
})(window);
