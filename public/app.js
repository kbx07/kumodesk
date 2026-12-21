// KumoDesk – user interface (no build step; plain ES modules).
import { t, has, fmtPrice, detectLang, resolveLang } from './i18n.js';
import { drawIchimoku } from './chart.js';
import { HELP } from './help.js';
import { LEARN } from './learn.js';

// ---------- language ----------
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* unavailable */ } } };
let langPref = store.get('kd.lang') || 'auto';
let lang = langPref === 'auto' ? detectLang(navigator.languages || [navigator.language]) : resolveLang(langPref);
const T = (k, p) => t(lang, k, p);
// ---------- light / dark ----------
let scheme = ['light', 'dark'].includes(store.get('kd.scheme')) ? store.get('kd.scheme') : 'auto';
function setScheme(v) {
  scheme = v; store.set('kd.scheme', v);
  if (v === 'auto') delete document.documentElement.dataset.scheme; else document.documentElement.dataset.scheme = v;
  renderUserMenu();
  render(); // the chart reads its colours from CSS
}
const schemeSwitch = () => h('div', { class: 'seg', role: 'group', 'aria-label': T('set.scheme') },
  ['auto', 'light', 'dark'].map((v) => h('button', { type: 'button', class: v === scheme ? 'on' : '', onclick: (e) => { e.stopPropagation(); setScheme(v); } }, T('scheme.' + v))));
const TE = (msg) => (has(msg) ? T(msg) : msg); // translates error codes from the server

// ---------- view mode: pro (full, default) or basic (simplified) ----------
let uiMode = store.get('kd.mode') === 'basic' ? 'basic' : 'pro';

// ---------- helpers ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'hidden') el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/auth/') && me) { me = null; showAuth(); }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
let me = null;            // signed-in user
let lookCfg = { theme: 'normal', accent: '', appBg: 'default', custom: {} }; // the signed-in user's own look
let aiOn = false;                                                           // the AI agent is configured and this user may use it
let aiUse = false;                                                          // ...and this user has switched it on (the big dashboard button)
let brokerWin = null;                                                       // the broker window opened beside KumoDesk, if any
let liveCfg = { enabled: false, brokerName: '', brokerUrl: '', ack: '' };   // the user's "Live trading" link
let loginBg = 'aurora';                                                     // sign-in screen background (server setting)
// Theme side figures: simple paper-cut style silhouettes (clothed, no detail).
const FIG = {
  anime: '<svg viewBox="0 0 200 420" xmlns="http://www.w3.org/2000/svg"><g fill="currentColor"><path d="M62 70c-16 30-22 78-10 120l14-4c-6-34-4-70 6-98zM138 70c16 30 22 78 10 120l-14-4c6-34 4-70-6-98z" opacity=".75"/><circle cx="100" cy="62" r="34"/><path d="M66 58c2-30 22-44 36-44s34 12 34 44c-10-16-22-22-36-22s-26 8-34 22z" opacity=".55"/><path d="M78 100h44l14 96H64z"/><path d="M58 196h84l22 84H36z" opacity=".85"/><path d="M74 280h20l-4 118H78zM106 280h20l-4 118h-12z"/><path d="M70 398h26v12H66zM104 398h26l4 12h-30z"/><path d="M124 112l34 46-10 8-30-36zM76 112l-30 52 10 6 26-40z" opacity=".9"/></g><path d="M150 150l22-30 6 4-20 32z" fill="currentColor" opacity=".6"/></svg>',
  cosplay: '<svg viewBox="0 0 200 420" xmlns="http://www.w3.org/2000/svg"><g fill="currentColor"><path d="M70 36l-6-30 28 18zM130 36l6-30-28 18z"/><circle cx="100" cy="62" r="32"/><path d="M68 64c0-22 14-40 32-40s32 18 32 40c-8-10-20-16-32-16s-24 6-32 16z" opacity=".55"/><path d="M60 100h80l40 190c-26 10-54-6-80-6s-54 16-80 6z" opacity=".45"/><path d="M78 100h44l10 100H68z"/><path d="M68 200h64l10 70H58z" opacity=".9"/><path d="M76 270h18l-2 126H80zM106 270h18l-4 126h-12z"/><path d="M68 396h28v14H64zM104 396h28l4 14h-32z"/><path d="M124 112l40-34 6 8-34 44z" opacity=".9"/></g><path d="M166 30l6 190h-6z" fill="currentColor"/><path d="M169 6l12 20-12 14-12-14z" fill="currentColor" opacity=".8"/></svg>',
};
/**
 * Pictures "with a transparent background" often carry the checkerboard (or a plain backdrop) painted into the
 * pixels – JPEG cannot be transparent at all. This removes such a backdrop: when the picture has no real
 * transparency and its border consists of one or two neutral colours, everything of those colours that is
 * connected to the border becomes transparent. Returns a PNG blob, or the file untouched when nothing applies.
 */
async function cutBackdrop(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return file; }
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale)), hh = Math.max(1, Math.round(bmp.height * scale));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, hh);
  const im = ctx.getImageData(0, 0, w, hh), px = im.data;
  for (let i = 3; i < px.length; i += 4) if (px[i] < 250) return file; // already transparent – leave it alone
  // the one or two colours that make up the border
  const buckets = new Map(); let total = 0;
  const sample = (x, y) => { const i = (y * w + x) * 4, k = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | (px[i + 2] >> 4); const b = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += px[i]; b.g += px[i + 1]; b.b += px[i + 2]; buckets.set(k, b); total++; };
  for (let x = 0; x < w; x++) { sample(x, 0); sample(x, hh - 1); }
  for (let y = 1; y < hh - 1; y++) { sample(0, y); sample(w - 1, y); }
  const top = [...buckets.values()].sort((a, b) => b.n - a.n).slice(0, 2).map((b) => ({ n: b.n, r: b.r / b.n, g: b.g / b.n, b: b.b / b.n }));
  const neutral = (c) => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) <= 26;
  const cols = top.filter(neutral);
  // count border pixels close to those colours (JPEG noise spreads them over neighbouring buckets)
  const near = (i, tol) => cols.some((c) => Math.abs(px[i] - c.r) <= tol && Math.abs(px[i + 1] - c.g) <= tol && Math.abs(px[i + 2] - c.b) <= tol);
  if (!cols.length) return file;
  let hit = 0;
  for (let x = 0; x < w; x++) { if (near(x * 4, 30)) hit++; if (near(((hh - 1) * w + x) * 4, 30)) hit++; }
  for (let y = 1; y < hh - 1; y++) { if (near(y * w * 4, 30)) hit++; if (near((y * w + w - 1) * 4, 30)) hit++; }
  if (hit / total < 0.8) return file; // the border is part of the picture, not a backdrop
  // flood fill from the border
  const stack = [];
  const push = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= hh) return; const i = (y * w + x) * 4; if (px[i + 3] === 0 || !near(i, 30)) return; px[i + 3] = 0; stack.push(x, y); };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, hh - 1); }
  for (let y = 0; y < hh; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) { const y = stack.pop(), x = stack.pop(); push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
  // soften the rim: backdrop-coloured pixels right next to the cut-out fade away
  const rim = [];
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (px[i + 3] === 0 || !near(i, 60)) continue;
    if ((x > 0 && px[i - 1] === 0) || (x < w - 1 && px[i + 7] === 0) || (y > 0 && px[i - w * 4 + 3] === 0) || (y < hh - 1 && px[i + w * 4 + 3] === 0)) rim.push(i);
  }
  for (const i of rim) px[i + 3] = 90;
  ctx.putImageData(im, 0, 0);
  return new Promise((resolve) => cv.toBlob((b) => resolve(b || file), 'image/png'));
}
// Things that drift down in the anime look: petals, sparks, flowers, hearts and short Japanese / Korean words.
const BITS = ['petal', 'spark', 'petal', 'word:ドキドキ', 'star', 'flower', 'petal', 'word:반짝', 'heart', 'spark', 'word:キラキラ', 'petal', 'glyph:桜', 'star', 'word:두근두근',
  'flower', 'petal', 'glyph:夢', 'spark', 'word:ふわふわ', 'heart', 'glyph:별', 'petal', 'star', 'glyph:星', 'flower', 'word:사랑', 'petal'];
/**
 * Applies the look: theme, accent colour, background and decorations.
 * `neutral` is for the sign-in screens, which always stay plain whatever the user chose.
 * The "custom" theme is the anime look with the user's own pictures in place of the two side figures.
 */
function applyLook(neutral = false) {
  const cfg = neutral ? { theme: 'normal', accent: '', appBg: 'default', custom: {} } : lookCfg;
  const th = cfg.theme || 'normal', anime = th === 'anime' || th === 'custom';
  document.body.dataset.theme = anime ? 'anime' : 'normal'; document.body.dataset.bg = anime ? 'theme' : cfg.appBg;
  const d = $('#decor'); d.replaceChildren();
  const accent = cfg.accent || (anime ? '#c94fd0' : ''); // anime default: between pink and violet
  if (accent) { document.body.dataset.accent = '1'; document.body.style.setProperty('--acc', accent); }
  else { delete document.body.dataset.accent; document.body.style.removeProperty('--acc'); }
  if (!anime) return;
  const own = (slot) => (th === 'custom' && cfg.custom?.[slot] ? `/api/look/${slot}?v=${cfg.custom[slot].v}` : null);
  const fig = (slot, svg) => (own(slot) ? h('img', { class: `fig ${slot}`, src: own(slot), alt: '' }) : h('div', { class: `fig ${slot}`, html: svg }));
  d.append(fig('left', FIG.anime), fig('right', FIG.cosplay));
  BITS.forEach((b, i) => { const [kind, text] = b.split(':'); d.append(h('i', { class: `bit ${kind}`, style: `left:${(i * 61 + 5) % 100}%;animation-delay:-${(i * 2.7) % 23}s;animation-duration:${15 + (i * 5) % 14}s` }, text || '')); });
}
const isAdmin = () => me?.role === 'admin';
const isSuper = () => !!me?.super; // the first account: updates, market data, notifications, logs
let toastTimer;
function toast(msg, badTone = false) {
  const el = $('#toast');
  el.textContent = msg; el.className = 'toast' + (badTone ? ' bad' : ''); el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, badTone ? 7000 : 3500);
}
const fmtTs = (iso) => (iso ? new Date(iso).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' }) : '–');
const signed = (v, d = 1) => (v == null ? '–' : (v > 0 ? '+' : '') + Number(v).toFixed(d));
const instName = (a) => (has(`inst.${a.id}`) ? T(`inst.${a.id}`) : a.name);
const planText = (a) => {
  const p = {};
  for (const [k, v] of Object.entries(a.plan.params)) p[k] = k === 'ext' ? v.toFixed(1) : fmtPrice(v);
  return T(a.plan.code, p);
};

const catName = (c) => (has(`cat.${c}`) ? T(`cat.${c}`) : c);
const ADVICE_TONE = { HOLD: 'good', TRAIL: 'info', PARTIAL: 'info', TIGHTEN: 'warn', REDUCE: 'crit', EXIT: 'crit', NO_DATA: 'none' };
const adviceBadge = (a) => h('span', { class: `advice tone-${ADVICE_TONE[a?.action] || 'none'}` }, h('span', { class: 'dot' }), a ? T('advice.' + a.action) : T('advice.PENDING'));
function adviceText(a) {
  if (!a) return T('advice.pending.text');
  if (a.action === 'NO_DATA') return T('advice.reason.noH4');
  return T('advice.reason.' + a.reason, { kijun: fmtPrice(a.levels?.kijun), ext: a.ext != null ? Math.abs(a.ext).toFixed(1) : '–' })
    + (a.suggestedStop != null ? ' ' + T('advice.newStop', { stop: fmtPrice(a.suggestedStop) }) : '');
}
const adviceResult = (a) => (a?.r != null ? `${signed(a.r, 2)} R` : a?.pnlPct != null ? `${signed(a.pnlPct, 2)}%` : '–');
/** Where a position came from: a hand for "by hand", a robot for "from an idea of the AI agent". */
const originBadge = (o) => h('span', { class: `origin ${o === 'ai' ? 'ai' : 'manual'}`, title: T(o === 'ai' ? 'origin.ai' : 'origin.manual'), 'aria-label': T(o === 'ai' ? 'origin.ai' : 'origin.manual') }, o === 'ai' ? '🤖 AI' : '✋');
function positionsCard(positions, compact) {
  const card = h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h3', null, T('panel.positions'),
    h('span', { class: 'muted small' }, status?.h4?.next ? T('h4.next', { ts: fmtTs(status.h4.next) }) : '')));
  card.append(h('div', { class: 'poslist' }, positions.map((p) => h('a', { class: 'pos', href: `#/i/${p.instrument_id}?tf=h4` },
    h('div', { class: 'pos-head' }, h('b', null, p.instrument_id), originBadge(p.origin), dirBadge(p.direction), adviceBadge(p.advice),
      h('span', { class: 'live num', 'data-live': p.instrument_id, 'data-dir': p.direction, 'data-entry': p.entry ?? '', 'data-stop': p.stop_initial ?? p.stop ?? '' }, h('span', { class: 'muted small' }, adviceResult(p.advice))), p.advice?.h4Score != null ? h('span', { class: 'muted small' }, 'H4 ', miniBar(p.advice.h4Score)) : null),
    h('div', { class: 'pos-text' }, adviceText(p.advice))))));
  if (!compact) card.append(h('p', { class: 'hint' }, T('h4.hint')));
  return card;
}

const F_ICON = { PASS: '✓', WARN: '!', FAIL: '✕', NA: '–' };
const stageNo = (i) => String(i + 1).padStart(2, '0');
function funnelCard(m) {
  const total = m.funnel[0]?.in || 1;
  const card = h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h3', null, T('funnel.title'), h('span', { class: 'muted small' }, T('funnel.hint'))));
  card.append(h('div', { class: 'funnel' }, m.funnel.map((st, i) => h('button', {
    class: 'fstep' + (funnelFilter === st.key ? ' on' : ''), title: T('funnel.step.tip', { dropped: st.dropped, warned: st.warned }),
    onclick: () => { funnelFilter = funnelFilter === st.key ? null : st.key; render(); },
  },
    h('div', { class: 'fno' }, stageNo(i), ' ', h('b', null, T('funnel.stage.' + st.key))),
    h('div', { class: 'fcount num' }, st.out, h('span', { class: 'muted small' }, st.dropped ? ` −${st.dropped}` : '')),
    h('div', { class: 'meter' }, h('i', { style: `width:${Math.max(2, st.out / total * 100)}%` }))))));
  if (funnelFilter) card.append(h('p', { class: 'hint' }, T('funnel.filtered', { stage: T('funnel.stage.' + funnelFilter) }), ' ', h('button', { class: 'chip', onclick: () => { funnelFilter = null; render(); } }, T('funnel.clear'))));
  return card;
}
/** The instrument name on its page: a list of the user's instruments to jump straight to another one. */
function instPicker(inst, d) {
  const list = (market?.instruments || []).slice().sort((x, y) => x.id.localeCompare(y.id));
  if (!list.some((x) => x.id === inst.id)) list.unshift({ id: inst.id, name: inst.name, category: inst.category });
  const cats = [...new Set(list.map((x) => x.category))];
  return h('select', { class: 'instpick', 'aria-label': T('col.instrument'), onchange: (e) => { location.hash = `#/i/${encodeURIComponent(e.target.value)}?tf=${d.tf}&view=${d.view}`; } },
    cats.map((c) => h('optgroup', { label: catName(c) }, list.filter((x) => x.category === c).map((x) => h('option', { value: x.id, selected: x.id === inst.id }, x.id === inst.id ? x.id : `${x.id} – ${instName(x)}`)))));
}
function funnelList(a) {
  const rs = a.resultSince; // only on the instrument page
  const when = !rs ? null : rs.candle ? T('funnel.sinceCandle', { date: rs.candle }) : T(rs.initial ? 'funnel.sinceInitial' : 'funnel.since', { ts: fmtTs(rs.ts) });
  const card = h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h3', null, T('funnel.path'), h('span', { class: 'muted small', style: 'text-align:right' }, a.failedAt ? T('funnel.stoppedAt', { stage: T('funnel.stage.' + a.failedAt) }) : T('funnel.reached'),
    when ? h('div', { class: 'fwhen' }, when) : null)));
  card.append(h('div', { class: 'fpath' }, a.funnel.map((st, i) => h('div', { class: `frow f-${st.status}` },
    h('span', { class: 'ficon', title: T('fstatus.' + st.status) }, F_ICON[st.status]),
    h('span', { class: 'fname' }, stageNo(i), ' ', T('funnel.stage.' + st.key)),
    h('span', { class: 'ftext' }, T(st.code, { ...st.params, ext: st.params?.ext != null ? Number(st.params.ext).toFixed(1) : undefined })),
    h('span', { class: 'fsince muted small nowrap', title: T('funnel.since.tip') }, st.status === 'NA' ? '' : st.since ? T(st.sinceInitial ? 'funnel.sinceInitial' : 'funnel.since', { ts: fmtTs(st.since) }) : st.sinceCandle ? T('funnel.sinceCandle', { date: st.sinceCandle }) : '')))));
  return card;
}
function sessionsCard(m) {
  const card = h('div', { class: 'card' }, h('h3', null, T('panel.sessions'), h('span', { class: 'muted small' }, m.sessions?.summary ? T('smood.' + m.sessions.summary.mood) : '')));
  const list = m.sessions?.sessions.filter((s) => s.ok) || [];
  if (!list.length) { card.append(h('p', { class: 'muted' }, T('sessions.none'))); return card; }
  const hm = (iso) => new Date(iso).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  card.append(h('div', { class: 'sess' }, m.sessions.sessions.map((s) => (s.ok
    ? h('div', { class: 'srow', title: s.strength.map((x) => `${x.currency} ${signed(x.value, 2)}%`).join('  ') },
      h('div', null, h('b', null, T('session.' + s.key)), h('div', { class: 'muted small' }, `${s.date.slice(5)} · ${hm(s.start)}–${hm(s.end)}`)),
      h('div', { class: 'smood' }, T('smood.' + s.mood)),
      h('div', { class: 'small nowrap' }, h('span', { class: 'dot', style: 'display:inline-block;background:var(--pos);margin-right:5px' }), `${s.best.currency} ${signed(s.best.value, 2)}%`,
        h('br'), h('span', { class: 'dot', style: 'display:inline-block;background:var(--neg);margin-right:5px' }), `${s.worst.currency} ${signed(s.worst.value, 2)}%`))
    : h('div', { class: 'srow' }, h('div', null, h('b', null, T('session.' + s.key))), h('div', { class: 'muted small' }, T('sessions.nodata')), h('div'))))));
  if (m.sessions.summary) card.append(h('p', { class: 'hint' }, T('sessions.summary', { best: m.sessions.summary.best, worst: m.sessions.summary.worst })));
  return card;
}
let funnelFilter = null;

const dirBadge = (d) => h('span', { class: `badge ${d === 'LONG' ? 'long' : d === 'SHORT' ? 'short' : 'neutral'}` }, T('dir.' + d));
const gradeBox = (g, big) => h('span', { class: `grade ${g}${big ? ' big' : ''}`, title: T('grade.' + g) }, g);
function miniBar(v, max = 10) {
  if (v == null) return h('span', { class: 'muted' }, '–');
  const pct = Math.min(50, Math.abs(v) / max * 50);
  return h('span', { class: 'nowrap num' },
    h('span', { class: 'mini' }, h('i', { class: v < 0 ? 'neg' : '', style: v < 0 ? `right:50%;width:${pct}%` : `left:50%;width:${pct}%` })),
    signed(v, 0));
}
function divergingRow(label, v, max, title) {
  const pct = Math.min(50, Math.abs(v) / max * 50);
  return h('div', { class: 'bar-row', title },
    h('span', { class: 'lbl' }, label),
    h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill' + (v < 0 ? ' neg' : ''), style: v < 0 ? `right:50%;width:${pct}%` : `left:50%;width:${pct}%` })),
    h('span', { class: 'num right' }, signed(v)));
}

// ---------- dialogs ----------
function openDialog(title, form, onSave, { hint, saveLabel, cls } = {}) {
  const dlg = h('dialog', { class: cls || '' }, h('h2', null, title), form, hint ? h('p', { class: 'hint' }, hint) : null);
  const errEl = h('span', { class: 'err small' });
  const saveBtn = h('button', { class: 'btn primary' }, saveLabel || T('save'));
  form.append(h('div', { class: 'wide actions' }, saveBtn, h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, T('cancel')), errEl));
  form.onsubmit = async (e) => {
    e.preventDefault(); saveBtn.disabled = true; errEl.textContent = '';
    try { await onSave(); dlg.close(); } catch (err) { errEl.textContent = TE(err.message); }
    saveBtn.disabled = false;
  };
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal();
  return dlg;
}
let capitalCfg = { start: 0, currency: 'EUR', defaultRisk: 1 };
const money = (v, d = 2) => (v == null ? '–' : `${Number(v).toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d })} ${capitalCfg.currency}`);

/** A broker-style "order" ticket – but it only adds an entry to the list of open positions. */
function positionTicket(inst, a, checklist = null, idea = null) {
  let dir = idea ? idea.args.direction : a?.dir === 'SHORT' ? 'SHORT' : 'LONG', price = a?.close ?? null, stopTouched = !!idea, live = false;
  const L = a?.levels;
  const suggest = () => (L ? (dir === 'LONG' ? L.kijun - 0.5 * L.atr : L.kijun + 0.5 * L.atr) : null);
  const priceEl = h('div', { class: 'tk-price num' }, '…'), priceSub = h('div', { class: 'muted small' }, T('ticket.loadingPrice'));
  const sellBtn = h('button', { type: 'button', class: 'tk-side short' }, h('span', null, T('ticket.sell')), h('b', null, 'SHORT'));
  const buyBtn = h('button', { type: 'button', class: 'tk-side long' }, h('span', null, T('ticket.buy')), h('b', null, 'LONG'));
  const risk = h('input', { type: 'number', name: 'risk_pct', step: '0.05', min: '0.05', max: '100', value: idea ? idea.args.risk_pct : capitalCfg.defaultRisk || 1, required: true });
  const stop = h('input', { type: 'number', name: 'stop', step: 'any', required: true, value: idea ? idea.args.stop : '' });
  const note = h('input', { type: 'text', name: 'note', maxlength: 300 });
  const calc = h('div', { class: 'tk-calc' });
  const validStop = () => { const sv = Number(stop.value); return price != null && stop.value !== '' && (dir === 'LONG' ? sv < price : sv > price); };
  const update = () => {
    sellBtn.classList.toggle('on', dir === 'SHORT'); buyBtn.classList.toggle('on', dir === 'LONG');
    if (!stopTouched) { const sg = suggest(); if (sg != null && price != null && (dir === 'LONG' ? sg < price : sg > price)) stop.value = fmtPrice(sg); else stop.value = ''; }
    const sv = Number(stop.value), rp = Number(risk.value);
    const dist = validStop() ? Math.abs(price - sv) : null;
    const amount = capitalCfg.start > 0 && rp > 0 ? (currentEquity ?? capitalCfg.start) * rp / 100 : null;
    calc.replaceChildren(
      kv('ticket.stopDist', dist != null ? `${fmtPrice(dist)} (${(dist / price * 100).toFixed(2)}%)` : '–'),
      kv('ticket.riskAmount', amount != null ? money(amount) : T('ticket.noCapital')),
      kv('ticket.size', amount != null && dist ? (amount / dist).toLocaleString(lang, { maximumFractionDigits: 2 }) : '–'),
      kv('ticket.oneR', dist != null ? fmtPrice(dir === 'LONG' ? price + dist : price - dist) : '–'));
    stop.setCustomValidity(stop.value !== '' && price != null && !validStop() ? T('err.stopSide') : '');
  };
  sellBtn.onclick = () => { dir = 'SHORT'; update(); }; buyBtn.onclick = () => { dir = 'LONG'; update(); };
  stop.oninput = () => { stopTouched = true; update(); }; risk.oninput = update;
  const form = h('form', { class: 'ticket' },
    h('div', { class: 'tk-head' }, h('div', null, h('div', { class: 'tk-sym' }, inst.id), h('div', { class: 'muted small' }, instName(inst))), h('div', { class: 'right' }, priceEl, priceSub)),
    idea ? h('div', { class: 'chksum chk-CAUTION' }, originBadge('ai'), ' ', T('origin.fromIdea')) : null,
    checklist ? checkSummary(checklist) : null,
    h('div', { class: 'tk-sides' }, sellBtn, buyBtn),
    h('div', { class: 'form' },
      h('label', null, T('pf.risk'), risk),
      h('label', null, T('ticket.stop'), stop, h('span', { class: 'muted' }, T('ticket.stop.hint'))),
      h('label', { class: 'wide' }, T('pf.note'), note)),
    calc,
    h('div', { class: 'tk-notice' }, T('ticket.notice')));
  openDialog(T('ticket.title'), form, async () => {
    const r = await api('/positions', { method: 'POST', body: { instrument_id: inst.id, direction: dir, risk_pct: Number(risk.value), stop: Number(stop.value), note: note.value, market: true, ...(idea ? { idea_id: idea.id } : {}) } });
    await loadMarket(); wasRunning = true; poll();
    toast(T('ticket.added', { id: inst.id, dir: T('dir.' + dir), price: fmtPrice(r.entry) }));
    render();
  }, { saveLabel: T('ticket.submit'), cls: 'ticket-dlg' });
  update();
  api(`/quote/${encodeURIComponent(inst.id)}`).then((q) => {
    price = q.price; live = q.live;
    priceEl.textContent = fmtPrice(q.price);
    priceSub.textContent = q.live ? T('ticket.livePrice', { ts: fmtTs(q.time) }) : T('ticket.stalePrice', { date: q.time });
    update();
  }).catch(() => { priceEl.textContent = price != null ? fmtPrice(price) : '–'; priceSub.textContent = T('ticket.stalePrice', { date: a?.date ?? '–' }); });
}
let currentEquity = null;

