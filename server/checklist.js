// Pre-trade checklist for one instrument: automatic checks drawn from the analysis and from the app's own signal history
// (the pitfalls of backtesting applied to a live decision), plus a few confirmations only the trader can give.
// Statuses: PASS, WARN, FAIL, INFO. Texts are translation keys with parameters; the page translates them.

const round = (x, d = 2) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
export const EVIDENCE_MIN = 30;       // fewer finished signals than this is not enough for a conclusion
export const EVIDENCE_MIN_INSTRUMENT = 8;

/** Hit rate and average result in R of finished signals. */
export function evidenceStats(list) {
  const n = list.length, wins = list.filter((s) => s.r > 0).length, sum = list.reduce((t, s) => t + s.r, 0);
  return { n, hit: n ? round((wins / n) * 100, 0) : null, avg: n ? round(sum / n, 2) : null };
}

/**
 * a – the instrument's analysis; regime – the market regime state; signals – finished signals of the last year
 * ({ instrument_id, grade, r }); classOf – instrument id → class; risk1R – the amount lost at the stop, when known.
 */
export function buildChecklist({ a, regime, signals = [], classOf = {}, risk1R = null, today = new Date().toISOString().slice(0, 10) }) {
  if (!a?.ok || a.dir === 'NEUTRAL') return null;
  const items = [];
  const add = (key, status, code, params = {}, manual = false) => items.push({ key, status, code, params, manual });

  // data
  const age = dayDiff(a.date, today);
  add('data', age <= 4 ? 'PASS' : 'WARN', age <= 4 ? 'chk.data.ok' : 'chk.data.stale', { date: a.date });
  add('closed', 'INFO', 'chk.closed', { date: a.date });

  // the plan: a stop on the right side of the price, neither glued to it nor far away
  const stop = a.plan?.params?.stop, atr = a.levels?.atr;
  if (stop == null || !atr || (a.dir === 'LONG' ? stop >= a.close : stop <= a.close)) add('plan', 'FAIL', 'chk.plan.none');
  else {
    const mult = Math.abs(a.close - stop) / atr, p = { stop, pct: round((Math.abs(a.close - stop) / a.close) * 100, 2), atr: round(mult, 1) };
    add('plan', mult > 3.5 ? 'WARN' : mult < 0.7 ? 'WARN' : 'PASS', mult > 3.5 ? 'chk.plan.wide' : mult < 0.7 ? 'chk.plan.tight' : 'chk.plan.ok', p);
  }

  // not stretched; portfolio limits straight from the funnel
  if (a.over === 'OK') add('over', 'PASS', 'chk.over.ok');
  else add('over', a.over === 'HOT' ? 'FAIL' : 'WARN', 'over.' + a.over, { ext: Math.abs(a.ext).toFixed(1) });
  const pf = (a.funnel || []).find((s) => s.key === 'portfolio');
  if (pf) add('limits', pf.status === 'FAIL' ? 'FAIL' : pf.status === 'WARN' ? 'WARN' : 'PASS', pf.code, pf.params);

  // the market the system works in
  if (regime) add('regime', regime === 'TREND' ? 'PASS' : regime === 'RANGE' ? 'WARN' : 'INFO', 'chk.regime.' + regime);

  // evidence: what this very algorithm did before, on this instrument and on its class (no costs in these figures)
  const grades = a.grade === 'A' || a.grade === 'B' ? [a.grade] : ['A', 'B'];
  const same = signals.filter((s) => grades.includes(s.grade));
  const mine = evidenceStats(same.filter((s) => s.instrument_id === a.id));
  const cls = a.class || classOf[a.id];
  const klass = evidenceStats(same.filter((s) => classOf[s.instrument_id] === cls));
  if (mine.n < EVIDENCE_MIN_INSTRUMENT) add('evidence', 'INFO', 'chk.evidence.few', { n: mine.n, grade: grades.join('/') });
  else add('evidence', mine.avg < 0 ? 'WARN' : 'INFO', 'chk.evidence.inst', { ...mine, grade: grades.join('/') });
  if (klass.n < EVIDENCE_MIN) add('evidenceClass', 'INFO', 'chk.evidenceClass.few', { n: klass.n, cls });
  else add('evidenceClass', klass.avg < 0 ? 'WARN' : klass.avg >= 0.1 ? 'PASS' : 'INFO', 'chk.evidenceClass', { ...klass, cls });

  // what only the trader can confirm
  add('costs', 'INFO', 'chk.manual.costs', {}, true);
  add('risk', 'INFO', risk1R ? 'chk.manual.risk' : 'chk.manual.riskPlain', risk1R ? { amount: risk1R } : {}, true);
  add('next', 'INFO', 'chk.manual.next', {}, true);
  add('kill', 'INFO', 'chk.manual.kill', {}, true);

  const auto = items.filter((i) => !i.manual);
  const counts = { PASS: 0, WARN: 0, FAIL: 0, INFO: 0 };
  for (const i of auto) counts[i.status]++;
  const verdict = counts.FAIL ? 'STOP' : a.action !== 'PLAY' ? 'NOTPLAY' : counts.WARN ? 'CAUTION' : 'READY';
  return { items, counts, verdict, grade: a.grade, action: a.action };
}
