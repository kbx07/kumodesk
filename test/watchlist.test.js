import test from 'node:test';
import assert from 'node:assert/strict';
import * as db from '../server/db.js';
import { classifyWatch, syncWatchlist, AUTO_CAP, MAX_MISSES } from '../server/watchlist.js';

db.openDb(':memory:');
const uid = db.createUser({ username: 'w', pass_hash: 'x', role: 'admin', email: '' }).id;
const inst = (id, o = {}) => ({ id, ok: true, dir: 'LONG', action: 'WAIT', grade: 'C', op: 6, align: 'FULL', held: 1, date: '2026-12-01', class: 'fx', ...o });
const market = (list) => ({ instruments: list });
const at = (d) => new Date(d + 'T18:00:00Z');
const stageOf = (id) => db.getWatch(uid, id)?.stage ?? null;

test('watch list: which column an instrument belongs in', () => {
  assert.equal(classifyWatch(inst('A', { action: 'PLAY', grade: 'A', op: 9 })), 'play');
  assert.equal(classifyWatch(inst('B', { action: 'WATCH', grade: 'B', op: 7 })), 'verifying');       // B blocked by climate or portfolio
  assert.equal(classifyWatch(inst('C', { grade: 'C', op: 6, held: 1 })), 'promising');
  assert.equal(classifyWatch(inst('D', { grade: 'C', op: 6, held: 4 })), 'verifying');               // held its direction for several candles
  assert.equal(classifyWatch(inst('E', { grade: 'C', op: 5.2 })), null);                             // the bottom of grade C is not "best"
  assert.equal(classifyWatch(inst('F', { dir: 'NEUTRAL', grade: 'D', op: 3 })), null);
  assert.equal(classifyWatch(inst('G', { grade: 'B', align: 'CONFLICT', action: 'WATCH' })), null);
  assert.equal(classifyWatch(inst('H', { ok: false })), null);
  assert.equal(classifyWatch(null), null);
});

test('watch list: fills itself, moves forward and alerts only on a new "play"', () => {
  const day1 = market([inst('EURUSD', { grade: 'C', op: 6.1 }), inst('XAUUSD', { action: 'PLAY', grade: 'A', op: 9 }), inst('DAX', { grade: 'D', dir: 'NEUTRAL', op: 2 })]);
  syncWatchlist(uid, day1, { now: at('2026-12-01') });
  assert.equal(stageOf('EURUSD'), 'promising'); assert.equal(stageOf('XAUUSD'), 'play'); assert.equal(stageOf('DAX'), null);
  assert.equal(db.countAlertsAfter(0, uid), 0);                                      // the first fill makes no noise
  // next day EURUSD becomes B but is blocked: it moves on to "verifying"
  const day2 = market([inst('EURUSD', { grade: 'B', action: 'WATCH', op: 7, date: '2026-12-02' }), inst('XAUUSD', { action: 'PLAY', grade: 'A', op: 9, date: '2026-12-02' })]);
  const r2 = syncWatchlist(uid, day2, { now: at('2026-12-02') });
  assert.equal(stageOf('EURUSD'), 'verifying'); assert.deepEqual(r2.events.map((e) => e.kind), ['moved']);
  assert.equal(db.countAlertsAfter(0, uid), 0);
  // day 3: it becomes a "trade" – that is worth a bell alert
  const day3 = market([inst('EURUSD', { grade: 'B', action: 'PLAY', op: 7.5, date: '2026-12-03' }), inst('XAUUSD', { action: 'PLAY', grade: 'A', op: 9, date: '2026-12-03' })]);
  syncWatchlist(uid, day3, { now: at('2026-12-03') });
  assert.equal(stageOf('EURUSD'), 'play');
  const alerts = db.listAlerts(10, uid).filter((a) => a.type === 'WATCH');
  assert.equal(alerts.length, 1); assert.equal(alerts[0].instrument_id, 'EURUSD');
  assert.deepEqual(db.getWatch(uid, 'EURUSD').trail.map((t) => t.stage), ['promising', 'verifying', 'play']);
  // running it again on the same data changes nothing
  assert.deepEqual(syncWatchlist(uid, day3, { now: at('2026-12-03') }).events, []);
});