/** Closing a position: stores the result in the trade history. */
function closeDialog(p) {
  const stop0 = p.stop_initial ?? p.stop;
  const canR = p.entry != null && stop0 != null && stop0 !== p.entry;
  const exit = h('input', { type: 'number', name: 'exit', step: 'any', required: canR });
  const pnl = h('input', { type: 'number', name: 'pnl', step: 'any', required: !canR, placeholder: canR ? T('close.pnl.auto') : '' });
  const date = h('input', { type: 'date', name: 'closed', value: new Date().toISOString().slice(0, 10), required: true });
  const preview = h('div', { class: 'tk-calc' });
  const update = () => {
    const ex = Number(exit.value);
    const r = canR && exit.value !== '' ? ((p.direction === 'LONG' ? 1 : -1) * (ex - p.entry)) / Math.abs(p.entry - stop0) : null;
    const base = currentEquity ?? capitalCfg.start;
    const amount = pnl.value !== '' ? Number(pnl.value) : r != null && base > 0 ? base * p.risk_pct / 100 * r : null;
    preview.replaceChildren(kv('pf.entry', p.entry != null ? fmtPrice(p.entry) : '–'), kv('close.stop0', stop0 != null ? fmtPrice(stop0) : '–'),
      kv('close.resultR', r != null ? `${signed(r, 2)} R` : '–'), kv('close.resultMoney', amount != null ? money(amount) : '–'));
  };
  exit.oninput = pnl.oninput = update;
  const form = h('form', { class: 'ticket' },
    h('div', { class: 'tk-head' }, h('div', null, h('div', { class: 'tk-sym' }, p.instrument_id), dirBadge(p.direction)), h('div', { class: 'right muted small' }, T('pf.risk') + ': ' + p.risk_pct + '%')),
    h('div', { class: 'form' },
      h('label', null, T('close.exit'), exit, h('span', { class: 'muted' }, T('close.exit.hint'))),
      h('label', null, T('close.date'), date),
      h('label', { class: 'wide' }, T('close.pnl', { cur: capitalCfg.currency }), pnl, h('span', { class: 'muted' }, canR ? T('close.pnl.hint') : T('close.pnl.required')))),
    preview,
    h('div', { class: 'tk-notice' }, T('close.notice')));
  openDialog(T('close.title', { id: p.instrument_id }), form, async () => {
    await api(`/positions/${p.id}/close`, { method: 'POST', body: { exit: exit.value, pnl: pnl.value, closed: date.value } });
    await loadMarket(); toast(T('close.done')); render();
  }, { saveLabel: T('close.submit'), cls: 'ticket-dlg' });
  update();
  api(`/quote/${encodeURIComponent(p.instrument_id)}`).then((q) => { if (exit.value === '') { exit.value = fmtPrice(q.price); update(); } }).catch(() => {});
}

// ---------- capital charts (SVG) ----------
function equityChart(curve, start) {
  const W = 640, H = 220, pad = { l: 8, r: 70, t: 12, b: 22 };
  const ys = curve.map((p) => p.equity);
  let lo = Math.min(...ys, start), hi = Math.max(...ys, start);
  const m = (hi - lo) * 0.08 || Math.max(1, hi * 0.01); lo -= m; hi += m;
  const x = (i) => pad.l + (curve.length > 1 ? i / (curve.length - 1) : 0.5) * (W - pad.l - pad.r);
  const y = (v) => pad.t + (hi - v) / (hi - lo) * (H - pad.t - pad.b);
  const pts = curve.map((p, i) => `${x(i).toFixed(1)},${y(p.equity).toFixed(1)}`).join(' ');
  const ticks = [lo + m, start, hi - m].filter((v, i, a) => a.findIndex((z) => Math.abs(y(z) - y(v)) < 14) === i);
  const lastP = curve.at(-1);
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img">
    ${ticks.map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${W - pad.r + 6}" y="${y(v) + 4}" fill="var(--muted)" font-size="11">${Math.round(v).toLocaleString(lang)}</text>`).join('')}
    <line x1="${pad.l}" x2="${W - pad.r}" y1="${y(start)}" y2="${y(start)}" stroke="var(--axis)" stroke-dasharray="4 4"/>
    <polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
    ${curve.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.equity).toFixed(1)}" r="${i === curve.length - 1 ? 4.5 : 3}" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"><title>${p.date ?? T('cap.startPoint')}: ${money(p.equity)}</title></circle>`).join('')}
    <text x="${pad.l}" y="${H - 5}" fill="var(--muted)" font-size="11">${T('cap.startPoint')}</text>
    <text x="${W - pad.r}" y="${H - 5}" fill="var(--muted)" font-size="11" text-anchor="end">${lastP.date ?? ''}</text>
  </svg>`;
}
function tradeBars(trades) {
  const W = 640, H = 220, pad = { l: 8, r: 70, t: 12, b: 22 };
  const max = Math.max(...trades.map((t) => Math.abs(t.pnl)), 1);
  const mid = pad.t + (H - pad.t - pad.b) / 2, half = (H - pad.t - pad.b) / 2;
  const step = (W - pad.l - pad.r) / trades.length, bw = Math.min(26, Math.max(2, step - 2));
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" role="img">
    <line x1="${pad.l}" x2="${W - pad.r}" y1="${mid}" y2="${mid}" stroke="var(--axis)"/>
    <text x="${W - pad.r + 6}" y="${pad.t + 8}" fill="var(--muted)" font-size="11">+${Math.round(max).toLocaleString(lang)}</text>
    <text x="${W - pad.r + 6}" y="${mid + 4}" fill="var(--muted)" font-size="11">0</text>
    <text x="${W - pad.r + 6}" y="${H - pad.b}" fill="var(--muted)" font-size="11">−${Math.round(max).toLocaleString(lang)}</text>
    ${trades.map((t, i) => { const hh = Math.max(1, Math.abs(t.pnl) / max * half); const cx = pad.l + i * step + (step - bw) / 2;
      return `<rect x="${cx.toFixed(1)}" width="${bw.toFixed(1)}" y="${(t.pnl >= 0 ? mid - hh : mid).toFixed(1)}" height="${hh.toFixed(1)}" rx="2" fill="${t.pnl >= 0 ? 'var(--pos)' : 'var(--neg)'}"><title>${t.closed} · ${t.instrument_id} ${T('dir.' + t.direction)}: ${money(t.pnl)}${t.r != null ? ` (${signed(t.r, 2)} R)` : ''}</title></rect>`; }).join('')}
    <text x="${pad.l}" y="${H - 5}" fill="var(--muted)" font-size="11">${trades[0].closed}</text>
    <text x="${W - pad.r}" y="${H - 5}" fill="var(--muted)" font-size="11" text-anchor="end">${trades.at(-1).closed}</text>
  </svg>`;
}

// ---------- global state ----------
let market = null, status = null, route = '', pollTimer = null, wasRunning = false;

const TONE = {
  regime: { TREND: 'good', ROTATIONAL: 'warn', RANGE: 'none' },
  quality: { HIGH: 'good', MEDIUM: 'warn', LOW: 'crit' },
  exec: { OFFENSIVE: 'good', SELECTIVE: 'warn', DEFENSIVE: 'crit' },
  tf: { ALIGNED: 'good', PARTIAL: 'warn', CONFLICT: 'crit' },
  sym: { CLEAN: 'good', MIXED: 'warn', WEAK: 'crit', NA: 'none' },
  pstate: { OK: 'good', CAUTION: 'warn', BLOCK: 'crit' },
};

function tile(key, value, sub, tone, pct, extra) {
  return h('div', { class: `card tile tone-${tone || 'none'}${extra?.hero ? ' hero' : ''}`, title: extra?.title },
    h('div', { class: 'k' }, h('span', { class: 'dot' }), T(key)),
    h('div', { class: 'v' }, value),
    h('div', { class: 's' }, sub),
    pct != null ? h('div', { class: 'meter' }, h('i', { style: `width:${Math.max(3, Math.min(100, pct))}%` })) : null);
}

// ---------- PRE-TRADE CHECKLIST ----------
const CHK_STATUS = { PASS: '✓', WARN: '!', FAIL: '✕', INFO: 'i' };
const chkText = (i) => T(i.code, { ...i.params, stop: i.params.stop != null ? fmtPrice(i.params.stop) : undefined, avg: i.params.avg != null ? signed(i.params.avg, 2) : undefined, cls: i.params.cls ? catName(i.params.cls) : undefined });
/** One line for the position ticket: how the checklist came out, and what to look at. */
function checkSummary(c) {
  const bad = c.items.filter((i) => !i.manual && (i.status === 'WARN' || i.status === 'FAIL'));
  return h('div', { class: `chksum chk-${c.verdict}` }, h('b', null, T('chk.title') + ': ' + T('chk.verdict.' + c.verdict)),
    bad.length ? h('ul', null, bad.map((i) => h('li', null, `${CHK_STATUS[i.status]} `, chkText(i)))) : null,
    h('a', { class: 'small', href: '#/learn', onclick: () => { const dlg = document.querySelector('dialog'); dlg?.close(); } }, T('chk.pitfalls')));
}
/** The checklist on the instrument page: automatic checks, plus confirmations only the trader can give. */
function checklistCard(inst, a, c) {
  const key = `kd.chk.${inst.id}.${a.date}`;
  let ticked = []; try { ticked = JSON.parse(store.get(key) || '[]'); } catch { ticked = []; }
  const card = h('div', { class: `card chkcard chk-${c.verdict}`, style: 'margin-bottom:14px' },
    h('h3', null, T('chk.title'), h('span', { class: `badge chkverdict` }, T('chk.verdict.' + c.verdict))));
  card.append(h('p', { class: 'muted small', style: 'margin:0 0 8px' }, T('chk.sub')));
  const rows = h('div', { class: 'fpath' });
  for (const i of c.items.filter((x) => !x.manual)) {
    rows.append(h('div', { class: `frow f-${i.status === 'INFO' ? 'NA' : i.status}` }, h('span', { class: 'ficon' }, CHK_STATUS[i.status]), h('span', { class: 'fname' }, T('chk.name.' + i.key)), h('span', { class: 'ftext' }, chkText(i))));
  }
  card.append(rows, h('div', { class: 'k muted small', style: 'margin:12px 0 4px' }, T('chk.manual')));
  const mine = h('div', { class: 'chkmanual' });
  for (const i of c.items.filter((x) => x.manual)) {
    mine.append(h('label', { class: 'inline-check' }, h('input', { type: 'checkbox', checked: ticked.includes(i.key), onchange: (e) => {
      ticked = e.target.checked ? [...new Set([...ticked, i.key])] : ticked.filter((x) => x !== i.key); store.set(key, JSON.stringify(ticked));
    } }), h('span', null, chkText(i))));
  }
  card.append(mine, h('p', { class: 'hint' }, T('chk.hint'), ' ', h('a', { href: '#/learn' }, T('chk.pitfalls'))));
  return card;
}

// ---------- PRICE-LEVEL ALERTS ----------
/** Alerts on the instrument page: set a level (an Ichimoku line, the plan's stop, or any price) and be told when it is crossed. */
function levelsCard(inst, a, d, pick, redraw) {
  const active = (d.levels || []).filter((x) => !x.triggered), done = (d.levels || []).filter((x) => x.triggered);
  const lv = a?.levels || {};
  const presets = [['kijun', lv.kijun], ['tenkan', lv.tenkan], ['cloudTop', lv.cloudTop], ['cloudBottom', lv.cloudBottom], ['stop', a?.plan?.params?.stop], ['close', a?.close]].filter(([, v]) => v != null);
  const price = h('input', { type: 'number', name: 'level', step: 'any', min: '0', required: true, placeholder: T('levels.price'), style: 'width:150px' });
  const note = h('input', { type: 'text', name: 'note', maxlength: 120, placeholder: T('levels.note'), style: 'width:220px' });
  const sel = h('select', { name: 'label', style: 'width:auto', onchange: (e) => { const p = presets.find(([k]) => k === e.target.value); if (p) price.value = Number(p[1].toPrecision(7)); } },
    h('option', { value: 'custom' }, T('levels.preset.custom')), presets.map(([k, v]) => h('option', { value: k }, `${T('levels.preset.' + k)} (${fmtPrice(v)})`)));
  const form = h('form', { class: 'sharerow levelform' }, sel, price, note,
    h('button', { class: 'btn sm primary' }, T('levels.add')),
    h('button', { type: 'button', class: 'btn sm', title: T('levels.onChart.hint'), onclick: () => {
      pick.active = true; redraw(); toast(T('levels.onChart.hint'));
      pick.cb = (p) => { pick.active = false; price.value = p; sel.value = 'custom'; redraw(); price.focus(); };
    } }, T('levels.onChart')));
  form.onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/levels', { method: 'POST', body: { instrument_id: inst.id, level: Number(price.value), label: sel.value, note: note.value } }); toast(T('saved')); render(); }
    catch (ex) { toast(TE(ex.message), true); }
  };
  const row = (x) => h('div', { class: 'levelrow' }, h('b', { class: 'num' }, fmtPrice(x.level)), h('span', { class: 'muted small' }, T('levels.way.' + x.way)),
    x.label && x.label !== 'custom' && x.label !== 'chart' ? h('span', { class: 'badge' }, T('levels.preset.' + x.label)) : null, x.note ? h('span', { class: 'small' }, x.note) : null,
    x.triggered ? h('span', { class: 'muted small' }, T('levels.at', { ts: fmtTs(x.triggered), price: fmtPrice(x.trigger_price) })) : null,
    h('button', { class: 'wbtn', style: 'margin-left:auto', title: T('levels.remove'), 'aria-label': T('levels.remove'), onclick: async () => { try { await api(`/levels/${x.id}`, { method: 'DELETE' }); render(); } catch (e) { toast(TE(e.message), true); } } }, '✕'));
  return h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h3', null, T('levels.title'), h('span', { class: 'muted small' }, T('levels.count', { n: active.length }))),
    form, active.length ? h('div', { class: 'levellist' }, active.map(row)) : h('p', { class: 'muted small' }, T('levels.none')),
    done.length ? [h('div', { class: 'k muted small', style: 'margin:10px 0 4px' }, T('levels.done')), h('div', { class: 'levellist' }, done.map(row))] : '',
    h('p', { class: 'hint' }, T('levels.hint')));
}

// ---------- HISTORY REPLAY ----------
/** The chart as it looked at candle rp.k: nothing after that candle exists yet – lines, cloud, Chikou and signals alike. */
function replayData(d, rp) {
  const ch = d.chart;
  if (!rp.on) return { ...ch, openBar: d.openBar };
  const k = Math.min(rp.k, ch.bars.length - 1), sh = ch.shift, date = ch.bars[k].date;
  return { ...ch, bars: ch.bars.slice(0, k + 1), tenkan: ch.tenkan.slice(0, k + 1), kijun: ch.kijun.slice(0, k + 1),
    cloudA: ch.cloudA.slice(0, k + 1 + sh), cloudB: ch.cloudB.slice(0, k + 1 + sh), signals: (ch.signals || []).filter((x) => x.date <= date), openBar: d.openBar && k === ch.bars.length - 1 };
}
/** Controls to replay the chart candle by candle, like a tape: pick a point, play forward, step. */
function replayBar(d, rp, redraw) {
  const ch = d.chart, n = ch.bars.length, minK = Math.min(n - 1, 80);
  const box = h('div', { class: 'replay' });
  let timer = null;
  const stop = () => { rp.playing = false; clearInterval(timer); timer = null; };
  const info = h('span', { class: 'small' });
  const slider = h('input', { type: 'range', min: String(minK), max: String(n - 1), value: String(n - 1), 'aria-label': T('replay.title'), oninput: (e) => { stop(); set(Number(e.target.value)); } });
  const playBtn = h('button', { class: 'btn sm', onclick: () => (rp.playing ? stop() : play()) });
  function label() {
    const k = rp.k, b = ch.bars[k], sc = ch.scores?.[k];
    const dir = sc == null ? null : sc >= ch.threshold ? 'LONG' : sc <= -ch.threshold ? 'SHORT' : 'NEUTRAL';
    const mark = (ch.signals || []).find((x) => x.date === b.date);
    info.replaceChildren(h('b', null, b.date), ` · ${T('ohlc.c')} ${fmtPrice(b.c)}`, sc == null ? '' : ` · ${T('replay.score')} ${signed(sc, 0)} ${T('dir.' + dir)}`,
      mark ? h('b', { style: `margin-left:8px;color:var(--${mark.dir === 'LONG' ? 'up' : 'down'})` }, `${mark.dir === 'LONG' ? '▲' : '▼'} ${T('replay.signal')}${mark.grade ? ' ' + mark.grade : ''}`) : '',
      k === n - 1 ? h('span', { class: 'muted', style: 'margin-left:8px' }, T('replay.now')) : '');
    playBtn.textContent = rp.playing ? '⏸' : '▶'; playBtn.title = T(rp.playing ? 'replay.pause' : 'replay.play');
    slider.value = String(k);
  }
  function set(k) { rp.k = Math.max(minK, Math.min(n - 1, k)); label(); redraw(); }
  function play() {
    if (rp.k >= n - 1) rp.k = minK;
    rp.playing = true; label();
    clearInterval(timer);
    timer = setInterval(() => { if (!box.isConnected) { stop(); return; } if (rp.k >= n - 1) { stop(); label(); return; } set(rp.k + 1); }, 900 / rp.speed);
  }
  const speed = h('select', { 'aria-label': T('replay.speed'), style: 'width:auto', onchange: (e) => { rp.speed = Number(e.target.value); if (rp.playing) play(); } }, [1, 2, 5, 10].map((v) => h('option', { value: String(v), selected: v === rp.speed }, v + '×')));
  const controls = h('div', { class: 'replayctl', hidden: true },
    h('button', { class: 'btn sm', title: T('replay.back'), onclick: () => { stop(); set(rp.k - 1); } }, '⏮'), playBtn,
    h('button', { class: 'btn sm', title: T('replay.fwd'), onclick: () => { stop(); set(rp.k + 1); } }, '⏭'), speed, slider, info);
  const toggle = h('button', { class: 'btn sm', onclick: () => {
    rp.on = !rp.on; stop();
    controls.hidden = !rp.on; toggle.classList.toggle('on', rp.on); toggle.textContent = '⏯ ' + T(rp.on ? 'replay.stop' : 'replay.start');
    if (rp.on) { rp.k = Math.max(minK, n - 1 - 60); label(); }
    redraw();
  } }, '⏯ ' + T('replay.start'));
  box.append(h('div', { class: 'replayhead' }, toggle, h('span', { class: 'muted small' }, T('replay.hint'))), controls);
  return box;
}

// ---------- WATCH LIST ----------
const WATCH_STAGES = ['promising', 'verifying', 'play'];
/** The list of instruments being followed, in three columns: promising → verifying → play. */
function watchCard() {
  const card = h('div', { class: 'card watchcard' }, h('h3', null, T('watch.title')), h('p', { class: 'muted' }, T('loading')));
  let d = null, adding = false;
  const apply = (next) => { d = next; draw(); };
  const call = async (method, path, body) => { try { apply(await api(path, { method, body })); } catch (e) { toast(TE(e.message), true); } };
  const move = (it, stage) => call('PUT', `/watchlist/${encodeURIComponent(it.instrument_id)}`, { stage });
  const trail = (it) => (it.trail || []).map((x) => `${T('watch.stage.' + x.stage)} · ${fmtTs(x.ts)}`).join('\n');
  const item = (it) => {
    const an = it.analysis, i = WATCH_STAGES.indexOf(it.stage);
    return h('div', { class: 'witem', draggable: 'true', title: trail(it), ondragstart: (e) => { e.dataTransfer.setData('text/plain', it.instrument_id); e.dataTransfer.effectAllowed = 'move'; } },
      h('div', { class: 'wtop' }, h('a', { class: 'wsym', href: `#/i/${encodeURIComponent(it.instrument_id)}` }, it.instrument_id), an ? dirBadge(an.dir) : null, an ? gradeBox(an.grade) : null,
        h('span', { class: 'wbtns' },
          i > 0 ? h('button', { class: 'wbtn', title: T('watch.left'), 'aria-label': T('watch.left'), onclick: () => move(it, WATCH_STAGES[i - 1]) }, '◀') : null,
          i < 2 ? h('button', { class: 'wbtn', title: T('watch.right'), 'aria-label': T('watch.right'), onclick: () => move(it, WATCH_STAGES[i + 1]) }, '▶') : null,
          h('button', { class: 'wbtn', title: T('watch.note'), 'aria-label': T('watch.note'), onclick: () => { const v = prompt(T('watch.note'), it.note || ''); if (v !== null) call('PUT', `/watchlist/${encodeURIComponent(it.instrument_id)}`, { note: v }); } }, '✎'),
          h('button', { class: 'wbtn', title: T('watch.remove'), 'aria-label': T('watch.remove'), onclick: () => call('DELETE', `/watchlist/${encodeURIComponent(it.instrument_id)}`) }, '✕'))),
      it.name && it.name !== it.instrument_id ? h('div', { class: 'muted small clip' }, it.name) : null,
      an ? h('div', { class: 'small' }, `${fmtPrice(an.close)} · ${signed(an.changePct, 2)}% · ${T('col.op')} ${an.op}`) : h('div', { class: 'muted small' }, T('watch.nodata')),
      h('div', { class: 'muted small' }, T('watch.since', { ts: fmtTs(it.since) }), ' · ', h('span', { class: 'badge' }, T(it.source === 'auto' ? 'watch.src.auto' : it.source === 'ai' ? 'watch.src.ai' : 'watch.src.manual'))),
      it.note ? h('div', { class: 'wnote small' }, it.note) : null);
  };
  const column = (stage) => {
    const list = d.items.filter((x) => x.stage === stage);
    const col = h('div', { class: `wcol w-${stage}` },
      h('div', { class: 'wcol-head' }, h('b', null, T('watch.stage.' + stage)), h('span', { class: 'badge' }, String(list.length))),
      h('div', { class: 'muted small' }, T('watch.stage.' + stage + '.sub')),
      h('div', { class: 'wcol-body' }, list.length ? list.map(item) : h('p', { class: 'muted small' }, T('watch.empty'))));
    col.ondragover = (e) => { e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = (e) => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'); const it = d.items.find((x) => x.instrument_id === id); if (it && it.stage !== stage) move(it, stage); };
    return col;
  };
  const addForm = () => {
    const have = new Set(d.items.map((x) => x.instrument_id));
    const opts = (market?.instruments || []).filter((a) => !have.has(a.id)).sort((x, y) => x.id.localeCompare(y.id));
    const dl = h('datalist', { id: 'watch-instruments' }, opts.map((a) => h('option', { value: a.id }, a.class === 'fx' ? a.id : instName(a))));
    const inp = h('input', { type: 'text', name: 'instrument', list: 'watch-instruments', placeholder: T('watch.add.placeholder'), autocomplete: 'off', required: true, style: 'width:180px' });
    const sel = h('select', { name: 'stage', style: 'width:auto' }, h('option', { value: '' }, T('watch.add.auto')), WATCH_STAGES.map((s) => h('option', { value: s }, T('watch.stage.' + s))));
    const f = h('form', { class: 'sharerow wadd' }, inp, dl, sel, h('button', { class: 'btn sm primary' }, T('watch.add')), h('button', { type: 'button', class: 'btn sm', onclick: () => { adding = false; draw(); } }, T('cancel')));
    f.onsubmit = (e) => { e.preventDefault(); const id = inp.value.trim().toUpperCase(); if (!opts.some((a) => a.id.toUpperCase() === id)) { toast(T('watch.add.unknown'), true); return; } adding = false; call('POST', '/watchlist', { instrument_id: opts.find((a) => a.id.toUpperCase() === id).id, stage: sel.value || undefined }); };
    return f;
  };
  function draw() {
    card.replaceChildren(
      h('h3', null, T('watch.title'), h('span', { class: 'sharerow' },
        h('label', { class: 'inline-check small', title: T('watch.auto.tip') }, h('input', { type: 'checkbox', checked: d.auto, onchange: async (e) => { try { await api('/settings', { method: 'PUT', body: { watch: { auto: e.target.checked } } }); apply(await api('/watchlist')); } catch (err) { toast(TE(err.message), true); } } }), T('watch.auto')),
        adding ? null : h('button', { class: 'btn sm', onclick: () => { adding = true; draw(); setTimeout(() => card.querySelector('input[name=instrument]')?.focus(), 20); } }, T('watch.add')))),
      adding ? addForm() : '',
      h('div', { class: 'wcols' }, WATCH_STAGES.map(column)),
      h('p', { class: 'hint' }, T('watch.hint')));
  }
  api('/watchlist').then(apply).catch((e) => card.replaceChildren(h('h3', null, T('watch.title')), h('p', { class: 'err' }, TE(e.message))));
  return card;
}

// ---------- THE BIG "USE AI" SWITCH ----------
/** On the dashboard: one button, "Use AI" or "Do not use AI". Everything else is set up in Settings → AI. */
function aiSwitchCard() {
  if (!aiOn) {
    return isSuper() ? h('div', { class: 'card aiswitch off' }, h('div', { class: 'grow' }, h('div', { class: 'aititle' }, h('b', null, T('aiuse.title'))), h('div', { class: 'muted small' }, T('aiuse.sub.off'))),
      h('a', { class: 'btn', href: '#/settings', onclick: () => { settingsTab = 'ai'; } }, T('aiuse.configure'))) : '';
  }
  const box = h('div', { class: `card aiswitch ${aiUse ? 'on' : 'off'}` });
  const toggle = async (e) => {
    e.target.disabled = true;
    try { await api('/settings', { method: 'PUT', body: { aiuse: { on: !aiUse } } }); await refreshFlags(); render(); }
    catch (err) { toast(TE(err.message), true); e.target.disabled = false; }
  };
  const analyseNow = async (e) => {
    const b = e.target; b.disabled = true; b.textContent = T('aiuse.analysing');
    try {
      const { run } = await api('/ai/analyze', { method: 'POST' });
      let r = null;
      for (let i = 0; i < 160 && !r; i++) {
        await sleep(1500);
        const s = await api(`/ai/runs/${run}`);
        if (s.status === 'done') r = s.result; else if (s.status === 'error') throw new Error(s.error.code);
      }
      if (!r) throw new Error('err.aiProvider');
      await loadMarket(); location.hash = '#/ai'; render();
    } catch (err) { toast(TE(err.message), true); b.disabled = false; b.textContent = T('aiuse.analyse'); }
  };
  const draw = (st) => box.replaceChildren(
    h('div', { class: 'grow' }, h('div', { class: 'aititle' }, h('span', { class: `dot ${aiUse ? 'good' : ''}` }), h('b', null, T(aiUse ? 'aiuse.on' : 'aiuse.off')), h('span', { class: 'badge' }, T('ai.exp'))),
      h('div', { class: 'muted small' }, aiUse && st ? T('aiuse.sub.on', { provider: st.provider === 'openai' ? 'ChatGPT' : 'Claude', model: st.model, control: T('ai.control.short.' + st.control) }) : aiUse ? '' : T('aiuse.sub.off'))),
    h('div', { class: 'aiswitch-btns' }, aiUse ? h('button', { class: 'btn primary', onclick: analyseNow }, T('aiuse.analyse')) : null, aiUse ? h('a', { class: 'btn', href: '#/ai' }, T('aiuse.open')) : null, h('button', { class: `btn big${aiUse ? '' : ' primary'}`, onclick: toggle }, T(aiUse ? 'aiuse.stop' : 'aiuse.use'))));
  draw(null);
  if (aiUse) api('/ai/state').then(draw).catch(() => {});
  return box;
}

