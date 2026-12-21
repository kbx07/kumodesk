import test from 'node:test';
import assert from 'node:assert/strict';
import * as db from '../server/db.js';
import { crossed, checkLevels, checkCandles } from '../server/levels.js';

db.openDb(':memory:');
const uid = db.createUser({ username: 'l', pass_hash: 'x', role: 'admin', email: '' }).id;
const other = db.createUser({ username: 'm', pass_hash: 'x', role: 'user', email: '' }).id;
const add = (u, level, way, extra = {}) => db.addLevel(u, { instrument_id: 'EURUSD', level, way, ref_price: 1.1, ...extra });
const bell = (u) => db.listAlerts(50, u).filter((a) => a.type === 'LEVEL');

test('levels: which crossing counts', () => {
  assert.equal(crossed('above', 1.1, 1.1), true); assert.equal(crossed('above', 1.1, 1.0999), false);
  assert.equal(crossed('below', 1.1, 1.1), true); assert.equal(crossed('below', 1.1, 1.1001), false);
});

test('levels: live prices fire an alert once, for the right user, and the bell carries the numbers', async () => {
  const up = add(uid, 1.12, 'above'), down = add(uid, 1.08, 'below'), theirs = add(other, 1.12, 'above');
  const quote = (price) => async () => ({ price });
  let r = await checkLevels({ quote: quote(1.1) });
  assert.deepEqual(r, { checked: 1, fired: 0 });                                    // one request per instrument, whoever waits for it
  r = await checkLevels({ quote: quote(1.121) });
  assert.equal(r.fired, 2);                                                         // both users waiting for 1.12
  assert.equal((await checkLevels({ quote: quote(1.15) })).fired, 0);               // already reported: not again
  const mine = bell(uid); assert.equal(mine.length, 1);
  const msg = JSON.parse(mine[0].message); assert.equal(msg.code, 'alert.level'); assert.equal(msg.params.way, 'above'); assert.equal(msg.params.id, 'EURUSD');
  assert.equal(bell(other).length, 1);
  const rows = db.listLevels(uid, 'EURUSD');
  assert.equal(rows.filter((x) => x.triggered == null).length, 1);                  // the 1.08 alert is still waiting
  assert.equal(rows.find((x) => x.id === up).trigger_price, 1.121);
  assert.ok(down && theirs);
  assert.equal((await checkLevels({ quote: quote(1.07) })).fired, 1);               // and now it fires too
  assert.equal(db.activeLevels().length, 0);
});

test('levels: a failing price source does not break the pass; candles catch what was missed', async () => {
  const a = add(uid, 1.2, 'above');
  const r = await checkLevels({ quote: async () => { throw new Error('no data'); } });
  assert.equal(r.fired, 0); assert.equal(db.activeLevels().length, 1);
  const day = (n) => new Date(Date.parse(db.listLevels(uid).find((x) => x.id === a).created) + n * 86400000).toISOString().slice(0, 10);
  assert.equal(checkCandles('EURUSD', [{ date: day(0), h: 1.3, l: 1.1, c: 1.2 }]), 0);   // the day it was set: only live prices count
  assert.equal(checkCandles('EURUSD', [{ date: day(1), h: 1.19, l: 1.1, c: 1.15 }]), 0); // did not reach it
  assert.equal(checkCandles('EURUSD', [{ date: day(2), h: 1.21, l: 1.15, c: 1.16 }]), 1);
  assert.equal(db.activeLevels().length, 0);
});

test('levels: limits and removal', () => {
  const id = add(uid, 1.5, 'above');
  assert.equal(db.countActiveLevels(uid), 1);
  assert.equal(db.deleteLevel(other, id), false);                                   // someone else's alert
  assert.equal(db.deleteLevel(uid, id), true);
});
