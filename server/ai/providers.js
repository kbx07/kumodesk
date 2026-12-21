// Model providers for the AI agent. Each adapter keeps its own provider-native message list and offers three steps:
//   start({ system, history, user })  → state
//   step(state, tools)                → { text, calls: [{ id, name, input }], usage: { in, out }, refusal }
//   addResults(state, [{ id, content, isError }])
// Claude goes through the official Anthropic SDK; ChatGPT (OpenAI Chat Completions) through plain HTTPS.
import Anthropic from '@anthropic-ai/sdk';

export const PROVIDER_IDS = ['anthropic', 'openai'];
export const DEFAULT_MODEL = { anthropic: 'claude-opus-5-5', openai: 'gpt-5' };
/** Suggestions for the settings page (any model id the provider accepts can be typed). */
export const MODEL_HINTS = {
  anthropic: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'],
  openai: ['gpt-5', 'gpt-5-mini', 'gpt-4.1'],
};
// Models for which a refused request may be re-run on a fallback model by the API itself.
const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5']);
const SUPPORTS_EFFORT = /^claude-(opus|sonnet|fable|mythos|haiku)-5/;
const TIMEOUT_MS = 120000;

/** A provider error turned into one of our error codes; the original text is kept (without any key) for the log. */
export class AiError extends Error {
  constructor(code, detail = '') { super(code); this.code = code; this.detail = String(detail).slice(0, 300); }
}
const scrub = (text, key) => { let s = String(text ?? ''); if (key) s = s.split(key).join('***'); return s.replace(/(sk-[A-Za-z0-9_-]{8,})/g, '***'); };

function mapAnthropicError(e, key) {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new AiError('err.aiKey', scrub(e.message, key));
  if (e instanceof Anthropic.RateLimitError) return new AiError('err.aiRate', scrub(e.message, key));
  if (e instanceof Anthropic.NotFoundError) return new AiError('err.aiModel', scrub(e.message, key));
  if (e instanceof Anthropic.APIConnectionError) return new AiError('err.aiConnect', scrub(e.message, key));
  if (e instanceof Anthropic.APIError && e.status === 402) return new AiError('err.aiQuota', scrub(e.message, key));
  if (e instanceof Anthropic.APIError) return new AiError('err.aiProvider', `${e.status} ${scrub(e.message, key)}`);
  return new AiError('err.aiProvider', scrub(e?.message, key));
}

export function anthropicAdapter({ key, model, baseURL }) {
  const client = new Anthropic({ apiKey: key, ...(baseURL ? { baseURL } : {}), maxRetries: 2, timeout: TIMEOUT_MS });
  const extra = {
    ...(SUPPORTS_EFFORT.test(model) ? { output_config: { effort: 'medium' } } : {}),
    // if a safety classifier declines the request, the API re-runs it on a fallback model by itself
    ...(FALLBACK_MODELS.has(model) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
  };
  return {
    start({ system, history, user }) {
      return { system, messages: [...history.map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: user }] };
    },
    async step(state, tools) {
      let res;
      try {
        res = await client.beta.messages.create({
          model, max_tokens: 16000, system: state.system, messages: state.messages,
          ...(tools.length ? { tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema })) } : {}), ...extra,
        });
      } catch (e) { throw mapAnthropicError(e, key); }
      // the assistant turn goes back exactly as received (thinking blocks included), so the history only ever grows
      state.messages.push({ role: 'assistant', content: res.content });
      const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
      const calls = res.content.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name, input: b.input && typeof b.input === 'object' ? b.input : {} }));
      return { text, calls, usage: { in: res.usage?.input_tokens || 0, out: res.usage?.output_tokens || 0 },
        refusal: res.stop_reason === 'refusal' ? (res.stop_details?.category || 'refusal') : null, truncated: res.stop_reason === 'max_tokens' };
    },
    addResults(state, results) {
      state.messages.push({ role: 'user', content: results.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: r.content, ...(r.isError ? { is_error: true } : {}) })) });
    },
  };
}

export function openaiAdapter({ key, model, baseURL = 'https://api.openai.com' }) {
  const url = `${String(baseURL).replace(/\/+$/, '')}/v1/chat/completions`;
  return {
    start({ system, history, user }) {
      return { messages: [{ role: 'system', content: system }, ...history.map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: user }] };
    },
    async step(state, tools) {
      let res, body;
      try {
        res = await fetch(url, {
          method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({ model, messages: state.messages, max_completion_tokens: 8000,
            ...(tools.length ? { tools: tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.schema } })) } : {}) }),
        });
        body = await res.json().catch(() => ({}));
      } catch (e) { throw new AiError('err.aiConnect', scrub(e?.message, key)); }
      if (!res.ok) {
        const msg = scrub(body?.error?.message || res.statusText, key);
        if (res.status === 401 || res.status === 403) throw new AiError('err.aiKey', msg);
        if (res.status === 429) throw new AiError(body?.error?.code === 'insufficient_quota' ? 'err.aiQuota' : 'err.aiRate', msg);
        if (res.status === 404 || body?.error?.code === 'model_not_found') throw new AiError('err.aiModel', msg);
        throw new AiError('err.aiProvider', `${res.status} ${msg}`);
      }
      const choice = body.choices?.[0], m = choice?.message || {};
      state.messages.push({ role: 'assistant', content: m.content ?? null, ...(m.tool_calls?.length ? { tool_calls: m.tool_calls } : {}) });
      const calls = (m.tool_calls || []).map((c) => {
        let input = {};
        try { input = JSON.parse(c.function?.arguments || '{}'); } catch { input = {}; }
        return { id: c.id, name: c.function?.name, input: input && typeof input === 'object' ? input : {} };
      });
      return { text: String(m.content || '').trim(), calls, usage: { in: body.usage?.prompt_tokens || 0, out: body.usage?.completion_tokens || 0 },
        refusal: m.refusal ? 'refusal' : null, truncated: choice?.finish_reason === 'length' };
    },
    addResults(state, results) {
      for (const r of results) state.messages.push({ role: 'tool', tool_call_id: r.id, content: r.content });
    },
  };
}

/** The adapter for the saved settings; the base URLs can be overridden by environment variables (tests, proxies). */
export function adapterFor(ai) {
  const provider = PROVIDER_IDS.includes(ai.provider) ? ai.provider : 'anthropic';
  const model = String(ai.model || '').trim() || DEFAULT_MODEL[provider];
  if (provider === 'openai') return { provider, model, adapter: openaiAdapter({ key: ai.openaiKey, model, baseURL: process.env.KUMODESK_OPENAI_BASE_URL || undefined }) };
  return { provider, model, adapter: anthropicAdapter({ key: ai.anthropicKey, model, baseURL: process.env.KUMODESK_ANTHROPIC_BASE_URL || undefined }) };
}
export const keyFor = (ai) => (ai.provider === 'openai' ? ai.openaiKey : ai.anthropicKey);