// ---------- BASIC VIEW ----------
function basicPicks(m) {
  const byId = Object.fromEntries(m.instruments.map((a) => [a.id, a]));
  return m.ranking.map((id) => byId[id]).filter((a) => a.action === 'PLAY' && !a.correlated && !a.inPortfolio).slice(0, 3);
}
function basicWhy(a) {
  if (a.class === 'fx') return T('basic.why.fx', a.dir === 'LONG' ? { strong: a.base, weak: a.quote } : { strong: a.quote, weak: a.base });
  return T(a.dir === 'LONG' ? 'basic.why.up' : 'basic.why.down');
}
function viewBasic() {
  if (!market) return h('div', { class: 'muted' }, T('loading'));
  if (market.empty) return viewDashboard();
  const m = market, picks = basicPicks(m);
  const tone = { ATTACK: 'good', SELECTIVE: 'warn', PROTECT: 'crit' }[m.mode];
  const root = h('div', { class: 'basic' });
  root.append(h('div', { class: `card bstatus tone-${tone}` }, h('span', { class: 'dot' }), h('div', null, h('div', { class: 'bhead' }, T('basic.today.' + m.mode)), h('div', { class: 'muted' }, T('basic.today.sub', { ts: fmtTs(m.generatedAt) })))));
  root.append(aiSwitchCard());
  root.append(watchCard());
  if (!picks.length) root.append(h('div', { class: 'card empty' }, h('h2', null, T('basic.none')), h('p', { class: 'muted' }, T('basic.none.sub'))));
  else root.append(h('div', { class: 'bpicks' }, picks.map((a, i) => h('div', { class: 'card bpick' + (i === 0 ? ' main' : '') },
    h('div', { class: 'k muted small' }, T(i === 0 ? 'basic.pick.main' : 'basic.pick.alt')),
    h('a', { class: 'bsym', href: `#/i/${encodeURIComponent(a.id)}` }, a.id, a.class === 'fx' ? null : h('span', { class: 'muted' }, ' ' + instName(a))),
    h('div', { class: `bdir ${a.dir === 'LONG' ? 'long' : 'short'}` }, T(a.dir === 'LONG' ? 'basic.buy' : 'basic.sell')),
    h('p', { class: 'bwhy' }, basicWhy(a)),
    h('div', { class: 'kv', style: 'grid-template-columns:1fr 1fr' }, kv('basic.price', fmtPrice(a.close)), kv('basic.stop', fmtPrice(a.plan.params.stop))),
    h('button', { class: 'btn primary', onclick: async () => { try { const d = await api(`/instrument/${encodeURIComponent(a.id)}`); positionTicket(d.instrument, d.analysis); } catch (e) { toast(TE(e.message), true); } } }, '+ ' + T('ticket.open'))))));
  if (m.portfolio.positions.length) root.append(h('div', { class: 'card', style: 'margin-top:14px' }, h('h3', null, T('basic.positions')),
    h('div', { class: 'poslist' }, m.portfolio.positions.map((p) => h('a', { class: 'pos', href: `#/i/${encodeURIComponent(p.instrument_id)}?tf=h4` },
      h('div', { class: 'pos-head' }, h('b', null, p.instrument_id), originBadge(p.origin), dirBadge(p.direction), adviceBadge(p.advice)), h('div', { class: 'pos-text' }, adviceText(p.advice)))))));
  root.append(h('p', { class: 'hint', style: 'text-align:center;margin-top:16px' }, T('basic.footer'), ' ', h('button', { class: 'chip', onclick: () => setMode('pro') }, T('basic.toPro'))));
  return root;
}

// ---------- DASHBOARD ----------
let tableFilter = store.get('kd.filter') || 'all', tableSort = { key: 'rank', dir: 1 }, onlySetups = false;

function viewDashboard() {
  const root = h('div');
  if (!market) return h('div', { class: 'muted' }, T('loading'));
  if (market.empty) {
    return h('div', { class: 'card empty' },
      h('h2', null, T('empty.title')), h('p', { class: 'muted' }, T('empty.text')),
      h('button', { class: 'btn primary', onclick: () => startRefresh() }, T('empty.button')));
  }
  const m = market, byId = Object.fromEntries(m.instruments.map((a) => [a.id, a]));
  const c = m.climate;

  root.append(h('div', { class: 'grid tiles' },
    tile('tile.regime', T('regime.' + m.regime.state), T('tile.regime.sub', { trend: m.regime.trendShare, disp: m.regime.dispersion }), TONE.regime[m.regime.state], m.regime.trendShare),
    tile('tile.climate', T('mood.' + c.mood), T('tile.climate.sub', { q: T('quality.' + c.quality) }), TONE.quality[c.quality], { HIGH: 100, MEDIUM: 60, LOW: 25 }[c.quality]),
    tile('tile.exec', T('exec.' + m.exec), T('execsub.' + m.exec), TONE.exec[m.exec], m.matrix.score),
    tile('tile.tf', T('tfstate.' + m.tf.state), T('tile.tf.sub', { n: m.tf.aligned }), TONE.tf[m.tf.state], m.tf.aligned),
    tile('tile.sym', T('sym.' + m.symmetry.state), m.symmetry.state === 'NA' ? '' : T('tile.sym.sub', { n: m.symmetry.clean }), TONE.sym[m.symmetry.state], m.symmetry.state === 'NA' ? null : m.symmetry.clean),
    tile('tile.portfolio', T('pstate.' + m.portfolio.state), T('tile.portfolio.sub', { total: m.portfolio.total, limit: m.portfolio.limits.maxTotal }), TONE.pstate[m.portfolio.state], m.portfolio.total / m.portfolio.limits.maxTotal * 100),
    tile('tile.matrix', `${m.matrix.score} / 100`, T('tile.matrix.sub', { a: m.counts.A, b: m.counts.B }), TONE.exec[m.exec], m.matrix.score,
      { hero: true, title: ['structure', 'trend', 'setups', 'climate', 'portfolio'].map((k) => `${T('matrix.' + k)}: ${m.matrix.parts[k]}`).join('\n') }),
  ));

  root.append(aiSwitchCard());
  root.append(watchCard());
  root.append(h('div', { class: `card banner tone-${TONE.exec[m.exec]}` },
    h('span', { class: 'k muted small' }, T('banner.mode')),
    h('span', { class: 'mode' }, T('mode.' + m.mode)),
    h('span', { class: 'txt' }, T('modetext.' + m.mode)),
    h('span', { class: 'muted small' }, T('banner.updated', { ts: fmtTs(m.generatedAt), n: m.counts.analyzed, total: m.counts.total }))));

  root.append(funnelCard(m));

  // --- primary target ---
  const p = m.primary ? byId[m.primary] : null;
  const primaryCard = h('div', { class: 'card' }, h('h3', null, T('panel.primary')));
  if (!p) primaryCard.append(h('p', { class: 'muted' }, T('primary.none')));
  else {
    primaryCard.append(
      h('a', { class: 'primary-head', href: `#/i/${p.id}` },
        h('span', { class: 'sym' }, p.id), dirBadge(p.dir), gradeBox(p.grade, true),
        h('span', { class: 'badge' }, T('action.' + p.action))),
      h('div', { class: 'kv' },
        kv('col.op', `${p.op} / 10`), kv('col.tf', T('align.' + p.align)), kv('col.sym', T('sym.' + p.sym)), kv('col.risk', T('risk.' + p.risk)),
        kv('col.close', fmtPrice(p.close)), kv('lvl.kijun', fmtPrice(p.levels.kijun)), kv('col.d1w1', `${signed(p.d1, 0)} / ${signed(p.w1, 0)}`), kv('col.held', T('held.n', { n: p.held }))),
      h('div', { class: 'plan' }, h('div', { class: 'k' }, T('plan.title')), planText(p)),
      p.concentration ? h('p', { class: 'hint' }, '⚠ ' + T('concentration', { cur: p.concentration })) : '');
  }

  // --- open positions (with the H4 advice) ---
  const pos = m.portfolio.positions;
  const topCard = h('div', { class: 'card' }, h('h3', null, T('panel.positions'), h('span', { class: 'muted small' }, status?.h4?.next ? T('h4.next', { ts: fmtTs(status.h4.next) }) : '')));
  if (!pos.length) topCard.append(h('p', { class: 'muted' }, T('pf.none')));
  else topCard.append(h('div', { class: 'tablewrap' }, h('table', null,
    h('thead', null, h('tr', null, [T('col.instrument'), T('col.dir'), T('pf.advice'), T('pf.result'), 'H4'].map((x) => h('th', null, x)))),
    h('tbody', null, pos.map((p) => h('tr', { class: 'click', title: adviceText(p.advice), onclick: () => { location.hash = `#/i/${encodeURIComponent(p.instrument_id)}?tf=h4`; } },
      h('td', { class: 'nowrap' }, h('b', null, p.instrument_id), ' ', originBadge(p.origin)), h('td', null, dirBadge(p.direction)), h('td', null, adviceBadge(p.advice)),
      h('td', { class: 'num nowrap' }, h('span', { class: 'live num', 'data-live': p.instrument_id, 'data-dir': p.direction, 'data-entry': p.entry ?? '', 'data-stop': p.stop_initial ?? p.stop ?? '' }, h('span', { class: 'muted small' }, adviceResult(p.advice)))),
      h('td', null, p.advice?.h4Score != null ? miniBar(p.advice.h4Score) : h('span', { class: 'muted' }, '–'))))))));

  // --- threats ---
  const threats = [...m.portfolio.threats];
  if (m.tf.state === 'CONFLICT') threats.push({ code: 'threat.tfConflict', level: 'MED', params: { n: m.tf.conflict } });
  if (c.mood === 'DIVERGENT') threats.push({ code: 'threat.divergent', level: 'MED', params: {} });
  if (m.regime.state === 'RANGE') threats.push({ code: 'threat.range', level: 'LOW', params: {} });
  const threatCard = h('div', { class: `card tone-${TONE.pstate[m.portfolio.state]}` }, h('h3', null, T('panel.threats'), h('span', null, T('pstate.' + m.portfolio.state))));
  if (!threats.length) threatCard.append(h('p', { class: 'muted' }, T('threats.none')));
  else threats.forEach((x) => threatCard.append(h('div', { class: 'threat' }, h('span', { class: `lv ${x.level}` }, T('level.' + x.level)), h('span', null, T(x.code, x.params)))));

  root.append(h('div', { class: 'grid row-main' }, primaryCard, topCard, threatCard));

  // --- context ---
  const strengthCard = h('div', { class: 'card' }, h('h3', null, T('panel.strength'), h('span', { class: 'muted small' }, '−10 … +10')));
  if (!m.strength.length) strengthCard.append(h('p', { class: 'muted' }, T('strength.none')));
  else strengthCard.append(h('div', { class: 'bars' }, m.strength.map((s) => divergingRow(s.currency, s.value, 10, T('strength.tip', { n: s.pairs })))));

  const climateCard = h('div', { class: 'card' }, h('h3', null, T('panel.climate'), h('span', null, c.dominant ? T('basket.' + c.dominant) : '')));
  const bk = h('div', { class: 'bars' });
  for (const k of ['SAFE', 'CORE', 'CARRY']) if (c.basket[k] != null) bk.append(divergingRow(T('basket.' + k), c.basket[k], 10, T('basket.tip.' + k)));
  if (c.indices != null) bk.append(divergingRow(T('basket.INDICES'), c.indices, 10, T('basket.tip.INDICES')));
  climateCard.append(bk, h('p', { class: 'hint' }, T('climate.summary', { mood: T('mood.' + c.mood), appetite: signed(c.appetite) })));

  const st = m.structure;
  const structCard = h('div', { class: 'card' }, h('h3', null, T('panel.structure'), h('span', { class: 'num' }, `${st.quality} / 10`)));
  const plainRow = (label, v, color) => h('div', { class: 'bar-row', style: 'grid-template-columns:70px 1fr 50px' }, h('span', { class: 'lbl' }, label),
    h('div', { class: 'bar-track plain' }, h('div', { class: 'bar-fill', style: `left:0;width:${v}%;background:${color}` })), h('span', { class: 'num right' }, v + '%'));
  structCard.append(h('div', { class: 'bars' }, plainRow(T('struct.CLEAN'), st.clean, 'var(--good)'), plainRow(T('struct.MIXED'), st.mixed, 'var(--warn)'), plainRow(T('struct.WEAK'), st.weak, 'var(--crit)')),
    h('p', { class: 'hint' }, T('struct.hint')));

  const notesCard = h('div', { class: 'card' }, h('h3', null, T('panel.notes')), h('ul', { class: 'notes' }, m.notes.map((x) => h('li', null, T(x.code, x.params)))));
  root.append(h('div', { class: 'grid row-ctx' }, strengthCard, climateCard, sessionsCard(m), structCard, notesCard));

  root.append(allTable(m));
  return root;
}
const kv = (k, v) => h('div', null, h('div', { class: 'k' }, T(k)), h('div', { class: 'v' }, v));

function allTable(m) {
  const card = h('div', { class: 'card' });
  const classes = ['all', ...new Set(m.instruments.map((a) => a.category))];
  if (!classes.includes(tableFilter)) tableFilter = 'all';
  const rank = Object.fromEntries(m.ranking.map((id, i) => [id, i]));
  const cols = [
    ['id', 'col.instrument'], ['close', 'col.close'], ['changePct', 'col.change'], ['d1', 'col.d1'], ['w1', 'col.w1'], ['dir', 'col.dir'],
    ['align', 'col.tf'], ['sym', 'col.sym'], ['op', 'col.op'], ['grade', 'col.grade'], ['action', 'col.action'], ['failedAt', 'col.stage'], ['held', 'col.held'], ['sigDate', 'col.signal'], ['sigR', 'col.sigResult'],
  ];
  const draw = () => {
    // "qualified to trade" period: by default only what turned into "trade" on the latest candle
    const cutoff = Number(sigPeriod) ? new Date(Date.now() - Number(sigPeriod) * 86400000).toISOString().slice(0, 10) : null;
    const inPeriod = (a) => sigPeriod === 'all' || (a.ok && a.signal && (sigPeriod === 'last' ? a.signal.date === a.date : a.signal.date >= cutoff));
    let rows = m.instruments.filter((a) => (tableFilter === 'all' || a.category === tableFilter) && (!onlySetups || (a.ok && a.grade !== 'D')) && (funnelFilter ? a.failedAt === funnelFilter : inPeriod(a)));
    const k = tableSort.key;
    rows = [...rows].sort((x, y) => {
      if (x.ok !== y.ok) return x.ok ? -1 : 1;
      let a, b;
      if (k === 'rank') { a = rank[x.id] ?? 999; b = rank[y.id] ?? 999; }
      else if (k === 'sigDate') { a = x.signal?.date; b = y.signal?.date; }
      else if (k === 'sigR') { a = x.signal?.r; b = y.signal?.r; }
      else { a = x[k]; b = y[k]; }
      if (a == null) return 1; if (b == null) return -1;
      return (typeof a === 'string' ? a.localeCompare(b) : a - b) * tableSort.dir;
    });
    card.replaceChildren(
      h('h3', null, T('panel.all'), h('span', { class: 'chips' },
        classes.map((cl) => h('button', { class: 'chip' + (tableFilter === cl ? ' on' : ''), onclick: () => { tableFilter = cl; store.set('kd.filter', cl); draw(); } }, cl === 'all' ? T('class.all') : catName(cl))),
        h('button', { class: 'chip' + (onlySetups ? ' on' : ''), onclick: () => { onlySetups = !onlySetups; draw(); } }, T('filter.setups')),
        h('label', { class: 'periodpick' }, h('span', { class: 'muted small' }, T('filter.period')),
          h('select', { onchange: (e) => { sigPeriod = e.target.value; if (funnelFilter) { funnelFilter = null; render(); } else draw(); } }, ['last', '7', '30', '91', '182', '365', 'all'].map((v) => h('option', { value: v, selected: v === sigPeriod }, T('period.' + v))))))),
      !rows.length ? h('p', { class: 'muted' }, T('filter.period.none')) : '',
      h('div', { class: 'tablewrap' }, h('table', null,
        h('thead', null, h('tr', null, cols.map(([key, label]) => h('th', { class: 'sortable', onclick: () => { tableSort = { key, dir: tableSort.key === key ? -tableSort.dir : (['id', 'dir', 'align', 'sym', 'grade', 'action', 'failedAt'].includes(key) ? 1 : -1) }; draw(); } },
          T(label) + (tableSort.key === key ? (tableSort.dir > 0 ? ' ↑' : ' ↓') : ''))))),
        h('tbody', null, rows.map((a) => a.ok
          ? h('tr', { class: 'click', onclick: () => { location.hash = `#/i/${a.id}`; } },
            h('td', { class: 'nowrap' }, h('b', null, a.id), h('span', { class: 'name' }, a.class === 'fx' ? '' : instName(a)), a.inPortfolio ? h('span', { class: 'name', title: T('inPortfolio') }, '●') : null),
            h('td', { class: 'num' }, fmtPrice(a.close)), h('td', { class: 'num' }, signed(a.changePct, 2) + '%'),
            h('td', null, miniBar(a.d1)), h('td', null, miniBar(a.w1)), h('td', null, dirBadge(a.dir)),
            h('td', null, T('align.' + a.align)), h('td', null, T('sym.' + a.sym)), h('td', { class: 'num' }, a.op),
            h('td', null, gradeBox(a.grade)), h('td', null, T('action.' + a.action)),
            h('td', { class: 'small ' + (a.failedAt ? 'muted' : '') }, a.failedAt ? `${stageNo(a.funnel.findIndex((x) => x.key === a.failedAt))} ${T('funnel.stage.' + a.failedAt)}` : '✓ ' + T('funnel.stage.decision')), h('td', { class: 'num' }, a.held),
            h('td', { class: 'small nowrap', title: a.signal ? T('signal.tip', { entry: fmtPrice(a.signal.entry), stop: fmtPrice(a.signal.stop) }) : '' }, a.signal ? [a.signal.date, a.signal.dir !== a.dir ? '' : '', a.signal.fresh ? h('span', { class: 'name' }, T('signal.new')) : null] : h('span', { class: 'muted' }, '–')),
            h('td', { class: 'num nowrap' }, a.signal && !a.signal.fresh ? [h('span', { class: `dot ${a.signal.r > 0 ? 'good' : a.signal.r < 0 ? 'crit' : ''}`, style: 'display:inline-block;margin-right:6px' }), `${signed(a.signal.r, 2)} R`, h('span', { class: 'name' }, `${signed(a.signal.pct, 2)}%`)] : h('span', { class: 'muted' }, '–')))
          : h('tr', { class: 'click', onclick: () => { location.hash = `#/i/${a.id}`; } }, h('td', null, h('b', null, a.id), h('span', { class: 'name' }, instName(a))),
            h('td', { colspan: 14, class: 'muted' }, T('nodata.row', { bars: a.bars, needed: a.needed }))))))));
  };
  draw();
  return card;
}

// ---------- INSTRUMENT DETAILS ----------
async function viewInstrument(id, tf, view) {
  const root = h('div', null, h('div', { class: 'muted' }, T('loading')));
  let d;
  try { d = await api(`/instrument/${encodeURIComponent(id)}?tf=${tf === 'h4' ? 'h4' : 'd1'}&view=${view === 'live' ? 'live' : 'analysis'}`); }
  catch (e) { root.replaceChildren(h('div', { class: 'card err' }, TE(e.message))); return root; }
  const a = d.analysis, inst = d.instrument;
  root.replaceChildren();
  root.append(h('div', { class: 'detail-head' },
    h('a', { class: 'btn', href: '#/' }, '← ' + T('nav.dashboard')),
    instPicker(inst, d), h('span', { class: 'muted' }, instName(inst)),
    a?.ok ? [dirBadge(a.dir), gradeBox(a.grade), h('span', { class: 'badge' }, T('action.' + a.action))] : null,
    a?.ok ? h('button', { class: 'btn primary', onclick: () => positionTicket(inst, a, d.checklist) }, '+ ' + T('ticket.open')) : null,
    h('button', { class: 'btn' + (d.watch ? ' on' : ''), title: d.watch ? T('watch.unwatch') : T('watch.watch'), onclick: async () => { try { if (d.watch) await api(`/watchlist/${encodeURIComponent(inst.id)}`, { method: 'DELETE' }); else await api('/watchlist', { method: 'POST', body: { instrument_id: inst.id } }); render(); } catch (e) { toast(TE(e.message), true); } } }, (d.watch ? '👁 ' + T('watch.watching') : '👁 ' + T('watch.watch'))),
    h('span', { class: 'muted small' }, d.group ? T('detail.group', { name: d.group.name, time: d.group.close_time, tz: d.group.timezone }) : '')));
  if (inst.last_error) root.append(h('div', { class: 'card err', style: 'margin-bottom:14px' }, T('detail.fetchError') + ' ' + inst.last_error));
  if (!a?.ok) {
    root.append(h('div', { class: 'card' }, h('p', { class: 'muted' }, T('nodata.row', { bars: a?.bars ?? 0, needed: a?.needed ?? '–' }))));
    return root;
  }
  const link = (tfv, vw) => `#/i/${encodeURIComponent(inst.id)}?tf=${tfv}&view=${vw}`;
  const tip = h('div', { class: 'tip', hidden: true });
  const rp = { on: false, k: 0, playing: false, speed: 1 }; // history replay state
  const pick = { active: false, cb: null };                    // "pick a price on the chart" for alerts
  const canvas = h('canvas', { role: 'img', 'aria-label': `Ichimoku ${inst.id}` });
  const chartCard = h('div', { class: 'card', style: 'margin-bottom:14px' },
    h('h3', null, h('span', { class: 'chips' }, d.tf === 'h4' ? T('detail.chartH4') : T('detail.chart'),
      d.hasH4 ? [h('a', { class: 'chip' + (d.tf === 'd1' ? ' on' : ''), href: link('d1', d.view) }, 'D1'), h('a', { class: 'chip' + (d.tf === 'h4' ? ' on' : ''), href: link('h4', d.view) }, 'H4')] : null),
      h('span', { class: 'muted small' }, d.view === 'live'
        ? (d.openBar ? T('detail.openCandle', { date: d.chart.bars.at(-1)?.date ?? '–', ts: fmtTs(d.updatedAt) }) : T('detail.noOpenCandle', { date: d.chart.bars.at(-1)?.date ?? '–' }))
        : T('detail.lastCandle', { date: d.chart.bars.at(-1)?.date ?? a.date }))),
    replayBar(d, rp, () => redraw()),
    h('div', { class: 'viewswitch' },
      h('a', { class: 'vbtn' + (d.view === 'analysis' ? ' on' : ''), href: link(d.tf, 'analysis') }, h('b', null, T('view.analysis')), h('span', null, T(d.tf === 'h4' ? 'view.analysis.subH4' : 'view.analysis.sub'))),
      h('a', { class: 'vbtn' + (d.view === 'live' ? ' on' : ''), href: link(d.tf, 'live') }, h('b', null, T('view.live')), h('span', null, T('view.live.sub')))),
    h('div', { class: 'legend' },
      h('span', null, h('i', { style: 'background:var(--line-tenkan)' }), 'Tenkan-sen'),
      h('span', null, h('i', { style: 'background:var(--line-kijun)' }), 'Kijun-sen'),
      h('span', null, h('i', { style: 'background:var(--line-chikou)' }), 'Chikou Span'),
      h('span', null, h('i', { class: 'box', style: 'background:var(--cloud-up);outline:1px solid var(--up)' }), T('legend.cloudUp')),
      h('span', null, h('i', { class: 'box', style: 'background:var(--cloud-down);outline:1px solid var(--down)' }), T('legend.cloudDown')),
      d.tf !== 'h4' ? h('span', null, h('b', { style: 'color:var(--up)' }, '▲'), h('b', { style: 'color:var(--down);margin-right:5px' }, '▼'), T('legend.signals')) : null),
    h('div', { class: 'chartbox' }, canvas, tip));
  root.append(chartCard);
  if (d.checklist && a?.ok) root.append(checklistCard(inst, a, d.checklist));
  if (d.tf !== 'h4') root.append(levelsCard(inst, a, d, pick, () => redraw()));
  if (uiMode === 'pro') root.append(funnelList(a));
  if (d.positions.length) root.append(positionsCard(d.positions, false));
  const redraw = () => drawIchimoku(canvas, tip, { ...replayData(d, rp), levels: (d.levels || []).filter((x) => !x.triggered), pick }, { open: T('ohlc.o'), high: T('ohlc.h'), low: T('ohlc.l'), close: T('ohlc.c'), ahead: T('chart.ahead'), open_candle: T('chart.openCandle'), signal: T('chart.signal'), LONG: T('dir.LONG'), SHORT: T('dir.SHORT') });
  requestAnimationFrame(redraw);
  window.onresize = () => { if (canvas.isConnected) redraw(); };

  const comp = (list, total, title) => {
    const box = h('div', { class: 'card' }, h('h3', null, title, h('span', { class: 'num' }, `${signed(total, 0)} / 10`)));
    if (!list) { box.append(h('p', { class: 'muted' }, T('detail.noWeekly'))); return box; }
    const g = h('div', { class: 'comp' });
    for (const x of list) {
      g.append(h('span', null, T('comp.' + x.key), ' ', h('span', { class: 'muted small' }, T('comp.state.' + (x.value > 0 ? 'bull' : x.value < 0 ? 'bear' : 'flat')))),
        h('span', { class: 'pts' }, miniBar(x.value * x.weight, 3)));
    }
    g.append(h('span', { class: 'total' }, T('comp.total')), h('span', { class: 'pts total' }, signed(total, 0)));
    box.append(g);
    return box;
  };
  const L = a.levels;
  const planCard = h('div', { class: 'card' }, h('h3', null, T('plan.title')),
    h('div', { class: 'plan', style: 'margin-bottom:12px' }, planText(a)),
    h('div', { class: 'kv' },
      kv('col.close', fmtPrice(a.close)), kv('lvl.tenkan', fmtPrice(L.tenkan)), kv('lvl.kijun', fmtPrice(L.kijun)), kv('lvl.atr', fmtPrice(L.atr)),
      kv('lvl.cloudTop', fmtPrice(L.cloudTop)), kv('lvl.cloudBottom', fmtPrice(L.cloudBottom)), kv('lvl.ext', `${signed(a.ext)} ATR`), kv('lvl.thick', `${a.thick} ATR`),
      kv('col.op', `${a.op} / 10`), kv('col.tf', T('align.' + a.align)), kv('col.sym', T('sym.' + a.sym) + (a.spread != null ? ` (${signed(a.spread)})` : '')), kv('col.risk', T('risk.' + a.risk))),
    h('p', { class: 'hint' }, T('grade.' + a.grade)),
    a.over !== 'OK' ? h('p', { class: 'hint' }, '⚠ ' + T('over.' + a.over, { ext: Math.abs(a.ext).toFixed(1) })) : null,
    a.concentration ? h('p', { class: 'hint' }, '⚠ ' + T('concentration', { cur: a.concentration })) : null,
    a.correlated ? h('p', { class: 'hint' }, '≈ ' + T('correlated', a.correlated)) : null);

  // D1 score history
  const hist = a.history, hw = 100 / hist.length;
  const histCard = h('div', { class: 'card' }, h('h3', null, T('detail.history'), h('span', { class: 'muted small' }, T('held.n', { n: a.held }))));
  const svg = `<svg viewBox="0 0 100 44" preserveAspectRatio="none" style="width:100%;height:120px;display:block">
    <line x1="0" x2="100" y1="22" y2="22" stroke="var(--axis)" stroke-width="0.3"/>
    ${hist.map((p, i) => { const hh = Math.abs(p.score) * 2; return `<rect x="${(i * hw + hw * 0.12).toFixed(2)}" width="${(hw * 0.76).toFixed(2)}" y="${p.score >= 0 ? 22 - hh : 22}" height="${Math.max(0.3, hh)}" fill="${p.score >= 0 ? 'var(--pos)' : 'var(--neg)'}"><title>${p.date}: ${signed(p.score, 0)}</title></rect>`; }).join('')}
  </svg>`;
  histCard.append(h('div', { html: svg }), h('p', { class: 'hint' }, T('detail.history.hint', { from: hist[0].date, to: hist.at(-1).date })));

  if (uiMode === 'basic') {
    root.append(h('div', { class: 'card' }, h('h3', null, T('plan.title')),
      h('div', { class: `bdir ${a.dir === 'LONG' ? 'long' : a.dir === 'SHORT' ? 'short' : ''}`, style: 'margin-bottom:10px' }, a.dir === 'NEUTRAL' ? T('action.WAIT') : `${T(a.dir === 'LONG' ? 'basic.buy' : 'basic.sell')} · ${T('action.' + a.action)}`),
      h('div', { class: 'plan' }, planText(a)),
      h('p', { class: 'hint' }, T('basic.footer'), ' ', h('button', { class: 'chip', onclick: () => setMode('pro') }, T('basic.toPro')))));
    return root;
  }
  root.append(h('div', { class: 'grid two', style: 'margin-bottom:14px' }, planCard, histCard),
    h('div', { class: 'grid two' }, comp(a.components, a.d1, T('detail.d1')), comp(a.w1components, a.w1, T('detail.w1'))));
  return root;
}

