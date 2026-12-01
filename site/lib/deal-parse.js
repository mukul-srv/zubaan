/*! deal-parse: rules parser for spoken/typed deals (Hinglish, Hindi in Devanagari, English). Global DealParse.
 *  parse(text) -> { work, workKey, rate, unit:'day'|'month'|'total'|null, days, payday, paydayKind, paydayValue, total, advance, missing[], raw }
 *  Anything not found is null (the UI shows "Not said: ask again"). No network, no dependencies. */
(function (root) {
  'use strict';

  // ---- Devanagari -> rough Latin (for matching only) -------------------------
  var C = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l' };
  var NK = { 'ड': 'r', 'ढ': 'rh', 'फ': 'f' };
  var IV = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ii', 'उ': 'u', 'ऊ': 'uu', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o' };
  var MV = { 'ा': 'aa', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
  function translit(w) {
    var u = [], i, ch, cur = null;
    for (i = 0; i < w.length; i++) {
      ch = w[i];
      if (C[ch]) {
        if (w[i + 1] === '़') { var nk = NK[ch]; cur = { c: nk || C[ch], v: null, n: 1 }; i++; } else cur = { c: C[ch], v: null, n: 1 };
        u.push(cur);
      } else if (ch === '्') { if (cur) { cur.v = ''; cur.halant = true; } }
      else if (MV[ch]) { if (cur) cur.v = MV[ch]; }
      else if (IV[ch]) { u.push({ c: '', v: IV[ch], n: 0 }); cur = null; }
      else if (ch === 'ं' || ch === 'ँ') { if (u.length) u[u.length - 1].nas = 1; }
      else if (ch === 'ः') { u.push({ c: 'h', v: '', n: 1, ex: 1 }); }
      else if (ch === '़') { }
      else { u.push({ c: ch, v: '', n: 0, lit: 1 }); cur = null; }
      // merge halant-ended consonant into the next unit
      if (u.length > 1) { var pv = u[u.length - 2], cu = u[u.length - 1]; if (pv.halant && cu.n && !cu.lit && pv !== cu) { cu.c = pv.c + cu.c; cu.n += pv.n; u.splice(u.length - 2, 1); } }
    }
    // drop trailing lone halant units are already merged; apply schwa deletion right to left
    var m = u.length;
    for (i = m - 1; i >= 0; i--) {
      var s = u[i];
      if (s.v === null) {
        var del = false;
        if (i === m - 1) del = true;
        else if (i > 0 && s.n < 2) {
          var pr = u[i - 1], nx = u[i + 1];
          del = !!(pr && (pr.v !== '' ) && nx && nx.v !== '');
        }
        s.v = del ? '' : 'a';
      } else if (s.v === '' && s.halant && i === m - 1) s.v = '';
    }
    return u.map(function (s) { return s.c + s.v + (s.nas ? 'n' : ''); }).join('');
  }
  var DEV = /[ऀ-ॿ]/;

  // ---- canonical form: collapses common Hinglish spelling variance ----------
  function canon(w) {
    w = w.toLowerCase().replace(/[’']/g, '');
    return w.replace(/aa+/g, 'a').replace(/ee+|ii+/g, 'i').replace(/oo+|uu+/g, 'u').replace(/sh/g, 's').replace(/ph/g, 'f')
      .replace(/z/g, 'j').replace(/w/g, 'v').replace(/chh/g, 'ch').replace(/ou/g, 'au').replace(/([b-df-hj-np-tv-z])\1+/g, '$1');
  }
  function set(str) { var o = {}; str.split(/\s+/).forEach(function (w) { if (w) o[canon(w)] = 1; }); return o; }
  function P(alts) { return new RegExp('(?:^| )(?:' + alts.split('|').map(function (a) { return a.split(/\s+/).map(canon).join(' '); }).join('|') + ')(?: |$)'); }
  function map(obj) { var o = {}; for (var k in obj) obj[k].split(/\s+/).forEach(function (w) { if (w) o[canon(w)] = +k; }); return o; }

  // ---- lexicon --------------------------------------------------------------
  var NUMW = map({
    1: 'ek one pehli pahli', 2: 'do two', 3: 'teen tin three', 4: 'char four', 5: 'panch pach five', 6: 'chhe chhah chah che chhai six', 7: 'saat sat seven', 8: 'aath ath aat eight', 9: 'nau nao nine',
    10: 'das dus ten', 11: 'gyarah gyara giyarah eleven', 12: 'barah bara twelve', 13: 'terah tera terha thirteen', 14: 'chaudah chauda chaudha fourteen', 15: 'pandrah pandra pandrha fifteen', 16: 'solah sola sixteen',
    17: 'satrah satra seventeen', 18: 'atharah athara atrah eighteen', 19: 'unnis unnees unis nineteen', 20: 'bees bis twenty', 21: 'ikkis ikkees', 22: 'baais bais baees', 23: 'teis', 24: 'chaubis chaubees',
    25: 'pachis pachchis pacchis pachees', 26: 'chhabbis chhabis', 27: 'sattais sataees', 28: 'atthais athais', 29: 'untis unatees', 30: 'tis tees thirty', 40: 'chalis chaalis forty', 50: 'pachas pachaas fifty', 60: 'sixty', 70: 'sattar seventy', 80: 'assi eighty', 90: 'nabbe ninety'
  });
  var MULT = { 'sau': 100, 'so': 0, 'hundred': 100, 'hajar': 1000, 'hazar': 1000, 'thousand': 1000, 'lakh': 100000, 'lac': 100000, 'lak': 100000, 'k': 1000 };
  var MULTC = {}; for (var mk in MULT) if (MULT[mk]) MULTC[canon(mk)] = MULT[mk];
  var HALF = set('sadhe saade'), QTR = set('sava'), PAUNE = set('paune');
  var DEDH = set('dedh derh'), DHAI = set('dhai adhai');
  var AADHA = set('aadha adha aadhi adhi half');
  var DIN = set('din days day dino dinon divas');
  var HAFTA = set('hafta hafte hafta haftay week weeks');
  var DATEW = set('tareekh tarikh tarik date tarikhon');
  var SUFFIX = set('st nd rd th');
  var RS = set('rs rupaye rupaya rupees rupee rupiya rupya inr ru rupay');
  var ADV = set('advance peshgi pehle pahle');
  var DAYW = set('roz roj rozana rojana dihadi dihari daily perday rojdar');
  var PER = set('per prati har every each');
  var MONTHW = set('mahina mahine mahinay month monthly mahinewar mahinawar maas');
  var TOTALW = set('poora pura puri pure total lumpsum lump kul fixed theka theke');
  var NOTOT = set('hone hoga hogi ho hota hui hua karne karke honay');
  var KA = set('ka ke ki');
  var KAAM = set('kaam kam work job');
  var WEEKD = { 0: 'ravivar itvar itwar sunday', 1: 'somvar somwar monday', 2: 'mangalvar mangalwar tuesday', 3: 'budhvar budhwar wednesday', 4: 'guruvar guruwar brihaspativar veervar thursday', 5: 'shukravar shukrawar friday', 6: 'shanivar shaniwar sanichar saturday' };
  var WD = map(WEEKD);
  var WDN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var RANGE_B = set('se from to till tak'), RANGE_A = set('se to till tak from');
  var PAYW = set('paisa paise payment pay milega milenge dena denge bhugtan hisab hisaab');

  var TRADES = [
    ['painting', 'Painting (Putai)', 'putai painting paint painter rangai color colour'],
    ['cooking', 'Cooking (Khana)', 'khana rasoi cooking cook chef bawarchi rasoiya'],
    ['tile', 'Tile work (Tile)', 'tile tiles tiling'],
    ['plumbing', 'Plumbing (Nal)', 'plumbing plumber nal pipe'],
    ['cleaning', 'Cleaning (Safai)', 'safai cleaning jhadu pocha clean'],
    ['driver', 'Driving (Driver)', 'driver driving gaadi gadi'],
    ['mason', 'Masonry (Mistri)', 'mistri raajmistri rajmistri masonry plaster chinai eent'],
    ['carpentry', 'Carpentry (Badhai)', 'badhai carpenter carpentry lakdi furniture'],
    ['electrical', 'Electrical (Bijli)', 'bijli electrician wiring electric'],
    ['welding', 'Welding', 'welding welder'],
    ['garden', 'Gardening (Mali)', 'mali bagicha garden gardening'],
    ['security', 'Security (Chowkidar)', 'chowkidar guard watchman security'],
    ['labour', 'Labour (Majdoori)', 'majdoori majduri labour labor beldar loading']
  ].map(function (t) { return { key: t[0], label: t[1], w: set(t[2]) }; });

  // ---- tokenizer ------------------------------------------------------------
  var DDIG = '०१२३४५६७८९';
  function tokenize(text) {
    var s = String(text).normalize('NFC').replace(/[०-९]/g, function (d) { return DDIG.indexOf(d); }).replace(/₹/g, ' rs ');
    var re = /(\d+(?:,\d{2,3})*(?:\.\d+)?)|([\p{L}\p{M}]+)/gu, m, out = [], prevEnd = 0;
    while ((m = re.exec(s))) {
      if (out.length) { var gap = s.slice(prevEnd, m.index); out[out.length - 1].sep = /[,;।\n|]|\.(?:\s|$)|[-–—]\s/.test(gap) && out[out.length - 1].w !== 'rs'; }
      var t;
      if (m[1]) t = { num: parseFloat(m[1].replace(/,/g, '')), w: '#', raw: m[1] };
      else {
        var raw = m[2], base = DEV.test(raw) ? translit(raw.replace(/[‌‍]/g, '')) : raw;
        t = { w: canon(base), raw: raw };
      }
      t.sep = false; out.push(t); prevEnd = m.index + m[0].length;
    }
    return out;
  }

  // ---- number expressions ---------------------------------------------------
  function numbers(tk) {
    var res = [], i = 0, n = tk.length;
    function isNumTok(t, prevDigit) { return t.num != null || NUMW[t.w] != null || MULTC[t.w] != null || HALF[t.w] || QTR[t.w] || PAUNE[t.w] || DEDH[t.w] || DHAI[t.w]; }
    while (i < n) {
      var t = tk[i];
      var starts = t.num != null || NUMW[t.w] != null || MULTC[t.w] != null || DEDH[t.w] || DHAI[t.w] || HALF[t.w] || QTR[t.w] || PAUNE[t.w] ||
        (AADHA[t.w] && tk[i + 1] && DIN[tk[i + 1].w]);
      if (!starts) { i++; continue; }
      var total = 0, cur = 0, frac = null, j = i, lastDigit = false, any = false, usedMult = false;
      for (; j < n; j++) {
        var x = tk[j];
        if (j > i && tk[j - 1].sep) break;
        if (x.num != null) { if (any && (lastDigit || !usedMult && cur > 0 && !frac)) break; if (any && lastDigit) break; cur += x.num; lastDigit = true; any = true; }
        else if (NUMW[x.w] != null) { if (lastDigit) break; cur += NUMW[x.w]; any = true; lastDigit = false; }
        else if (MULTC[x.w]) {
          if (x.w === 'k' && !(j > i && tk[j - 1].num != null)) break;
          var mult = MULTC[x.w], base = cur || 1;
          if (frac !== null) { base = (cur || 1) + frac; frac = null; }
          if (mult >= 1000) { total += base * mult; cur = 0; } else cur = base * mult;
          any = true; usedMult = true; lastDigit = false;
        }
        else if (DEDH[x.w]) { cur += 1.5; any = true; lastDigit = false; }
        else if (DHAI[x.w]) { cur += 2.5; any = true; lastDigit = false; }
        else if (HALF[x.w]) { frac = 0.5; any = true; lastDigit = false; }
        else if (QTR[x.w]) { frac = 0.25; any = true; lastDigit = false; }
        else if (PAUNE[x.w]) { frac = -0.25; any = true; lastDigit = false; }
        else if (AADHA[x.w] && j === i && tk[j + 1] && DIN[tk[j + 1].w]) { cur += 0.5; any = true; }
        else break;
      }
      if (frac !== null) cur += frac;
      if (any) res.push({ s: i, e: j - 1, v: total + cur, digit: tk[i].num != null });
      i = Math.max(j, i + 1);
    }
    return res;
  }

  // ---- helpers over tokens --------------------------------------------------
  function after(tk, e, m) { // m-th token after index e (1-based), stops at clause break
    for (var k = 0; k < m; k++) { if (tk[e + k].sep) return null; }
    return tk[e + m] || null;
  }
  function before(tk, s, m) {
    for (var k = 1; k <= m; k++) { var t = tk[s - k]; if (!t || t.sep) return null; }
    return tk[s - m];
  }
  function inNum(nums, idx) { for (var i = 0; i < nums.length; i++) if (idx >= nums[i].s && idx <= nums[i].e) return true; return false; }

  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

  function parse(text) {
    var raw = String(text == null ? '' : text);
    var tk = tokenize(raw), nums = numbers(tk), S = ' ' + tk.map(function (t) { return t.w === '#' ? '#' : t.w; }).join(' ') + ' ';
    S = S.trim();
    var out = { work: null, workKey: null, rate: null, unit: null, days: null, payday: null, paydayKind: null, paydayValue: null, total: null, advance: null, missing: [], raw: raw };

    // classify numbers
    var money = [], dateN = null, daysN = null, perDayMarkFor = -1;
    nums.forEach(function (nm, ix) {
      var n1 = after(tk, nm.e, 1), n2 = after(tk, nm.e, 2), p1 = before(tk, nm.s, 1);
      var v = nm.v;
      if (n1 && (DATEW[n1.w] || (SUFFIX[n1.w] && nm.digit)) && v >= 1 && v <= 31) { if (!dateN) dateN = v; nm.kind = 'date'; return; }
      if (n1 && DIN[n1.w] && /^(day|din|days|dino|dinon|divas)$/.test(n1.w)) {
        if (v === 1 && n2 && KA[n2.w]) { var n3 = after(tk, nm.e, 3); if (!(n3 && KAAM[n3.w])) { nm.kind = 'perday'; perDayMarkFor = ix; return; } }
        if (v <= 366 && !(p1 && PER[p1.w])) { if (daysN == null) daysN = v; nm.kind = 'days'; return; }
      }
      if (n1 && HAFTA[n1.w] && !(p1 && PER[p1.w]) && v <= 52) { if (daysN == null) daysN = v * 7; nm.kind = 'weeks'; return; }
      var rs = (n1 && RS[n1.w]) || (p1 && RS[p1.w]);
      if (v >= 50 || rs) { nm.kind = 'money'; money.push(nm); }
    });
    // advance vs rate
    var rateN = null;
    money.forEach(function (nm) {
      var n1 = after(tk, nm.e, 1), n2 = after(tk, nm.e, 2), p1 = before(tk, nm.s, 1);
      var adv = (n1 && ADV[n1.w] && n1.w !== canon('pehle')) || (n2 && n1 && RS[n1.w] && ADV[n2.w] && n2.w !== canon('pehle')) || (p1 && ADV[p1.w] && p1.w !== canon('pehle')) ||
        (n1 && n1.w === canon('pehle') && !(n2 && n2.w === canon('chahiye')));
      if (adv) { if (out.advance == null) out.advance = nm.v; nm.kind = 'advance'; }
    });
    var cand = money.filter(function (m) { return m.kind === 'money'; });
    // a candidate with a unit marker wins
    function unitFor(nm) {
      var ix = nums.indexOf(nm);
      if (perDayMarkFor >= 0 && ix > perDayMarkFor && nm.s - nums[perDayMarkFor].e <= 4) return 'day';
      for (var d = 1; d <= 4; d++) {
        var a = after(tk, nm.e, d), b = before(tk, nm.s, d);
        var i;
        if (a && !(a.num != null)) {
          if (DAYW[a.w] || (d <= 3 && /^(din|day)$/.test(a.w) && (d === 1 || RS[tk[nm.e + 1].w] || PER[tk[nm.e + d - 1].w]))) return 'day';
          if (MONTHW[a.w]) return 'month';
          if (TOTALW[a.w]) { var an = after(tk, nm.e, d + 1); if (!(an && NOTOT[an.w])) return 'total'; }
        }
        if (b && b.num == null) {
          if (DAYW[b.w] || (d <= 2 && /^(din|day)$/.test(b.w) && PER[(before(tk, nm.s, d + 1) || {}).w])) return 'day';
          if (MONTHW[b.w]) return 'month';
          if (TOTALW[b.w]) return 'total';
        }
      }
      return null;
    }
    var chosen = null, unit = null;
    for (var ci = 0; ci < cand.length; ci++) { var u = unitFor(cand[ci]); if (u) { chosen = cand[ci]; unit = u; break; } }
    if (!chosen && cand.length) chosen = cand[0];
    if (chosen) { out.rate = chosen.v; out.unit = unit; }
    out.days = daysN;
    if (unit === 'day' && daysN != null) out.total = out.rate * daysN;
    else if (unit === 'total') out.total = out.rate;

    // work
    var wi = -1;
    for (var i = 0; i < tk.length && !out.work; i++) {
      for (var t = 0; t < TRADES.length; t++) if (TRADES[t].w[tk[i].w]) { out.work = TRADES[t].label; out.workKey = TRADES[t].key; wi = i; break; }
    }
    if (!out.work) {
      for (var k = 0; k < tk.length; k++) {
        if (KAAM[tk[k].w] && k >= 2 && KA[tk[k - 1].w] && tk[k - 2].num == null && !inNum(nums, k - 2) && !tk[k - 2].sep) {
          var wd = tk[k - 2].raw; if (!/^(is|us|ye|vo|woh|kya|kaun|mera|tera|apna|ek|ye)$/i.test(wd) && wd.length > 2) { out.work = wd.charAt(0).toUpperCase() + wd.slice(1); out.workKey = 'other'; break; }
        }
      }
    }

    // payday
    var hasHalf = tk.some(function (t, ix) { return AADHA[t.w] && !(tk[ix + 1] && DIN[tk[ix + 1].w]); }) && tk.some(function (t) { return ADV[t.w] || /^(shuru|start|upfront|before)$/.test(t.w); });
    var hasEnd = P('baad|khatam|katam|complete|completion|poora hone|puri hone|pura hone|ant|akhir|aakhir|end|finish|done|jab kaam').test(S);
    var wdays = [];
    tk.forEach(function (t, ix) {
      if (WD[t.w] == null) return;
      var nx = tk[ix + 1], pv = tk[ix - 1];
      if (nx && RANGE_B[nx.w] && !t.sep) { wdays.push({ ix: ix, d: WD[t.w], range: true }); return; }
      if (pv && RANGE_A[pv.w] && !pv.sep && ix >= 2 && WD[tk[ix - 2].w] != null) { wdays.push({ ix: ix, d: WD[t.w], range: true }); return; }
      wdays.push({ ix: ix, d: WD[t.w], every: !!(pv && PER[pv.w] && pv.w !== canon('prati') ? true : pv && PER[pv.w]) });
    });
    var pay = wdays.filter(function (w) { return !w.range; });
    if (hasHalf && (hasEnd || S.indexOf(canon('pehle')) >= 0 || /advance/.test(S))) {
      out.payday = 'half in advance, half on completion'; out.paydayKind = 'split'; out.paydayValue = { advance: 0.5 };
    } else if (dateN != null) {
      out.payday = ord(dateN) + ' of every month'; out.paydayKind = 'monthday'; out.paydayValue = { day: dateN };
    } else if (pay.length) {
      var best = pay[0];
      pay.forEach(function (w) { for (var q = Math.max(0, w.ix - 3); q <= w.ix + 3; q++) if (tk[q] && PAYW[tk[q].w]) { best = w; } });
      var weeklyWord = P('har hafte|har hafta|hafte ke hafte|weekly|every week|each week|har week|per week').test(S);
      out.payday = (best.every || weeklyWord ? 'every ' : '') + WDN[best.d]; out.paydayKind = best.every || weeklyWord ? 'weekly' : 'weekday'; out.paydayValue = { weekday: best.d };
    } else if (P('har hafte|har hafta|hafte ke hafte|weekly|every week|each week|har week|per week|saptahik').test(S)) {
      out.payday = 'every week'; out.paydayKind = 'weekly'; out.paydayValue = {};
    } else if (P('mahine ke end|mahine ke akhir|mahine ke aakhir|mahine ke last|mahine ke ant|mahine ke akhri|month end|end of month|end of the month|mahine ki akhri|mahine ke akhir mein|mahine ke end mein|mahine ke akhir me').test(S)) {
      out.payday = 'end of every month'; out.paydayKind = 'monthend'; out.paydayValue = {};
    } else if (P('usi din|us din|same day|turant|roz ke roz|har shaam|roz shaam|rojana shaam|rozana shaam|har sham|roj sham').test(S)) {
      out.payday = 'same day'; out.paydayKind = 'sameday'; out.paydayValue = {};
    } else if (P('khatam hone par|khatam hone ke baad|kaam khatam|kam khatam|complete hone|completion|poora hone par|puri hone par|pura hone par|kaam ke baad|kam ke baad|on completion|after completion|kaam poora|kam pura|kaam puri|jab kaam|work is done').test(S)) {
      out.payday = 'on completion'; out.paydayKind = 'completion'; out.paydayValue = {};
    }

    if (out.work == null) out.missing.push('work');
    if (out.rate == null) out.missing.push('rate');
    if (out.unit == null) out.missing.push('unit');
    if (out.days == null && out.unit !== 'month') out.missing.push('days');
    if (out.payday == null) out.missing.push('payday');
    return out;
  }

  var DealParse = { parse: parse, _canon: canon, _translit: translit, _tokenize: tokenize };
  root.DealParse = DealParse;
  if (typeof module !== 'undefined' && module.exports) module.exports = DealParse;
})(typeof globalThis !== 'undefined' ? globalThis : this);
