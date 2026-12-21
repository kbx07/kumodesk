// What the AI agent can do. Every tool works on the data of one user only (ctx.userId) and never on settings, accounts, keys or positions.
// Read tools look things up; write tools change the watch list and price alerts, and propose_trade records an idea for the user to decide on.
import * as db from '../db.js';
import { getMarket } from '../runner.js';
import { pushAlerts } from '../push.js';
import { fmtPrice } from '../../public/i18n.js';
import { classifyWatch, STAGES, MAX_ITEMS, watchView } from '../watchlist.js';
import { userChecklist } from '../checklist-user.js';
import { quoteFor } from '../quote.js';
import { MAX_ACTIVE_PER_USER } from '../levels.js';

/** Where market data comes from; replaceable in tests. */
export const hooks = { market: (userId) => getMarket(userId) };

export class ToolError extends Error {}
const bad = (msg) => new ToolError(msg);

const obj = (properties = {}, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const str = (description) => ({ type: 'string', description });
const num = (description) => ({ type: 'number', description });
const stageEnum = { type: 'string', enum: STAGES, description: 'promising (early), verifying (holding up, not tradable yet) or play (the decision is trade)' };

export const TOOLS = [
  { name: 'get_overview', write: false, description: 'Market overview for this user: mode, regime, climate, matrix score, grade counts, portfolio risk and the best current "trade" setups. Call this first.', schema: obj() },
  { name: 'search_instruments', write: false, description: "Find instruments in the user's set by id or name.", schema: obj({ query: str('Part of an id or name, e.g. "gold" or "EUR"') }, ['query']) },
  { name: 'get_instrument', write: false, description: 'Full analysis of one instrument: direction, grade, plan and stop, funnel stages, signal, active alerts, pre-trade checklist with the algorithm history on this instrument and its class.', schema: obj({ id: str('Instrument id, e.g. EURUSD') }, ['id']) },
  { name: 'list_watchlist', write: false, description: "The user's watch list (three columns).", schema: obj() },
  { name: 'list_positions', write: false, description: "The user's open positions with the latest H4 advice.", schema: obj() },
  { name: 'list_alerts', write: false, description: "The user's price-level alerts (active and recently triggered).", schema: obj() },
  { name: 'watch_add', write: true, description: 'Add an instrument to the watch list (or update its column).', schema: obj({ id: str('Instrument id'), stage: stageEnum, note: str('Short note, optional') }, ['id']) },
  { name: 'watch_move', write: true, description: 'Move a watch-list entry to another column.', schema: obj({ id: str('Instrument id'), stage: stageEnum }, ['id', 'stage']) },
  { name: 'watch_remove', write: true, description: 'Remove an instrument from the watch list.', schema: obj({ id: str('Instrument id') }, ['id']) },
  { name: 'alert_create', write: true, description: 'Create a price-level alert; it fires once when the price crosses the level. The direction follows from which side of the level the price is on now.', schema: obj({ id: str('Instrument id'), level: num('Price level'), note: str('Short note, optional') }, ['id', 'level']) },
  { name: 'alert_delete', write: true, description: 'Delete a price-level alert by its alert_id.', schema: obj({ alert_id: { type: 'integer' } }, ['alert_id']) },
  { name: 'propose_trade', write: true, description: 'Record a trade idea for the user to review. Nothing is executed; KumoDesk never places orders. Only for setups whose pre-trade checklist is clean.', schema: obj({ id: str('Instrument id'), direction: { type: 'string', enum: ['LONG', 'SHORT'] }, stop: num('Stop price from the plan'), risk_pct: num('Risk in percent of capital, e.g. 0.5'), rationale: str('Why, in two or three sentences') }, ['id', 'direction', 'stop', 'risk_pct', 'rationale']) },
];
export const WRITE_TOOLS = new Set(TOOLS.filter((t) => t.write).map((t) => t.name));
/** Changes that may be applied without asking when the control level is "auto" (they only touch lists and notifications). */
export const AUTO_OK = new Set(['watch_add', 'watch_move', 'watch_remove', 'alert_create', 'alert_delete']);
export const toolsFor = (control) => TOOLS.filter((t) => !t.write || control !== 'read');

const round = (x, d = 2) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
function instOf(ctx, id) {
  const want = text(id, 40).toLowerCase();
  const found = db.listInstruments(ctx.userId).find((i) => i.enabled && i.id.toLowerCase() === want); // what the user has switched off is out of reach
  if (!found) throw bad(`unknown instrument "${text(id, 40)}" – use search_instruments`);
  return found;
}
const brief = (a) => ({ id: a.id, name: a.name, dir: a.dir, grade: a.grade, action: a.action, op: a.op, close: a.close, stop: a.plan?.params?.stop != null ? round(a.plan.params.stop, 5) : null, d1: a.d1, w1: a.w1, held: a.held, over: a.over, date: a.date });

// ---------- reading ----------
function overview(ctx) {
  const m = hooks.market(ctx.userId);
  if (m.empty || !m.instruments) return { note: 'No market data yet: the user has to download data first.' };
  const by = Object.fromEntries(m.instruments.map((a) => [a.id, a]));
  return { asOf: m.generatedAt, mode: m.mode, exec: m.exec, regime: m.regime?.state, climate: m.climate?.mood, matrixScore: m.matrix?.score, grades: m.counts,
    portfolio: { state: m.portfolio?.state, riskUsedPct: m.portfolio?.total, limits: m.portfolio?.limits },
    trade: m.ranking.map((id) => by[id]).filter((a) => a?.action === 'PLAY').slice(0, 10).map(brief), primary: m.primary || null };
}
function instrument(ctx, id) {
  const inst = instOf(ctx, id), m = hooks.market(ctx.userId), a = m.instruments?.find((x) => x.id === inst.id);
  if (!a?.ok) return { id: inst.id, note: 'No analysis: the instrument is switched off or has too little data.' };
  const w = db.getWatch(ctx.userId, inst.id), ck = userChecklist(ctx.userId, a, m);
  return { ...brief(a), class: a.class, align: a.align, symmetry: a.sym, risk: a.risk, extAtr: a.ext, levels: a.levels, planCode: a.plan?.code, failedAt: a.failedAt || null,
    funnel: (a.funnel || []).map((s) => `${s.key}:${s.status}`), lastTradeSignal: a.signal ? { date: a.signal.date, dir: a.signal.dir, resultR: a.signal.r } : null,
    watch: w && !w.hidden ? { stage: w.stage, source: w.source } : null, alerts: db.listLevels(ctx.userId, inst.id, 3).map((x) => ({ id: x.id, level: x.level, way: x.way, triggered: x.triggered })),
    checklist: ck ? { verdict: ck.verdict, auto: ck.items.filter((i) => !i.manual).map((i) => ({ key: i.key, status: i.status, params: i.params })) } : null };
}
const readers = {
  get_overview: (ctx) => overview(ctx),
  search_instruments: (ctx, { query }) => {
    const q = text(query, 40).toLowerCase();
    if (!q) throw bad('query is empty');
    return db.listInstruments(ctx.userId).filter((i) => i.enabled && (i.id.toLowerCase().includes(q) || String(i.name).toLowerCase().includes(q))).slice(0, 15).map((i) => ({ id: i.id, name: i.name, class: i.class, category: i.category }));
  },
  get_instrument: (ctx, { id }) => instrument(ctx, id),
  list_watchlist: (ctx) => watchView(ctx.userId, hooks.market(ctx.userId)).items.map((i) => ({ id: i.instrument_id, stage: i.stage, dir: i.dir, source: i.source, since: i.since, note: i.note, grade: i.analysis?.grade, action: i.analysis?.action })),
  list_positions: (ctx) => db.listPositions(ctx.userId).map((p) => ({ id: p.id, instrument: p.instrument_id, direction: p.direction, riskPct: p.risk_pct, entry: p.entry, stop: p.stop, opened: p.opened, advice: p.advice?.action ?? null })),
  list_alerts: (ctx) => db.listLevels(ctx.userId).map((x) => ({ id: x.id, instrument: x.instrument_id, level: x.level, way: x.way, note: x.note, created: x.created, triggered: x.triggered, triggerPrice: x.trigger_price })),
};

// ---------- writing: validation first (so bad calls never reach the approval queue), then application ----------
export async function validateWrite(name, input, ctx) {
  const i = input || {};
  switch (name) {
    case 'watch_add': { const inst = instOf(ctx, i.id); if (i.stage != null && !STAGES.includes(i.stage)) throw bad('stage must be promising, verifying or play'); return { id: inst.id, ...(i.stage ? { stage: i.stage } : {}), ...(i.note ? { note: text(i.note, 200) } : {}) }; }
    case 'watch_move': { const inst = instOf(ctx, i.id); if (!STAGES.includes(i.stage)) throw bad('stage must be promising, verifying or play'); const w = db.getWatch(ctx.userId, inst.id); if (!w || w.hidden) throw bad(`${inst.id} is not on the watch list`); return { id: inst.id, stage: i.stage }; }
    case 'watch_remove': { const inst = instOf(ctx, i.id); const w = db.getWatch(ctx.userId, inst.id); if (!w || w.hidden) throw bad(`${inst.id} is not on the watch list`); return { id: inst.id }; }
    case 'alert_create': {
      const inst = instOf(ctx, i.id), level = Number(i.level);
      if (!Number.isFinite(level) || level <= 0) throw bad('level must be a positive number');
      if (db.countActiveLevels(ctx.userId) >= MAX_ACTIVE_PER_USER) throw bad('the user has reached the limit of active alerts');
      return { id: inst.id, level, ...(i.note ? { note: text(i.note, 120) } : {}) };
    }
    case 'alert_delete': { const id = Number(i.alert_id); if (!Number.isInteger(id) || !db.listLevels(ctx.userId).some((x) => x.id === id)) throw bad('no such alert'); return { alert_id: id }; }
    case 'propose_trade': {
      const inst = instOf(ctx, i.id), stop = Number(i.stop), risk = Number(i.risk_pct);
      if (!['LONG', 'SHORT'].includes(i.direction)) throw bad('direction must be LONG or SHORT');
      if (!Number.isFinite(stop) || stop <= 0) throw bad('stop must be a positive price');
      const cap = db.getSettings(ctx.userId).risk?.maxPosition ?? 1.5;
      if (!Number.isFinite(risk) || risk <= 0 || risk > cap) throw bad(`risk_pct must be above 0 and at most ${cap} (the user's per-position limit)`);
      const price = (await quoteFor(inst)).price;
      if (i.direction === 'LONG' ? stop >= price : stop <= price) throw bad('the stop is on the wrong side of the current price');
      const a = hooks.market(ctx.userId).instruments?.find((x) => x.id === inst.id);
      return { id: inst.id, direction: i.direction, stop, risk_pct: risk, price, rationale: text(i.rationale, 400), grade: a?.grade ?? null, action: a?.action ?? null };
    }
    default: throw bad(`unknown tool ${name}`);
  }
}

export async function applyWrite(name, args, ctx) {
  const uid = ctx.userId, ts = new Date().toISOString();
  switch (name) {
    case 'watch_add': {
      const inst = instOf(ctx, args.id), cur = db.getWatch(uid, inst.id), live = cur && !cur.hidden ? cur : null;
      if (!live && db.countWatch(uid) >= MAX_ITEMS) throw bad('the watch list is full');
      const a = hooks.market(uid).instruments?.find((x) => x.id === inst.id);
      const stage = args.stage || live?.stage || classifyWatch(a) || 'promising';
      db.putWatch(uid, { instrument_id: inst.id, stage, dir: a?.ok && a.dir !== 'NEUTRAL' ? a.dir : live?.dir ?? null, source: 'ai', hidden: false, added: live?.added || ts, since: live && live.stage === stage ? live.since : ts,
        seen_date: a?.date ?? null, misses: 0, note: args.note ?? live?.note ?? null, trail: [...(live?.trail || []), ...(live && live.stage === stage ? [] : [{ stage, ts, why: 'ai' }])] });
      return { ok: true, id: inst.id, stage };
    }
    case 'watch_move': {
      const w = db.getWatch(uid, args.id);
      if (!w || w.hidden) throw bad(`${args.id} is not on the watch list`);
      if (w.stage !== args.stage) db.putWatch(uid, { ...w, source: 'ai', stage: args.stage, since: ts, trail: [...w.trail, { stage: args.stage, ts, why: 'ai' }] });
      return { ok: true, id: args.id, stage: args.stage };
    }
    case 'watch_remove': {
      const w = db.getWatch(uid, args.id);
      if (!w || w.hidden) throw bad(`${args.id} is not on the watch list`);
      if (w.source === 'auto') db.putWatch(uid, { ...w, hidden: true }); else db.deleteWatch(uid, w.instrument_id);
      return { ok: true, id: args.id };
    }
    case 'alert_create': {
      const inst = instOf(ctx, args.id);
      if (db.countActiveLevels(uid) >= MAX_ACTIVE_PER_USER) throw bad('the user has reached the limit of active alerts');
      const q = await quoteFor(inst);
      if (Math.abs(args.level - q.price) / q.price < 0.00005) throw bad('the level is practically equal to the current price');
      const way = args.level > q.price ? 'above' : 'below';
      const alertId = db.addLevel(uid, { instrument_id: inst.id, level: args.level, way, label: 'custom', note: args.note || null, ref_price: q.price });
      return { ok: true, alert_id: alertId, id: inst.id, level: args.level, way };
    }
    case 'alert_delete': {
      if (!db.deleteLevel(uid, args.alert_id)) throw bad('no such alert');
      return { ok: true };
    }
    default: throw bad(`unknown tool ${name}`);
  }
}

/** Runs a read tool, returns its result as data. */
export async function runRead(name, input, ctx) {
  const fn = readers[name];
  if (!fn) throw bad(`unknown tool ${name}`);
  return fn(ctx, input || {});
}

// ---------- the "autonomous" level: ideas that meet every rule are accepted without asking ----------
export const MAX_AUTO_TRADES_DEFAULT = 3;
const today = () => new Date().toISOString().slice(0, 10);
/**
 * Whether a trade idea may be accepted automatically. All of these must hold:
 *  - the pre-trade checklist is clean (no warning, no blocker) and the decision is "trade",
 *  - no open position and no accepted idea in the same instrument,
 *  - fewer than the daily cap of automatic acceptances,
 *  - the risk already open plus the risk accepted today plus this idea stays within the user's total limit.
 */
export function autonomyCheck(args, ctx) {
  const ai = db.getSettings().ai || {}, cap = Number.isFinite(Number(ai.maxAutoTrades)) ? Number(ai.maxAutoTrades) : MAX_AUTO_TRADES_DEFAULT;
  if (cap <= 0) return { ok: false, reason: 'automatic acceptance is switched off (daily cap 0)' };
  const m = hooks.market(ctx.userId), a = m.instruments?.find((x) => x.id === args.id);
  const ck = a?.ok ? userChecklist(ctx.userId, a, m) : null;
  if (!ck) return { ok: false, reason: 'no clean analysis for this instrument' };
  if (ck.verdict !== 'READY') return { ok: false, reason: `the pre-trade checklist is not clean (${ck.verdict})` };
  if (a.dir !== args.direction) return { ok: false, reason: 'the idea goes against the current analysis direction' };
  if (db.listPositions(ctx.userId).some((p) => p.instrument_id === args.id)) return { ok: false, reason: 'the user already holds a position in this instrument' };
  const accepted = db.listAiActions(ctx.userId, { statuses: ['accepted'], limit: 200 });
  if (accepted.some((x) => x.args.id === args.id && x.result?.auto && x.ts.slice(0, 10) === today())) return { ok: false, reason: 'already accepted today' };
  const todays = accepted.filter((x) => x.result?.auto && x.ts.slice(0, 10) === today());
  if (todays.length >= cap) return { ok: false, reason: `the daily cap of ${cap} automatic acceptances is used up` };
  const limit = db.getSettings(ctx.userId).risk?.maxTotal ?? 5;
  const used = (m.portfolio?.total ?? 0) + todays.reduce((t, x) => t + (x.args.risk_pct || 0), 0);
  if (used + args.risk_pct > limit) return { ok: false, reason: `it would take the total risk above the ${limit}% limit` };
  return { ok: true };
}
/** Tells the user, by bell and push, that the agent decided something. */
export function announceDecision(userId, args) {
  const params = { id: args.id, direction: args.direction, stop: fmtPrice(args.stop), risk: args.risk_pct };
  const alert = { type: 'AI', severity: 'MED', user_id: userId, instrument_id: args.id, code: 'alert.aiDecision', params };
  db.saveAlerts([{ ...alert, message: JSON.stringify({ code: alert.code, params }) }]);
  pushAlerts([alert]);
}