// ---------- PORTFOLIO ----------
async function viewPortfolio() {
  const root = h('div');
  if (!market) return h('div', { class: 'muted' }, T('loading'));
  const pf = market.portfolio;
  const instruments = market.instruments;
  const form = h('form', { class: 'form' },
    h('label', null, T('col.instrument'), h('select', { name: 'instrument_id' }, instruments.map((a) => h('option', { value: a.id }, a.class === 'fx' ? a.id : `${a.id} – ${instName(a)}`)))),
    h('label', null, T('col.dir'), h('select', { name: 'direction' }, h('option', { value: 'LONG' }, T('dir.LONG')), h('option', { value: 'SHORT' }, T('dir.SHORT')))),
    h('label', null, T('pf.risk'), h('input', { type: 'number', name: 'risk_pct', step: '0.05', min: '0.05', value: '1', required: true })),
    h('label', null, T('pf.entry'), h('input', { type: 'number', name: 'entry', step: 'any' })),
    h('label', null, T('pf.stop'), h('input', { type: 'number', name: 'stop', step: 'any' })),
    h('label', null, T('pf.opened'), h('input', { type: 'date', name: 'opened', value: new Date().toISOString().slice(0, 10) })),
    h('label', null, T('pf.note'), h('input', { type: 'text', name: 'note', maxlength: 300 })),
    h('div', null, h('button', { class: 'btn primary', type: 'submit' }, T('pf.add'))));
  form.onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/positions', { method: 'POST', body: Object.fromEntries(new FormData(form)) }); await loadMarket(); render(); toast(T('saved')); }
    catch (err) { toast(TE(err.message), true); }
  };
  const table = pf.positions.length ? h('div', { class: 'tablewrap' }, h('table', null,
    h('thead', null, h('tr', null, [T('col.instrument'), T('col.dir'), T('pf.risk'), T('pf.entry'), T('pf.stop'), T('col.close'), T('pf.signal'), T('pf.status'), T('pf.advice'), T('pf.note'), ''].map((x) => h('th', null, x)))),
    h('tbody', null, pf.positions.map((p) => h('tr', null,
      h('td', { class: 'nowrap' }, h('a', { href: `#/i/${p.instrument_id}` }, h('b', null, p.instrument_id)), ' ', originBadge(p.origin)), h('td', null, dirBadge(p.direction)),
      h('td', { class: 'num' }, p.risk_pct + '%'), h('td', { class: 'num' }, p.entry != null ? fmtPrice(p.entry) : '–'), h('td', { class: 'num' }, p.stop != null ? fmtPrice(p.stop) : '–'),
      h('td', { class: 'num' }, p.close != null ? fmtPrice(p.close) : '–'),
      h('td', null, p.signalDir ? [dirBadge(p.signalDir), ' ', gradeBox(p.signalGrade)] : '–'),
      h('td', null, h('span', { class: 'nowrap' }, h('span', { class: `dot ${p.status === 'OK' ? 'good' : p.status === 'REVERSED' || p.stopHit ? 'crit' : 'warn'}`, style: 'display:inline-block;margin-right:6px' }), T('pos.' + (p.stopHit ? 'STOP' : p.status)))),
      h('td', null, adviceBadge(p.advice)),
      h('td', { class: 'muted' }, p.note || ''),
      h('td', { class: 'nowrap' }, p.advice?.suggestedStop != null ? [h('button', { class: 'btn sm', title: T('pf.applyStop.hint'), onclick: async () => { try { await api(`/positions/${p.id}`, { method: 'PUT', body: { ...p, stop: Number(fmtPrice(p.advice.suggestedStop)) } }); await loadMarket(); render(); toast(T('saved')); } catch (e) { toast(TE(e.message), true); } } }, T('pf.applyStop')), ' '] : null,
        h('button', { class: 'btn sm', onclick: () => closeDialog(p) }, T('close.button')), ' ',
        h('button', { class: 'btn sm danger', title: T('pf.delete.hint'), onclick: async () => { if (!confirm(T('pf.confirmDelete', { id: p.instrument_id }))) return; await api(`/positions/${p.id}`, { method: 'DELETE' }); await loadMarket(); render(); } }, T('delete')))))))) : h('p', { class: 'muted' }, T('pf.none'));

  const exp = Object.entries(pf.exposure).sort((a, b) => b[1] - a[1]);
  const expCard = h('div', { class: 'card' }, h('h3', null, T('pf.exposure'), h('span', { class: 'muted small' }, T('pf.exposure.limit', { limit: pf.limits.maxCurrency }))));
  expCard.append(exp.length ? h('div', { class: 'bars' }, exp.map(([cur, v]) => divergingRow(cur, v, Math.max(pf.limits.maxCurrency, ...exp.map((x) => Math.abs(x[1]))), ''))) : h('p', { class: 'muted' }, T('pf.exposure.none')));
  const thr = h('div', { class: `card tone-${TONE.pstate[pf.state]}` }, h('h3', null, T('panel.threats'), h('span', null, T('pstate.' + pf.state))));
  thr.append(h('p', null, T('tile.portfolio.sub', { total: pf.total, limit: pf.limits.maxTotal })));
  if (!pf.threats.length) thr.append(h('p', { class: 'muted' }, T('threats.none')));
  pf.threats.forEach((x) => thr.append(h('div', { class: 'threat' }, h('span', { class: `lv ${x.level}` }, T('level.' + x.level)), h('span', null, T(x.code, x.params)))));

  try { root.append(await shareBox()); } catch { /* the sharing section is optional */ }
  const accuracy = h('div');
  const loadAccuracy = () => api(`/signals?days=${accDays}`).then((d) => accuracy.replaceChildren(accuracyCard(d, (v) => { accDays = v; loadAccuracy(); }))).catch(() => {});
  loadAccuracy();
  if (pf.positions.length) root.append(positionsCard(pf.positions, false));
  root.append(h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h3', null, T('pf.positions'),
      pf.positions.length ? h('button', { class: 'btn sm', onclick: async () => { try { await api('/positions/check', { method: 'POST' }); wasRunning = true; poll(); } catch (e) { toast(e.message === 'BUSY' ? T('refresh.busy') : TE(e.message), true); } } }, T('h4.checkNow')) : null), table),
    h('div', { class: 'grid two', style: 'margin-bottom:14px' }, expCard, thr),
    h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h3', null, T('pf.addTitle')), form, h('p', { class: 'hint' }, T('pf.hint'))),
    accuracy);
  return root;
}

/** Algorithm accuracy: how often a "green light" ended in profit. */
function accuracyCard(d, onPeriod) {
  const st = d.stats, a = st.all;
  const card = h('div', { class: 'card' }, h('h3', null, T('acc2.title'), h('span', { class: 'sharerow' },
    h('span', { class: 'muted small' }, d.busy ? T('acc2.busy') : T('acc2.period', { from: d.from, to: d.through || '–' })),
    h('label', { class: 'periodpick' }, h('select', { 'aria-label': T('acc2.range'), onchange: (e) => onPeriod(Number(e.target.value)) }, [14, 30, 91, 182, 365].map((v) => h('option', { value: v, selected: v === d.days }, T('acc2.range.' + v)))))))); 
  if (!a.n) { card.append(h('p', { class: 'muted' }, T(d.busy ? 'acc2.busy.text' : 'acc2.none.period'))); return card; }
  const stat = (k, v, sub, tone) => h('div', { class: 'card tile' }, h('div', { class: 'k' }, tone ? h('span', { class: `dot ${tone}` }) : null, T(k)), h('div', { class: 'v' }, v), h('div', { class: 's' }, sub || ''));
  const tn = (v) => (v > 0 ? 'good' : v < 0 ? 'crit' : '');
  const share = a.n ? (a.wins / a.n) * 100 : 0;
  card.append(
    h('div', { class: 'grid captiles', style: 'margin-bottom:12px' },
      stat('acc2.right', `${a.wins} (${a.hitRate}%)`, T('acc2.right.sub', { n: a.n })),
      stat('acc2.wrong', `${a.losses} (${round1(100 - a.hitRate)}%)`, T('acc2.wrong.sub', { n: st.stopped })),
      stat('acc2.avg', `${signed(a.avgR, 2)} R`, T('acc2.avg.sub', { total: signed(a.totalR, 1) }), tn(a.avgR)),
      stat('acc2.open', String(d.open), T('acc2.open.sub'))),
    h('div', { class: 'splitbar', title: `${a.wins} / ${a.losses}` }, h('i', { style: `width:${share}%;background:var(--good)` }), h('i', { style: `width:${100 - share}%;background:var(--crit)` })),
    h('p', { class: 'hint' }, T('acc2.rules'), ' ', T('acc2.onlyA')),
    d.recent.length ? h('div', { class: 'k muted small', style: 'margin:10px 0 6px' }, T('acc2.list', { n: d.recent.length })) : '',
    d.recent.length ? h('div', { class: 'tablewrap scrolly' }, h('table', null,
      h('thead', null, h('tr', null, [T('col.instrument'), T('col.dir'), T('col.grade'), T('col.signal'), T('close.date'), T('acc2.end'), T('close.resultR')].map((x) => h('th', null, x)))),
      h('tbody', null, d.recent.map((x) => h('tr', { class: 'click', onclick: () => { location.hash = `#/i/${encodeURIComponent(x.instrument_id)}`; } },
        h('td', null, h('b', null, x.instrument_id)), h('td', null, dirBadge(x.dir)), h('td', null, x.grade ? gradeBox(x.grade) : '–'), h('td', { class: 'small nowrap' }, x.opened), h('td', { class: 'small nowrap' }, x.closed),
        h('td', { class: 'small' }, T('acc2.reason.' + x.reason)), h('td', { class: 'num nowrap' }, h('span', { class: `dot ${tn(x.r)}`, style: 'display:inline-block;margin-right:6px' }), `${signed(x.r, 2)} R`)))))) : '',
    isAdmin() ? h('div', { class: 'actions' }, h('button', { class: 'btn sm', onclick: async () => { if (!confirm(T('acc2.rebuild.confirm'))) return; try { await api('/signals/rebuild', { method: 'POST' }); toast(T('acc2.rebuild.started')); render(); } catch (e) { toast(e.message === 'BUSY' ? T('refresh.busy') : TE(e.message), true); } } }, T('acc2.rebuild'))) : '');
  return card;
}
const round1 = (v) => Math.round(v * 10) / 10;

// ---------- HISTORY ----------
async function viewHistory() {
  const root = h('div', null, h('div', { class: 'muted' }, T('loading')));
  const [hist, alerts] = await Promise.all([api('/history'), api('/alerts')]);
  const trig = (s) => (s.trigger === 'manual' ? T('hist.manual') : s.trigger.replace(/^schedule:/, ''));
  root.replaceChildren(h('div', { class: 'grid two' },
    h('div', { class: 'card' }, h('h3', null, T('hist.alerts')),
      alerts.length ? h('div', { class: 'tablewrap' }, h('table', null, h('tbody', null, alerts.map((a) => h('tr', null,
        h('td', { class: 'muted nowrap small' }, fmtTs(a.ts)), h('td', null, h('span', { class: `threat` }, h('span', { class: `lv ${a.severity}` }, T('level.' + a.severity)))),
        h('td', null, a.instrument_id ? h('a', { href: `#/i/${a.instrument_id}` }, T(a.code, a.params)) : T(a.code, a.params))))))) : h('p', { class: 'muted' }, T('hist.noAlerts'))),
    h('div', { class: 'card' }, h('h3', null, T('hist.runs')),
      hist.length ? h('div', { class: 'tablewrap' }, h('table', null,
        h('thead', null, h('tr', null, [T('hist.when'), T('hist.trigger'), T('tile.matrix'), T('tile.exec'), T('tile.regime'), T('panel.primary')].map((x) => h('th', null, x)))),
        h('tbody', null, hist.map((s) => h('tr', null, h('td', { class: 'muted nowrap small' }, fmtTs(s.ts)), h('td', null, trig(s)), h('td', { class: 'num' }, s.matrix),
          h('td', null, T('exec.' + s.exec)), h('td', null, T('regime.' + s.regime)),
          h('td', null, s.primary ? [h('b', null, s.primary), ' ', s.primaryDir ? dirBadge(s.primaryDir) : ''] : '–')))))) : h('p', { class: 'muted' }, T('hist.noRuns')))));
  return root;
}

