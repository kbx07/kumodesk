// The pre-trade checklist for one user and one analysed instrument (used by the instrument page and by the AI agent).
import * as db from './db.js';
import { buildChecklist } from './checklist.js';

export function userChecklist(userId, analysis, market) {
  const sinceYear = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
  const cap = db.getSettings(userId).capital;
  return buildChecklist({ a: analysis, regime: market?.regime?.state, signals: db.listSignals(sinceYear).filter((x) => x.closed),
    classOf: Object.fromEntries(db.listInstruments().map((i) => [i.id, i.class])), risk1R: cap?.start > 0 ? `${Math.round(cap.start * (cap.defaultRisk || 1)) / 100} ${cap.currency}` : null });
}
