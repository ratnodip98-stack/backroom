const assert = require('assert'); const E = require('./engine.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };
const close = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b);

// ---- scheme
const base = { type: 'discount', price: 10, cost: 6, baseline: 1000, discountPct: 10 };
t('scheme: required lift for 10% off at 40% margin', () => { const r = E.scheme(base); close(r.m1, 3); close(r.neededUnits, 1333.33); close(r.requiredLiftPct, 33.33); assert.equal(r.verdict, 'Hold'); });
t('scheme: Run when expected lift is 1.25x required', () => assert.equal(E.scheme({ ...base, expectedLiftPct: 50 }).verdict, 'Run'));
t('scheme: Marginal between required and 1.25x', () => assert.equal(E.scheme({ ...base, expectedLiftPct: 40 }).verdict, 'Marginal'));
t('scheme: Redesign suggests a shallower depth', () => { const r = E.scheme({ ...base, expectedLiftPct: 30 }); assert.equal(r.verdict, 'Redesign'); close(r.maxDepth, 9.23); });
t('scheme: Drop when margin goes to zero', () => assert.equal(E.scheme({ ...base, discountPct: 40, expectedLiftPct: 200 }).verdict, 'Drop'));
t('scheme: free goods buy 5 get 1', () => { const r = E.scheme({ type: 'freegoods', price: 10, cost: 6, baseline: 1000, buyX: 5, getY: 1 }); close(r.m1, 2.3333, 0.001); close(r.effectiveDiscountPct, 16.667, 0.01); });
t('scheme: rebate per unit', () => { const r = E.scheme({ type: 'rebate', price: 10, cost: 6, baseline: 1000, rebate: 1 }); close(r.m1, 3); });
t('scheme: fixed costs raise the needed lift', () => { const a = E.scheme(base), b = E.scheme({ ...base, fixedCost: 600 }); assert.ok(b.requiredLiftPct > a.requiredLiftPct); close(b.neededUnits, (4000 + 600) / 3, 0.01); });
t('scheme: result mode paid back', () => { const r = E.scheme({ ...base, actualUnits: 1500 }); assert.equal(r.verdict, 'Paid back'); close(r.profitChange, 500); });
t('scheme: result mode lost money', () => { const r = E.scheme({ ...base, actualUnits: 1100 }); assert.equal(r.verdict, 'Lost money'); close(r.profitChange, -700); });
t('scheme: incomplete inputs', () => { assert.equal(E.scheme({ type: 'discount' }).verdict, 'Incomplete'); assert.equal(E.scheme({ ...base, cost: 12 }).verdict, 'Incomplete'); });
t('scheme: depth table has a null where margin is gone', () => { const r = E.scheme(base); assert.equal(r.depthTable.find(x => x.depth === 40).requiredLiftPct, null); assert.ok(r.depthTable.find(x => x.depth === 20).requiredLiftPct >= 99.99); });

// ---- gut
const mk = (p, yes, n) => Array.from({ length: n }, (_, i) => ({ id: i + '', text: 'c' + i, p, outcome: i < yes ? 'yes' : 'no', who: i % 2 ? 'A' : 'B' }));
t('gut: too early under 10 resolved', () => assert.equal(E.gut(mk(80, 3, 5), '2026-12-23').verdict, 'Too early'));
t('gut: overconfident', () => { const r = E.gut(mk(80, 6, 10), '2026-12-23'); assert.equal(r.verdict, 'Overconfident'); close(r.overall.brier, 0.28); assert.equal(r.beatsCoin, false); });
t('gut: calibrated', () => { const r = E.gut(mk(70, 7, 10), '2026-12-23'); assert.equal(r.verdict, 'Well calibrated'); assert.equal(r.beatsCoin, true); });
t('gut: underconfident', () => assert.equal(E.gut(mk(60, 9, 10), '2026-12-23').verdict, 'Underconfident'));
t('gut: buckets and people', () => { const r = E.gut(mk(80, 6, 10), '2026-12-23'); assert.equal(r.buckets[3].n, 10); assert.equal(r.people.length, 2); });
t('gut: overdue pending calls', () => { const l = [{ id: 'x', text: 'a', p: 60, due: '2026-12-01' }, { id: 'y', text: 'b', p: 60, due: '2027-01-01' }]; assert.deepEqual(E.gut(l, '2026-12-23').overdue, ['x']); });

