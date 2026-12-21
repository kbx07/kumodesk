import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChecklist, evidenceStats } from '../server/checklist.js';

const analysis = (o = {}) => ({ id: 'EURUSD', ok: true, dir: 'LONG', action: 'PLAY', grade: 'A', class: 'fx', date: '2026-12-18', close: 1.1, over: 'OK', ext: 0.4,
  plan: { params: { stop: 1.09 } }, levels: { atr: 0.006 }, funnel: [{ key: 'portfolio', status: 'PASS', code: 'funnel.portfolio.ok', params: {} }], ...o });
const sigs = (n, r, extra = {}) => Array.from({ length: n }, (_, i) => ({ instrument_id: 'EURUSD', grade: 'A', r: r(i), ...extra }));
const by = (c, key) => c.items.find((i) => i.key === key);

test('checklist: a clean setup passes the automatic checks, and the manual ones are left to the trader', () => {
  const c = buildChecklist({ a: analysis(), regime: 'TREND', signals: sigs(40, (i) => (i % 3 ? 0.9 : -1)), classOf: { EURUSD: 'fx' }, today: '2026-12-21' });
  assert.equal(by(c, 'data').status, 'PASS'); assert.equal(by(c, 'plan').status, 'PASS'); assert.equal(by(c, 'limits').status, 'PASS');
  assert.equal(by(c, 'regime').status, 'PASS');
  assert.deepEqual(c.items.filter((i) => i.manual).map((i) => i.key), ['costs', 'risk', 'next', 'kill']);
  assert.equal(c.counts.FAIL, 0); assert.equal(c.verdict, 'READY');
});

test('checklist: the pitfalls show up as warnings', () => {
  const c = buildChecklist({ a: analysis({ over: 'WARM', ext: 2.4 }), regime: 'RANGE', signals: sigs(40, (i) => (i % 5 ? -0.4 : 1)), classOf: { EURUSD: 'fx' }, today: '2026-12-28' });
  assert.equal(by(c, 'data').status, 'WARN');                                        // stale data
  assert.equal(by(c, 'over').status, 'WARN'); assert.equal(by(c, 'regime').status, 'WARN');
  assert.equal(by(c, 'evidenceClass').status, 'WARN'); assert.ok(by(c, 'evidenceClass').params.avg < 0);
  assert.equal(c.verdict, 'CAUTION');
});

test('checklist: too little history is said so, not turned into a conclusion', () => {
  const c = buildChecklist({ a: analysis(), regime: 'ROTATIONAL', signals: sigs(3, () => 1), classOf: { EURUSD: 'fx' }, today: '2026-12-21' });
  assert.equal(by(c, 'evidence').code, 'chk.evidence.few'); assert.equal(by(c, 'evidenceClass').code, 'chk.evidenceClass.few');
  assert.equal(by(c, 'regime').status, 'INFO');
});

test('checklist: stop problems and blocks stop the verdict', () => {
  assert.equal(by(buildChecklist({ a: analysis({ plan: { params: { stop: 1.12 } } }), today: '2026-12-21' }), 'plan').status, 'FAIL'); // stop on the wrong side
  assert.equal(by(buildChecklist({ a: analysis({ levels: { atr: 0.0004 } }), today: '2026-12-21' }), 'plan').code, 'chk.plan.wide');
  assert.equal(by(buildChecklist({ a: analysis({ levels: { atr: 0.05 } }), today: '2026-12-21' }), 'plan').code, 'chk.plan.tight');
  const blocked = buildChecklist({ a: analysis({ funnel: [{ key: 'portfolio', status: 'FAIL', code: 'funnel.portfolio.blocked', params: {} }] }), today: '2026-12-21' });
  assert.equal(blocked.verdict, 'STOP');
  assert.equal(buildChecklist({ a: analysis({ action: 'WATCH' }), today: '2026-12-21' }).verdict, 'NOTPLAY');
  assert.equal(buildChecklist({ a: analysis({ dir: 'NEUTRAL' }) }), null);
  assert.equal(buildChecklist({ a: { ok: false } }), null);
});

test('checklist: evidence figures', () => {
  assert.deepEqual(evidenceStats([{ r: 1 }, { r: -1 }, { r: 2 }, { r: -1 }]), { n: 4, hit: 50, avg: 0.25 });
  assert.deepEqual(evidenceStats([]), { n: 0, hit: null, avg: null });
});
