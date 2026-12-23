(function () {
  'use strict';
  var E = window.BackroomEngine;
  var KEY = 'backroom.v1';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var TABS = ['scheme', 'gut', 'claims', 'defs', 'promo'];
  var TONE = { 'Run': 'good', 'Paid back': 'good', 'Real growth': 'good', 'OK': 'good', 'Well calibrated': 'good', 'Agreed': 'good',
    'Marginal': 'info', 'Look closer': 'info', 'Match': 'info', 'Underconfident': 'info',
    'Hold': 'warn', 'Too early': 'warn', 'Due soon': 'warn', 'Missing': 'warn', 'Partly borrowed': 'warn',
    'Redesign': 'bad', 'Expired': 'bad', 'Check': 'bad', 'Mostly borrowed': 'bad', 'Overconfident': 'bad',
    'Drop': 'crit', 'Lost money': 'crit', 'No evidence': 'crit', 'Conflict': 'crit', 'No lift': 'crit',
    'Incomplete': 'mute', 'Not started': 'mute' };
  var tone = function (v) { return 't-' + (TONE[v] || 'mute'); };

  function today() { var d = new Date(); var m = d.getMonth() + 1, dd = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd; }
  function n2(x, d) { if (x == null || !isFinite(x)) return '-'; return Number(x).toLocaleString('en-US', { maximumFractionDigits: d == null ? 2 : d, minimumFractionDigits: 0 }); }
  var cur = function () { return state.currency || ''; };
  function money(x, d) { if (x == null || !isFinite(x)) return '-'; return (x < 0 ? '-' : '') + cur() + n2(Math.abs(x), d == null ? 2 : d); }
  function pc(x, d) { return x == null || !isFinite(x) ? '-' : (n2(x, d == null ? 0 : d) + '%'); }

  var state = { tab: 'scheme', currency: '$', ex: {}, seq: 1, scheme: [], gut: [], claims: [], defs: { teams: [], terms: [] },
    promo: { text: '', start: '9', end: '11', preN: '8', postN: '4', margin: '', cost: '' } };
  var uid = function () { return 'i' + (state.seq++); };

  /* ------------------------------------------------------------ blank rows and examples */
  var blankScheme = function () { return { id: uid(), name: '', type: 'discount', price: '', cost: '', baseline: '', discountPct: '', buyX: '', getY: '', rebate: '', fixedCost: '', expectedLiftPct: '', actualUnits: '' }; };
  var blankGut = function () { return { id: uid(), text: '', who: '', p: '70', made: today(), due: '', outcome: 'pending' }; };
  var blankClaim = function () { return { id: uid(), text: '', type: 'Performance', evidence: 'None yet', ref: '', owner: '', review: '', where: '' }; };
  var blankTerm = function () { return { id: uid(), name: '', defs: {}, agreed: '', owner: '' }; };

  var EXAMPLES = {
    scheme: function () { state.scheme = [
      { id: uid(), name: 'Weekend 10% off', type: 'discount', price: '10', cost: '6', baseline: '1000', discountPct: '10', buyX: '', getY: '', rebate: '', fixedCost: '', expectedLiftPct: '50', actualUnits: '' },
      { id: uid(), name: 'Carton deal: buy 5, get 1 free', type: 'freegoods', price: '10', cost: '6', baseline: '1000', discountPct: '', buyX: '5', getY: '1', rebate: '', fixedCost: '200', expectedLiftPct: '25', actualUnits: '' },
      { id: uid(), name: 'Back to school 15% off (finished)', type: 'discount', price: '10', cost: '6', baseline: '1000', discountPct: '15', buyX: '', getY: '', rebate: '', fixedCost: '300', expectedLiftPct: '', actualUnits: '1250' },
      { id: uid(), name: 'Flash sale 40% off', type: 'discount', price: '10', cost: '6', baseline: '800', discountPct: '40', buyX: '', getY: '', rebate: '', fixedCost: '', expectedLiftPct: '200', actualUnits: '' }
    ]; },
    gut: function () {
      var rows = [
        ['New landing page beats the control on conversion', 'Ama', 85, 'yes'], ['Influencer post gets 100+ sign-ups', 'Kofi', 80, 'no'],
        ['Email subject B beats A on opens', 'Efua', 75, 'yes'], ['Retargeting ROAS stays above break-even', 'Ama', 90, 'no'],
        ['Radio spot lifts store visits in week 1', 'Kofi', 80, 'no'], ['Price test at +5% keeps unit sales flat', 'Efua', 70, 'yes'],
        ['Video ad beats static on cost per lead', 'Ama', 85, 'no'], ['Referral offer brings 50 new customers', 'Kofi', 80, 'no'],
        ['Webinar reaches 200 attendees', 'Efua', 75, 'yes'], ['New packaging lifts shelf pick-up', 'Ama', 80, 'yes'],
        ['Brand search volume rises after launch', 'Kofi', 90, 'yes'], ['Pop-up stand pays back its cost in a month', 'Efua', 80, 'no'],
        ['Loyalty reminder cuts churn this quarter', 'Ama', 85, 'yes'], ['TV spot beats online on reach per cost', 'Kofi', 75, 'no']];
      state.gut = rows.map(function (r, i) { return { id: uid(), text: r[0], who: r[1], p: String(r[2]), made: '2026-' + (i < 7 ? '09' : '10') + '-' + (10 + i), due: '', outcome: r[3] }; });
      state.gut.push({ id: uid(), text: 'Winter promo beats last year\u2019s sales', who: 'Ama', p: '80', made: '2026-11-01', due: '2026-12-10', outcome: 'pending' });
      state.gut.push({ id: uid(), text: 'New creative cuts cost per lead by 15%', who: 'Efua', p: '65', made: '2026-12-01', due: '2027-01-15', outcome: 'pending' });
    },
    claims: function () { state.claims = [
      { id: uid(), text: 'Lasts 30% longer than our previous formula', type: 'Performance', evidence: 'Own test', ref: 'Lab report LR-12, March', owner: 'Ama', review: '2027-06-30', where: 'Pack, website' },
      { id: uid(), text: 'The number one choice of parents', type: 'Superlative', evidence: 'Survey', ref: 'Panel survey Q3, n=400', owner: 'Kofi', review: '2026-11-30', where: 'TV, social' },
      { id: uid(), text: 'Kind to sensitive skin', type: 'Health', evidence: 'Third-party test', ref: 'Skin test report 88', owner: 'Efua', review: '2027-01-12', where: 'Pack' },
      { id: uid(), text: 'Plastic-free packaging', type: 'Environmental', evidence: 'None yet', ref: '', owner: 'Kofi', review: '2027-03-01', where: 'Pack, social' },
      { id: uid(), text: 'Save 20% when you buy the bundle', type: 'Price or saving', evidence: 'Sales or market data', ref: 'Price sheet, December', owner: 'Ama', review: '2027-03-01', where: 'Store, web' },
      { id: uid(), text: 'The best coffee in town', type: 'Superlative', evidence: 'Survey', ref: 'Customer poll, Oct', owner: '', review: '2027-05-01', where: 'Window poster' }
    ]; },
    defs: function () {
      state.defs.teams = ['Marketing', 'Sales', 'Finance'];
      state.defs.terms = [
        { id: uid(), name: 'Lead', defs: { Marketing: 'Anyone who fills in a form on our website', Sales: 'A contact with a confirmed budget, a decision-maker and a timeline', Finance: '' }, agreed: '', owner: '' },
        { id: uid(), name: 'Qualified lead', defs: { Marketing: 'A lead with a score of 50 or more', Sales: 'A lead with a score of 80 or more', Finance: 'A lead with a score of 50 or more' }, agreed: '', owner: '' },
        { id: uid(), name: 'Active customer', defs: { Marketing: 'Bought in the last 90 days', Sales: 'Bought in the last 12 months', Finance: '' }, agreed: '', owner: '' },
        { id: uid(), name: 'CAC', defs: { Marketing: 'Ad spend divided by new customers', Sales: '', Finance: 'Total marketing and sales cost, including salaries and tools, divided by new customers' }, agreed: '', owner: '' },
        { id: uid(), name: 'Customer', defs: { Marketing: 'A person or company that has paid us at least once', Sales: 'A person or company that has paid us at least once', Finance: 'A person or company that has paid us at least once' }, agreed: '', owner: '' },
        { id: uid(), name: 'Churned customer', defs: { Marketing: '', Sales: '', Finance: '' }, agreed: 'A customer who has not bought for 12 months', owner: 'Finance lead' },
        { id: uid(), name: 'Campaign start date', defs: {}, agreed: '', owner: '' }
      ];
    },
    promo: function () { state.promo = { text: [412, 398, 405, 421, 389, 410, 402, 415, 610, 655, 590, 320, 345, 360, 380].join('\n'), start: '9', end: '11', preN: '8', postN: '4', margin: '2.5', cost: '800' }; }
  };

  /* ------------------------------------------------------------ field builders */
  function fld(m, i, id, spec, val) {
    var dat = ' data-m="' + m + '"' + (i != null ? ' data-i="' + i + '"' : '') + ' data-k="' + spec.k + '"';
    var elId = id, input;
    if (spec.type === 'select') {
      input = '<select id="' + elId + '"' + dat + '>' + spec.opts.map(function (o) { var v = typeof o === 'string' ? o : o[0], l = typeof o === 'string' ? o : o[1]; return '<option value="' + esc(v) + '"' + (String(val) === v ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>';
    } else if (spec.type === 'area') {
      input = '<textarea id="' + elId + '"' + dat + ' rows="2">' + esc(val) + '</textarea>';
    } else if (spec.type === 'date') {
      input = '<input id="' + elId + '" type="date"' + dat + ' value="' + esc(val) + '">';
    } else {
      input = '<input id="' + elId + '" type="text"' + (spec.text ? '' : ' inputmode="decimal"') + dat + ' value="' + esc(val) + '">';
    }
    return '<div class="field ' + (spec.cls || '') + '"' + (spec.show ? ' data-show="' + spec.show + '"' : '') + '><label for="' + elId + '">' + esc(spec.label) + '</label>' + input + (spec.hint ? '<span class="hint">' + esc(spec.hint) + '</span>' : '') + '</div>';
  }
  function delBtn(m, i) { return '<div class="crow"><button class="btn small" type="button" data-act="del" data-m="' + m + '" data-i="' + i + '">Remove</button></div>'; }

  /* ------------------------------------------------------------ input renderers */
  var SCHEME_F = [
    { k: 'name', label: 'Scheme name', text: 1, cls: 'wide' },
    { k: 'type', label: 'Type of scheme', type: 'select', opts: [['discount', 'Discount (% off)'], ['freegoods', 'Free goods (buy X, get Y)'], ['rebate', 'Rebate per unit']] },
    { k: 'price', label: 'Normal price per unit' },
    { k: 'cost', label: 'Cost per unit', hint: 'Product cost you pay' },
    { k: 'baseline', label: 'Units in a normal period', hint: 'Same length as the scheme' },
    { k: 'discountPct', label: 'Discount %', show: 'discount' },
    { k: 'buyX', label: 'Buy (units)', show: 'freegoods' },
    { k: 'getY', label: 'Get free (units)', show: 'freegoods' },
    { k: 'rebate', label: 'Rebate per unit', show: 'rebate' },
    { k: 'fixedCost', label: 'Fixed scheme costs', hint: 'Posters, incentives, admin' },
    { k: 'expectedLiftPct', label: 'Expected lift %', hint: 'Before the scheme' },
    { k: 'actualUnits', label: 'Units actually sold', hint: 'After the scheme (optional)' }
  ];
  function renderScheme() {
    var box = $('in-scheme');
    if (!state.scheme.length) { box.innerHTML = '<div class="empty">No schemes yet. Add one, or load the example data.</div>'; return; }
    box.innerHTML = state.scheme.map(function (s, i) {
      return '<details class="item"' + (!s.price ? ' open' : '') + '><summary><span class="cn" data-name="scheme-' + i + '">' + esc(s.name || 'Scheme ' + (i + 1)) + '</span><span class="mini" data-pill="scheme-' + i + '"></span></summary><div class="grid">' +
        SCHEME_F.map(function (sp) { return fld('scheme', i, 'scheme-' + i + '-' + sp.k, sp, s[sp.k]); }).join('') + '</div>' + delBtn('scheme', i) + '</details>';
    }).join('');
    state.scheme.forEach(function (s, i) { showFor(box, i, s.type); });
  }
  function showFor(box, i, type) {
    var det = box.children[i]; if (!det) return;
    det.querySelectorAll('[data-show]').forEach(function (el) { el.hidden = el.getAttribute('data-show') !== type; });
  }

  function renderGut() {
    var box = $('in-gut');
    if (!state.gut.length) { box.innerHTML = '<div class="empty">No calls logged yet. Log your first one before the next campaign.</div>'; return; }
    var spec = [
      { k: 'text', label: 'The call (true or false)', text: 1, cls: 'wide' }, { k: 'who', label: 'Made by', text: 1 },
      { k: 'p', label: 'Confidence it is true (50 to 99)' },
      { k: 'made', label: 'Date made', type: 'date' }, { k: 'due', label: 'Check by', type: 'date' },
      { k: 'outcome', label: 'What happened', type: 'select', opts: [['pending', 'Not known yet'], ['yes', 'It came true'], ['no', 'It did not']] }];
    box.innerHTML = state.gut.map(function (g, i) {
      return '<div class="entry"><div class="grid">' + spec.map(function (sp) { return fld('gut', i, 'gut-' + i + '-' + sp.k, sp, g[sp.k]); }).join('') + '</div>' + delBtn('gut', i) + '</div>';
    }).join('');
  }

  function renderClaims() {
    var box = $('in-claims');
    if (!state.claims.length) { box.innerHTML = '<div class="empty">No claims yet. Add the claims on your pack, ads and website.</div>'; return; }
    var spec = [
      { k: 'text', label: 'The claim, as worded', type: 'area', cls: 'full' },
      { k: 'type', label: 'Type of claim', type: 'select', opts: E.CLAIM_TYPES },
      { k: 'evidence', label: 'Kind of evidence', type: 'select', opts: E.EVIDENCE_TYPES },
      { k: 'ref', label: 'Evidence reference', text: 1, cls: 'wide', hint: 'File name, link or note' },
      { k: 'owner', label: 'Owner', text: 1 }, { k: 'review', label: 'Review by', type: 'date' },
      { k: 'where', label: 'Where it is used', text: 1, cls: 'wide' }];
    box.innerHTML = state.claims.map(function (c, i) {
      return '<details class="item"' + (!c.text ? ' open' : '') + '><summary><span class="cn" data-name="claims-' + i + '">' + esc(c.text || 'Claim ' + (i + 1)) + '</span><span class="mini" data-pill="claims-' + i + '"></span></summary><div class="grid">' +
        spec.map(function (sp) { return fld('claims', i, 'claims-' + i + '-' + sp.k, sp, c[sp.k]); }).join('') + '</div>' + delBtn('claims', i) + '</details>';
    }).join('');
  }

  function renderDefs() {
    $('teams').value = state.defs.teams.join(', ');
    var box = $('in-defs');
    if (!state.defs.terms.length) { box.innerHTML = '<div class="empty">No terms yet. Add one, such as Lead, Customer or CAC.</div>'; return; }
    box.innerHTML = state.defs.terms.map(function (t, i) {
      var teams = state.defs.teams.map(function (tm) {
        return fld('defs', i, 'defs-' + i + '-d-' + tm.replace(/\W/g, '_'), { k: 'def:' + tm, label: tm + ' says', type: 'area', cls: 'wide' }, (t.defs || {})[tm] || '');
      }).join('');
      return '<details class="item"' + (!t.name ? ' open' : '') + '><summary><span class="cn" data-name="defs-' + i + '">' + esc(t.name || 'Term ' + (i + 1)) + '</span><span class="mini" data-pill="defs-' + i + '"></span></summary><div class="grid">' +
        fld('defs', i, 'defs-' + i + '-name', { k: 'name', label: 'Term', text: 1, cls: 'full' }, t.name) + teams +
        fld('defs', i, 'defs-' + i + '-agreed', { k: 'agreed', label: 'Agreed definition (once settled)', type: 'area', cls: 'wide' }, t.agreed) +
        fld('defs', i, 'defs-' + i + '-owner', { k: 'owner', label: 'Owner of the definition', text: 1 }, t.owner) +
        '</div>' + delBtn('defs', i) + '</details>';
    }).join('');
  }

  function renderPromoInputs() {
    var p = state.promo;
    $('pr-text').value = p.text; $('pr-start').value = p.start; $('pr-end').value = p.end; $('pr-pre').value = p.preN; $('pr-post').value = p.postN; $('pr-margin').value = p.margin; $('pr-cost').value = p.cost;
  }

  /* ------------------------------------------------------------ result renderers */
  function nums(list) { return '<div class="nums">' + list.map(function (n) { return '<div class="num"><small>' + esc(n[0]) + '</small><span>' + esc(n[1]) + '</span></div>'; }).join('') + '</div>'; }
  function whyNext(r) {
    return (r.why && r.why.length ? '<div><h4>Why</h4><ul>' + r.why.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
      (r.next && r.next.length ? '<div><h4>What to do next</h4><ul>' + r.next.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '');
  }
  function setPills(m, verdicts) {
    verdicts.forEach(function (v, i) {
      var p = document.querySelector('[data-pill="' + m + '-' + i + '"]'); if (p) { p.textContent = v; p.className = 'mini ' + tone(v); }
    });
  }

  var schemeRes = [];
  function resultsScheme() {
    schemeRes = state.scheme.map(function (s) { return E.scheme(s); });
    setPills('scheme', schemeRes.map(function (r) { return r.verdict; }));
    state.scheme.forEach(function (s, i) { var n = document.querySelector('[data-name="scheme-' + i + '"]'); if (n) n.textContent = s.name || 'Scheme ' + (i + 1); });
    $('out-scheme').innerHTML = state.scheme.length ? schemeRes.map(function (r, i) {
      var s = state.scheme[i], name = s.name || 'Scheme ' + (i + 1);
      var body = '<div class="vtop"><h3>' + esc(name) + '</h3><span class="pill">' + esc(r.verdict) + '</span></div><div class="head">' + esc(r.headline) + '</div>';
      if (r.verdict !== 'Incomplete') {
        var n = [['Margin per unit now', money(r.m0)], ['Margin under scheme', money(r.m1)], ['Effective price cut', pc(r.effectiveDiscountPct, 1)]];
        if (r.neededUnits != null) { n.push(['Units needed to break even', n2(Math.ceil(r.neededUnits), 0)]); n.push(['Lift needed', '+' + pc(r.requiredLiftPct, 0)]); }
        if (r.expectedLiftPct != null) n.push(['Lift you expect', '+' + pc(r.expectedLiftPct, 0)]);
        if (r.maxDepth != null && r.verdict === 'Redesign') n.push([s.type === 'rebate' ? 'Max rebate that works' : 'Max price cut that works', s.type === 'rebate' ? money(r.maxDepth) : pc(r.maxDepth, 1)]);
        if (r.actualUnits != null) { n.push(['Actual lift', (r.actualLiftPct >= 0 ? '+' : '') + pc(r.actualLiftPct, 1)]); n.push(['Profit change', money(r.profitChange, 0)]); }
        body += nums(n);
        var maxL = 300;
        body += '<div><h4>Lift needed at other discount depths (same price and cost)</h4><div class="rows">' + r.depthTable.map(function (d) {
          var w = d.requiredLiftPct == null ? 100 : Math.min(100, d.requiredLiftPct / maxL * 100);
          var near = Math.abs(d.depth - r.effectiveDiscountPct) < 2.6;
          return '<div class="rowb ' + (d.requiredLiftPct == null ? 'never' : near ? 'cur' : '') + '"><span>' + d.depth + '% off</span><span class="trk"><span class="fil" style="width:' + w.toFixed(1) + '%"></span></span><span>' + (d.requiredLiftPct == null ? 'never pays back' : '+' + n2(d.requiredLiftPct, 0) + '%') + '</span></div>';
        }).join('') + '</div></div>';
      }
      return '<div class="vc ' + tone(r.verdict) + '">' + body + whyNext(r) + '</div>';
    }).join('') : '<div class="empty">Results appear here.</div>';
    $('ex-scheme').hidden = !state.ex.scheme;
  }

  var gutRes = null;
  function resultsGut() {
    gutRes = E.gut(state.gut, today());
    var r = gutRes, o = r.overall;
    var h = '<div class="vc ' + tone(r.verdict) + '"><div class="vtop"><h3>Team verdict</h3><span class="pill">' + esc(r.verdict) + '</span></div><div class="head">' + esc(r.headline) + '</div>';
    var n = [['Calls logged', r.total], ['Resolved', r.resolved], ['Waiting', r.pending], ['Overdue to check', r.overdue.length]];
    if (o.n) { n.push(['Average confidence', pc(o.avgConf, 0)]); n.push(['Right', pc(o.hitRate, 0)]); n.push(['Brier score (coin flip = 0.25)', n2(o.brier, 3)]); }
    h += nums(n);
    if (o.n) {
      h += '<div><h4>Calibration: what you said against what happened</h4><div class="rows">' + r.buckets.map(function (b) {
        if (!b.n) return '<div class="rowb"><span>' + b.label + '</span><span class="trk"></span><span>no calls</span></div>';
        return '<div class="rowb"><span>' + b.label + '</span><span class="trk" title="said ' + pc(b.avgConf, 0) + ', right ' + pc(b.hitRate, 0) + '"><span class="fil" style="width:' + b.hitRate.toFixed(0) + '%"></span></span><span>said ' + pc(b.avgConf, 0) + ', right ' + pc(b.hitRate, 0) + ' (' + b.n + ')</span></div>';
      }).join('') + '</div></div>';
      if (r.people.length) h += '<div class="scroll"><h4>By person</h4><table class="t"><thead><tr><th>Who</th><th>Resolved</th><th>Avg confidence</th><th>Right</th><th>Brier</th></tr></thead><tbody>' + r.people.map(function (p) {
        return '<tr><td>' + esc(p.who) + '</td><td>' + p.n + '</td><td>' + pc(p.avgConf, 0) + '</td><td>' + pc(p.hitRate, 0) + '</td><td>' + n2(p.brier, 3) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      if (r.verdict !== 'Too early') h += '<div><h4>What to do next</h4><ul><li>' + (r.verdict === 'Overconfident' ? 'Cap your stated confidence at 70% for a month and see whether the gap closes.' : r.verdict === 'Underconfident' ? 'Your gut is better than you give it credit for. Back your calls with a bit more budget.' : 'Keep logging. Calibration holds only if you keep checking it.') + '</li>' + (r.beatsCoin ? '' : '<li>Your Brier score is no better than saying 50% every time. Treat confident forecasts with suspicion until it improves.</li>') + '</ul></div>';
    }
    if (r.overdue.length) h += '<div><h4>Overdue</h4><ul>' + r.overdue.map(function (id) { var g = state.gut.filter(function (x) { return x.id === id; })[0]; return '<li>' + esc(g.text) + ' (check by ' + esc(g.due) + ')</li>'; }).join('') + '</ul></div>';
    $('out-gut').innerHTML = h + '</div>';
    $('ex-gut').hidden = !state.ex.gut;
  }

  var claimRes = null;
  function resultsClaims() {
    claimRes = E.claims(state.claims, today());
    // pills use original order
    var byId = {}; claimRes.rows.forEach(function (r) { byId[r.id] = r; });
    setPills('claims', state.claims.map(function (c) { return byId[c.id] ? byId[c.id].status : 'Incomplete'; }));
    state.claims.forEach(function (c, i) { var n = document.querySelector('[data-name="claims-' + i + '"]'); if (n) n.textContent = c.text || 'Claim ' + (i + 1); });
    var cts = claimRes.counts;
    var h = '<div class="sum">' + ['No evidence', 'Expired', 'Due soon', 'Look closer', 'OK'].map(function (k) { return '<span class="mini ' + tone(k) + '">' + k + ' ' + cts[k] + '</span>'; }).join('') + '<span>' + claimRes.total + ' claim' + (claimRes.total === 1 ? '' : 's') + '</span></div>';
    h += claimRes.rows.length ? claimRes.rows.map(function (r) {
      var c = r.source;
      return '<div class="vc ' + tone(r.status) + '"><div class="vtop"><h3>' + esc(r.text) + '</h3><span class="pill">' + esc(r.status) + '</span></div>' +
        '<div class="grid" style="font-size:.88rem;color:var(--mute)"><span>Type: ' + esc(c.type) + '</span><span>Evidence: ' + esc(c.evidence) + (c.ref ? ' (' + esc(c.ref) + ')' : '') + '</span><span>Owner: ' + esc(c.owner || 'none') + '</span><span>Review by: ' + esc(c.review || 'not set') + '</span><span class="wide">Used in: ' + esc(c.where || 'not recorded') + '</span></div>' +
        (r.flags.length ? '<div><h4>Check</h4><ul>' + r.flags.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>' : '') + '</div>';
    }).join('') : '<div class="empty">Results appear here.</div>';
    $('out-claims').innerHTML = h;
    $('ex-claims').hidden = !state.ex.claims;
  }

  var defsRes = null;
  function resultsDefs() {
    defsRes = E.definitions(state.defs);
    var byId = {}; defsRes.rows.forEach(function (r) { byId[r.id] = r; });
    setPills('defs', state.defs.terms.map(function (t) { return byId[t.id] ? byId[t.id].status : 'Incomplete'; }));
    state.defs.terms.forEach(function (t, i) { var n = document.querySelector('[data-name="defs-' + i + '"]'); if (n) n.textContent = t.name || 'Term ' + (i + 1); });
    var cts = defsRes.counts;
    var h = '<div class="sum">' + ['Conflict', 'Check', 'Missing', 'Not started', 'Match', 'Agreed'].map(function (k) { return '<span class="mini ' + tone(k) + '">' + k + ' ' + cts[k] + '</span>'; }).join('') + '</div>';
    h += defsRes.rows.length ? defsRes.rows.map(function (r) {
      var t = r.term, lines = [];
      if (r.status === 'Agreed') lines.push('Agreed: ' + t.agreed + (t.owner ? ' (owner: ' + t.owner + ')' : ''));
      if (r.status === 'Conflict') lines.push(r.numberMismatch ? 'The definitions contain different numbers. Settle the number first.' : 'The definitions share little wording. Read them side by side.');
      if (r.status === 'Check') lines.push('Partly overlapping. Look for the difference that changes a count.');
      if (r.status === 'Match') lines.push('All teams agree. Copy it into the agreed definition to lock it.');
      if (r.missing.length && r.status !== 'Agreed') lines.push('Not yet written by: ' + r.missing.join(', '));
      if (r.similarity != null && r.status !== 'Agreed') lines.push('Wording overlap between the least similar pair: ' + pc(r.similarity * 100, 0));
      var side = r.filled.length ? '<div class="scroll"><table class="t"><tbody>' + r.filled.map(function (tm) { return '<tr><th>' + esc(tm) + '</th><td>' + esc(t.defs[tm]) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
      return '<div class="vc ' + tone(r.status) + '"><div class="vtop"><h3>' + esc(r.name) + '</h3><span class="pill">' + esc(r.status) + '</span></div>' + (lines.length ? '<ul>' + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' : '') + side + '</div>';
    }).join('') : '<div class="empty">Results appear here.</div>';
    $('out-defs').innerHTML = h;
    $('ex-defs').hidden = !state.ex.defs;
  }

  var promoRes = null, promoSeries = [];
  function chartSVG(s, r) {
    var W = 720, H = 230, L = 58, R = 10, T = 14, B = 26, n = s.length;
    var max = Math.max.apply(null, s) * 1.1 || 1;
    var bw = (W - L - R) / n, y = function (v) { return T + (H - T - B) * (1 - v / max); };
    var out = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Bar chart of sales per period with the promo and the weeks after highlighted">';
    if (r.baseline != null) {
      out += '<rect x="' + L + '" y="' + y(r.baseline + r.noise).toFixed(1) + '" width="' + (W - L - R) + '" height="' + Math.max(1, y(Math.max(0, r.baseline - r.noise)) - y(r.baseline + r.noise)).toFixed(1) + '" fill="var(--accent)" opacity=".10"/>';
    }
    s.forEach(function (v, i) {
      var idx = i + 1, col = 'var(--mute)', op = .55;
      if (idx >= r.startIdx && idx <= r.endIdx) { col = 'var(--accent)'; op = .95; }
      else if (idx > r.endIdx && idx <= r.postTo) { col = 'var(--fix)'; op = .85; }
      else if (idx >= r.preFrom && idx < r.startIdx) { col = 'var(--mute)'; op = .8; }
      out += '<rect x="' + (L + i * bw + bw * .12).toFixed(1) + '" y="' + y(v).toFixed(1) + '" width="' + (bw * .76).toFixed(1) + '" height="' + (H - B - y(v)).toFixed(1) + '" fill="' + col + '" opacity="' + op + '"/>';
      if (n <= 26 || idx % 5 === 0) out += '<text x="' + (L + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + idx + '</text>';
    });
    if (r.baseline != null) out += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(r.baseline).toFixed(1) + '" y2="' + y(r.baseline).toFixed(1) + '" stroke="var(--ink)" stroke-dasharray="5 4" stroke-width="1.5"/><text x="' + (L - 4) + '" y="' + (y(r.baseline) + 4).toFixed(1) + '" text-anchor="end">normal</text>';
    out += '<text x="' + (L - 4) + '" y="' + (T + 8) + '" text-anchor="end">' + n2(max / 1.1, 0) + '</text></svg>';
    return out;
  }
  function resultsPromo() {
    var p = state.promo;
    promoSeries = E.parseSeries(p.text);
    var r = promoRes = E.promo(promoSeries, { start: p.start, end: p.end, preN: p.preN, postN: p.postN, margin: p.margin, cost: p.cost });
    var h = '<div class="vc ' + tone(r.verdict) + '"><div class="vtop"><h3>Promo verdict</h3><span class="pill">' + esc(r.verdict) + '</span></div><div class="head">' + esc(r.headline) + '</div>';
    if (r.baseline != null) {
      var n = [['Normal per period', n2(r.baseline, 1)], ['Typical swing', n2(r.noise, 1)], ['Promo per period', n2(r.promoMean, 1)], ['Lift', (r.liftPct >= 0 ? '+' : '') + pc(r.liftPct, 1)], ['Extra units in promo', n2(r.gross, 0)]];
      if (r.dip != null) { n.push(['Hangover units', n2(r.dip, 0)]); n.push(['Net extra units', n2(r.net, 0)]); }
      if (r.borrowedShare != null) n.push(['Borrowed from later', pc(r.borrowedShare * 100, 0)]);
      if (r.profit != null) n.push(['Net profit after cost', money(r.profit, 0)]);
      h += nums(n) + '<div class="chart">' + chartSVG(promoSeries, r) + '<div class="status">Grey: normal period. Blue: promo. Orange: weeks after. Dashed line: normal level, shaded band: typical swing.</div></div>';
    }
    $('out-promo').innerHTML = h + whyNext(r) + '</div>';
    $('ex-promo').hidden = !state.ex.promo;
  }

  var RENDER = { scheme: resultsScheme, gut: resultsGut, claims: resultsClaims, defs: resultsDefs, promo: resultsPromo };
  function renderAllResults() { TABS.forEach(function (t) { RENDER[t](); }); }

  /* ------------------------------------------------------------ csv export */
  function csvFor(m) {
    if (m === 'scheme') return E.toCSV([['Scheme', 'Type', 'Verdict', 'Margin now', 'Margin under scheme', 'Units needed', 'Lift needed %', 'Expected lift %', 'Profit change']].concat(state.scheme.map(function (s, i) {
      var r = schemeRes[i] || {}; return [s.name, s.type, r.verdict, r.m0, r.m1, r.neededUnits != null ? Math.ceil(r.neededUnits) : '', r.requiredLiftPct != null ? r.requiredLiftPct.toFixed(1) : '', s.expectedLiftPct, r.profitChange != null ? r.profitChange.toFixed(2) : '']; })));
    if (m === 'gut') return E.toCSV([['Call', 'Made by', 'Confidence %', 'Date made', 'Check by', 'Outcome']].concat(state.gut.map(function (g) { return [g.text, g.who, g.p, g.made, g.due, g.outcome]; })));
    if (m === 'claims') return E.toCSV([['Claim', 'Type', 'Evidence', 'Reference', 'Owner', 'Review by', 'Used in', 'Status', 'Flags']].concat((claimRes ? claimRes.rows : []).map(function (r) { var c = r.source; return [c.text, c.type, c.evidence, c.ref, c.owner, c.review, c.where, r.status, r.flags.join(' | ')]; })));
    if (m === 'defs') return E.dictionaryText(state.defs);
    if (m === 'promo') { var r = promoRes || {}; return E.toCSV([['Verdict', 'Normal per period', 'Promo per period', 'Lift %', 'Extra units', 'Hangover units', 'Net units', 'Borrowed %'], [r.verdict, r.baseline, r.promoMean, r.liftPct != null ? r.liftPct.toFixed(1) : '', r.gross, r.dip, r.net, r.borrowedShare != null ? (r.borrowedShare * 100).toFixed(0) : '']]); }
    return '';
  }
  function copy(m) {
    var text = csvFor(m), st = $('st-' + m), box = $('box-' + m);
    var fallback = function () { box.hidden = false; box.value = text; box.focus(); box.select(); st.textContent = 'Select and copy the text below.'; };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(function () { box.hidden = true; st.textContent = 'Copied.'; }, fallback); } else fallback(); } catch (e) { fallback(); }
  }

  /* ------------------------------------------------------------ persistence */
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage may be blocked */ }
    try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(function () { return state; }); } catch (e) { /* ignore */ }
  }
  function restore(d) {
    var saved = null;
    if (d && d.seq) saved = d; else { try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; } }
    if (saved && saved.seq) { Object.keys(state).forEach(function (k) { if (saved[k] != null) state[k] = saved[k]; }); state.ex = saved.ex || {}; }
    else { TABS.forEach(function (t) { EXAMPLES[t](); state.ex[t] = true; }); }
    state.defs = state.defs || { teams: [], terms: [] };
  }

  /* ------------------------------------------------------------ tabs and events */
  function showTab(t) {
    if (TABS.indexOf(t) < 0) t = 'scheme';
    state.tab = t;
    TABS.forEach(function (x) { $('p-' + x).hidden = x !== t; $('tab-' + x).setAttribute('aria-selected', x === t ? 'true' : 'false'); $('tab-' + x).tabIndex = x === t ? 0 : -1; });
    try { if (history.replaceState) history.replaceState(null, '', '#' + t); } catch (e) { /* sandboxed */ }
  }
  var RENDER_IN = { scheme: renderScheme, gut: renderGut, claims: renderClaims, defs: renderDefs, promo: renderPromoInputs };
  function rerender(m) { RENDER_IN[m](); RENDER[m](); persist(); }

  function setVal(m, i, k, v) {
    if (m === 'promo') state.promo[k] = v;
    else if (m === 'set') state.currency = v;
    else if (m === 'defs') { var t = state.defs.terms[i]; if (k.indexOf('def:') === 0) { t.defs = t.defs || {}; t.defs[k.slice(4)] = v; } else t[k] = v; }
    else state[m][i][k] = v;
  }
  document.addEventListener('input', function (e) {
    var t = e.target, m = t.getAttribute && t.getAttribute('data-m'); if (!m || m === 'teams') return;
    var i = t.getAttribute('data-i'), k = t.getAttribute('data-k');
    setVal(m, i == null ? null : +i, k, t.value);
    if (m === 'scheme' && k === 'type') showFor($('in-scheme'), +i, t.value);
    if (m === 'set') renderAllResults(); else { state.ex[m] = state.ex[m]; RENDER[m](); }
    persist();
  });
  document.addEventListener('change', function (e) {
    var t = e.target; if (t.getAttribute && t.getAttribute('data-m') === 'teams') {
      var seen = {}; state.defs.teams = t.value.split(',').map(function (x) { return x.trim(); }).filter(function (x) { if (!x || seen[x]) return false; seen[x] = 1; return true; });
      rerender('defs');
    }
  });
  var clearArmed = {};
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null; if (!b) return;
    var act = b.getAttribute('data-act'), m = b.getAttribute('data-m'), i = +b.getAttribute('data-i');
    if (act === 'tab') { showTab(b.getAttribute('data-t')); persist(); return; }
    if (act === 'copy') { copy(m); return; }
    if (act === 'example') { EXAMPLES[m](); state.ex[m] = true; rerender(m); return; }
    if (act === 'add') {
      if (state.ex[m]) { state.ex[m] = false; if (m === 'defs') state.defs.terms = []; else state[m] = []; }
      if (m === 'scheme') state.scheme.push(blankScheme()); if (m === 'gut') state.gut.push(blankGut()); if (m === 'claims') state.claims.push(blankClaim());
      if (m === 'defs') { if (!state.defs.teams.length) state.defs.teams = ['Marketing', 'Sales', 'Finance']; state.defs.terms.push(blankTerm()); }
      rerender(m); var last = $('in-' + m).lastElementChild; if (last) { var f = last.querySelector('input,textarea,select'); if (f) f.focus(); return; }
      return;
    }
    if (act === 'del') { if (m === 'defs') state.defs.terms.splice(i, 1); else state[m].splice(i, 1); rerender(m); return; }
    if (act === 'clear') {
      if (!clearArmed[m]) { clearArmed[m] = true; b.textContent = 'Click again to confirm'; setTimeout(function () { clearArmed[m] = false; b.textContent = 'Clear all'; }, 3000); return; }
      clearArmed[m] = false; b.textContent = 'Clear all';
      if (m === 'promo') state.promo = { text: '', start: '', end: '', preN: '8', postN: '4', margin: '', cost: '' }; else if (m === 'defs') state.defs.terms = []; else state[m] = [];
      state.ex[m] = false; rerender(m);
    }
  });

  function start(d) {
    restore(d || {});
    $('cur').value = state.currency;
    TABS.forEach(function (t) { RENDER_IN[t](); });
    renderAllResults();
    var h = (location.hash || '').replace('#', '');
    showTab(TABS.indexOf(h) >= 0 ? h : state.tab);
    persist();
  }
  var hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();