// ---- claims
const T = '2026-12-23';
const c0 = { id: '1', text: 'Lasts 30% longer', type: 'Performance', evidence: 'Own test', ref: 'Lab report 12', owner: 'Ama', review: '2027-06-01' };
t('claims: OK', () => assert.equal(E.claims([c0], T).rows[0].status, 'OK'));
t('claims: no evidence', () => assert.equal(E.claims([{ ...c0, evidence: 'None yet' }], T).rows[0].status, 'No evidence'));
t('claims: evidence type without a reference', () => assert.equal(E.claims([{ ...c0, ref: '' }], T).rows[0].status, 'No evidence'));
t('claims: expired', () => assert.equal(E.claims([{ ...c0, review: '2026-11-01' }], T).rows[0].status, 'Expired'));
t('claims: due soon', () => assert.equal(E.claims([{ ...c0, review: '2027-01-10' }], T).rows[0].status, 'Due soon'));
t('claims: absolute wording and health flag', () => { const r = E.claims([{ ...c0, text: 'The best, clinically proven cure', type: 'Health' }], T).rows[0]; assert.equal(r.status, 'Look closer'); assert.ok(r.flags.length >= 2); });
t('claims: sorted worst first', () => { const r = E.claims([c0, { ...c0, id: '2', evidence: 'None yet' }], T); assert.equal(r.rows[0].id, '2'); });
t('claims: addDays', () => assert.equal(E.addDays('2026-12-23', 10), '2027-01-02'));

// ---- definitions
const teams = ['Marketing', 'Sales', 'Finance'];
const term = (defs, agreed) => ({ id: 't', name: 'Lead', defs, agreed });
t('definitions: conflict on different wording', () => assert.equal(E.definitions({ teams, terms: [term({ Marketing: 'Anyone who fills in a form on our website', Sales: 'A contact with budget, authority and a confirmed timeline' })] }).rows[0].status, 'Conflict'));
t('definitions: number mismatch is a conflict', () => assert.equal(E.definitions({ teams, terms: [term({ Marketing: 'A contact with a score of 50 or more', Sales: 'A contact with a score of 80 or more' })] }).rows[0].status, 'Conflict'));
t('definitions: match needs all teams', () => { const same = 'A person who has asked to hear from us'; assert.equal(E.definitions({ teams, terms: [term({ Marketing: same, Sales: same, Finance: same })] }).rows[0].status, 'Match'); assert.equal(E.definitions({ teams, terms: [term({ Marketing: same, Sales: same })] }).rows[0].status, 'Missing'); });
t('definitions: not started and agreed', () => { assert.equal(E.definitions({ teams, terms: [term({})] }).rows[0].status, 'Not started'); assert.equal(E.definitions({ teams, terms: [term({}, 'Agreed text')] }).rows[0].status, 'Agreed'); });
t('definitions: dictionary text only has agreed terms', () => { const x = E.dictionaryText({ terms: [{ name: 'Lead', agreed: 'A person who asked us to call', owner: 'Kofi' }, { name: 'CAC', agreed: '' }] }); assert.ok(x.includes('**Lead**')); assert.ok(!x.includes('CAC')); });

// ---- promo
const pre = [100, 102, 98, 101, 99, 100, 103, 97];
t('promo: mostly borrowed', () => { const r = E.promo([...pre, 150, 150, 150, 80, 80, 80, 80], { start: 9, end: 11 }); assert.equal(r.verdict, 'Mostly borrowed'); close(r.gross, 150); close(r.dip, -80); });
t('promo: partly borrowed', () => { const r = E.promo([...pre, 150, 150, 150, 87, 87, 87, 87], { start: 9, end: 11 }); assert.equal(r.verdict, 'Partly borrowed'); });
t('promo: real growth', () => assert.equal(E.promo([...pre, 150, 150, 150, 99, 101, 100, 100], { start: 9, end: 11 }).verdict, 'Real growth'));
t('promo: lift inside normal swings is not a win', () => assert.equal(E.promo([...pre, 101, 99, 100, 100, 100], { start: 9, end: 11 }).verdict, 'No lift'));
t('promo: too early without post periods', () => assert.equal(E.promo([...pre, 150, 150, 150], { start: 9, end: 11 }).verdict, 'Hold'));
t('promo: needs 4 pre periods', () => assert.equal(E.promo([100, 100, 100, 150, 150, 100, 100], { start: 4, end: 5 }).verdict, 'Hold'));
t('promo: trend warning', () => { const r = E.promo([60, 70, 80, 90, 100, 110, 120, 130, 200, 200, 120, 120, 120], { start: 9, end: 10 }); assert.ok(r.driftWarn); });
t('promo: profit uses margin and cost', () => { const r = E.promo([...pre, 150, 150, 150, 99, 101, 100, 100], { start: 9, end: 11, margin: 2, cost: 100 }); close(r.profit, r.net * 2 - 100); });
t('promo: incomplete', () => { assert.equal(E.promo([1, 2, 3], { start: 1, end: 2 }).verdict, 'Incomplete'); assert.equal(E.promo(pre.concat([1, 2, 3]), { start: 20, end: 22 }).verdict, 'Incomplete'); });
t('promo: parseSeries one per line, with dates and headers', () => { assert.deepEqual(E.parseSeries('week,units\n2026-01-05,200\n2026-01-12,350'), [200, 350]); assert.deepEqual(E.parseSeries('100\n120\n130'), [100, 120, 130]); assert.deepEqual(E.parseSeries('100, 120, 130'), [100, 120, 130]); });
t('toCSV quotes', () => assert.equal(E.toCSV([['a,b', 'c"d', 1]]), '"a,b","c""d",1'));
console.log(n + ' tests passed');
