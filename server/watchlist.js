// Watch list: three columns an instrument moves through – promising → verifying → play.
//   promising – a direction with some backing (top of grade C),
//   verifying – a setup that is holding up but is not a "trade" yet (grade A/B blocked by climate or portfolio,
//               or a C that has kept its direction for several candles),
//   play      – the decision is "trade".
// The list fills and moves itself after every analysis (unless the user switched that off); the user can also add,
// move and remove entries by hand. A hand-made entry is never moved back or removed by the automation.
import * as db from './db.js';
import { pushAlerts } from './push.js';

export const STAGES = ['promising', 'verifying', 'play'];
const RANK = { promising: 0, verifying: 1, play: 2 };
/** How many entries the automation may add per column (so the list stays a list of the best). */
export const AUTO_CAP = { promising: 10, verifying: 10, play: 12 };
/** An automatic entry that stopped qualifying is dropped after this many analysed candles. */
export const MAX_MISSES = 3;
export const MAX_ITEMS = 120;
const HELD_FOR_VERIFYING = 3;

/** The column an analysed instrument belongs in, or null when it does not qualify. */
export function classifyWatch(a) {
  if (!a || !a.ok || a.dir === 'NEUTRAL') return null;
  if (a.action === 'PLAY') return 'play';
  if (a.align === 'CONFLICT') return null;
  if (a.grade === 'A' || a.grade === 'B') return 'verifying';
  if (a.grade === 'C' && a.op >= 5.5) return a.held >= HELD_FOR_VERIFYING ? 'verifying' : 'promising';
  return null;
}

const note = (row, stage, ts, why) => { row.trail = [...(row.trail || []), { stage, ts, why }].slice(-12); row.stage = stage; row.since = ts; };

/**
 * Brings a user's list in line with the current analysis. Returns { events } – what moved and why.
 * `notify`: bell and push for entries that newly reached "play" automatically.
 */
export function syncWatchlist(userId, market, { now = new Date(), notify = true } = {}) {
  const ts = now.toISOString();
  const auto = db.getSettings(userId).watch?.auto !== false;
  const byId = Object.fromEntries((market?.instruments || []).map((a) => [a.id, a]));
  const rows = new Map(db.listWatch(userId).map((r) => [r.instrument_id, r]));
  const first = rows.size === 0; // the very first fill: no alerts for what is simply already there
  const events = [];
  const save = (row) => db.putWatch(userId, row);

  for (const row of rows.values()) {
    const a = byId[row.instrument_id];
    if (!a || !a.ok) continue;
    const want = classifyWatch(a);
    const newCandle = row.seen_date !== a.date;
    if (row.hidden) { // the user removed an automatic entry: it comes back only as a different setup (other direction)
      if (want && a.dir !== row.dir) { Object.assign(row, { hidden: false, dir: a.dir, source: 'auto', added: ts, misses: 0, trail: [] }); note(row, want, ts, 'new'); events.push({ id: row.instrument_id, kind: 'added', stage: want, dir: a.dir }); }
      row.seen_date = a.date; save(row); continue;
    }
    if (row.source === 'auto') {
      if (a.dir !== 'NEUTRAL' && row.dir && a.dir !== row.dir) { // the direction turned over: a different setup
        if (want) { row.dir = a.dir; row.misses = 0; row.trail = []; note(row, want, ts, 'flip'); events.push({ id: row.instrument_id, kind: 'moved', stage: want, dir: a.dir }); }
      } else if (want) {
        row.misses = 0; row.dir = a.dir;
        if (want !== row.stage) { note(row, want, ts, RANK[want] > RANK[row.stage] ? 'up' : 'down'); events.push({ id: row.instrument_id, kind: 'moved', stage: want, dir: a.dir }); }
      } else if (newCandle) {
        row.misses += 1;
        if (row.misses >= MAX_MISSES) { db.deleteWatch(userId, row.instrument_id); events.push({ id: row.instrument_id, kind: 'dropped' }); rows.delete(row.instrument_id); continue; }
      }
    } else { // by hand: only ever moved forward
      if (a.dir !== 'NEUTRAL') row.dir = a.dir;
      if (want && RANK[want] > RANK[row.stage]) { note(row, want, ts, 'up'); events.push({ id: row.instrument_id, kind: 'moved', stage: want, dir: a.dir }); }
    }
    row.seen_date = a.date; save(row);
  }

  if (auto) {
    const count = { promising: 0, verifying: 0, play: 0 };
    for (const r of rows.values()) if (r.source === 'auto' && !r.hidden) count[r.stage]++;
    const cands = (market?.instruments || []).filter((a) => !rows.has(a.id)).map((a) => ({ a, stage: classifyWatch(a) })).filter((x) => x.stage)
      .sort((x, y) => RANK[y.stage] - RANK[x.stage] || (y.a.op - x.a.op));
    for (const { a, stage } of cands) {
      if (count[stage] >= AUTO_CAP[stage] || db.countWatch(userId) >= MAX_ITEMS) continue;
      const row = { instrument_id: a.id, stage, dir: a.dir, source: 'auto', hidden: false, added: ts, since: ts, seen_date: a.date, misses: 0, note: null, trail: [{ stage, ts, why: 'new' }] };
      save(row); count[stage]++; events.push({ id: a.id, kind: 'added', stage, dir: a.dir });
    }
  }

  if (notify && !first) {
    const alerts = events.filter((e) => e.stage === 'play').map((e) => ({ type: 'WATCH', severity: 'MED', user_id: userId, instrument_id: e.id, code: 'alert.watchPlay', params: { id: e.id, dir: e.dir } }));
    if (alerts.length) {
      db.saveAlerts(alerts.map((x) => ({ ...x, message: JSON.stringify({ code: x.code, params: x.params }) })));
      pushAlerts(alerts);
    }
  }
  return { events };
}

/** The list as the page needs it: every entry with a snapshot of its current analysis. */
export function watchView(userId, market) {
  const byId = Object.fromEntries((market?.instruments || []).map((a) => [a.id, a]));
  const items = db.listWatch(userId).filter((r) => !r.hidden).map((r) => {
    const a = byId[r.instrument_id];
    return { instrument_id: r.instrument_id, stage: r.stage, dir: r.dir, source: r.source, added: r.added, since: r.since, note: r.note, trail: r.trail,
      analysis: a?.ok ? { grade: a.grade, action: a.action, op: a.op, dir: a.dir, close: a.close, changePct: a.changePct, d1: a.d1, w1: a.w1, held: a.held, date: a.date, class: a.class, name: a.name, category: a.category, signalDate: a.signal?.date ?? null } : null,
      name: a?.name ?? db.getInstrument(r.instrument_id)?.name ?? r.instrument_id };
  });
  return { items, auto: db.getSettings(userId).watch?.auto !== false, caps: AUTO_CAP };
}