// ---------- SETTINGS ----------
let settingsTab = 'general';
/** Push notifications on this device (off by default; enabling asks the browser for permission). */
const pushSupported = () => window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64ToBytes = (s) => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
function pushCard() {
  const card = h('div', { class: 'card section-gap' }, h('h3', null, T('push.title')));
  if (!pushSupported()) { card.append(h('p', { class: 'muted' }, T(window.isSecureContext ? 'push.unsupported' : 'push.needHttps'))); return card; }
  const state = h('span', { class: 'badge' }), toggle = h('input', { type: 'checkbox', style: 'width:auto;height:auto' }), testBtn = h('button', { class: 'btn', hidden: true }, T('push.sendTest'));
  const setState = (on) => { toggle.checked = on; testBtn.hidden = !on; state.replaceChildren(h('span', { class: `dot ${on ? 'good' : ''}` }), T(on ? 'twofa.on' : 'twofa.off')); };
  const getSub = async () => { const reg = await navigator.serviceWorker.getRegistration('/'); return reg ? reg.pushManager.getSubscription() : null; };
  getSub().then((sub) => setState(!!sub)).catch(() => setState(false));
  toggle.onchange = async () => {
    try {
      if (toggle.checked) {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') { setState(false); toast(T('push.denied'), true); return; }
        const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
        const { key } = await api('/push/key');
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
        await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON(), lang } });
        setState(true); toast(T('push.enabled'));
      } else {
        const sub = await getSub();
        if (sub) { await api('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }); await sub.unsubscribe(); }
        setState(false);
      }
    } catch (e) { setState(false); toast(T('push.failed') + ' ' + (e.message || ''), true); }
  };
  testBtn.onclick = async () => { try { await api('/push/test', { method: 'POST' }); toast(T('push.testSent')); } catch (e) { toast(TE(e.message), true); } };
  card.querySelector('h3').append(state);
  card.append(h('label', { class: 'inline-check' }, toggle, h('b', null, T('push.toggle'))), h('p', { class: 'hint' }, T('push.hint')), h('div', { class: 'actions', style: 'margin-top:8px' }, testBtn));
  return card;
}
/** Version card: installed and latest version, and the update itself where the app can do it. */
function updateCard() {
  const box = h('div', { class: 'card' }, h('h3', null, T('upd.title')), h('p', { class: 'muted' }, T('loading')));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const draw = (d, busy) => {
    const cmd = d.mode === 'docker' ? 'docker compose pull && docker compose up -d' : 'update';
    box.replaceChildren(...[h('h3', null, T('upd.title')),
      h('div', { class: 'kvrow' },
        h('div', null, h('span', { class: 'muted small' }, T('upd.current')), h('b', null, d.current)),
        h('div', null, h('span', { class: 'muted small' }, T('upd.latest')), h('b', null, d.latest || '–'),
          d.latest ? h('span', { class: 'badge', style: 'margin-left:8px' }, h('span', { class: `dot ${d.available ? 'warn' : 'good'}` }), T(d.available ? 'upd.available' : 'upd.upToDate')) : null)),
      d.error ? h('p', { class: 'err small' }, T('upd.checkFailed') + ' ' + d.error) : null,
      busy ? h('p', { class: 'hint', role: 'status' }, busy) : h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => load(true) }, T('upd.check')),
        d.available && d.mode === 'self' ? h('button', { class: 'btn primary', onclick: () => start(d) }, T('upd.now', { v: d.latest })) : null),
      d.state?.error && !busy ? h('p', { class: 'err small' }, T('upd.failed') + ' ' + d.state.error) : null,
      d.available && d.mode !== 'self' ? h('p', { class: 'hint' }, T('upd.hint.' + d.mode), ' ', h('code', null, cmd)) : null,
      d.checked ? h('p', { class: 'hint' }, T('upd.checked', { ts: fmtTs(d.checked) })) : null].filter(Boolean));
  };
  const load = (force) => api('/update' + (force ? '?check=1' : '')).then((d) => { draw(d); if (d.state?.running) follow(d); }).catch((e) => box.replaceChildren(h('h3', null, T('upd.title')), h('p', { class: 'err' }, TE(e.message))));
  // waits until the server comes back with a different version, then reloads the page
  const follow = async (d) => {
    for (let i = 0; i < 200; i++) {
      await wait(2000);
      let st = null;
      try { st = await fetch('/api/auth/state').then((r) => r.json()); } catch { draw(d, T('upd.step.restart')); continue; }
      if (st.version && st.version !== d.current) { location.reload(); return; }
      let u = null;
      try { u = await api('/update'); } catch { continue; }
      if (u.state.error) { draw(u); return; }
      draw(d, T('upd.step.' + (u.state.step || 'fetch')));
    }
  };
  const start = async (d) => {
    if (!confirm(T('upd.confirm', { v: d.latest }))) return;
    try { await api('/update', { method: 'POST' }); draw(d, T('upd.step.fetch')); follow(d); }
    catch (e) { toast(TE(e.message), true); }
  };
  load(false);
  return box;
}
/** The 2FA section in "My account". */
function twofaCard() {
  const tf = me.twofa || {};
  const card = h('div', { class: 'card section-gap' }, h('h3', null, T('twofa.title'), h('span', { class: 'badge' }, h('span', { class: `dot ${tf.enabled ? 'good' : 'warn'}` }), T(tf.enabled ? 'twofa.on' : 'twofa.off'))));
  const askPassword = (title, fn) => { const pw = h('input', { type: 'password', autocomplete: 'current-password', required: true }); const f = h('form', { class: 'form' }, h('label', { class: 'wide' }, T('acc.current'), pw)); openDialog(title, f, () => fn(pw.value)); };
  const setupDialog = (password) => { const dlg = h('dialog', { class: 'ticket-dlg' }, h('h2', null, T('twofa.setup.title'))); dlg.append(twofaSetup({ password, withRemember: false, onDone: () => { dlg.close(); render(); } }), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => dlg.close() }, T('cancel')))); dlg.addEventListener('close', () => { dlg.remove(); render(); }); document.body.append(dlg); dlg.showModal(); };
  if (!tf.enabled) card.append(h('p', { class: 'muted' }, T('twofa.off.text')), h('button', { class: 'btn primary', onclick: () => setupDialog(null) }, T('twofa.enable')));
  else card.append(h('p', { class: 'muted' }, T('twofa.on.text', { n: tf.recoveryLeft })), h('div', { class: 'actions', style: 'margin-top:0' },
    h('button', { class: 'btn', onclick: () => askPassword(T('twofa.recovery.new'), async (pw) => { const r = await api('/auth/2fa/recovery', { method: 'POST', body: { password: pw } }); setTimeout(() => { const d2 = h('dialog', { class: 'ticket-dlg' }, h('h2', null, T('twofa.recovery.title')), h('p', { class: 'muted' }, T('twofa.recovery.text')), h('div', { class: 'codes' }, r.recovery.map((c) => h('code', null, c))), h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => d2.close() }, T('twofa.recovery.done')))); d2.addEventListener('close', () => { d2.remove(); api('/auth/state').then((st) => { me = st.user; render(); }); }); document.body.append(d2); d2.showModal(); }, 50); }) }, T('twofa.recovery.new')),
    h('button', { class: 'btn', onclick: () => askPassword(T('twofa.change'), async (pw) => { setTimeout(() => setupDialog(pw), 50); }) }, T('twofa.change')),
    h('button', { class: 'btn', onclick: async () => { await api('/auth/2fa/forget-devices', { method: 'POST' }); toast(T('twofa.devices.forgotten')); } }, T('twofa.devices.forget')),
    !tf.required ? h('button', { class: 'btn danger', onclick: () => askPassword(T('twofa.disable'), async (pw) => { const r = await api('/auth/2fa/disable', { method: 'POST', body: { password: pw } }); me = r.user; render(); }) }, T('twofa.disable')) : null));
  return card;
}
async function viewSettings() {
  const root = h('div', null, h('div', { class: 'muted' }, T('loading')));
  const [{ settings: s, providers, classes, loginBgs, appBgs, themes, accents, mailReady, aiModels, aiDefaultModel }, groups, instruments] = await Promise.all([api('/settings'), api('/groups'), api('/instruments')]);
  usersCache = null;
  const save = async (patch, msg = T('saved')) => {
    try { await api('/settings', { method: 'PUT', body: patch }); toast(msg); await loadMarket(); return true; }
    catch (e) { toast(TE(e.message), true); return false; }
  };
  const field = (label, input, hint) => h('label', null, label, input, hint ? h('span', { class: 'muted' }, hint) : null);
  const num = (name, value, attrs = {}) => h('input', { type: 'number', name, value, step: 'any', ...attrs });
  const formData = (f) => Object.fromEntries(new FormData(f));
  const provOptions = (sel, allowEmpty, emptyLabel, kind = 'daily') => [allowEmpty ? h('option', { value: '', selected: !sel }, emptyLabel) : null, ...providers.filter((p) => p[kind]).map((p) => h('option', { value: p.id, selected: p.id === sel }, p.name))];
  const tzList = h('datalist', { id: 'tzlist' }, (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : []).map((z) => h('option', { value: z })));

  /** "Live trading": where the menu item leads – the user's own broker page. */
  const liveCard = () => {
    const lv = s.live || {};
    const ack = h('input', { type: 'checkbox', name: 'ack', checked: !!lv.ack });
    const on = h('input', { type: 'checkbox', name: 'enabled', checked: !!lv.enabled });
    const f = h('form', { class: 'form' },
      field(T('live.settings.name'), h('input', { type: 'text', name: 'brokerName', value: lv.brokerName || '', maxlength: 40, placeholder: 'XTB, Scalable…' })),
      field(T('live.settings.url'), h('input', { type: 'url', name: 'brokerUrl', value: lv.brokerUrl || '', placeholder: 'https://…', pattern: 'https://.+' })),
      h('label', { class: 'inline-check wide' }, ack, T('live.ack')),
      h('label', { class: 'inline-check wide' }, on, T('live.settings.enabled')),
      h('div', null, h('button', { class: 'btn primary' }, T('save'))));
    f.onsubmit = async (e) => {
      e.preventDefault(); const d = formData(f);
      if (await save({ live: { brokerName: d.brokerName, brokerUrl: d.brokerUrl, ack: d.ack === 'on', enabled: d.enabled === 'on' } })) { await refreshFlags(); render(); }
    };
    return h('div', { class: 'card section-gap' }, h('h3', null, T('live.settings.title'), h('span', { class: 'badge' }, T('ai.exp'))), f, h('p', { class: 'hint' }, T('live.settings.hint')));
  };
  const panes = {
    general() {
      const f = h('form', { class: 'form' },
        field(T('set.uiLang'), h('select', { name: 'ui' }, ['auto', 'pl', 'de', 'en'].map((l) => h('option', { value: l, selected: l === langPref }, l === 'auto' ? T('set.auto') : T('lang.' + l)))), T('set.uiLang.hint')),
        h('div', { class: 'fieldlike' }, h('span', null, T('set.scheme')), schemeSwitch(), h('span', { class: 'muted' }, T('set.scheme.hint'))),
        isSuper() ? field(T('set.mailLang'), h('select', { name: 'mail' }, ['pl', 'de', 'en'].map((l) => h('option', { value: l, selected: l === (s.notify.lang || lang) }, T('lang.' + l)))), T('set.mailLang.hint')) : null,
        h('div', null, h('button', { class: 'btn primary' }, T('save'))));
      f.onsubmit = async (e) => { e.preventDefault(); const d = formData(f); if (isSuper()) await save({ notify: { lang: d.mail } }); setLang(d.ui); };
      // account: e-mail and password change
      const acc = h('form', { class: 'form' },
        field(T('auth.username'), h('input', { type: 'text', value: me.username, disabled: true })),
        field(T('acc.email'), h('input', { type: 'email', name: 'email', value: me.email || '', autocomplete: 'email' }), T('acc.email.hint')),
        field(T('acc.current'), h('input', { type: 'password', name: 'current', autocomplete: 'current-password' })),
        field(T('acc.new'), h('input', { type: 'password', name: 'password', autocomplete: 'new-password', minlength: 8 }), T('auth.rules')),
        h('div', null, h('button', { class: 'btn primary' }, T('save'))));
      acc.onsubmit = async (e) => {
        e.preventDefault(); const d = formData(acc);
        try { const r = await api('/account', { method: 'PUT', body: { email: d.email, ...(d.password ? { current: d.current, password: d.password } : {}) } }); me = r.user; toast(T('saved')); render(); }
        catch (ex) { toast(TE(ex.message), true); }
      };
      // appearance: theme, backgrounds and custom-theme images (for everyone)
      // appearance: everyone has their own theme, accent colour and side figures
      const lk = s.look;
      const preview = (kind, id) => h('span', { class: `bgprev ${kind}-${id}` }, kind === 'lbg' ? h('span', { class: 'authbg' }, h('i'), h('i'), h('i')) : null);
      const radios = (name, list, cur, kind) => h('div', { class: 'bgpick' }, list.map((id) => h('label', { class: 'bgopt' }, h('input', { type: 'radio', name, value: id, checked: id === cur }), preview(kind, id), h('span', null, T((kind === 'thm' ? 'theme.' : 'bg.') + id)))));
      const normalBox = h('div', { hidden: lk.theme !== 'normal' }, h('div', { class: 'k muted small', style: 'margin:14px 0 6px' }, T('look.appBg')), radios('appBg', appBgs, lk.appBg, 'abg'));
      const slotRow = (slot) => {
        const has = lk.custom?.[slot];
        const file = h('input', { type: 'file', accept: 'image/png,image/webp,image/gif,image/jpeg', style: 'height:auto;padding:5px', onchange: async (e) => {
          const fl = e.target.files[0]; if (!fl) return;
          if (fl.size > 5 * 1024 * 1024) { toast(T('err.fileTooBig'), true); return; }
          try { const body = await cutBackdrop(fl); const r = await fetch(`/api/look/${slot}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body }); const dd = await r.json(); if (!r.ok) throw new Error(dd.error); lookCfg = dd.look; applyLook(); toast(T('saved')); render(); }
          catch (ex) { toast(TE(ex.message), true); }
        } });
        return h('label', null, T('theme.slot.' + slot), file, has ? h('span', { class: 'sharerow' }, h('img', { src: `/api/look/${slot}?v=${has.v}`, alt: '', style: 'height:44px;border-radius:4px' }),
          h('button', { type: 'button', class: 'btn sm danger', onclick: async () => { const r = await api(`/look/${slot}`, { method: 'DELETE' }); lookCfg = r.look; applyLook(); render(); } }, T('delete'))) : null);
      };
      const customBox = h('div', { class: 'form', style: 'margin-top:14px', hidden: lk.theme !== 'custom' }, slotRow('left'), slotRow('right'), h('p', { class: 'hint wide' }, T('theme.custom.hint')));
      const look = h('form', null, h('div', { class: 'k muted small', style: 'margin-bottom:6px' }, T('theme.title')), radios('theme', themes, lk.theme, 'thm'),
        h('div', { class: 'k muted small', style: 'margin:14px 0 6px' }, T('look.accent')),
        h('div', { class: 'swatches' }, ['', ...(accents || [])].map((c) => h('label', { class: 'swatch', title: c || T('look.accent.default') },
          h('input', { type: 'radio', name: 'accent', value: c, checked: c === (lk.accent || '') }), c ? h('span', { style: `background:${c}` }) : h('span', { class: 'auto' }, 'A')))),
        h('p', { class: 'hint', style: 'margin:6px 0 0' }, T('look.accent.hint')), normalBox, customBox,
        h('div', { class: 'actions' }, h('button', { class: 'btn primary' }, T('save'))));
      look.onchange = (e) => { if (e.target.name === 'theme') { normalBox.hidden = e.target.value !== 'normal'; customBox.hidden = e.target.value !== 'custom'; } };
      look.onsubmit = async (e) => { e.preventDefault(); const d = formData(look); const patch = { theme: d.theme, accent: d.accent || '', appBg: d.appBg || lk.appBg }; if (await save({ look: patch })) { lookCfg = { ...lookCfg, ...patch }; applyLook(); render(); } };
      // the sign-in screen is the same for everyone and always plain; an administrator picks its background
      let signin = null;
      if (isAdmin()) {
        signin = h('form', null, radios('loginBg', loginBgs, s.appearance.loginBg, 'lbg'), h('div', { class: 'actions' }, h('button', { class: 'btn primary' }, T('save'))));
        signin.onsubmit = async (e) => { e.preventDefault(); const d = formData(signin); if (await save({ appearance: { loginBg: d.loginBg } })) { loginBg = d.loginBg; render(); } };
      }
      return h('div', null,
        h('div', { class: 'card' }, h('h3', null, T('set.tab.general')), f, h('p', { class: 'hint' }, `KumoDesk ${status?.version || ''}`)),
        h('div', { class: 'card section-gap' }, h('h3', null, T('acc.title'), h('span', { class: 'muted small' }, T(me.super ? 'user.role.super' : 'user.role.' + me.role))), acc),
        twofaCard(),
        pushCard(),
        liveCard(),
        h('div', { class: 'card section-gap' }, h('h3', null, T('look.title')), look, h('p', { class: 'hint' }, T('look.personal'))),
        signin ? h('div', { class: 'card section-gap' }, h('h3', null, T('look.loginBg')), signin, h('p', { class: 'hint' }, T('look.hint'))) : '');
    },
    logs() {
      const box = h('div', { class: 'card' });
      let cat = '', usr = '', rows = [], cats = [], done = false;
      const LV = { info: 'good', warn: 'warn', error: 'crit' };
      const load = async (more) => {
        const q = new URLSearchParams({ limit: '100' }); if (cat) q.set('category', cat); if (usr) q.set('user', usr); if (more && rows.length) q.set('before', rows.at(-1).id);
        const d = await api('/logs?' + q); cats = d.categories; rows = more ? rows.concat(d.rows) : d.rows; done = d.rows.length < 100; draw();
      };
      const csv = () => { const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`; const txt = ['time,level,category,user,event', ...rows.map((r) => [r.ts, r.level, r.category, r.user || 'system', T('log.' + r.code, r.params)].map(esc).join(','))].join('\n');
        const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/csv' })), download: 'kumodesk-logs.csv' }); a.click(); };
      const draw = () => box.replaceChildren(
        h('h3', null, T('set.tab.logs'), h('span', { class: 'sharerow' },
          h('select', { style: 'width:auto', onchange: (e) => { cat = e.target.value; load(); } }, h('option', { value: '' }, T('log.cat.all')), cats.map((c) => h('option', { value: c, selected: c === cat }, T('log.cat.' + c)))),
          isAdmin() ? h('select', { style: 'width:auto', onchange: (e) => { usr = e.target.value; load(); } }, h('option', { value: '' }, T('log.user.all')), h('option', { value: 'system', selected: usr === 'system' }, T('log.user.system')),
            (usersCache || []).map((u) => h('option', { value: u.id, selected: String(u.id) === usr }, u.username))) : null,
          h('button', { class: 'btn sm', onclick: csv }, 'CSV'))),
        rows.length ? h('div', { class: 'tablewrap' }, h('table', { class: 'logtable' },
          h('thead', null, h('tr', null, [T('log.time'), T('log.category'), isAdmin() ? T('auth.username') : null, T('log.event'), isAdmin() ? 'IP' : null].filter(Boolean).map((x) => h('th', null, x)))),
          h('tbody', null, rows.map((r) => h('tr', null, h('td', { class: 'muted small nowrap' }, h('span', { class: `dot ${LV[r.level] || ''}`, style: 'display:inline-block;margin-right:7px', title: r.level }), fmtTs(r.ts)),
            h('td', { class: 'small' }, T('log.cat.' + r.category)), isAdmin() ? h('td', { class: 'small' }, r.user || T('log.user.system')) : null, h('td', null, T('log.' + r.code, r.params)),
            isAdmin() ? h('td', { class: 'muted small' }, r.ip || '') : null))))) : h('p', { class: 'muted' }, T('log.none')),
        !done ? h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => load(true) }, T('log.more'))) : '');
      (isAdmin() && !usersCache ? api('/users').then((u) => { usersCache = u; }) : Promise.resolve()).then(() => load()).catch((e) => box.replaceChildren(h('div', { class: 'err' }, TE(e.message))));
      return box;
    },
    users() {
      const box = h('div', null, h('div', { class: 'muted' }, T('loading')));
      const userDialog = (u) => {
        // new account: either a password typed here, or an e-mailed invitation where the person sets their own
        const canInvite = !!mailReady;
        const passInput = h('input', { type: 'password', name: 'password', required: !u, minlength: 8, autocomplete: 'new-password', placeholder: u ? T('usr.password.keep') : '' });
        const passField = field(T('auth.password'), passInput, T('auth.rules'));
        const langField = field(T('usr.inviteLang'), h('select', { name: 'lang' }, ['pl', 'de', 'en'].map((l) => h('option', { value: l, selected: l === lang }, T('lang.' + l)))), T('usr.invite.hint'));
        langField.hidden = true;
        const modeSel = h('select', { name: 'mode', onchange: () => { const inv = modeSel.value === 'invite'; passField.hidden = inv; passInput.required = !inv; passInput.disabled = inv; langField.hidden = !inv; f.elements.email.required = inv; } },
          h('option', { value: 'password' }, T('usr.mode.password')), h('option', { value: 'invite', disabled: !canInvite }, T('usr.mode.invite')));
        const modeField = u ? null : field(T('usr.mode'), modeSel, canInvite ? null : T('usr.mode.invite.off'));
        const f = h('form', { class: 'form' },
          field(T('auth.username'), h('input', { type: 'text', name: 'username', value: u?.username || '', required: true, disabled: !!u, minlength: 3, maxlength: 32, autocomplete: 'off' })),
          field(T('usr.role'), h('select', { name: 'role', disabled: !!u?.super }, ['user', 'admin'].map((r) => h('option', { value: r, selected: r === (u?.role || 'user') }, T('user.role.' + r))))),
          field(T('acc.email'), h('input', { type: 'email', name: 'email', value: u?.email || '', autocomplete: 'off' })),
          modeField, passField, langField,
          u?.twofa?.enabled ? h('label', { class: 'inline-check wide' }, h('input', { type: 'checkbox', name: 'reset2fa' }), T('usr.reset2fa')) : null);
        dialog(u ? T('usr.edit', { name: u.username }) : T('usr.add'), f, async () => {
          const d = formData(f);
          await api(u ? `/users/${u.id}` : '/users', { method: u ? 'PUT' : 'POST', body: u ? { ...(u.super ? {} : { role: d.role }), email: d.email, reset2fa: d.reset2fa === 'on', ...(d.password ? { password: d.password } : {}) } : d.mode === 'invite' ? { username: d.username, role: d.role, email: d.email, invite: true, lang: d.lang } : { username: d.username, role: d.role, email: d.email, password: d.password } });
        }, T('usr.hint'));
      };
      api('/users').then((list) => {
        box.replaceChildren(h('div', { class: 'card' }, h('h3', null, T('set.tab.users'), h('button', { class: 'btn sm', onclick: () => userDialog(null) }, '+ ' + T('usr.add'))),
          h('div', { class: 'tablewrap' }, h('table', null,
            h('thead', null, h('tr', null, [T('auth.username'), T('usr.status'), T('usr.role'), T('acc.email'), '2FA', T('usr.created'), ''].map((x) => h('th', null, x)))),
            h('tbody', null, list.map((u) => h('tr', null,
              h('td', null, h('span', { class: 'nowrap' }, h('span', { class: 'avatar', style: 'margin-right:8px' }, u.username.slice(0, 1).toUpperCase()), h('b', null, u.username), u.id === me.id ? h('span', { class: 'name' }, T('usr.you')) : null, u.invited ? h('span', { class: 'badge', style: 'margin-left:8px' }, h('span', { class: 'dot warn' }), T('usr.invited')) : null)),
              h('td', { class: 'nowrap small' }, h('span', { class: `dot ${u.online ? 'good' : 'off'}`, style: 'display:inline-block;margin-right:6px' }),
                u.online ? [T('usr.online'), h('span', { class: 'muted' }, ' · ' + u.devices.join(', '))] : h('span', { class: 'muted', title: u.lastSeen ? fmtTs(u.lastSeen) : '' }, u.lastSeen ? T('usr.lastSeen', { ts: fmtTs(u.lastSeen) }) : T('usr.offline'))),
              h('td', null, T(u.super ? 'user.role.super' : 'user.role.' + u.role)), h('td', { class: 'muted' }, u.email || '–'), h('td', null, h('span', { class: 'badge' }, h('span', { class: `dot ${u.twofa.enabled ? 'good' : 'warn'}` }), T(u.twofa.enabled ? 'twofa.on' : 'twofa.off'))), h('td', { class: 'muted small' }, fmtTs(u.created)),
              h('td', { class: 'nowrap' }, u.super && u.id !== me.id ? null : [h('button', { class: 'btn sm', onclick: () => userDialog(u) }, T('edit')), ' '],
                u.invited ? [h('button', { class: 'btn sm', onclick: async (e) => { e.target.disabled = true; try { await api(`/users/${u.id}/invite`, { method: 'POST' }); toast(T('usr.resent')); } catch (err) { toast(TE(err.message), true); } e.target.disabled = false; } }, T('usr.resend')), ' '] : null,
                u.id !== me.id && !u.super ? h('button', { class: 'btn sm danger', onclick: async () => { if (!confirm(T('usr.confirmDelete', { name: u.username }))) return; try { await api(`/users/${u.id}`, { method: 'DELETE' }); render(); } catch (e) { toast(TE(e.message), true); } } }, T('delete')) : null)))))),
          h('p', { class: 'hint' }, T('usr.info'))));
      }).catch((e) => box.replaceChildren(h('div', { class: 'card err' }, TE(e.message))));
      return box;
    },
    data() {
      const f = h('form', { class: 'form' },
        field(T('set.provider'), h('select', { name: 'provider' }, provOptions(s.data.provider))),
        field(T('set.fallback'), h('select', { name: 'fallbackProvider' }, provOptions(s.data.fallbackProvider, true, T('set.none')))),
        field(T('set.tdKey'), h('input', { type: 'password', name: 'twelvedataKey', value: '', placeholder: s.data.twelvedataKeySet ? T('set.keySaved') : '', autocomplete: 'new-password' }), s.data.twelvedataKeySet ? T('set.keySaved.hint') : null),
        field(T('set.stooqKey'), h('input', { type: 'password', name: 'stooqKey', value: '', placeholder: s.data.stooqKeySet ? T('set.keySaved') : '', autocomplete: 'new-password' }), s.data.stooqKeySet ? T('set.keySaved.hint') : null),
        field(T('set.eodhdKey'), h('input', { type: 'password', name: 'eodhdKey', value: '', placeholder: s.data.eodhdKeySet ? T('set.keySaved') : '', autocomplete: 'new-password' }), s.data.eodhdKeySet ? T('set.keySaved.hint') : null),
        field(T('set.finnhubKey'), h('input', { type: 'password', name: 'finnhubKey', value: '', placeholder: s.data.finnhubKeySet ? T('set.keySaved') : '', autocomplete: 'new-password' }), s.data.finnhubKeySet ? T('set.keySaved.hint') : null),
        field(T('set.liveProvider'), h('select', { name: 'liveProvider' }, provOptions(s.data.liveProvider, true, T('set.liveProvider.same'), 'live')), T('set.liveProvider.hint')),
        field(T('set.liveSeconds'), num('liveSeconds', s.data.liveSeconds, { min: 5, max: 600, step: 1 })),
        field(T('set.years'), num('historyYears', s.data.historyYears, { min: 2, max: 10, step: 1 }), T('set.years.hint')),
        h('div', null, h('button', { class: 'btn primary' }, T('save'))));
      f.onsubmit = async (e) => { e.preventDefault(); const d = formData(f); d.historyYears = Number(d.historyYears); d.liveSeconds = Number(d.liveSeconds); if (await save({ data: d })) render(); };
      const tf = h('form', { class: 'form' },
        field(T('set.provider'), h('select', { name: 'provider' }, provOptions(s.data.provider))),
        field(T('set.symbol'), h('input', { type: 'text', name: 'symbol', value: TEST_SYMBOL[s.data.provider] || 'EURUSD=X', required: true }), T('set.symbol.hint')),
        h('div', null, h('button', { class: 'btn' }, T('set.testFetch'))));
      const out = h('p', { class: 'hint' });
      // every source writes symbols its own way – switch the example with the source
      tf.elements.provider.onchange = (e) => { tf.elements.symbol.value = TEST_SYMBOL[e.target.value] || ''; };
      tf.onsubmit = async (e) => {
        e.preventDefault(); out.textContent = '…';
        try { const r = await api('/providers/test', { method: 'POST', body: formData(tf) }); out.textContent = T('set.testOk', { n: r.bars, date: r.last?.date, close: fmtPrice(r.last?.c) }); }
        catch (err) { out.textContent = T('set.testFail') + ' ' + TE(err.message); }
      };
      return h('div', null,
        h('div', { class: 'card' }, h('h3', null, T('set.tab.data')), f,
          h('ul', { class: 'hint' }, providers.map((p) => h('li', null, h('b', null, p.name), ' – ', T('provider.' + p.id))))),
        h('div', { class: 'card section-gap' }, h('h3', null, T('set.testTitle')), tf, out));
    },
    analysis() {
      const f = h('form', { class: 'form' },
        field('Tenkan-sen', num('tenkan', s.ichimoku.tenkan, { min: 2, step: 1 })), field('Kijun-sen', num('kijun', s.ichimoku.kijun, { min: 2, step: 1 })),
        field('Senkou Span B', num('senkou', s.ichimoku.senkou, { min: 2, step: 1 })), field(T('set.shift'), num('shift', s.ichimoku.shift, { min: 2, step: 1 })),
        field('ATR', num('atr', s.ichimoku.atr, { min: 2, step: 1 })),
        field(T('set.dirThreshold'), num('dirThreshold', s.scoring.dirThreshold, { min: 1, max: 9, step: 1 }), T('set.dirThreshold.hint')),
        field(T('set.strongCurrency'), num('strongCurrency', s.scoring.strongCurrency, { min: 0.5, max: 8, step: 0.5 }), T('set.strongCurrency.hint')),
        field(T('set.h4'), h('select', { name: 'h4enabled' }, h('option', { value: '1', selected: s.h4.enabled }, T('set.h4.on')), h('option', { value: '0', selected: !s.h4.enabled }, T('set.h4.off'))), T('set.h4.hint')),
        field(T('set.sessions'), h('select', { name: 'sessionsEnabled' }, h('option', { value: '1', selected: s.sessions.enabled }, T('set.h4.on')), h('option', { value: '0', selected: !s.sessions.enabled }, T('set.h4.off'))), T('set.sessions.hint')),
        field(T('set.extWarn'), num('extWarn', s.scoring.extWarn, { min: 0.5, step: 0.1 })), field(T('set.extMax'), num('extMax', s.scoring.extMax, { min: 0.5, step: 0.1 })),
        h('div', null, h('button', { class: 'btn primary' }, T('save')), ' ',
          h('button', { class: 'btn', type: 'button', onclick: async () => { if (await save({ ichimoku: { tenkan: 9, kijun: 26, senkou: 52, shift: 26, atr: 14 }, scoring: { dirThreshold: 4, strongCurrency: 2, extWarn: 2, extMax: 3 } })) render(); } }, T('set.defaults'))));
      f.onsubmit = async (e) => {
        e.preventDefault(); const d = formData(f); for (const k in d) d[k] = Number(d[k]);
        const { dirThreshold, strongCurrency, extWarn, extMax, h4enabled, sessionsEnabled, ...ich } = d;
        if (await save({ ichimoku: ich, scoring: { dirThreshold, strongCurrency, extWarn, extMax }, h4: { enabled: h4enabled === 1 }, sessions: { enabled: sessionsEnabled === 1 } })) render();
      };
      return h('div', { class: 'card' }, h('h3', null, T('set.tab.analysis')), f, h('p', { class: 'hint' }, T('set.analysis.hint')));
    },
    groups() {
      const st = Object.fromEntries((status?.groups || []).map((g) => [g.id, g]));
      const table = h('div', { class: 'tablewrap' }, h('table', null,
        h('thead', null, h('tr', null, [T('grp.name'), T('grp.close'), T('grp.tz'), T('grp.delay'), T('grp.count'), T('grp.next'), T('grp.last'), ''].map((x) => h('th', null, x)))),
        h('tbody', null, groups.map((g) => h('tr', null,
          h('td', null, h('b', null, g.name), g.enabled ? '' : h('span', { class: 'name' }, T('disabled'))),
          h('td', { class: 'num' }, g.close_time), h('td', null, g.timezone, h('span', { class: 'name' }, st[g.id]?.localTime || '')), h('td', { class: 'num' }, g.delay_min + ' min'),
          h('td', { class: 'num' }, instruments.filter((i) => i.group_id === g.id && i.enabled).length),
          h('td', { class: 'small' }, fmtTs(st[g.id]?.nextRun)), h('td', { class: 'small muted' }, g.last_run_at ? `${fmtTs(g.last_run_at)} · ${g.last_status}` : '–'),
          h('td', { class: 'nowrap' },
            h('button', { class: 'btn sm', onclick: () => startRefresh(g.id) }, T('grp.runNow')), ' ',
            h('button', { class: 'btn sm', onclick: () => groupDialog(g) }, T('edit')), ' ',
            h('button', { class: 'btn sm danger', onclick: async () => { if (!confirm(T('grp.confirmDelete', { name: g.name }))) return; try { await api(`/groups/${g.id}`, { method: 'DELETE' }); render(); } catch (e) { toast(TE(e.message), true); } } }, T('delete'))))))));
      return h('div', { class: 'card' }, h('h3', null, T('set.tab.groups'), h('button', { class: 'btn sm', onclick: () => groupDialog(null) }, '+ ' + T('grp.add'))), table, h('p', { class: 'hint' }, T('grp.hint')));
    },
    updates() { return updateCard(); },
    ai() {
      const a = s.ai || {};
      const prov = h('select', { name: 'provider', onchange: () => hints() }, ['anthropic', 'openai'].map((p) => h('option', { value: p, selected: p === a.provider }, T('ai.provider.' + p))));
      const model = h('input', { type: 'text', name: 'model', value: a.model || '', list: 'ai-models', maxlength: 80, autocomplete: 'off' });
      const dl = h('datalist', { id: 'ai-models' });
      const hints = () => { dl.replaceChildren(...(aiModels[prov.value] || []).map((m) => h('option', { value: m }))); model.placeholder = aiDefaultModel[prov.value] || ''; };
      hints();
      const out = h('span', { class: 'small' });
      const rules = h('div', { class: 'wide chksum chk-CAUTION', hidden: a.control !== 'autonomous' }, T('ai.autonomy.rules'));
      const keyField = (name, label) => field(T(label), h('input', { type: 'password', name, value: '', autocomplete: 'new-password', placeholder: a[name + 'Set'] ? T('set.keySaved') : '' }), a[name + 'Set'] ? T('set.keySaved.hint') : null);
      const f = h('form', { class: 'form' },
        h('label', { class: 'inline-check wide' }, h('input', { type: 'checkbox', name: 'enabled', checked: !!a.enabled }), T('ai.enabled')),
        field(T('ai.provider'), prov), field(T('ai.model'), model, T('ai.model.hint')), dl,
        keyField('anthropicKey', 'ai.key.anthropic'), keyField('openaiKey', 'ai.key.openai'),
        field(T('ai.control'), h('select', { name: 'control', onchange: (e) => { rules.hidden = e.target.value !== 'autonomous'; } }, ['read', 'confirm', 'auto', 'autonomous'].map((c) => h('option', { value: c, selected: c === a.control }, T('ai.control.' + c)))), T('ai.control.hint')),
        rules,
        field(T('ai.dailyLimit'), num('dailyLimit', a.dailyLimit ?? 60, { min: 1, max: 1000, step: 1 })),
        field(T('ai.maxAutoTrades'), num('maxAutoTrades', a.maxAutoTrades ?? 3, { min: 0, max: 20, step: 1 }), T('ai.maxAutoTrades.hint')),
        h('label', { class: 'inline-check wide' }, h('input', { type: 'checkbox', name: 'allowUsers', checked: !!a.allowUsers }), T('ai.allowUsers')),
        h('label', { class: 'inline-check wide' }, h('input', { type: 'checkbox', name: 'autoRun', checked: !!a.autoRun }), T('ai.autoRun')),
        h('div', { class: 'wide sharerow' }, h('button', { class: 'btn primary' }, T('save')), h('button', { type: 'button', class: 'btn', onclick: async (e) => {
          e.target.disabled = true; out.textContent = '…';
          try { const r = await api('/ai/test', { method: 'POST' }); out.textContent = T('ai.test.ok', { provider: r.provider === 'openai' ? 'ChatGPT' : 'Claude', model: r.model }); out.className = 'small good'; }
          catch (err) { out.textContent = T('ai.test.fail') + ' ' + TE(err.message); out.className = 'small err'; }
          e.target.disabled = false;
        } }, T('ai.test')), out));
      f.onsubmit = async (e) => {
        e.preventDefault(); const d = formData(f);
        const body = { enabled: d.enabled === 'on', provider: d.provider, model: d.model, control: d.control, dailyLimit: Number(d.dailyLimit), maxAutoTrades: Number(d.maxAutoTrades), allowUsers: d.allowUsers === 'on', autoRun: d.autoRun === 'on', anthropicKey: d.anthropicKey, openaiKey: d.openaiKey };
        if (await save({ ai: body })) { await refreshFlags(); render(); }
      };
      return h('div', null, h('div', { class: 'card' }, h('h3', null, T('ai.title'), h('span', { class: 'badge' }, T('ai.exp'))), f),
        h('div', { class: 'card section-gap' }, h('h3', null, T('ai.about.title')), h('ul', { class: 'hint' }, ['exp', 'api', 'data', 'can', 'cost'].map((k) => h('li', null, T('ai.about.' + k))))));
    },
    instruments() {
      const gname = Object.fromEntries(groups.map((g) => [g.id, g]));
      const cats = [...new Set(instruments.map((i) => i.category))];
      const collapsed = JSON.parse(store.get('kd.catClosed') || '[]');
      const wrap = h('div');
      const toggleCat = async (cat, enabled) => {
        try { await api('/categories/toggle', { method: 'POST', body: { category: cat, enabled } }); await loadMarket(); toast(T('saved')); render(); }
        catch (e) { toast(TE(e.message), true); }
      };
      for (const cat of cats) {
        const list = instruments.filter((i) => i.category === cat), on = list.filter((i) => i.enabled).length;
        const closed = collapsed.includes(cat);
        const table = h('div', { class: 'tablewrap', hidden: closed }, h('table', null,
          h('thead', null, h('tr', null, ['ID', T('ins.name'), T('ins.group'), T('ins.symbol'), T('ins.lastFetch'), T('ins.active'), ''].map((x) => h('th', null, x)))),
          h('tbody', null, list.map((i) => {
            const prov = i.provider || s.data.provider;
            return h('tr', null, h('td', null, h('b', null, i.id)), h('td', null, instName(i)),
              h('td', null, gname[i.group_id] ? `${gname[i.group_id].name} (${gname[i.group_id].close_time})` : '–'),
              h('td', { class: 'small' }, `${i.symbols[prov] || i.autoSymbols?.[prov] || '—'}`, h('span', { class: 'name' }, prov)),
              h('td', { class: 'small ' + (i.last_error ? 'err' : 'muted'), title: i.last_error || '' }, i.last_error ? T('ins.error') : fmtTs(i.last_fetch_at)),
              h('td', null, h('input', { type: 'checkbox', checked: i.enabled, onchange: async (e) => { try { await api(`/instruments/${encodeURIComponent(i.id)}`, { method: 'PUT', body: { enabled: e.target.checked } }); await loadMarket(); render(); } catch (err) { toast(TE(err.message), true); } } })),
              h('td', { class: 'nowrap' }, i.canEdit ? [h('button', { class: 'btn sm', onclick: () => instrumentDialog(i) }, T('edit')), ' ',
                h('button', { class: 'btn sm danger', onclick: async () => { if (!confirm(T('ins.confirmDelete', { id: i.id }))) return; try { await api(`/instruments/${encodeURIComponent(i.id)}`, { method: 'DELETE' }); await loadMarket(); render(); } catch (err) { toast(TE(err.message), true); } } }, T('delete'))] : null));
          }))));
        wrap.append(h('div', { class: 'card catcard' },
          h('div', { class: 'cathead' },
            h('button', { class: 'catname', 'aria-expanded': String(!closed), onclick: () => { const c = new Set(collapsed); closed ? c.delete(cat) : c.add(cat); store.set('kd.catClosed', JSON.stringify([...c])); render(); } },
              h('span', { class: 'caret' }, closed ? '▸' : '▾'), catName(cat)),
            h('span', { class: 'muted small' }, T('cat.count', { on, total: list.length })),
            h('span', { class: 'chips' },
              h('button', { class: 'chip' + (on === list.length ? ' on' : ''), onclick: () => toggleCat(cat, true) }, T('cat.enableAll')),
              h('button', { class: 'chip' + (on === 0 ? ' on' : ''), onclick: () => toggleCat(cat, false) }, T('cat.disableAll')))),
          table));
      }
      return h('div', null,
        h('div', { class: 'actions', style: 'margin:0 0 12px' }, h('button', { class: 'btn primary', onclick: () => instrumentDialog(null) }, '+ ' + T('ins.add')), h('button', { class: 'btn', onclick: () => importDialog() }, T('ins.import')), h('span', { class: 'hint', style: 'margin:0' }, T('ins.hint'))),
        h('p', { class: 'hint', style: 'margin:0 0 12px' }, T('ins.own')),
        wrap);
    },
    notify() {
      const f = h('form', { class: 'form' },
        field(T('ntf.mode'), h('select', { name: 'mode' }, ['off', 'alerts', 'report'].map((m) => h('option', { value: m, selected: m === s.notify.mode }, T('ntf.mode.' + m))))),
        field(T('ntf.positions'), h('select', { name: 'positions' }, ['off', 'changes', 'always'].map((m) => h('option', { value: m, selected: m === s.notify.positions }, T('ntf.positions.' + m))))),
        field(T('ntf.minGrade'), h('select', { name: 'minGrade' }, ['A', 'B', 'C'].map((g) => h('option', { value: g, selected: g === s.notify.minGrade }, g)))),
        h('div', { class: 'wide sharerow' }, h('button', { type: 'button', class: 'btn', onclick: () => { f.elements.host.value = 'smtp.gmail.com'; f.elements.port.value = 587; f.elements.security.value = 'starttls'; toast(T('smtp.gmail.filled')); } }, T('smtp.gmail')), h('span', { class: 'muted small' }, T('smtp.gmail.hint'))),
        field(T('smtp.host'), h('input', { type: 'text', name: 'host', value: s.smtp.host, placeholder: 'smtp.example.com' })),
        field(T('smtp.port'), num('port', s.smtp.port, { min: 1, max: 65535, step: 1 })),
        field(T('smtp.security'), h('select', { name: 'security' }, ['starttls', 'tls', 'none'].map((m) => h('option', { value: m, selected: m === s.smtp.security }, T('smtp.security.' + m))))),
        field(T('smtp.user'), h('input', { type: 'text', name: 'user', value: s.smtp.user, autocomplete: 'off' })),
        field(T('smtp.pass'), h('input', { type: 'password', name: 'pass', placeholder: s.smtp.passSet ? T('smtp.pass.keep') : '', autocomplete: 'new-password' }), T('smtp.pass.hint')),
        field(T('smtp.auth'), h('select', { name: 'auth' }, ['password', 'oauth2'].map((m) => h('option', { value: m, selected: m === s.smtp.auth }, T('smtp.auth.' + m))))),
        field(T('smtp.oauthClientId'), h('input', { type: 'text', name: 'oauthClientId', value: s.smtp.oauthClientId, autocomplete: 'off' })),
        field(T('smtp.oauthClientSecret'), h('input', { type: 'password', name: 'oauthClientSecret', placeholder: s.smtp.oauthSecretSet ? T('smtp.pass.keep') : '', autocomplete: 'new-password' })),
        h('div', { class: 'wide sharerow' },
          h('span', { class: 'badge' }, h('span', { class: `dot ${s.smtp.oauthConnected ? 'good' : ''}` }), T(s.smtp.oauthConnected ? 'smtp.google.connected' : 'smtp.google.notConnected')),
          h('button', { type: 'button', class: 'btn', onclick: async () => { if (!(await submit())) return; try { const r = await api('/google/start'); location.href = r.url; } catch (e) { toast(TE(e.message), true); } } }, T('smtp.google.connect')),
          s.smtp.oauthConnected ? h('button', { type: 'button', class: 'btn danger', onclick: async () => { await api('/google/disconnect', { method: 'POST' }); render(); } }, T('smtp.google.disconnect')) : null,
          h('span', { class: 'muted small' }, T('smtp.google.hint', { url: `${location.origin}/api/auth/google/callback` }))),
        field(T('smtp.from'), h('input', { type: 'text', name: 'from', value: s.smtp.from, placeholder: 'KumoDesk <kumodesk@example.com>' })),
        h('label', { class: 'wide' }, T('smtp.to'), h('input', { type: 'text', name: 'to', value: s.smtp.to, placeholder: 'me@example.com, other@example.com' })),
        h('div', { class: 'wide actions' }, h('button', { class: 'btn primary' }, T('save')),
          h('button', { class: 'btn', type: 'button', onclick: async (e) => {
            if (!(await submit())) return;
            e.target.disabled = true;
            try { await api('/settings/test-smtp', { method: 'POST', body: { lang } }); toast(T('smtp.testOk')); }
            catch (err) { toast(T('smtp.testFail') + ' ' + TE(err.message), true); }
            e.target.disabled = false;
          } }, T('smtp.test'))));
      const submit = async () => {
        const d = formData(f); const { mode, minGrade, positions, ...smtp } = d; smtp.port = Number(smtp.port);
        return save({ notify: { mode, minGrade, positions }, smtp });
      };
      f.onsubmit = async (e) => { e.preventDefault(); if (await submit()) render(); };
      return h('div', { class: 'card' }, h('h3', null, T('set.tab.notify')), f, h('p', { class: 'hint' }, T('ntf.hint')));
    },
    capital() {
      const box = h('div', null, h('div', { class: 'muted' }, T('loading')));
      api('/capital').then((c) => {
        capitalCfg = c.capital; currentEquity = c.stats.equity;
        const st = c.stats;
        const f = h('form', { class: 'form' },
          field(T('cap.start'), num('start', c.capital.start, { min: 0, step: 'any' }), T('cap.start.hint')),
          field(T('cap.currency'), h('input', { type: 'text', name: 'currency', value: c.capital.currency, maxlength: 6 })),
          field(T('cap.defaultRisk'), num('defaultRisk', c.capital.defaultRisk, { min: 0.05, max: 100, step: 0.05 })),
          h('div', null, h('button', { class: 'btn primary' }, T('save'))));
        f.onsubmit = async (e) => { e.preventDefault(); const d = formData(f); if (await save({ capital: { start: Number(d.start), currency: d.currency, defaultRisk: Number(d.defaultRisk) } })) render(); };
        const tone = (v) => (v == null || v === 0 ? 'none' : v > 0 ? 'good' : 'crit');
        const stat = (k, v, sub, tn) => h('div', { class: `card tile tone-${tn || 'none'}` }, h('div', { class: 'k' }, h('span', { class: 'dot' }), T(k)), h('div', { class: 'v' }, v), h('div', { class: 's' }, sub || ''));
        const tiles = h('div', { class: 'grid captiles' },
          stat('cap.t.start', money(st.start, 0)),
          stat('cap.t.equity', money(st.equity, 0), st.returnPct != null ? `${signed(st.returnPct, 2)}%` : '', tone(st.profit)),
          stat('cap.t.profit', (st.profit > 0 ? '+' : '') + money(st.profit, 0), T('cap.t.profit.sub', { n: st.trades }), tone(st.profit)),
          stat('cap.t.avg', st.avgPnl != null ? (st.avgPnl > 0 ? '+' : '') + money(st.avgPnl) : '–', st.avgR != null ? T('cap.t.avg.sub', { r: signed(st.avgR, 2) }) : '', tone(st.avgPnl)),
          stat('cap.t.winRate', st.winRate != null ? st.winRate + '%' : '–', T('cap.t.winRate.sub', { w: st.wins, l: st.losses })),
          stat('cap.t.pf', st.profitFactor != null ? String(st.profitFactor) : '–', T('cap.t.pf.sub', { win: st.avgWin != null ? money(st.avgWin, 0) : '–', loss: st.avgLoss != null ? money(st.avgLoss, 0) : '–' })),
          stat('cap.t.dd', st.maxDrawdownPct + '%', T('cap.t.dd.sub', { best: st.best != null ? money(st.best, 0) : '–', worst: st.worst != null ? money(st.worst, 0) : '–' }), st.maxDrawdownPct > 10 ? 'warn' : 'none'),
          stat('cap.t.open', c.openRisk + '%', T('cap.t.open.sub', { n: c.openPositions })));
        const originCard = st.origins?.ai?.trades ? h('div', { class: 'card section-gap' }, h('h3', null, T('cap.origin.title')),
          ['manual', 'ai'].map((o) => h('div', { class: 'airow' }, h('b', null, T('cap.origin.' + o)), h('span', null, T('cap.origin.line', { n: st.origins[o].trades, avg: st.origins[o].avgR != null ? signed(st.origins[o].avgR, 2) : '–', pnl: (st.origins[o].pnl > 0 ? '+' : '') + money(st.origins[o].pnl, 0) }))))) : '';
        const charts = c.trades.length ? h('div', { class: 'grid two section-gap' },
          h('div', { class: 'card' }, h('h3', null, T('cap.chart.equity'), h('span', { class: 'muted small' }, capitalCfg.currency)), h('div', { html: equityChart(c.curve, st.start) }), h('p', { class: 'hint' }, T('cap.chart.equity.hint'))),
          h('div', { class: 'card' }, h('h3', null, T('cap.chart.trades'), h('span', { class: 'muted small' }, capitalCfg.currency)), h('div', { html: tradeBars(c.trades) }), h('p', { class: 'hint' }, T('cap.chart.trades.hint'))),
          h('div', { class: 'card', style: 'grid-column:1/-1' }, h('h3', null, T('cap.chart.instruments'), h('span', { class: 'muted small' }, capitalCfg.currency)),
            h('div', { class: 'bars' }, c.byInstrument.slice(0, 14).map((b) => { const mx = Math.max(...c.byInstrument.map((z) => Math.abs(z.pnl)), 1); const pct = Math.min(50, Math.abs(b.pnl) / mx * 50);
              return h('div', { class: 'bar-row', style: 'grid-template-columns:90px 1fr 130px', title: T('cap.nTrades', { n: b.trades }) }, h('span', { class: 'lbl' }, b.id),
                h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill' + (b.pnl < 0 ? ' neg' : ''), style: b.pnl < 0 ? `right:50%;width:${pct}%` : `left:50%;width:${pct}%` })), h('span', { class: 'num right' }, money(b.pnl, 0))); }))))
          : h('div', { class: 'card section-gap' }, h('p', { class: 'muted' }, T('cap.noTrades')));
        const table = c.trades.length ? h('div', { class: 'card section-gap' }, h('h3', null, T('cap.table'), h('span', { class: 'muted small' }, T('cap.nTrades', { n: c.trades.length }))),
          h('div', { class: 'tablewrap' }, h('table', null,
            h('thead', null, h('tr', null, [T('pf.opened'), T('close.date'), T('col.instrument'), T('col.dir'), T('pf.risk'), T('pf.entry'), T('close.stop0'), T('close.exit'), T('close.resultR'), T('close.resultMoney'), '%', T('cap.equityAfter'), ''].map((x) => h('th', null, x)))),
            h('tbody', null, [...c.trades].reverse().map((t) => h('tr', null,
              h('td', { class: 'muted small nowrap' }, t.opened || '–'), h('td', { class: 'small nowrap' }, t.closed), h('td', { class: 'nowrap' }, h('a', { href: `#/i/${encodeURIComponent(t.instrument_id)}` }, h('b', null, t.instrument_id)), ' ', originBadge(t.origin)), h('td', null, dirBadge(t.direction)),
              h('td', { class: 'num' }, t.risk_pct + '%'), h('td', { class: 'num' }, t.entry != null ? fmtPrice(t.entry) : '–'), h('td', { class: 'num' }, t.stop_initial != null ? fmtPrice(t.stop_initial) : '–'), h('td', { class: 'num' }, t.exit != null ? fmtPrice(t.exit) : '–'),
              h('td', { class: 'num' }, t.r != null ? signed(t.r, 2) + ' R' : '–'),
              h('td', { class: 'num nowrap' }, h('span', { class: `dot ${t.pnl > 0 ? 'good' : t.pnl < 0 ? 'crit' : ''}`, style: 'display:inline-block;margin-right:6px' }), (t.pnl > 0 ? '+' : '') + money(t.pnl)),
              h('td', { class: 'num' }, t.pnlPct != null ? signed(t.pnlPct, 2) + '%' : '–'), h('td', { class: 'num' }, money(t.equity, 0)),
              h('td', { class: 'nowrap' }, h('button', { class: 'btn sm iconbtn', title: T('share.trade'), 'aria-label': T('share.trade'), onclick: () => shareTradeDialog(t),
                html: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M18 8a3 3 0 1 0-2.8-4 3 3 0 0 0 0 1.6L8.6 9.2a3 3 0 1 0 0 5.6l6.6 3.6A3 3 0 1 0 16 16.7l-6.5-3.6a3 3 0 0 0 0-2.2L16 7.3A3 3 0 0 0 18 8z" fill="currentColor"/></svg>' }), ' ',
                h('button', { class: 'btn sm danger', onclick: async () => { if (!confirm(T('cap.confirmDelete', { id: t.instrument_id }))) return; await api(`/trades/${t.id}`, { method: 'DELETE' }); render(); } }, T('delete'))))))))) : null;
        box.replaceChildren(h('div', { class: 'card' }, h('h3', null, T('set.tab.capital')), f, h('p', { class: 'hint' }, T('cap.hint'))), h('div', { class: 'section-gap' }, tiles), originCard, charts, table || '');
      }).catch((e) => box.replaceChildren(h('div', { class: 'card err' }, TE(e.message))));
      return box;
    },
    risk() {
      const f = h('form', { class: 'form' },
        field(T('risk.maxTotal'), num('maxTotal', s.risk.maxTotal, { min: 0.1, step: 0.1 })),
        field(T('risk.maxCurrency'), num('maxCurrency', s.risk.maxCurrency, { min: 0.1, step: 0.1 })),
        field(T('risk.maxPosition'), num('maxPosition', s.risk.maxPosition, { min: 0.05, step: 0.05 })),
        h('div', null, h('button', { class: 'btn primary' }, T('save'))));
      f.onsubmit = async (e) => { e.preventDefault(); const d = formData(f); for (const k in d) d[k] = Number(d[k]); if (await save({ risk: d })) render(); };
      return h('div', { class: 'card' }, h('h3', null, T('set.tab.risk')), f, h('p', { class: 'hint' }, T('risk.hint')));
    },
  };

  function groupDialog(g) {
    const days = String(g?.days || '1,2,3,4,5').split(',');
    const f = h('form', { class: 'form' },
      field(T('grp.name'), h('input', { type: 'text', name: 'name', value: g?.name || '', required: true })),
      field(T('grp.close'), h('input', { type: 'time', name: 'close_time', value: g?.close_time || '17:00', required: true })),
      field(T('grp.tz'), h('input', { type: 'text', name: 'timezone', value: g?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone, list: 'tzlist', required: true })),
      field(T('grp.delay'), num('delay_min', g?.delay_min ?? 15, { min: 0, max: 600, step: 1 }), T('grp.delay.hint')),
      h('label', { class: 'wide' }, T('grp.days'), h('div', { class: 'days' }, [1, 2, 3, 4, 5, 6, 7].map((d) => h('label', null, h('input', { type: 'checkbox', name: 'day', value: d, checked: days.includes(String(d)), style: 'width:auto' }), T('day.' + d))))),
      h('label', { class: 'inline-check' }, h('input', { type: 'checkbox', name: 'enabled', checked: g ? g.enabled : true }), T('grp.enabled')));
    dialog(g ? T('grp.edit') : T('grp.add'), f, async () => {
      const fd = new FormData(f);
      const body = { name: fd.get('name'), close_time: fd.get('close_time'), timezone: fd.get('timezone'), delay_min: Number(fd.get('delay_min')), days: fd.getAll('day').join(','), enabled: fd.get('enabled') === 'on' };
      await api(g ? `/groups/${g.id}` : '/groups', { method: g ? 'PUT' : 'POST', body });
    });
  }

  function instrumentDialog(i) {
    const f = h('form', { class: 'form' },
      field('ID', h('input', { type: 'text', name: 'id', value: i?.id || '', required: true, disabled: !!i, placeholder: 'BTCUSD' })),
      field(T('ins.name'), h('input', { type: 'text', name: 'name', value: i?.name || '' })),
      field(T('ins.class'), h('select', { name: 'class' }, classes.map((c) => h('option', { value: c, selected: c === (i?.class || 'other') }, T('class.' + c))))),
      field(T('ins.category'), h('input', { type: 'text', name: 'category', value: i?.category || '', list: 'catlist', maxlength: 30, placeholder: 'crypto' }), T('ins.category.hint')),
      field(T('ins.group'), h('select', { name: 'group_id' }, groups.map((g) => h('option', { value: g.id, selected: g.id === i?.group_id }, `${g.name} – ${g.close_time} ${g.timezone}`))), T('ins.group.hint')),
      field(T('ins.base'), h('input', { type: 'text', name: 'base', value: i?.base || '', maxlength: 5 })),
      field(T('ins.quote'), h('input', { type: 'text', name: 'quote', value: i?.quote || '', maxlength: 5 }), T('ins.fx.hint')),
      field(T('ins.provider'), h('select', { name: 'provider' }, provOptions(i?.provider, true, T('ins.provider.default')))),
      ...providers.map((p) => field(T('ins.symbolFor', { name: p.name }), h('input', { type: 'text', name: 'sym_' + p.id, value: i?.symbols?.[p.id] || '' }))),
      h('label', { class: 'inline-check' }, h('input', { type: 'checkbox', name: 'enabled', checked: i ? i.enabled : true }), T('ins.active')));
    dialog(i ? T('ins.edit', { id: i.id }) : T('ins.add'), f, async () => {
      const fd = new FormData(f);
      const body = { id: fd.get('id'), name: fd.get('name'), class: fd.get('class'), category: fd.get('category') || fd.get('class'), group_id: Number(fd.get('group_id')), base: fd.get('base'), quote: fd.get('quote'), provider: fd.get('provider'), enabled: fd.get('enabled') === 'on', symbols: Object.fromEntries(providers.map((p) => [p.id, fd.get('sym_' + p.id)])) };
      await api(i ? `/instruments/${encodeURIComponent(i.id)}` : '/instruments', { method: i ? 'PUT' : 'POST', body });
      await loadMarket();
    }, T('ins.dialog.hint'));
  }

  function importDialog() {
    const f = h('form', { class: 'form' },
      h('label', { class: 'wide' }, T('imp.text'), h('textarea', { name: 'text', rows: 9, required: true, placeholder: 'VWCE.DE;Vanguard FTSE All-World\nBTC-EUR;Bitcoin\nAAPL' })),
      field(T('ins.category'), h('input', { type: 'text', name: 'category', list: 'catlist', required: true, maxlength: 30, value: 'scalable' })),
      field(T('ins.class'), h('select', { name: 'class' }, classes.filter((c) => c !== 'fx').map((c) => h('option', { value: c, selected: c === 'stock' }, T('class.' + c))))),
      field(T('ins.group'), h('select', { name: 'group_id' }, groups.map((g) => h('option', { value: g.id }, `${g.name} – ${g.close_time} ${g.timezone}`)))),
      field(T('set.provider'), h('select', { name: 'provider' }, provOptions(s.data.provider))),
      h('label', { class: 'inline-check' }, h('input', { type: 'checkbox', name: 'enabled', checked: true }), T('ins.active')));
    dialog(T('ins.import'), f, async () => {
      const fd = new FormData(f);
      const r = await api('/instruments/import', { method: 'POST', body: { text: fd.get('text'), category: fd.get('category'), class: fd.get('class'), group_id: Number(fd.get('group_id')), provider: fd.get('provider'), enabled: fd.get('enabled') === 'on' } });
      await loadMarket();
      setTimeout(() => toast(T('imp.done', { added: r.added, skipped: r.skipped, invalid: r.invalid.length })), 50);
    }, T('imp.hint'));
  }

  function dialog(title, form, onSave, hint) {
    const dlg = h('dialog', null, h('h2', null, title), form, hint ? h('p', { class: 'hint' }, hint) : null);
    const errEl = h('span', { class: 'err small' });
    form.append(h('div', { class: 'wide actions' }, h('button', { class: 'btn primary' }, T('save')), h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, T('cancel')), errEl));
    form.onsubmit = async (e) => { e.preventDefault(); try { await onSave(); dlg.close(); toast(T('saved')); render(); } catch (err) { errEl.textContent = TE(err.message); } };
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg); dlg.showModal();
  }

  const tabs = isSuper() ? ['general', 'users', 'capital', 'data', 'analysis', 'groups', 'instruments', 'notify', 'ai', 'risk', 'updates', 'logs']
    : isAdmin() ? ['general', 'users', 'capital', 'analysis', 'groups', 'instruments', 'risk'] : ['general', 'capital', 'instruments', 'risk'];
  if (!tabs.includes(settingsTab)) settingsTab = 'general';
  const body = h('div');
  const tabBar = h('div', { class: 'tabs' }, tabs.map((k) => h('button', { class: k === settingsTab ? 'on' : '', onclick: () => { settingsTab = k; render(); } }, T('set.tab.' + k))));
  body.append(panes[settingsTab]());
  const catList = h('datalist', { id: 'catlist' }, [...new Set(instruments.map((x) => x.category))].map((c) => h('option', { value: c })));
  root.replaceChildren(tzList, catList, tabBar, body);
  return root;
}

// ---------- AI AGENT (experimental) ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** What an agent action means, in words. */
function actLabel(a) {
  const p = { ...a.args };
  if (a.tool === 'watch_add') p.stage = p.stage ? T('watch.stage.' + p.stage) : T('ai.byAnalysis');
  else if (p.stage) p.stage = T('watch.stage.' + p.stage);
  if (p.direction) p.direction = T('dir.' + p.direction);
  if (p.level != null) p.level = fmtPrice(p.level);
  if (p.stop != null) p.stop = fmtPrice(p.stop);
  return T('ai.act.' + a.tool, p);
}
/** After the order is filled at the broker: record the position in KumoDesk, marked as coming from this idea. */
function openFromIdea(a) {
  if (a.used) return h('span', { class: 'muted small' }, T('ai.used'));
  const inst = market?.instruments?.find((x) => x.id === a.args.id);
  if (!inst) return null;
  return h('button', { class: 'btn sm', title: T('ai.openPosition.hint'), onclick: () => positionTicket(inst, inst, null, a) }, T('ai.openPosition'));
}
async function viewAi() {
  let st;
  try { st = await api('/ai/state'); } catch (e) { return h('div', { class: 'card err' }, TE(e.message)); }
  if (!st.available) return h('div', { class: 'card' }, h('h3', null, T('ai.title')), h('p', { class: 'muted' }, T('ai.off')), isSuper() ? h('a', { class: 'btn', href: '#/settings', onclick: () => { settingsTab = 'ai'; } }, T('set.tab.ai')) : null);
  const root = h('div', { class: 'aipage' });
  let busy = false, thinking = null;
  const reload = async () => { st = await api('/ai/state'); draw(); };
  const decide = async (a, d) => { try { await api(`/ai/actions/${a.id}/${d}`, { method: 'POST' }); await loadMarket(); await reload(); } catch (e) { toast(TE(e.message), true); await reload().catch(() => {}); } };
  const send = async (input) => {
    const text = input.value.trim();
    if (!text || busy) return;
    busy = true; thinking = text; input.value = ''; draw();
    try {
      const { run } = await api('/ai/chat', { method: 'POST', body: { message: text } });
      let r = null;
      for (let i = 0; i < 160 && !r; i++) {
        await sleep(1500);
        const s = await api(`/ai/runs/${run}`);
        if (s.status === 'done') r = s.result; else if (s.status === 'error') throw new Error(s.error.code);
      }
      if (!r) throw new Error('err.aiProvider');
      if (r.refusal) toast(T('ai.refusal', { cat: r.refusal }), true); else if (r.truncated) toast(T('ai.truncated'));
      if (r.actions.some((a) => a.status === 'done')) await loadMarket();
    } catch (e) { toast(TE(e.message), true); }
    busy = false; thinking = null;
    await reload();
  };
  function draw() {
    const input = h('textarea', { rows: 2, placeholder: T('ai.chat.placeholder'), maxlength: 2000, disabled: busy, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } } });
    const msgs = [...st.messages, ...(thinking ? [{ role: 'user', content: thinking, ts: new Date().toISOString(), source: 'chat' }] : [])];
    const bubble = (m) => h('div', { class: `aimsg ${m.role}` }, h('div', { class: 'small muted' }, m.role === 'user' ? me.username : 'AI', m.source === 'auto' ? ` · ${T('ai.auto')}` : '', ' · ', fmtTs(m.ts)), h('div', { class: 'aitext' }, m.content));
    const row = (a, buttons) => h('div', { class: 'airow' }, h('div', { class: 'grow' }, actLabel(a), a.tool === 'propose_trade' && a.args.rationale ? h('div', { class: 'muted small' }, a.args.rationale) : null), h('span', { class: 'muted small nowrap' }, fmtTs(a.ts)), buttons);
    root.replaceChildren(
      h('div', { class: 'card' }, h('h3', null, T('ai.title'), h('span', { class: 'badge' }, T('ai.exp'))),
        h('div', { class: 'muted small' }, `${st.provider === 'openai' ? 'ChatGPT' : 'Claude'} · ${st.model} · ${T('ai.control.short.' + st.control)} · ${T('ai.usage', { requests: st.usage.requests, limit: st.usage.limit, tokens: st.usage.tokens_in + st.usage.tokens_out })}`)),
      st.pending.length ? h('div', { class: 'card aipending' }, h('h3', null, T('ai.pending')), st.pending.map((a) => row(a, h('span', { class: 'nowrap' },
        h('button', { class: 'btn sm primary', onclick: () => decide(a, 'approve') }, T('ai.approve')), ' ', h('button', { class: 'btn sm', onclick: () => decide(a, 'reject') }, T('ai.reject')))))) : '',
      st.control === 'autonomous' ? h('div', { class: 'card chksum chk-CAUTION' }, h('b', null, T('ai.autonomy.on')), ' ', T('ai.autonomy.rules'),
        isSuper() ? h('div', { style: 'margin-top:8px' }, h('button', { class: 'btn sm', onclick: async () => { if (!confirm(T('ai.stopAutonomy.confirm'))) return; try { await api('/settings', { method: 'PUT', body: { ai: { control: 'confirm' } } }); toast(T('ai.stopAutonomy.done')); await reload(); } catch (e) { toast(TE(e.message), true); } } }, T('ai.stopAutonomy'))) : null) : '',
      st.proposals.some((a) => a.status === 'proposed') ? h('div', { class: 'card' }, h('h3', null, T('ai.proposals')), st.proposals.filter((a) => a.status === 'proposed').map((a) => row(a, h('span', { class: 'nowrap' },
        h('button', { class: 'btn sm primary', onclick: () => decide(a, 'accept') }, T('ai.accept')), ' ', h('button', { class: 'btn sm', onclick: () => decide(a, 'dismiss') }, T('ai.dismiss')))))) : '',
      st.proposals.some((a) => a.status === 'accepted') ? h('div', { class: 'card' }, h('h3', null, T('ai.accepted')), st.proposals.filter((a) => a.status === 'accepted').slice(0, 8).map((a) => row(a, h('span', { class: 'nowrap' }, h('span', { class: 'badge st-accepted' }, T(a.result?.auto ? 'ai.autoAccepted' : 'ai.status.accepted')), ' ', openFromIdea(a)))),
        liveCfg?.enabled && liveCfg.brokerUrl ? h('a', { class: 'small', href: '#/live' }, T('nav.live')) : null) : '',
      h('div', { class: 'card aichat' }, h('div', { class: 'aimsgs' }, msgs.length ? msgs.map(bubble) : h('p', { class: 'muted' }, T('ai.chat.empty')),
        thinking ? h('div', { class: 'aimsg assistant' }, h('div', { class: 'muted' }, T('ai.thinking'))) : ''),
        h('div', { class: 'aiinput' }, input, h('div', { class: 'aibtns' }, h('button', { class: 'btn primary', disabled: busy, onclick: () => send(input) }, T('ai.send')),
          h('button', { class: 'btn sm', disabled: busy || !st.messages.length, onclick: async () => { if (!confirm(T('ai.clear.confirm'))) return; await api('/ai/history', { method: 'DELETE' }); await reload(); } }, T('ai.clear')))),
        h('p', { class: 'hint' }, T('ai.disclaimer'))),
      st.recent.length ? h('div', { class: 'card' }, h('h3', null, T('ai.recent')), st.recent.map((a) => row(a, h('span', { class: `badge st-${a.status}` }, T('ai.status.' + a.status))))) : '');
    const box = root.querySelector('.aimsgs'); if (box) box.scrollTop = box.scrollHeight;
  }
  draw();
  return root;
}

// ---------- LIVE TRADING (experimental) ----------
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast(T('live.copied')); return; } catch { /* not a secure context, or refused */ }
  const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text; document.body.append(ta); ta.select();
  try { document.execCommand('copy'); toast(T('live.copied')); } catch { prompt(T('live.copyManual'), text); }
  ta.remove();
}
/** The instruction to paste into Claude in Chrome on the broker's page. It prepares the order and stops before the last click. */
function liveBrief(it) {
  const risk = it.risk, amount = capitalCfg.start > 0 ? T('live.brief.amount', { amount: money((currentEquity ?? capitalCfg.start) * risk / 100), risk }) : T('live.brief.risk', { risk });
  return T('live.brief', { broker: liveCfg.brokerName || new URL(liveCfg.brokerUrl).host, dir: T(it.dir === 'LONG' ? 'basic.buy' : 'basic.sell'), instrument: `${it.id}${it.name && it.name !== it.id ? ` (${it.name})` : ''}`, stop: fmtPrice(it.stop), amount, price: fmtPrice(it.price) });
}
/**
 * The broker in a window beside KumoDesk. We keep the handle, so that we can close the window when the job is done. A browser
 * only lets a page close a window it opened while that window still has its opener, which is why this mode is less isolated
 * than the plain "New tab" link (`noopener`): the broker's page could, technically, reach back to this window.
 */
function openBrokerWindow() {
  if (brokerWin && !brokerWin.closed) { brokerWin.focus(); return; }
  const w = Math.floor(screen.availWidth / 2), left = (screen.availLeft || 0) + screen.availWidth - w, top = screen.availTop || 0;
  const win = window.open('', 'kumobroker', `popup=yes,width=${w},height=${screen.availHeight},left=${left},top=${top}`);
  if (!win) { toast(T('live.popup.blocked'), true); return; }
  win.location.href = liveCfg.brokerUrl;
  brokerWin = win;
  render();
}
/** Shows that the broker window is open, closes it on request and notices when it was closed by hand. */
function brokerBar() {
  const bar = h('div', { class: 'brokerbar', hidden: true });
  const show = () => {
    const open = !!(brokerWin && !brokerWin.closed);
    bar.hidden = !open;
    bar.replaceChildren(h('span', null, '🟢 ', T('live.popup.open')), h('button', { class: 'btn sm', onclick: () => { brokerWin.close(); done(); } }, T('live.popup.close')));
  };
  const done = () => { brokerWin = null; show(); window.focus(); toast(T('live.popup.closed')); };
  show();
  const timer = setInterval(() => {
    if (!bar.isConnected) { clearInterval(timer); return; }
    if (brokerWin && brokerWin.closed) done();
  }, 1000);
  return bar;
}
async function viewLive() {
  if (!(liveCfg?.enabled && liveCfg.brokerUrl)) return h('div', { class: 'card' }, h('h3', null, T('live.title')), h('p', { class: 'muted' }, T('live.need')), h('a', { class: 'btn', href: '#/settings', onclick: () => { settingsTab = 'general'; } }, T('nav.settings')));
  const items = [];
  try {
    const w = await api('/watchlist');
    for (const x of w.items.filter((i) => i.stage === 'play')) {
      const a = market?.instruments?.find((y) => y.id === x.instrument_id);
      if (a?.ok && a.plan?.params?.stop != null && a.dir !== 'NEUTRAL') items.push({ id: a.id, name: instName(a), dir: a.dir, price: a.close, stop: a.plan.params.stop, risk: capitalCfg.defaultRisk || 1, src: 'watch' });
    }
  } catch { /* the list is optional here */ }
  if (aiOn) {
    try { for (const p of (await api('/ai/state')).proposals.filter((x) => x.status === 'accepted')) { const inst = market?.instruments?.find((y) => y.id === p.args.id); items.push({ id: p.args.id, name: inst ? instName(inst) : p.args.id, dir: p.args.direction, price: p.args.price, stop: p.args.stop, risk: p.args.risk_pct, src: p.result?.auto ? 'aiauto' : 'ai', note: p.args.rationale, idea: p }); } } catch { /* optional */ }
  }
  const name = liveCfg.brokerName || new URL(liveCfg.brokerUrl).host;
  const row = (it) => h('div', { class: 'airow' }, h('div', { class: 'grow' }, h('b', null, it.id), ' ', dirBadge(it.dir), ' ', h('span', { class: 'small' }, `${fmtPrice(it.price)} · ${T('ticket.stop')} ${fmtPrice(it.stop)} · ${it.risk}%`),
    h('span', { class: 'badge', style: 'margin-left:8px' }, T('live.src.' + it.src)), it.note ? h('div', { class: 'muted small' }, it.note) : null),
    h('span', { class: 'nowrap' }, h('button', { class: 'btn sm', onclick: () => copyText(liveBrief(it)) }, T('live.copy')), it.idea ? [' ', openFromIdea(it.idea)] : null));
  return h('div', null,
    h('div', { class: 'card livewarn' }, h('h3', null, T('live.title'), h('span', { class: 'badge' }, T('ai.exp'))), h('p', null, h('b', null, T('live.warn.title'))),
      h('ul', null, h('li', null, T('live.warn.1')), h('li', null, T('live.warn.2')), h('li', null, T('live.warn.3'))),
      h('span', { class: 'sharerow' }, h('button', { class: 'btn primary', onclick: openBrokerWindow }, T('live.open', { name }), ' ⧉'), h('a', { class: 'btn', href: liveCfg.brokerUrl, target: '_blank', rel: 'noopener noreferrer' }, T('live.openTab'), ' ↗')),
      h('p', { class: 'hint' }, T('live.popup.hint'), ' ', T('live.popup.trust')), brokerBar()),
    h('div', { class: 'card' }, h('h3', null, T('live.ideas'), items.length > 1 ? h('button', { class: 'btn sm', onclick: () => copyText(items.map(liveBrief).join('\n\n---\n\n')) }, T('live.copyAll')) : null),
      items.length ? items.map(row) : h('p', { class: 'muted' }, T('live.ideas.none')), h('p', { class: 'hint' }, T('live.hint'))));
}

// ---------- HOW TO USE / LEARN ----------
/** **bold** and [text](https://…) links; the text comes only from help.js and learn.js. */
function rich(text) {
  const el = h('span');
  let last = 0;
  for (const m of text.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g)) {
    if (m.index > last) el.append(text.slice(last, m.index));
    el.append(m[1] != null ? h('b', null, m[1]) : h('a', { href: m[3], target: '_blank', rel: 'noopener noreferrer' }, m[2]));
    last = m.index + m[0].length;
  }
  if (last < text.length) el.append(text.slice(last));
  return el;
}
/** A page of numbered sections with a table of contents (the guide and the learning section). */
function viewDoc(sections, titleKey, prefix) {
  const root = h('div', { class: 'help' });
  root.append(h('div', { class: 'card', style: 'margin-bottom:14px' }, h('h3', null, T(titleKey)),
    h('div', { class: 'chips' }, sections.map((sec, i) => h('button', { class: 'chip', onclick: () => document.getElementById(prefix + sec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, `${i + 1}. ${sec.title}`)))));
  sections.forEach((sec, i) => root.append(h('section', { class: 'card helpsec', id: prefix + sec.id },
    h('h2', null, `${i + 1}. ${sec.title}`),
    sec.body.map((b) => (Array.isArray(b) ? h('ul', null, b.map((li) => h('li', null, rich(li)))) : h('p', null, rich(b)))))));
  return root;
}
const viewHelp = () => viewDoc(HELP[lang] || HELP.en, 'help.title', 'help-');
const viewLearn = () => viewDoc(LEARN[lang] || LEARN.en, 'learn.title', 'learn-');

// ---------- SIGN-IN ----------
const TEST_SYMBOL = { yahoo: 'EURUSD=X', twelvedata: 'EUR/USD', stooq: 'eurusd', eodhd: 'EURUSD.FOREX' };
let prefillLogin = '';
let accDays = 14;      // portfolio: period of the algorithm-accuracy card
let sigPeriod = 'last'; // dashboard table: which "trade" qualifications to show
async function showAuth() {
  let st;
  try { st = await api('/auth/state'); } catch { st = { setup: false, user: null, appearance: { loginBg } }; }
  loginBg = st.appearance?.loginBg || loginBg;
  if (st.look) lookCfg = st.look;
  applyLook(!(st.user && !(st.user.twofa?.required && !st.user.twofa?.enabled))); // sign-in screens stay plain
  if (st.user) { me = st.user; if (needEnrol()) { showEnrol(); return false; } $('#auth').hidden = true; document.body.classList.remove('locked'); return true; }
  const setup = st.setup;
  const inviteToken = /^#\/invite\/([\w-]{20,})$/.exec(location.hash)?.[1];
  if (inviteToken && !setup) return showInvite(inviteToken, st);
  const err = h('div', { class: 'err small', role: 'alert' });
  const user = h('input', { type: 'text', name: 'username', autocomplete: 'username', required: true, minlength: setup ? 3 : 1, maxlength: setup ? 32 : 200, autofocus: true, value: prefillLogin });
  prefillLogin = '';
  const pass = h('input', { type: 'password', name: 'password', autocomplete: setup ? 'new-password' : 'current-password', required: true, minlength: setup ? 8 : 1 });
  const pass2 = h('input', { type: 'password', name: 'password2', autocomplete: 'new-password', required: true, minlength: 8 });
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'email' });
  const btn = h('button', { class: 'btn primary' }, T(setup ? 'auth.submit.setup' : 'auth.submit.login'));
  const code = h('input', { type: 'text', name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 12, placeholder: '123456' });
  const remember = h('input', { type: 'checkbox', name: 'remember', style: 'width:auto;height:auto' });
  const codeBox = h('div', { hidden: true, class: 'codebox' }, h('label', null, T('twofa.code'), code, h('span', { class: 'muted' }, T('twofa.code.hint'))),
    h('label', { class: 'inline-check' }, remember, T('twofa.remember')));
  let needCode = false;
  const userL = h('label', null, T(setup ? 'auth.username' : 'auth.login'), user), passL = h('label', null, T('auth.password'), pass);
  const title = h('h1', null, T(setup ? 'auth.setup.title' : 'auth.login.title')), lead = h('p', { class: 'muted' }, T(setup ? 'auth.setup.sub' : 'auth.login.sub'));
  // step 2: only the code from the authenticator app
  const back = h('button', { type: 'button', class: 'btn', hidden: true, onclick: () => showAuth() }, T('auth.back'));
  const stepTwo = () => {
    needCode = true; userL.hidden = true; passL.hidden = true; codeBox.hidden = false; back.hidden = false; code.required = true;
    title.textContent = T('twofa.title'); lead.textContent = T('auth.step2.sub'); btn.textContent = T('auth.submit.verify');
    code.focus();
  };
  const form = h('form', { class: 'authform' },
    userL, passL,
    codeBox,
    setup ? h('label', null, T('auth.password2'), pass2) : null,
    setup ? h('label', null, T('auth.email'), email, h('span', { class: 'muted' }, T('auth.email.hint'))) : null,
    err, btn, back,
    setup ? h('p', { class: 'hint' }, T('auth.rules')) : null);
  form.onsubmit = async (e) => {
    e.preventDefault(); err.textContent = '';
    if (setup && pass.value !== pass2.value) { err.textContent = T('auth.mismatch'); return; }
    btn.disabled = true;
    try {
      const r = await api(setup ? '/auth/setup' : '/auth/login', { method: 'POST', body: { username: user.value.trim(), password: pass.value, email: email.value.trim(), ...(needCode ? { code: code.value.trim(), remember: remember.checked } : {}) } });
      if (r.twofa) { stepTwo(); btn.disabled = false; return; }
      me = r.user;
      if (needEnrol()) { showEnrol(); btn.disabled = false; return; }
      $('#auth').hidden = true; document.body.classList.remove('locked');
      startApp();
    } catch (ex) { err.textContent = TE(ex.message); if (needCode) { code.value = ''; code.focus(); } else { pass.value = ''; pass.focus(); } }
    btn.disabled = false;
  };
  const langSel = h('select', { class: 'lang', 'aria-label': 'Language', onchange: (e) => { langPref = e.target.value; store.set('kd.lang', langPref); lang = langPref === 'auto' ? detectLang(navigator.languages || [navigator.language]) : resolveLang(langPref); showAuth(); } },
    ['auto', 'pl', 'de', 'en'].map((l) => h('option', { value: l, selected: l === langPref }, l === 'auto' ? 'Auto' : t(l, 'lang.' + l))));
  const el = $('#auth');
  el.className = `auth lbg-${loginBg}`;
  el.replaceChildren(
    h('div', { class: 'authbg', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('div', { class: 'authcard' },
      h('div', { class: 'authbrand', html: '<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="M3 21c5-9 9 2 13-6s7-6 13-8" fill="none" stroke="var(--line-tenkan)" stroke-width="3" stroke-linecap="round"/><path d="M3 27c6-5 10 1 14-3s7-3 12-5" fill="none" stroke="var(--line-kijun)" stroke-width="3" stroke-linecap="round"/></svg><span>KumoDesk</span>' }),
      title, lead,
      form,
      h('div', { class: 'authfoot' }, langSel, h('span', { class: 'muted small' }, st.version ? `v${st.version}` : ''))));
  el.hidden = false; document.body.classList.add('locked');
  setTimeout(() => user.focus(), 30);
  return false;
}
/** Invitation link: the invited person chooses a password for the account an administrator prepared. */
async function showInvite(token, st) {
  const el = $('#auth');
  const leave = () => { history.replaceState(null, '', location.pathname + '#/'); };
  const card = (...kids) => {
    el.className = `auth lbg-${loginBg}`;
    el.replaceChildren(h('div', { class: 'authbg', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      h('div', { class: 'authcard' }, h('div', { class: 'authbrand' }, h('span', null, 'KumoDesk')), ...kids,
        h('div', { class: 'authfoot' }, h('span', { class: 'muted small' }, st.version ? `v${st.version}` : ''))));
    el.hidden = false; document.body.classList.add('locked');
  };
  let info;
  try { info = await api(`/auth/invite/${token}`); }
  catch (e) {
    card(h('h1', null, T('invite.title')), h('p', { class: 'err' }, TE(e.message)),
      h('button', { class: 'btn', onclick: () => { leave(); showAuth(); } }, T('auth.submit.login')));
    return false;
  }
  const err = h('div', { class: 'err small', role: 'alert' });
  const user = h('input', { type: 'text', name: 'username', autocomplete: 'username', value: info.username, required: true, minlength: 3, maxlength: 32 });
  const email = h('input', { type: 'email', name: 'email', autocomplete: 'email', value: info.email || '', required: true });
  const pass = h('input', { type: 'password', name: 'password', autocomplete: 'new-password', required: true, minlength: 8 });
  const pass2 = h('input', { type: 'password', name: 'password2', autocomplete: 'new-password', required: true, minlength: 8 });
  const btn = h('button', { class: 'btn primary' }, T('invite.submit'));
  const form = h('form', { class: 'authform' },
    h('label', null, T('auth.username'), user), h('label', null, T('acc.email'), email),
    h('label', null, T('auth.password'), pass), h('label', null, T('auth.password2'), pass2), err, btn, h('p', { class: 'hint' }, T('invite.rules')));
  form.onsubmit = async (e) => {
    e.preventDefault(); err.textContent = '';
    if (pass.value !== pass2.value) { err.textContent = T('auth.mismatch'); return; }
    btn.disabled = true;
    try {
      const r = await api(`/auth/invite/${token}`, { method: 'POST', body: { username: user.value.trim(), email: email.value.trim(), password: pass.value, lang } });
      // saved: confirm, then back to the start page to sign in
      leave();
      card(h('h1', null, T('invite.done.title')), h('p', { role: 'status' }, T('invite.done.text', { name: r.username })),
        h('button', { class: 'btn primary', onclick: () => { prefillLogin = r.username; showAuth(); } }, T('auth.submit.login')));
    } catch (ex) { err.textContent = TE(ex.message); btn.disabled = false; }
  };
  card(h('h1', null, T('invite.title')), h('p', { class: 'muted' }, T('invite.sub', { name: info.username })), form);
  setTimeout(() => (email.value ? pass : email).focus(), 30);
  return false;
}
const needEnrol = () => !!me && me.twofa?.required && !me.twofa?.enabled;
/** 2FA enrolment form: QR code, secret, confirmation code, recovery codes. Returns a node; calls onDone when finished. */
function twofaSetup({ password = null, onDone, withRemember = true }) {
  const box = h('div', { class: 'twofa' }, h('div', { class: 'muted' }, T('loading')));
  api('/auth/2fa/begin', { method: 'POST', body: password ? { password } : {} }).then((d) => {
    const code = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, required: true, placeholder: '123456' });
    const remember = h('input', { type: 'checkbox', checked: true, style: 'width:auto;height:auto' });
    const err = h('div', { class: 'err small' });
    const form = h('form', { class: 'authform' },
      h('ol', { class: 'steps' }, h('li', null, T('twofa.step1')), h('li', null, T('twofa.step2')), h('li', null, T('twofa.step3'))),
      h('div', { class: 'qr', html: d.qr }),
      h('div', { class: 'muted small' }, T('twofa.manual')), h('code', { class: 'secret' }, d.secret.replace(/(.{4})/g, '$1 ').trim()),
      h('label', null, T('twofa.code'), code), withRemember ? h('label', { class: 'inline-check' }, remember, T('twofa.remember')) : null, err,
      h('button', { class: 'btn primary' }, T('twofa.enable')));
    form.onsubmit = async (e) => {
      e.preventDefault(); err.textContent = '';
      try {
        const r = await api('/auth/2fa/enable', { method: 'POST', body: { code: code.value.trim(), remember: withRemember && remember.checked } });
        me = r.user;
        box.replaceChildren(h('h2', { style: 'margin:0 0 6px;font-size:17px' }, T('twofa.recovery.title')), h('p', { class: 'muted' }, T('twofa.recovery.text')),
          h('div', { class: 'codes' }, r.recovery.map((c) => h('code', null, c))),
          h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => { navigator.clipboard?.writeText(r.recovery.join('\n')); toast(T('copied')); } }, T('copy')),
            h('button', { class: 'btn primary', type: 'button', onclick: () => onDone() }, T('twofa.recovery.done'))));
      } catch (ex) { err.textContent = TE(ex.message); code.value = ''; code.focus(); }
    };
    box.replaceChildren(form); setTimeout(() => code.focus(), 30);
  }).catch((e) => box.replaceChildren(h('div', { class: 'err' }, TE(e.message))));
  return box;
}
/** Mandatory 2FA setup right after the first sign-in to a new account. */
function showEnrol() {
  const el = $('#auth');
  el.className = `auth lbg-${loginBg}`;
  el.replaceChildren(h('div', { class: 'authbg', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('div', { class: 'authcard' }, h('h1', null, T('twofa.setup.title')), h('p', { class: 'muted' }, T('twofa.setup.sub')),
      twofaSetup({ onDone: () => { el.hidden = true; document.body.classList.remove('locked'); startApp(); } }),
      h('div', { class: 'authfoot' }, h('button', { class: 'btn sm', onclick: () => logout() }, T('user.logout')), h('span'))));
  el.hidden = false; document.body.classList.add('locked');
}
async function logout() { try { await api('/auth/logout', { method: 'POST' }); } catch { /* sign out anyway */ } me = null; market = null; status = null; location.hash = '#/'; showAuth(); }

// ---------- TRADE SHARING AND MESSAGES ----------
let usersCache = null;
async function otherUsers() { if (!usersCache) usersCache = await api('/users'); return usersCache.filter((u) => u.id !== me.id); }
function tradeCard(tr) {
  const cur = tr.currency || '';
  return h('div', { class: 'tradecard' },
    h('div', { class: 'pos-head' }, h('b', null, tr.instrument_id), dirBadge(tr.direction), tr.r != null ? h('span', { class: 'badge' }, `${signed(tr.r, 2)} R`) : null,
      tr.pnl != null ? h('span', { class: 'num' }, `${tr.pnl > 0 ? '+' : ''}${Number(tr.pnl).toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur}`) : null,
      tr.pnlPct != null ? h('span', { class: 'muted small' }, `${signed(tr.pnlPct, 2)}%`) : null),
    h('div', { class: 'muted small' }, `${tr.opened || '–'} → ${tr.closed} · ${T('pf.entry')} ${tr.entry != null ? fmtPrice(tr.entry) : '–'} · ${T('close.exit')} ${tr.exit != null ? fmtPrice(tr.exit) : '–'} · ${T('pf.risk')} ${tr.risk_pct}%`));
}
async function shareTradeDialog(tr) {
  const users = await otherUsers();
  if (!users.length) { toast(T('share.noUsers'), true); return; }
  const to = h('select', { name: 'to', required: true }, users.map((u) => h('option', { value: u.id }, u.username)));
  const body = h('textarea', { name: 'body', rows: 3, maxlength: 2000, placeholder: T('msg.placeholder'), style: 'font:inherit' });
  const form = h('form', { class: 'ticket' }, tradeCard({ ...tr, currency: capitalCfg.currency }),
    h('div', { class: 'form' }, h('label', null, T('share.to'), to), h('label', { class: 'wide' }, T('share.message'), body)));
  openDialog(T('share.trade.title'), form, async () => {
    await api('/messages', { method: 'POST', body: { to: Number(to.value), body: body.value, trade_id: tr.id } });
    toast(T('share.sent', { name: to.selectedOptions[0].textContent }));
  }, { saveLabel: T('share.send'), cls: 'ticket-dlg' });
}
const fmtSize = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' kB');
/** Message attachment: an image as a thumbnail with a preview dialog, other files as downloads. */
function fileView(f) {
  const url = `/api/files/${f.id}`;
  if (f.image) return h('button', { type: 'button', class: 'thumb', title: f.name, onclick: () => {
    const dlg = h('dialog', { class: 'lightbox' }, h('img', { src: url, alt: f.name }), h('div', { class: 'actions' }, h('span', { class: 'muted small grow' }, `${f.name} · ${fmtSize(f.size)}`),
      h('a', { class: 'btn', href: url, download: f.name }, T('file.download')), h('button', { class: 'btn primary', onclick: () => dlg.close() }, T('close'))));
    dlg.addEventListener('close', () => dlg.remove()); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); document.body.append(dlg); dlg.showModal();
  } }, h('img', { src: url, alt: f.name, loading: 'lazy' }));
  return h('a', { class: 'filechip', href: url, download: f.name }, h('span', { class: 'fileicon' }, '⬇'), h('span', { class: 'grow clip' }, f.name), h('span', { class: 'muted small' }, fmtSize(f.size)));
}
/** Uploads a file (up to 5 MB) and returns its descriptor. */
async function uploadFile(fl) {
  if (fl.size > 5 * 1024 * 1024) throw new Error('err.fileTooBig');
  const r = await fetch('/api/files', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(fl.name) }, body: fl });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || (r.status === 413 ? 'err.fileTooBig' : `HTTP ${r.status}`));
  return d;
}
async function viewMessages(target) {
  const root = h('div', null, h('div', { class: 'muted' }, T('loading')));
  const [{ threads, rooms }, users] = await Promise.all([api('/messages'), otherUsers()]);
  const byUser = Object.fromEntries(threads.map((x) => [x.user.id, x]));
  const order = [...threads.map((x) => x.user), ...users.filter((u) => !byUser[u.id]).map((u) => ({ id: u.id, username: u.username }))];
  const myRooms = rooms.filter((r) => r.member);
  if (!target.u && !target.r) { if (myRooms.length) target = { r: myRooms[0].id }; else if (order.length) target = { u: order[0].id }; }
  const preview = (last) => (last ? (last.body || (last.trade ? T('msg.trade') : last.file ? '📎 ' + last.file.name : '')) : T('msg.new'));
  const roomDialog = (room) => {
    const picked = new Set(room ? room.members : [me.id]);
    const all = [{ id: me.id, username: me.username }, ...users];
    const f = h('form', { class: 'form' }, h('label', { class: 'wide' }, T('room.name'), h('input', { type: 'text', name: 'name', value: room?.name || '', required: true, maxlength: 60 })),
      h('div', { class: 'wide' }, h('div', { class: 'k muted small', style: 'margin-bottom:6px' }, T('room.members')), h('div', { class: 'chips' }, all.map((u) => { const c = h('button', { type: 'button', class: 'chip' + (picked.has(u.id) ? ' on' : ''), onclick: () => { picked.has(u.id) ? picked.delete(u.id) : picked.add(u.id); c.classList.toggle('on'); } }, u.username); return c; }))));
    openDialog(room ? T('room.edit') : T('room.add'), f, async () => { await api(room ? `/rooms/${room.id}` : '/rooms', { method: room ? 'PUT' : 'POST', body: { name: f.elements.name.value, members: [...picked] } }); render(); });
  };
  const list = h('div', { class: 'card msglist' },
    h('h3', null, T('room.title'), isAdmin() ? h('button', { class: 'btn sm', onclick: () => roomDialog(null) }, '+ ' + T('room.add')) : null),
    rooms.length ? rooms.map((r) => h('div', { class: 'msguser' + (target.r === r.id ? ' on' : '') },
      h('a', { class: 'msguserlink', href: r.member ? `#/messages?r=${r.id}` : null }, h('span', { class: 'avatar room' }, '#'), h('span', { class: 'grow' }, h('b', null, r.name), h('div', { class: 'muted small clip' }, r.member ? preview(r.last) : T('room.notMember', { n: r.members.length })))),
      r.unread && target.r !== r.id ? h('span', { class: 'bellcount', style: 'position:static' }, r.unread) : null,
      isAdmin() ? [h('button', { class: 'btn sm', title: T('edit'), onclick: () => roomDialog(r) }, '✎'), h('button', { class: 'btn sm danger', title: T('delete'), onclick: async () => { if (!confirm(T('room.confirmDelete', { name: r.name }))) return; await api(`/rooms/${r.id}`, { method: 'DELETE' }); location.hash = '#/messages'; render(); } }, '✕')] : null))
      : h('p', { class: 'muted small' }, T(isAdmin() ? 'room.none.admin' : 'room.none')),
    h('h3', { style: 'margin-top:16px' }, T('msg.title')),
    order.length ? order.map((u) => h('a', { class: 'msguser' + (u.id === target.u ? ' on' : ''), href: `#/messages?u=${u.id}` },
      h('span', { class: 'avatar' }, u.username.slice(0, 1).toUpperCase()), h('span', { class: 'grow' }, h('b', null, u.username), h('div', { class: 'muted small clip' }, preview(byUser[u.id]?.last))),
      byUser[u.id]?.unread && u.id !== target.u ? h('span', { class: 'bellcount', style: 'position:static' }, byUser[u.id].unread) : null))
      : h('p', { class: 'muted' }, T('share.noUsers')));
  const panel = h('div', { class: 'card msgpanel' });
  if (target.u || target.r) {
    const base = target.r ? `/rooms/${target.r}/messages` : `/messages/${target.u}`;
    const d = await api(base);
    const title = target.r ? d.room.name : d.user.username;
    const who = (m) => (m.from_id === me.id ? T('msg.you') : target.r ? m.from : d.user.username);
    const box = h('div', { class: 'msgs' }, d.messages.length ? d.messages.map((m) => h('div', { class: 'msg' + (m.from_id === me.id ? ' mine' : '') },
      m.trade ? tradeCard(m.trade) : null, m.file ? fileView(m.file) : null, m.body ? h('div', { class: 'msgbody' }, m.body) : null,
      h('div', { class: 'muted small' }, `${who(m)} · ${fmtTs(m.ts)}`))) : h('p', { class: 'muted' }, T('msg.empty')));
    let pending = null;
    const input = h('textarea', { rows: 2, maxlength: 2000, placeholder: T('msg.placeholder'), style: 'font:inherit' });
    const attach = h('div', { class: 'pendingfile', hidden: true });
    const fileInput = h('input', { type: 'file', hidden: true, onchange: async (e) => {
      const fl = e.target.files[0]; e.target.value = ''; if (!fl) return;
      try { pending = await uploadFile(fl); attach.hidden = false; attach.replaceChildren(h('span', { class: 'fileicon' }, '📎'), h('span', { class: 'grow clip' }, `${pending.name} · ${fmtSize(pending.size)}`), h('button', { type: 'button', class: 'btn sm', onclick: () => { pending = null; attach.hidden = true; } }, '✕')); }
      catch (ex) { toast(TE(ex.message), true); }
    } });
    const form = h('form', { class: 'msgform' }, attach, input, h('div', { class: 'msgbtns' },
      h('button', { type: 'button', class: 'btn', title: T('file.attach'), 'aria-label': T('file.attach'), onclick: () => fileInput.click() }, '📎'), h('button', { class: 'btn primary' }, T('msg.send'))), fileInput);
    form.onsubmit = async (e) => {
      e.preventDefault(); if (!input.value.trim() && !pending) return;
      try { await api(target.r ? base : '/messages', { method: 'POST', body: { ...(target.r ? {} : { to: target.u }), body: input.value, ...(pending ? { file_id: pending.id } : {}) } }); render(); } catch (ex) { toast(TE(ex.message), true); }
    };
    input.onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) form.requestSubmit(); };
    panel.append(h('h3', null, title, target.r ? h('span', { class: 'muted small' }, d.room.members.map((m) => m.username).join(', ')) : null), box, form);
    setTimeout(() => { box.scrollTop = box.scrollHeight; }, 0);
    api('/status').then((st) => { status = st; updateBell(); }).catch(() => {});
  } else panel.append(h('p', { class: 'muted' }, T('msg.pick')));
  root.replaceChildren(h('div', { class: 'msggrid' }, list, panel));
  return root;
}

