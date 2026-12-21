// Current price of an instrument: live from the data source, otherwise the last close from the database (marked stale).
import * as db from './db.js';
import { fetchInstrumentQuote } from './providers/index.js';

/** The source of live prices; replaceable so that tests never touch the network. */
export const hooks = { fetchQuote: fetchInstrumentQuote };

export async function quoteFor(inst) {
  try {
    const q = await hooks.fetchQuote(inst, db.getSettings());
    return { price: q.price, time: q.time, source: q.provider, live: true };
  } catch (e) {
    const last = db.getCandles(inst.id).at(-1);
    if (!last) throw Object.assign(new Error('err.noQuote'), { status: 400 });
    return { price: last.c, time: last.date, source: 'candle', live: false, error: e.message };
  }
}
