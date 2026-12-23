/*! Backroom engine - MIT licence. Pure functions, no dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BackroomEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var num = function (v) {
    var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/,/g, ''));
    return isFinite(n) ? n : NaN;
  };
  var blank = function (v) { return v == null || String(v).trim() === ''; };
  var round = function (x, d) { var p = Math.pow(10, d || 0); return Math.round(x * p) / p; };

  /* ---------------------------------------------------------------- 1. SCHEME VERDICT */
  var SCHEME_DEFAULTS = { worthRatio: 1.25 };
  var DEPTHS = [5, 10, 15, 20, 25, 30, 40, 50];

  // Margin per delivered unit under a scheme.
  function unitMargin(s) {
    var price = num(s.price), cost = num(s.cost);
    if (s.type === 'freegoods') {
      var x = num(s.buyX), y = num(s.getY);
      return price * x / (x + y) - cost;
    }
    if (s.type === 'rebate') return price - cost - num(s.rebate);
    return price * (1 - num(s.discountPct) / 100) - cost;
  }

  function scheme(s, opts) {
    var o = Object.assign({}, SCHEME_DEFAULTS, opts || {});
    var price = num(s.price), cost = num(s.cost), base = num(s.baseline), fixed = num(s.fixedCost) || 0;
    var type = s.type || 'discount';
    var inc = function (msg) { return { verdict: 'Incomplete', headline: msg, why: [], next: [] }; };
    if (!(price > 0)) return inc('Enter the normal selling price per unit.');
    if (!(cost >= 0)) return inc('Enter the cost per unit (use 0 if you do not know it, but results will flatter the scheme).');
    if (cost >= price) return inc('Cost is at or above the price, so there is no margin to spend on a scheme.');
    if (!(base > 0)) return inc('Enter the units you sell in a normal period of the same length.');
    if (type === 'discount') { var d = num(s.discountPct); if (!(d > 0 && d < 100)) return inc('Enter a discount between 0 and 100%.'); }
    if (type === 'freegoods') { var x = num(s.buyX), y = num(s.getY); if (!(x >= 1 && y >= 1)) return inc('Enter how many to buy and how many come free (both at least 1).'); }
    if (type === 'rebate') { var rb = num(s.rebate); if (!(rb > 0)) return inc('Enter the rebate per unit.'); }

    var m0 = price - cost;
    var m1 = unitMargin(s);
    var effDisc = 1 - (m1 + cost) / price; // effective price cut per delivered unit
    var out = { m0: m0, m1: m1, effectiveDiscountPct: effDisc * 100, fixed: fixed, base: base, depthTable: [] };

    DEPTHS.forEach(function (dp) {
      var mm = price * (1 - dp / 100) - cost;
      out.depthTable.push({ depth: dp, margin: mm, requiredLiftPct: mm > 0 ? ((base * m0 + fixed) / mm / base - 1) * 100 : null });
    });

    var res = hasActual(s) ? 'result' : 'plan';
    out.mode = res;

    if (m1 <= 0) {
      out.verdict = res === 'result' ? 'Lost money' : 'Drop';
      out.headline = 'Every unit sold under this scheme earns nothing or loses money.';
      out.why = ['Margin per unit falls from ' + round(m0, 2) + ' to ' + round(m1, 2) + '. More volume only adds to the loss.'];
      out.next = ['Cut the depth of the scheme, or fund it from a different budget line.'];
      out.neededUnits = null; out.requiredLiftPct = null;
      if (res === 'result') fillResult(out, s, base, m0, m1, fixed);
      return out;
    }
    out.neededUnits = (base * m0 + fixed) / m1;
    out.requiredLiftPct = (out.neededUnits / base - 1) * 100;

    if (res === 'result') {
      fillResult(out, s, base, m0, m1, fixed);
      return out;
    }

    var L = num(s.expectedLiftPct);
    out.why = [
      'Margin per unit drops from ' + round(m0, 2) + ' to ' + round(m1, 2) + ' (an effective price cut of ' + round(effDisc * 100, 1) + '%).',
      'To earn the same profit as doing nothing' + (fixed > 0 ? ' after the scheme costs of ' + round(fixed, 2) : '') + ', you must sell ' + Math.ceil(out.neededUnits) + ' units instead of ' + base + ', a lift of ' + round(out.requiredLiftPct, 1) + '%.',
      'Everyone who would have bought anyway also gets the cheaper price. That is why the needed lift looks so high.'
    ];
    if (isNaN(L)) {
      out.verdict = 'Hold';
      out.headline = 'You need +' + round(out.requiredLiftPct, 0) + '% volume just to break even. Add the lift you can credibly expect.';
      out.next = ['Look at past schemes on this product and enter the lift they actually delivered, not the lift you hope for.'];
      return out;
    }
    out.expectedLiftPct = L;
    var ratio = out.requiredLiftPct > 0 ? L / out.requiredLiftPct : Infinity;
    out.ratio = ratio;
    // deepest scheme that still breaks even at the expected lift
    var mNeeded = (base * m0 + fixed) / (base * (1 + L / 100));
    var maxDepth = null;
    if (type === 'discount') maxDepth = (1 - (mNeeded + cost) / price) * 100;
    else if (type === 'rebate') maxDepth = (m0 - mNeeded);
    else maxDepth = (1 - (mNeeded + cost) / price) * 100; // effective discount
    out.maxDepth = maxDepth;
    var depthLabel = type === 'rebate' ? 'a rebate of ' + round(maxDepth, 2) + ' per unit' : 'an effective price cut of ' + round(maxDepth, 1) + '%';

    if (L >= out.requiredLiftPct * o.worthRatio) {
      out.verdict = 'Run';
      out.headline = 'Worth running if the lift is real: expected +' + round(L, 0) + '% against +' + round(out.requiredLiftPct, 0) + '% needed.';
      out.next = ['Set a review date and measure actual units against baseline, then check Promo Hangover for pull-forward.'];
    } else if (L >= out.requiredLiftPct) {
      out.verdict = 'Marginal';
      out.headline = 'Clears break-even on paper, but the cushion is thin.';
      out.why.push('Expected +' + round(L, 0) + '% against +' + round(out.requiredLiftPct, 0) + '% needed. A small miss turns this into a loss.');
      out.next = ['Shave the depth a little, or cap the scheme to outlets where lift has been proven.'];
    } else if (maxDepth > 0) {
      out.verdict = 'Redesign';
      out.headline = 'At the lift you expect, this scheme loses money. A shallower one could work.';
      out.why.push('Expected +' + round(L, 0) + '% against +' + round(out.requiredLiftPct, 0) + '% needed.');
      out.why.push('At +' + round(L, 0) + '% lift, the deepest break-even scheme is ' + depthLabel + '.');
      out.next = ['Test a scheme at or below that depth, or raise the expected lift with a stronger trigger (for example a bigger minimum order).'];
    } else {
      out.verdict = 'Drop';
      out.headline = 'No discount depth pays back at the lift you expect.';
      out.why.push('Even a tiny scheme would not recover its fixed costs at +' + round(L, 0) + '% lift.');
      out.next = ['Skip the scheme, or find a way to cut its fixed costs.'];
    }
    return out;
  }

  function hasActual(s) { return !blank(s.actualUnits) && num(s.actualUnits) >= 0; }

  function fillResult(out, s, base, m0, m1, fixed) {
    var actual = num(s.actualUnits);
    var profit = actual * m1 - fixed - base * m0;
    out.actualUnits = actual;
    out.actualLiftPct = (actual / base - 1) * 100;
    out.profitChange = profit;
    out.verdict = profit > 0 ? 'Paid back' : 'Lost money';
    out.headline = profit > 0
      ? 'The scheme added ' + round(profit, 2) + ' of profit over a normal period.'
      : 'The scheme cost ' + round(-profit, 2) + ' of profit compared with doing nothing.';
    out.why = [
      'Actual lift was ' + round(out.actualLiftPct, 1) + '%.' + (out.requiredLiftPct != null ? ' Break-even needed ' + round(out.requiredLiftPct, 1) + '%.' : ''),
      'Profit under the scheme: ' + round(actual * m1 - fixed, 2) + ' against ' + round(base * m0, 2) + ' in a normal period.'
    ];
    out.next = ['Check the weeks after the scheme in Promo Hangover. Some of this volume may have been pulled forward from later weeks.'];
  }

  /* ---------------------------------------------------------------- 2. GUT CHECK LEDGER */
  var BUCKETS = [[50, 59], [60, 69], [70, 79], [80, 89], [90, 99]];

  function statsFor(list) {
    var n = list.length;
    if (!n) return { n: 0 };
    var sumB = 0, hits = 0, sumP = 0;
    list.forEach(function (e) {
      var p = num(e.p) / 100, o = e.outcome === 'yes' ? 1 : 0;
      sumB += (p - o) * (p - o); hits += o; sumP += p;
    });
    return { n: n, brier: sumB / n, hitRate: hits / n * 100, avgConf: sumP / n * 100 };
  }

  function gut(entries, today) {
    var list = (entries || []).filter(function (e) { return !blank(e.text) && num(e.p) >= 50 && num(e.p) <= 99; });
    var resolved = list.filter(function (e) { return e.outcome === 'yes' || e.outcome === 'no'; });
    var pending = list.filter(function (e) { return !(e.outcome === 'yes' || e.outcome === 'no'); });
    var overdue = pending.filter(function (e) { return e.due && today && e.due < today; });
    var all = statsFor(resolved);
    var res = { total: list.length, resolved: resolved.length, pending: pending.length, overdue: overdue.map(function (e) { return e.id; }), overall: all, buckets: [], people: [], MIN: 10 };
    BUCKETS.forEach(function (b) {
      var inB = resolved.filter(function (e) { return num(e.p) >= b[0] && num(e.p) <= b[1]; });
      var st = statsFor(inB); st.label = b[0] + (b[1] === 99 ? '+' : '-' + b[1]) + '%'; res.buckets.push(st);
    });
    var who = {};
    resolved.forEach(function (e) { var k = (e.who || '').trim() || 'Unassigned'; (who[k] = who[k] || []).push(e); });
    Object.keys(who).forEach(function (k) { var st = statsFor(who[k]); st.who = k; res.people.push(st); });
    res.people.sort(function (a, b) { return b.n - a.n; });

    if (resolved.length < res.MIN) {
      res.verdict = 'Too early';
      res.headline = 'Log ' + (res.MIN - resolved.length) + ' more resolved call' + (res.MIN - resolved.length === 1 ? '' : 's') + ' before reading anything into the score.';
      return res;
    }
    var gap = all.avgConf - all.hitRate;
    res.gap = gap;
    res.beatsCoin = all.brier < 0.25;
    if (gap > 8) { res.verdict = 'Overconfident'; res.headline = 'You averaged ' + round(all.avgConf, 0) + '% confidence but were right ' + round(all.hitRate, 0) + '% of the time.'; }
    else if (gap < -8) { res.verdict = 'Underconfident'; res.headline = 'You averaged ' + round(all.avgConf, 0) + '% confidence but were right ' + round(all.hitRate, 0) + '% of the time. You can trust your gut more.'; }
    else { res.verdict = 'Well calibrated'; res.headline = 'Your confidence (' + round(all.avgConf, 0) + '%) matches how often you were right (' + round(all.hitRate, 0) + '%).'; }
    return res;
  }

  /* ---------------------------------------------------------------- 3. CLAIM LOCKER */
  var CLAIM_TYPES = ['Comparative', 'Superlative', 'Performance', 'Health', 'Environmental', 'Price or saving', 'Testimonial', 'Other'];
  var EVIDENCE_TYPES = ['None yet', 'Own test', 'Third-party test', 'Survey', 'Certification', 'Sales or market data', 'Other'];
  var ABSOLUTES = ['best', '#1', 'no.1', 'no. 1', 'number one', 'only', 'guarantee', 'proven', 'clinically', 'never', 'always', 'cure', 'risk-free', 'risk free', '100%', 'instant', 'fastest', 'cheapest', 'unbeatable', 'world-class', 'eco-friendly', 'green', 'natural'];

  function absoluteWords(text) {
    var t = ' ' + String(text || '').toLowerCase() + ' ';
    return ABSOLUTES.filter(function (w) { return t.indexOf(w) !== -1; });
  }
  function addDays(ymd, n) {
    var d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
  }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000); }

  function claimStatus(c, today) {
    var flags = [];
    var noEvidence = c.evidence === 'None yet' || blank(c.evidence) || blank(c.ref);
    var abs = absoluteWords(c.text);
    if (abs.length) flags.push('Absolute wording (' + abs.slice(0, 3).join(', ') + '): needs strong proof.');
    if (c.type === 'Health' || c.type === 'Environmental') flags.push('High-scrutiny claim type: have a specialist or legal reviewer check it.');
    if ((c.type === 'Comparative' || c.type === 'Superlative') && c.evidence === 'Survey') flags.push('A survey alone is weak support for a comparison. Like-for-like test data is stronger.');
    if (c.type === 'Testimonial' && !blank(c.text)) flags.push('A testimonial shows one person\u2019s experience. Check you can show it is typical, or say it is not.');
    if (blank(c.owner)) flags.push('No owner named.');
    var days = null, status;
    if (blank(c.review)) flags.push('No review date set.');
    else days = daysBetween(today, c.review);
    if (noEvidence) { status = 'No evidence'; flags.unshift(blank(c.ref) && c.evidence !== 'None yet' ? 'No reference to the evidence file or link.' : 'No evidence on file yet. Hold it before the claim goes live.'); }
    else if (days != null && days < 0) { status = 'Expired'; flags.unshift('Review date passed ' + (-days) + ' day' + (days === -1 ? '' : 's') + ' ago.'); }
    else if (days != null && days <= 30) { status = 'Due soon'; flags.unshift('Review due in ' + days + ' day' + (days === 1 ? '' : 's') + '.'); }
    else if (flags.length) status = 'Look closer';
    else status = 'OK';
    return { status: status, flags: flags, days: days };
  }
  var CLAIM_ORDER = { 'No evidence': 0, 'Expired': 1, 'Due soon': 2, 'Look closer': 3, 'OK': 4 };

  function claims(list, today) {
    var rows = (list || []).filter(function (c) { return !blank(c.text); }).map(function (c) {
      var r = claimStatus(c, today); return Object.assign({ id: c.id, text: c.text }, r, { source: c });
    });
    var counts = { 'No evidence': 0, 'Expired': 0, 'Due soon': 0, 'Look closer': 0, 'OK': 0 };
    rows.forEach(function (r) { counts[r.status]++; });
    rows.sort(function (a, b) { return CLAIM_ORDER[a.status] - CLAIM_ORDER[b.status]; });
    return { rows: rows, counts: counts, total: rows.length };
  }

  /* ---------------------------------------------------------------- 4. DEFINITION COURT */
  var STOP = 'a an the of to in on for and or is are be as at by with that this it its from if when who what which than then any all each per'.split(' ');
  function tokens(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9%.\s]/g, ' ').split(/\s+/).filter(function (w) { return w && STOP.indexOf(w) === -1; })
      .map(function (w) { return w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w; });
  }
  function numbersIn(text) { return (String(text || '').match(/\d+(?:\.\d+)?%?/g) || []).sort().join('|'); }
  function jaccard(a, b) {
    var A = {}, B = {}; a.forEach(function (w) { A[w] = 1; }); b.forEach(function (w) { B[w] = 1; });
    var inter = 0, uni = 0, k;
    for (k in A) { uni++; if (B[k]) inter++; }
    for (k in B) if (!A[k]) uni++;
    return uni ? inter / uni : 1;
  }

  function termStatus(term, teams) {
    var filled = teams.filter(function (t) { return !blank((term.defs || {})[t]); });
    var missing = teams.filter(function (t) { return blank((term.defs || {})[t]); });
    var r = { filled: filled, missing: missing, similarity: null, numberMismatch: false };
    if (!blank(term.agreed)) { r.status = 'Agreed'; }
    else if (!filled.length) r.status = 'Not started';
    else if (filled.length === 1) r.status = 'Missing';
    else {
      var min = 1, nums = {};
      for (var i = 0; i < filled.length; i++) {
        nums[numbersIn(term.defs[filled[i]])] = 1;
        for (var j = i + 1; j < filled.length; j++) {
          var s = jaccard(tokens(term.defs[filled[i]]), tokens(term.defs[filled[j]]));
          if (s < min) min = s;
        }
      }
      r.similarity = min;
      r.numberMismatch = Object.keys(nums).length > 1;
      if (r.numberMismatch || min < 0.35) r.status = 'Conflict';
      else if (min < 0.6) r.status = 'Check';
      else r.status = missing.length ? 'Missing' : 'Match';
    }
    if (r.status !== 'Agreed' && missing.length && filled.length > 1 && r.status === 'Match') r.status = 'Missing';
    return r;
  }

  function definitions(model) {
    var teams = model.teams || [];
    var rows = (model.terms || []).filter(function (t) { return !blank(t.name); }).map(function (t) {
      return Object.assign({ id: t.id, name: t.name, term: t }, termStatus(t, teams));
    });
    var counts = { 'Not started': 0, 'Missing': 0, 'Match': 0, 'Check': 0, 'Conflict': 0, 'Agreed': 0 };
    rows.forEach(function (r) { counts[r.status]++; });
    var order = { 'Conflict': 0, 'Check': 1, 'Missing': 2, 'Not started': 3, 'Match': 4, 'Agreed': 5 };
    rows.sort(function (a, b) { return order[a.status] - order[b.status]; });
    return { rows: rows, counts: counts, total: rows.length };
  }

  function dictionaryText(model) {
    var out = ['# Our marketing dictionary', ''];
    (model.terms || []).forEach(function (t) {
      if (blank(t.name) || blank(t.agreed)) return;
      out.push('**' + t.name + '**: ' + t.agreed.trim() + (blank(t.owner) ? '' : ' (owner: ' + t.owner.trim() + ')'));
      out.push('');
    });
    if (out.length === 2) out.push('No agreed definitions yet.');
    return out.join('\n');
  }

  /* ---------------------------------------------------------------- 5. PROMO HANGOVER */
  function parseSeries(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var grab = function (s) { return (s.match(/-?\d[\d,]*\.?\d*/g) || []).map(function (x) { return num(x); }).filter(function (n) { return isFinite(n); }); };
    if (lines.length === 1) return grab(lines[0]);
    var out = [];
    lines.forEach(function (l) {
      var nums = grab(l.replace(/\d{4}-\d{2}-\d{2}/g, ' ').replace(/\d{1,2}\/\d{1,2}\/\d{2,4}/g, ' '));
      if (nums.length) out.push(nums[nums.length - 1]);
    });
    return out;
  }
  var mean = function (a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; };
  var sd = function (a) { if (a.length < 2) return 0; var m = mean(a); return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1)); };
  function slope(a) {
    var n = a.length, mx = (n - 1) / 2, my = mean(a), nu = 0, de = 0;
    for (var i = 0; i < n; i++) { nu += (i - mx) * (a[i] - my); de += (i - mx) * (i - mx); }
    return de ? nu / de : 0;
  }

  function promo(series, cfg) {
    cfg = cfg || {};
    var s = (series || []).filter(function (x) { return isFinite(x); });
    var start = Math.round(num(cfg.start)), end = Math.round(num(cfg.end));
    var preN = Math.round(num(cfg.preN)) || 8, postN = Math.round(num(cfg.postN)) || 4;
    var inc = function (m) { return { verdict: 'Incomplete', headline: m, why: [], next: [] }; };
    if (s.length < 6) return inc('Paste at least 6 periods of sales (one number per week or day).');
    if (!(start >= 1 && end >= start && end <= s.length)) return inc('Set the first and last promo period inside your data (1 to ' + s.length + ').');
    var pre = s.slice(Math.max(0, start - 1 - preN), start - 1);
    var during = s.slice(start - 1, end);
    var post = s.slice(end, Math.min(s.length, end + postN));
    var r = { n: s.length, preCount: pre.length, promoCount: during.length, postCount: post.length, startIdx: start, endIdx: end,
      preFrom: Math.max(0, start - 1 - preN) + 1, postTo: end + post.length };
    if (pre.length < 4) {
      r.verdict = 'Hold'; r.headline = 'Only ' + pre.length + ' period' + (pre.length === 1 ? '' : 's') + ' before the promo. You need at least 4 to know what normal looks like.'; r.why = []; r.next = ['Add earlier history, or start the promo later in the data.']; return r;
    }
    var base = mean(pre), noise = sd(pre), mDur = mean(during);
    r.baseline = base; r.noise = noise; r.promoMean = mDur;
    r.liftPct = base ? (mDur - base) / base * 100 : null;
    r.gross = during.reduce(function (a, x) { return a + (x - base); }, 0);
    r.drift = base ? slope(pre) * (pre.length - 1) / base : 0;
    r.driftWarn = Math.abs(r.drift) > 0.15;
    r.inNoise = Math.abs(mDur - base) <= noise;
    r.dip = post.length ? post.reduce(function (a, x) { return a + (x - base); }, 0) : null;
    r.postMean = post.length ? mean(post) : null;
    r.net = r.dip == null ? null : r.gross + r.dip;
    r.borrowedShare = (r.dip != null && r.gross > 0) ? Math.max(0, -r.dip) / r.gross : null;
    var cost = num(cfg.cost), margin = num(cfg.margin);
    if (isFinite(margin) && r.net != null) { r.profit = r.net * margin - (isFinite(cost) ? cost : 0); }
    r.why = [
      'Normal level before the promo: ' + round(base, 1) + ' per period (typical swing ' + round(noise, 1) + ').',
      'During the promo: ' + round(mDur, 1) + ' per period, ' + (r.liftPct >= 0 ? '+' : '') + round(r.liftPct, 1) + '% against normal. That is ' + round(r.gross, 0) + ' extra units in total.'
    ];
    if (r.dip != null) r.why.push('Afterwards (' + post.length + ' periods): ' + round(r.postMean, 1) + ' per period, ' + round(r.dip, 0) + ' units against normal.');
    if (r.driftWarn) r.why.push('Warning: sales were already ' + (r.drift > 0 ? 'rising' : 'falling') + ' before the promo, so the flat baseline may be off. Treat the result as a rough guide.');
    r.next = [];
    if (r.gross <= 0 || r.inNoise) {
      r.verdict = 'No lift';
      r.headline = r.gross <= 0 ? 'Sales during the promo were not above normal.' : 'The promo weeks sit inside normal week-to-week swings. You cannot tell the promo worked.';
      r.next.push('Do not count this as a win. If you rerun it, use a test and control (for example two regions, one without the promo).');
      return r;
    }
    if (post.length < 2) {
      r.verdict = 'Hold';
      r.headline = 'Lift looks like ' + (r.liftPct >= 0 ? '+' : '') + round(r.liftPct, 0) + '%, but it is too early to see the hangover.';
      r.next.push('Add at least 2 periods after the promo ends, then re-check.');
      return r;
    }
    var b = r.borrowedShare;
    if (b >= 0.5) { r.verdict = 'Mostly borrowed'; r.headline = 'About ' + round(b * 100, 0) + '% of the extra sales were taken from the weeks after.'; r.next.push('Treat the headline lift as mostly timing. Judge the promo on the net number, not the peak.'); }
    else if (b >= 0.25) { r.verdict = 'Partly borrowed'; r.headline = 'About ' + round(b * 100, 0) + '% of the extra sales were pulled forward. The rest looks real.'; r.next.push('Plan for the dip: keep stock and budget steady in the weeks after.'); }
    else { r.verdict = 'Real growth'; r.headline = 'Little hangover: net ' + round(r.net, 0) + ' extra units across the promo and the weeks after.'; r.next.push('Check the cost of the promo against the net units, not the peak weeks.'); }
    if (r.profit != null) r.why.push('Net profit from the extra units: ' + round(r.profit, 0) + ' after promo cost.');
    return r;
  }

  /* ---------------------------------------------------------------- helpers */
  function toCSV(rows) {
    var q = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return rows.map(function (r) { return r.map(q).join(','); }).join('\n');
  }

  return {
    scheme: scheme, SCHEME_DEFAULTS: SCHEME_DEFAULTS, DEPTHS: DEPTHS,
    gut: gut, claims: claims, CLAIM_TYPES: CLAIM_TYPES, EVIDENCE_TYPES: EVIDENCE_TYPES, absoluteWords: absoluteWords, addDays: addDays,
    definitions: definitions, dictionaryText: dictionaryText, jaccard: jaccard, tokens: tokens,
    promo: promo, parseSeries: parseSeries, toCSV: toCSV
  };
});