/** Another user's shared portfolio – read-only. */
async function viewSharedPortfolio(ownerId) {
  const root = h('div', null, h('div', { class: 'muted' }, T('loading')));
  let d;
  try { d = await api(`/portfolio/${ownerId}`); } catch (e) { return h('div', { class: 'card err' }, TE(e.message)); }
  const pf = d.portfolio, st = d.stats, cur = d.capital.currency;
  const mny = (v, dg = 0) => (v == null ? '–' : `${Number(v).toLocaleString(lang, { minimumFractionDigits: dg, maximumFractionDigits: dg })} ${cur}`);
  const stat = (k, v, sub) => h('div', { class: 'card tile tone-none' }, h('div', { class: 'k' }, T(k)), h('div', { class: 'v' }, v), h('div', { class: 's' }, sub || ''));
  const prev = capitalCfg; capitalCfg = { ...capitalCfg, currency: cur }; // the charts use the owner's currency
  root.replaceChildren(
    h('div', { class: 'card banner' }, h('a', { class: 'btn', href: '#/portfolio' }, '← ' + T('share.mine')), h('span', { class: 'mode' }, T('share.viewing', { name: d.owner.username })), h('span', { class: 'txt' }, T('share.readonly'))),
    pf.positions.length ? positionsCard(pf.positions, true) : h('div', { class: 'card', style: 'margin-bottom:14px' }, h('p', { class: 'muted' }, T('pf.none'))),
    h('div', { class: 'grid captiles', style: 'margin-bottom:14px' },
      stat('cap.t.equity', mny(st.equity), st.returnPct != null ? `${signed(st.returnPct, 2)}%` : ''), stat('cap.t.profit', (st.profit > 0 ? '+' : '') + mny(st.profit), T('cap.t.profit.sub', { n: st.trades })),
      stat('cap.t.winRate', st.winRate != null ? st.winRate + '%' : '–', T('cap.t.winRate.sub', { w: st.wins, l: st.losses })), stat('cap.t.avg', st.avgR != null ? `${signed(st.avgR, 2)} R` : '–', T('cap.t.open.sub', { n: pf.positions.length }))),
    d.trades.length ? h('div', { class: 'grid two', style: 'margin-bottom:14px' },
      h('div', { class: 'card' }, h('h3', null, T('cap.chart.equity'), h('span', { class: 'muted small' }, cur)), h('div', { html: equityChart(d.curve, st.start) })),
      h('div', { class: 'card' }, h('h3', null, T('cap.chart.trades'), h('span', { class: 'muted small' }, cur)), h('div', { html: tradeBars(d.trades) }))) : '',
    d.trades.length ? h('div', { class: 'card' }, h('h3', null, T('cap.table')), h('div', { class: 'tablewrap' }, h('table', null,
      h('thead', null, h('tr', null, [T('close.date'), T('col.instrument'), T('col.dir'), T('pf.risk'), T('pf.entry'), T('close.exit'), T('close.resultR'), T('close.resultMoney'), '%'].map((x) => h('th', null, x)))),
      h('tbody', null, [...d.trades].reverse().map((t2) => h('tr', null, h('td', { class: 'small nowrap' }, t2.closed), h('td', null, h('b', null, t2.instrument_id)), h('td', null, dirBadge(t2.direction)), h('td', { class: 'num' }, t2.risk_pct + '%'),
        h('td', { class: 'num' }, t2.entry != null ? fmtPrice(t2.entry) : '–'), h('td', { class: 'num' }, t2.exit != null ? fmtPrice(t2.exit) : '–'), h('td', { class: 'num' }, t2.r != null ? signed(t2.r, 2) + ' R' : '–'),
        h('td', { class: 'num nowrap' }, (t2.pnl > 0 ? '+' : '') + mny(t2.pnl, 2)), h('td', { class: 'num' }, t2.pnlPct != null ? signed(t2.pnlPct, 2) + '%' : '–'))))))) : '');
  capitalCfg = prev;
  return root;
}
/** The "Share" section on the portfolio page. */
async function shareBox() {
  const [sh, users] = await Promise.all([api('/shares'), otherUsers()]);
  const card = h('div', { class: 'card', style: 'margin-bottom:14px' });
  const chosen = new Set(sh.viewers);
  const saveShares = async () => { try { await api('/shares', { method: 'PUT', body: { viewers: [...chosen] } }); toast(T('share.saved')); } catch (e) { toast(TE(e.message), true); } };
  const pick = h('div', { class: 'chips', hidden: !chosen.size }, users.map((u) => { const b = h('button', { type: 'button', class: 'chip' + (chosen.has(u.id) ? ' on' : ''), onclick: () => { chosen.has(u.id) ? chosen.delete(u.id) : chosen.add(u.id); b.classList.toggle('on'); saveShares(); } }, u.username); return b; }));
  const toggle = h('input', { type: 'checkbox', checked: chosen.size > 0, disabled: !users.length, onchange: (e) => { pick.hidden = !e.target.checked; if (!e.target.checked && chosen.size) { chosen.clear(); pick.querySelectorAll('.chip').forEach((c) => c.classList.remove('on')); saveShares(); } } });
  card.append(h('div', { class: 'sharerow' },
    h('label', { class: 'inline-check' }, toggle, h('b', null, T('share.portfolio'))), h('span', { class: 'muted small' }, users.length ? T('share.portfolio.hint') : T('share.noUsers')), pick));
  if (sh.sharedWithMe.length) card.append(h('div', { class: 'sharerow', style: 'margin-top:10px' }, h('span', { class: 'muted small' }, T('share.withMe')),
    h('span', { class: 'chips' }, sh.sharedWithMe.map((u) => h('a', { class: 'chip', href: `#/portfolio?u=${u.id}` }, u.username)))));
  return card;
}