test('watch list: an automatic entry that stops qualifying is dropped after a few candles, once per candle', () => {
  const lost = (d) => market([inst('EURUSD', { grade: 'D', dir: 'NEUTRAL', op: 2, date: d }), inst('XAUUSD', { action: 'PLAY', grade: 'A', op: 9, date: d })]);
  syncWatchlist(uid, lost('2026-12-04'), { now: at('2026-12-04') });
  syncWatchlist(uid, lost('2026-12-04'), { now: at('2026-12-04') });                  // the same candle again: not a second miss
  assert.equal(db.getWatch(uid, 'EURUSD').misses, 1);
  syncWatchlist(uid, lost('2026-12-05'), { now: at('2026-12-05') });
  assert.equal(stageOf('EURUSD'), 'play');                                            // still there after 2 misses
  const r = syncWatchlist(uid, lost('2026-12-08'), { now: at('2026-12-08') });
  assert.ok(MAX_MISSES === 3); assert.equal(stageOf('EURUSD'), null);
  assert.deepEqual(r.events.map((e) => e.kind), ['dropped']);
});

test('watch list: hand-made entries are never moved back or removed; a removed automatic one stays away until the direction changes', () => {
  const ts = new Date().toISOString();
  db.putWatch(uid, { instrument_id: 'GBPJPY', stage: 'play', dir: 'LONG', source: 'manual', added: ts, since: ts, trail: [] });
  const weak = (d, o = {}) => market([inst('GBPJPY', { grade: 'D', dir: 'NEUTRAL', op: 2, date: d, ...o })]);
  for (const d of ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']) syncWatchlist(uid, weak(d), { now: at(d) });
  assert.equal(stageOf('GBPJPY'), 'play');
  // "remove" of an automatic entry hides it
  const row = db.getWatch(uid, 'XAUUSD'); db.putWatch(uid, { ...row, hidden: true });
  const same = (d) => market([inst('XAUUSD', { action: 'PLAY', grade: 'A', op: 9, date: d })]);
  syncWatchlist(uid, same('2026-12-14'), { now: at('2026-12-14') });
  assert.equal(db.getWatch(uid, 'XAUUSD').hidden, true);
  syncWatchlist(uid, market([inst('XAUUSD', { dir: 'SHORT', action: 'PLAY', grade: 'A', op: 9, date: '2026-12-15' })]), { now: at('2026-12-15') });
  const back = db.getWatch(uid, 'XAUUSD'); assert.equal(back.hidden, false); assert.equal(back.dir, 'SHORT'); assert.equal(back.stage, 'play');
});

test('watch list: the automation respects its limits and the on/off switch', () => {
  const many = Array.from({ length: 30 }, (_, i) => inst('P' + i, { grade: 'C', op: 6 + i / 100, date: '2026-12-20' }));
  const u2 = db.createUser({ username: 'w2', pass_hash: 'x', role: 'user', email: '' }).id;
  syncWatchlist(u2, market(many), { now: at('2026-12-20') });
  assert.equal(db.listWatch(u2).length, AUTO_CAP.promising);                          // only the best few
  assert.ok(db.listWatch(u2).every((r) => Number(r.instrument_id.slice(1)) >= 20));   // ...the ones with the highest opportunity score
  const u3 = db.createUser({ username: 'w3', pass_hash: 'x', role: 'user', email: '' }).id;
  db.saveUserSettings(u3, { watch: { auto: false } });
  syncWatchlist(u3, market(many), { now: at('2026-12-20') });
  assert.equal(db.listWatch(u3).length, 0);
});
