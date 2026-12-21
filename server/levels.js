// Price-level alerts: "tell me when this instrument crosses that price".
// Checked against live prices every minute or so (only for instruments with an active alert),
// and against the high / low of every freshly downloaded daily candle (so nothing is missed while the server was off).
import * as db from './db.js';
import { fetchInstrumentQuote } from './providers/index.js';
import { pushAlerts } from './push.js';
import { sendLevelAlert, smtpReady } from './mailer.js';
import { fmtPrice } from '../public/i18n.js';

export const MAX_ACTIVE_PER_USER = 30;
export const MAX_POLLED_PER_RUN = 30;
export const LEVEL_LABELS = ['custom', 'kijun', 'tenkan', 'cloudTop', 'cloudBottom', 'stop', 'close', 'chart'];

export const crossed = (way, level, price) => (way === 'above' ? price >= level : price <= level);

/** Reports one crossing: bell, push and e-mail – once. */
export function fire(a, price, { now = new Date() } = {}) {
  if (!db.triggerLevel(a.id, price, now.toISOString())) return false;
  const params = { id: a.instrument_id, way: a.way, level: fmtPrice(a.level), price: fmtPrice(price) };
  const alert = { type: 'LEVEL', severity: 'MED', user_id: a.user_id, instrument_id: a.instrument_id, code: 'alert.level', params };
  db.saveAlerts([{ ...alert, message: JSON.stringify({ code: alert.code, params }) }]);
  pushAlerts([alert]);
  db.addLog({ user_id: a.user_id, category: 'notify', code: 'notify.level', params: { id: a.instrument_id, level: a.level } });
  const settings = db.getSettings(), u = db.getUser(a.user_id);
  if (u?.email && smtpReady(settings) && settings.notify.mode !== 'off') {
    sendLevelAlert(settings, { to: u.email, lang: u.lang, id: a.instrument_id, way: a.way, level: a.level, price, note: a.note })
      .catch((e) => db.addLog({ user_id: a.user_id, category: 'notify', level: 'error', code: 'notify.mailError', params: { error: String(e.message).slice(0, 200) } }));
  }
  return true;
}

/** One pass over live prices. `quote` can be replaced in tests. */
export async function checkLevels({ now = new Date(), quote = fetchInstrumentQuote } = {}) {
  const active = db.activeLevels();
  if (!active.length) return { checked: 0, fired: 0 };
  const settings = db.getSettings();
  const byInstrument = new Map();
  for (const a of active) byInstrument.set(a.instrument_id, [...(byInstrument.get(a.instrument_id) || []), a]);
  let checked = 0, fired = 0;
  for (const [id, list] of byInstrument) {
    if (checked >= MAX_POLLED_PER_RUN) break;
    const inst = db.getInstrument(id);
    if (!inst) continue;
    checked++;
    let q;
    try { q = await quote(inst, settings); } catch { continue; } // no price right now – try again next time
    for (const a of list) if (crossed(a.way, a.level, q.price) && fire(a, q.price, { now })) fired++;
  }
  return { checked, fired };
}

/** After a daily download: did a candle after the alert was set reach the level? */
export function checkCandles(instrumentId, bars, { now = new Date() } = {}) {
  let fired = 0;
  for (const a of db.activeLevels().filter((x) => x.instrument_id === instrumentId)) {
    const since = a.created.slice(0, 10);
    for (const b of bars.slice(-8)) {
      if (b.date <= since) continue; // the day it was created is covered by live prices
      const hit = a.way === 'above' ? b.h >= a.level : b.l <= a.level;
      if (hit) { if (fire(a, a.way === 'above' ? Math.max(a.level, b.c) : Math.min(a.level, b.c), { now })) fired++; break; }
    }
  }
  return fired;
}