// ---------- BELL ----------
const BELL_ICON = { ANALYSIS: '◎', NEW_SETUP: '▲', UPGRADE: '▲', SETUP_LOST: '▽', REGIME: '↻', EXEC: '↻', POSITION: '!', POSITION_H4: '!', LEVEL: '⚑', WATCH: '◉', AI: '✦' };
function updateBell() {
  const n = status?.bell?.unread || 0, el = $('#bellcount');
  el.hidden = !n; el.textContent = n > 99 ? '99+' : String(n);
  $('#bell').title = n ? T('bell.unread', { n }) : T('bell.title');
  $('#bell').setAttribute('aria-label', $('#bell').title);
  const m = status?.mail?.unread || 0, mc = $('#mailcount');
  mc.hidden = !m; mc.textContent = m > 99 ? '99+' : String(m);
  $('#mailbtn').title = m ? T('msg.unread', { n: m }) : T('msg.title');
  $('#mailbtn').setAttribute('aria-label', $('#mailbtn').title);
}
function renderUserMenu() {
  if (!me) return;
  $('#userbtn').replaceChildren(h('span', { class: 'avatar' }, me.username.slice(0, 1).toUpperCase()), h('span', { class: 'uname' }, me.username));
  $('#usermenu').replaceChildren(
    h('div', { class: 'bellhead' }, h('b', null, me.username), h('span', { class: 'muted small' }, T(me.super ? 'user.role.super' : 'user.role.' + me.role))),
    h('div', { class: 'menurow' }, h('span', { class: 'muted small' }, T('set.scheme')), schemeSwitch()),
    h('a', { class: 'menuitem', href: '#/settings', onclick: () => { settingsTab = 'general'; $('#usermenu').hidden = true; } }, T('acc.title')),
    h('button', { class: 'menuitem', onclick: () => { $('#usermenu').hidden = true; logout(); } }, T('user.logout')));
}
async function toggleBell(force) {
  const panel = $('#bellpanel');
  const open = force ?? panel.hidden;
  if (!open) { panel.hidden = true; return; }
  panel.hidden = false;
  panel.replaceChildren(h('div', { class: 'muted', style: 'padding:14px' }, T('loading')));
  try {
    const d = await api('/notifications');
    panel.replaceChildren(
      h('div', { class: 'bellhead' }, h('b', null, T('bell.title')), h('a', { href: '#/history', class: 'muted small', onclick: () => toggleBell(false) }, T('bell.all'))),
      d.items.length ? h('div', { class: 'belllist' }, d.items.map((a) => h(a.instrument_id ? 'a' : 'div', {
        class: `bellitem sev-${a.severity}${a.unread ? ' unread' : ''}`, href: a.instrument_id ? `#/i/${encodeURIComponent(a.instrument_id)}${a.type === 'POSITION_H4' ? '?tf=h4' : ''}` : null, onclick: () => toggleBell(false),
      }, h('span', { class: 'bellicon' }, BELL_ICON[a.type] || '•'), h('div', null, h('div', { class: 'belltext' }, T(a.code, a.params)), h('div', { class: 'muted small' }, fmtTs(a.ts))))))
        : h('div', { class: 'muted', style: 'padding:14px' }, T('bell.empty')));
    if (d.items[0]) { await api('/notifications/seen', { method: 'POST', body: { id: d.items[0].id } }); if (status?.bell) status.bell.unread = 0; updateBell(); }
  } catch (e) { panel.replaceChildren(h('div', { class: 'err', style: 'padding:14px' }, TE(e.message))); }
}

// ---------- live prices for open positions ----------
let liveTimer = null;
async function refreshLive() {
  clearTimeout(liveTimer);
  const els = document.querySelectorAll('[data-live]');
  if (!me || !els.length || document.hidden) { liveTimer = setTimeout(refreshLive, 15000); return; }
  let every = 20;
  try {
    const d = await api('/positions/live'); every = d.every;
    els.forEach((el) => {
      const q = d.quotes[el.dataset.live]; if (!q) return;
      const sign = el.dataset.dir === 'LONG' ? 1 : -1, entry = Number(el.dataset.entry), stop = Number(el.dataset.stop);
      const hasE = el.dataset.entry !== '', hasS = el.dataset.stop !== '' && stop !== entry;
      const r = hasE && hasS ? sign * (q.price - entry) / Math.abs(entry - stop) : null, pct = hasE ? sign * (q.price - entry) / entry * 100 : null;
      el.replaceChildren(h('span', { class: `dot ${q.live ? 'good' : ''}`, style: 'display:inline-block;margin-right:5px', title: q.live ? T('live.on', { ts: fmtTs(q.time) }) : T('live.off') }), fmtPrice(q.price),
        r != null || pct != null ? h('b', { class: 'liveres', style: `color:var(--${(r ?? pct) >= 0 ? 'good' : 'neg'})` }, r != null ? ` ${signed(r, 2)} R` : '', pct != null ? ` ${signed(pct, 2)}%` : '') : null);
    });
  } catch { /* retry on the next tick */ }
  liveTimer = setTimeout(refreshLive, every * 1000);
}

// ---------- routing / loop ----------
const NAV = [['#/', 'nav.dashboard'], ['#/portfolio', 'nav.portfolio'], ['#/history', 'nav.history'], ['#/settings', 'nav.settings'], ['#/learn', 'nav.learn'], ['#/help', 'nav.help']];
/** The menu: the fixed items, plus AI and Live trading for those who have them switched on. */
function navItems() {
  const items = NAV.filter(([href]) => uiMode === 'pro' || href !== '#/history');
  const at = items.findIndex(([href]) => href === '#/settings');
  const extra = [...(aiOn ? [['#/ai', 'nav.ai']] : []), ...(liveCfg?.enabled && liveCfg.brokerUrl ? [['#/live', 'nav.live']] : [])];
  items.splice(at < 0 ? items.length : at, 0, ...extra);
  return items;
}
const refreshFlags = async () => { try { const cfg = await api('/settings'); aiOn = !!cfg.aiAvailable; aiUse = !!cfg.aiActive; liveCfg = cfg.settings.live; } catch { /* keep what we have */ } };
let renderSeq = 0;
async function render() {
  const seq = ++renderSeq;
  route = location.hash || '#/';
  document.documentElement.lang = lang;
  $('#mode').replaceChildren(...['basic', 'pro'].map((mo) => h('button', { class: uiMode === mo ? 'on' : '', title: T('ui.' + mo + '.hint'), onclick: () => setMode(mo) }, T('ui.' + mo))));
  $('#nav').replaceChildren(...navItems().map(([href, key]) => h('a', { href, class: (route === href || route.startsWith(href + '?') || (href === '#/' && route.startsWith('#/i/'))) ? 'active' : '' }, T(key))));
  $('#disclaimer').textContent = T('disclaimer');
  $('#lang').value = langPref;
  if (!me) return;
  updateJobInfo(); updateBell(); renderUserMenu();
  let node;
  try {
    if (route.startsWith('#/i/')) { const [rid, q] = route.slice(4).split('?'); const qp = new URLSearchParams(q || ''); node = await viewInstrument(decodeURIComponent(rid), qp.get('tf') === 'h4' ? 'h4' : 'd1', qp.get('view') === 'live' ? 'live' : 'analysis'); }
    else if (route.startsWith('#/portfolio')) { const u = Number(new URLSearchParams(route.split('?')[1] || '').get('u')); node = u && u !== me.id ? await viewSharedPortfolio(u) : await viewPortfolio(); }
    else if (route.startsWith('#/messages')) { const qp = new URLSearchParams(route.split('?')[1] || ''); node = await viewMessages({ u: Number(qp.get('u')) || null, r: Number(qp.get('r')) || null }); }
    else if (route === '#/history') node = await viewHistory();
    else if (route.startsWith('#/settings')) { const g = new URLSearchParams(route.split('?')[1] || '').get('google'); if (g) { settingsTab = 'notify'; history.replaceState(null, '', '#/settings'); setTimeout(() => toast(g === 'ok' ? T('smtp.google.ok') : T('smtp.google.fail') + ' ' + g, g !== 'ok'), 100); } node = await viewSettings(); }
    else if (route === '#/help') node = viewHelp();
    else if (route === '#/learn') node = viewLearn();
    else if (route === '#/ai') node = await viewAi();
    else if (route === '#/live') node = await viewLive();
    else node = uiMode === 'basic' ? viewBasic() : viewDashboard();
  } catch (e) { node = h('div', { class: 'card err' }, TE(e.message)); }
  if (seq === renderSeq) { $('#view').replaceChildren(node); refreshLive(); }
}

function updateJobInfo() {
  const btn = $('#refresh'), info = $('#jobinfo');
  const j = status?.job;
  btn.disabled = !!j?.running;
  btn.textContent = j?.running ? T('refresh.running', { done: j.done, total: j.total }) : T('refresh');
  if (j?.running) info.textContent = j.current ? `${j.group ? j.group + ' · ' : ''}${j.current}` : '';
  else if (j?.finishedAt && j.errors?.length) info.textContent = T('refresh.errors', { n: j.errors.length });
  else {
    const next = (status?.groups || []).filter((g) => g.nextRun).sort((a, b) => a.nextRun.localeCompare(b.nextRun))[0];
    info.textContent = next ? T('next.run', { name: next.name, ts: fmtTs(next.nextRun) }) : '';
  }
  info.title = j?.errors?.length ? j.errors.map((e) => `${e.id}: ${e.error}`).join('\n') : '';
}

async function loadMarket() { market = await api('/dashboard'); }
async function poll() {
  clearTimeout(pollTimer);
  if (!me) return;
  try {
    status = await api('/status');
    const running = status.job.running;
    if (wasRunning && !running) {
      await loadMarket();
      toast(status.job.errors.length ? T('refresh.doneErrors', { n: status.job.errors.length }) : T('refresh.done'), status.job.errors.length > 0);
      if (!location.hash.startsWith('#/settings') || settingsTab === 'groups' || settingsTab === 'instruments') render();
    }
    wasRunning = running;
    updateJobInfo(); updateBell();
  } catch { /* server temporarily unavailable */ }
  pollTimer = setTimeout(poll, wasRunning ? 1500 : 20000);
}
async function startRefresh(groupId) {
  try { await api('/refresh', { method: 'POST', body: groupId != null ? { groupId } : {} }); wasRunning = true; poll(); }
  catch (e) { toast(e.message === 'BUSY' ? T('refresh.busy') : TE(e.message), true); }
}
function setMode(mo) { uiMode = mo; store.set('kd.mode', mo); render(); }
function setLang(pref) {
  langPref = pref; store.set('kd.lang', pref);
  lang = pref === 'auto' ? detectLang(navigator.languages || [navigator.language]) : resolveLang(pref);
  syncLang();
  render();
}
/** Tells the server which language this user reads, so e-mails arrive in it. */
function syncLang() {
  if (!me || me.lang === lang || needEnrol()) return;
  me.lang = lang;
  api('/account', { method: 'PUT', body: { lang } }).catch(() => {});
}

$('#refresh').onclick = () => startRefresh();
$('#bell').onclick = (e) => { e.stopPropagation(); toggleBell(); };
document.addEventListener('click', (e) => { if (!$('#bellpanel').hidden && !e.target.closest('.bellwrap')) toggleBell(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { toggleBell(false); $('#usermenu').hidden = true; } });
$('#userbtn').onclick = (e) => { e.stopPropagation(); $('#usermenu').hidden = !$('#usermenu').hidden; };
document.addEventListener('click', (e) => { if (!$('#usermenu').hidden && !e.target.closest('#usermenu') && !e.target.closest('#userbtn')) $('#usermenu').hidden = true; });
$('#lang').onchange = (e) => setLang(e.target.value);
window.addEventListener('hashchange', render);

let appStarted = false;
async function startApp() {
  usersCache = null;
  syncLang();
  render();
  try {
    const [, st, cfg] = await Promise.all([loadMarket(), api('/status'), api('/settings')]);
    status = st; wasRunning = st.job.running;
    capitalCfg = cfg.settings.capital;
    lookCfg = cfg.settings.look; applyLook(); // the user's own look, once signed in
    aiOn = !!cfg.aiAvailable; aiUse = !!cfg.aiActive; liveCfg = cfg.settings.live; render();
    api('/capital').then((c) => { currentEquity = c.stats.equity; }).catch(() => {});
    // first launch: e-mail language = browser language
    if (isSuper() && !cfg.settings.notify.lang) api('/settings', { method: 'PUT', body: { notify: { lang } } }).catch(() => {});
  } catch (e) { if (me) toast(TE(e.message), true); }
  render();
  poll();
  if (!appStarted) {
    appStarted = true;
    setInterval(async () => { if (me && !wasRunning && !document.hidden && !location.hash.startsWith('#/settings')) { try { await loadMarket(); if ((location.hash || '#/') === '#/') render(); } catch { /* skip */ } } }, 120000);
  }
}
(async function boot() { if (await showAuth()) startApp(); })();
