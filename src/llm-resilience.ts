/**
 * llm-resilience.ts — canonical Groq fallback wrapper
 *
 * When Anthropic credits exhaust (HTTP 400 + "credit"/"balance"/"billing" in body),
 * these helpers route to Groq (model id resolved via groqModel()) instead of dying silently.
 * Non-credit errors re-throw so retry logic and error boundaries upstream still work.
 *
 * Pattern originated in lead-triage.ts and daily-blog-publisher.ts; generalised here
 * after the 2026-05-28 resilience audit that found 12 unprotected Anthropic call sites.
 */

import Groq from 'groq-sdk';
import type Anthropic from '@anthropic-ai/sdk';

/**
 * THE one Groq model switch for the whole fleet (July 15 2026).
 *
 * Models are rented, not owned — providers retire them every few months (Groq is
 * dropping llama-3.3-70b-versatile for dev tier in August 2026). Code should name a
 * ROLE ("the fast cheap one"), never a model id, so a retirement is a config change
 * and not a rewrite. Every Groq call site in this repo resolves the id through here.
 *
 * Cutover = set GROQ_MODEL in .env and restart. No code change, instantly reversible.
 * Verified available on our key (2026-07-15): openai/gpt-oss-120b, openai/gpt-oss-20b,
 * llama-3.1-8b-instant, qwen/qwen3-32b, groq/compound.
 *
 * Lazy getter (not a const) on purpose: cto-aipa.ts has no top-of-file dotenv, so a
 * module-load-time read could resolve before .env is loaded. Same pattern as XAI_MODEL.
 */
export const groqModel = (): string =>
  (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim();

/**
 * Same rule for Claude's quality tier (30 Oct 2026): Anthropic retires
 * claude-sonnet-4-5 on 30 Nov 2026 (degraded from 30 Oct), and six call sites here
 * named it directly. Every Sonnet call site resolves through this.
 * Cutover = set CLAUDE_SONNET_MODEL in .env and restart. The same variable name is
 * read by VJH and dragontrade, so one fleet-wide .env edit moves them all.
 */
export const sonnetModel = (): string =>
  (process.env.CLAUDE_SONNET_MODEL || 'claude-sonnet-4-6').trim();

const GROQ_MAX_TOKENS = 8000;

// Tier 3 (June 11 2026): xAI Grok — the rhino-sneezing-lemon team credits, already
// proven live in Algom. Fires only when Anthropic is credit-dead AND Groq failed
// (e.g. free-tier 100k tokens-per-DAY exhausted — waiting doesn't help within a day).
const XAI_MODEL = () => (process.env.XAI_MODEL || 'grok-4.20-0309-non-reasoning').trim();
const XAI_KEY = () => process.env.XAI_API_KEY?.trim() || '';

/** OpenAI-compatible xAI chat call via fetch — no new dependency. Exported so other
 *  fallback wrappers (daily-blog-publisher) can use the same tier-3 engine. */
export async function grokComplete(
  systemPrompt: string | null,
  userPrompt: string,
  maxTokens: number,
  label: string,
): Promise<string> {
  const messages = systemPrompt
    ? [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }]
    : [{ role: 'user', content: userPrompt }];
  const res = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${XAI_KEY()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: XAI_MODEL(), messages, max_tokens: Math.min(maxTokens, 8000), temperature: 0.7 }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`xAI ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content?.trim() || '';
  if (text) console.warn(`[${label}] Grok (xAI) fallback returned ${text.length} chars`);
  return text;
}

const GEMINI_MODEL = () => (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
const GEMINI_KEY = () => process.env.GEMINI_API_KEY?.trim() || '';
// 21 Dec 2026 (Elena: "connect the free Gemini key … not wiping other already integrated keys"): the free-tier
// key already used by VJH (llm_chain.py _EXTRA_KEYS_BEFORE, 18 Dec) and the EspaLuz bots. Tried FIRST; the paid
// GEMINI_API_KEY stays behind it untouched, so a top-up is picked up the moment the free key fails (rule 6).
const GEMINI_FREE_KEY = () => process.env.GEMINI_FREE_API_KEY?.trim() || '';
// The free key is refused the older ids ("no longer available to new users"); this one answered on 21 Dec.
const FREE_BIG_MODEL_TIMEOUT_MS = Number(process.env.GEMINI_FREE_BIG_TIMEOUT_MS) || 20_000;
const GEMINI_FREE_MODEL = () => (process.env.GEMINI_FREE_MODEL || 'gemini-3.5-flash-lite').trim();

/** Free-tier Gemini via REST (no SDK). Its generous free quota (~1500 req/day) makes it
 *  the durable $0 tier for high-volume-but-not-latency-critical work like blog translation —
 *  so coverage never depends on keeping paid Anthropic credits topped up. Throws on any
 *  failure so callers can fall through to the paid/limited Anthropic→Groq→Grok chain. */
/**
 * An image travelling with the prompt (12 Oct 2026). Screenshot reading in the Telegram bot called Claude
 * directly — the one vendor at a zero balance — and answered "Image analysis temporarily unavailable (API
 * credits)" while Gemini and OpenAI, both able to see images, were never asked. Optional and LAST in every
 * signature below, so every existing text caller sends exactly what it sent before.
 */
export type ChainImage = { base64: string; mime: string };

/** Request body, with or without the thinking guard — see the 400 retry below. */
function geminiBody(systemPrompt: string | null, userPrompt: string, maxTokens: number, withThinking: boolean,
    image?: ChainImage) {
  return {
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    contents: [{ role: 'user', parts: [{ text: userPrompt },
      ...(image ? [{ inlineData: { mimeType: image.mime, data: image.base64 } }] : [])] }],
    generationConfig: {
      maxOutputTokens: Math.min(maxTokens, 8192),
      temperature: 0.3,
      // Disable "thinking" so the whole token budget goes to output, not reasoning.
      ...(withThinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  };
}

export async function geminiComplete(
  systemPrompt: string | null,
  userPrompt: string,
  maxTokens: number,
  label: string,
  /** Override the model — lets short/structured callers pick a PLAIN model. */
  modelOverride?: string,
  image?: ChainImage,
): Promise<string> {
  const model = (modelOverride || '').trim() || GEMINI_MODEL();
  // Attempts in order: free key (asked model, then the free-tier model), then the paid key exactly as before.
  // No free key in .env → the list is just [paid key, model]: byte-for-byte the old behaviour.
  // 22 Dec 2026: on the free tier the bigger model sometimes neither answers nor refuses, it just hangs.
  // Waiting the full 120 s pushed a Concierge reply past the gateway's 60 s limit (504 in the 12:45 UTC drill).
  // So the free key gets FREE_BIG_MODEL_TIMEOUT_MS on a non-lite model, then falls to the lite model;
  // the lite model and the paid key keep 120 s exactly as before.
  const attempts: Array<{ key: string; model: string; tier: 'free' | 'paid'; timeoutMs: number }> = [];
  if (GEMINI_FREE_KEY()) {
    const freeIsLite = GEMINI_FREE_MODEL() === model;
    attempts.push({ key: GEMINI_FREE_KEY(), model, tier: 'free', timeoutMs: freeIsLite ? 120_000 : FREE_BIG_MODEL_TIMEOUT_MS });
    if (!freeIsLite) attempts.push({ key: GEMINI_FREE_KEY(), model: GEMINI_FREE_MODEL(), tier: 'free', timeoutMs: 120_000 });
  }
  if (GEMINI_KEY()) attempts.push({ key: GEMINI_KEY(), model, tier: 'paid', timeoutMs: 120_000 });
  if (!attempts.length) throw new Error('GEMINI_API_KEY missing');
  const errors: string[] = [];
  for (const a of attempts) {
    try {
      const text = await geminiCallWithKey(a.key, a.model, systemPrompt, userPrompt, maxTokens, `${label}|${a.tier}`, image, a.timeoutMs);
      if (text) return text;
      errors.push(`${a.tier}/${a.model}: empty`);
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).slice(0, 90);
      errors.push(`${a.tier}/${a.model}: ${msg}`);
      if (a.tier === 'free') console.warn(`[${label}|free] Gemini (${a.model}) failed, trying next: ${msg}`);
    }
  }
  // Every attempt failed: throw so the chain moves on to the next provider, exactly as before.
  throw new Error(errors.length === 1 ? (errors[0] ?? '').replace(/^[a-z]+\/[^:]+: /, '') : errors.join(' ; ').slice(0, 300));
}

async function geminiCallWithKey(
  key: string,
  model: string,
  systemPrompt: string | null,
  userPrompt: string,
  maxTokens: number,
  label: string,
  image?: ChainImage,
  timeoutMs = 120_000,
): Promise<string> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(geminiBody(systemPrompt, userPrompt, maxTokens, true, image)),
      signal: AbortSignal.timeout(timeoutMs),
    },
  );
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    // thinkingConfig is REJECTED by plain models.
    //
    // Sending thinkingBudget:0 protects us from reasoning models spending the
    // whole budget thinking. But a PLAIN model has no thinking to disable and
    // answers 400 INVALID_ARGUMENT — so the very guard that saves us on
    // gemini-2.5-flash locked us out of gemini-3.5-flash-lite, the fastest and
    // most reliable model for short prompts. Retry once without it rather than
    // maintaining a list of which models are plain; the API is the source of
    // truth and that list would rot at the next release.
    if (res.status === 400 && /INVALID_ARGUMENT|invalid argument/i.test(body)) {
      const retry = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(geminiBody(systemPrompt, userPrompt, maxTokens, false, image)),
          signal: AbortSignal.timeout(timeoutMs),
        },
      );
      if (!retry.ok) throw new Error(`Gemini ${retry.status}: ${(await retry.text()).slice(0, 160)}`);
      const rj = (await retry.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const rtext = (rj.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
      if (rtext) console.warn(`[${label}] Gemini (${model}, plain) returned ${rtext.length} chars`);
      return rtext;
    }
    throw new Error(`Gemini ${res.status}: ${body.slice(0, 160)}`);
  }
  const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  if (text) console.warn(`[${label}] Gemini (${model}) returned ${text.length} chars`);
  return text;
}

/** True when the Anthropic error is credit/balance exhaustion (400), not a transient failure. */
export function isAnthropicCreditExhaustion(e: unknown): boolean {
  const msg = String(
    (e as any)?.error?.error?.message ||
    (e as any)?.message ||
    e ||
    ''
  ).toLowerCase();
  const status = (e as any)?.status ?? (e as any)?.statusCode ?? null;
  return (
    (status === 400 || msg.includes('400')) &&
    (msg.includes('credit') || msg.includes('balance') || msg.includes('billing'))
  );
}

/** True when the Anthropic error is a decommissioned/unknown model (404 not_found), not a transient failure.
 *  Historically these were mislabeled as "credit exhausted" — they need the model id updated, not a top-up. */
export function isAnthropicModelNotFound(e: unknown): boolean {
  const msg = String(
    (e as any)?.error?.error?.message ||
    (e as any)?.message ||
    e ||
    ''
  ).toLowerCase();
  const status = (e as any)?.status ?? (e as any)?.statusCode ?? null;
  return (status === 404 || msg.includes('404')) && (msg.includes('not_found') || msg.includes('model:'));
}

/**
 * Drop-in replacement for a single anthropic.messages.create() call.
 * Returns the text content string (empty string if model returned no text).
 * On credit exhaustion routes to Groq (model id via groqModel()).
 * On all other errors re-throws so upstream retry / error handling still works.
 */
export async function claudeWithGroqFallback(
  anthropic: Anthropic,
  model: string,
  maxTokens: number,
  systemPrompt: string | null,
  userPrompt: string,
  label: string,
): Promise<string> {
  // 30 Oct 2026: the 25 Oct ORDER RULE reached the shared chain but not this helper (21 callers), so with
  // MODEL_TIER=free it still asked Claude FIRST (20 "falling back to Groq" lines in the live log). In free
  // mode hand over to the shared quality chain: Gemini → Groq → Grok → OpenAI → Claude last. With credit
  // (tier claude/opus) the caller's Claude model goes first, as before.
  if (freeTier()) return completeWithProfile('quality', systemPrompt, userPrompt, maxTokens, label);
  try {
    const resp = await anthropic.messages.create({
      model,
      max_tokens: maxTokens,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: [{ role: 'user', content: userPrompt }],
    });
    // Take the first TEXT block, not content[0]. Thinking-enabled models put a
    // `thinking` block first: claude-opus-5 returns ["thinking","text"], so
    // reading content[0] and demanding type==='text' silently yielded ''. The
    // caller could not tell that apart from a real failure — proven July 29 2026,
    // when the concierge watchdog logged "LLM returned 0 chars" on a request the
    // API had answered normally (stop_reason end_turn, 362 output tokens), and
    // chat-concierge's fallback drafter turned out to have never once produced a
    // draft for the same reason. Join all text blocks so nothing is dropped.
    const text = resp.content
      .filter((b): b is Extract<typeof b, { type: 'text' }> => b.type === 'text')
      .map(b => b.text)
      .join('')
      .trim();
    return text;
  } catch (e: unknown) {
    // Fail over on ANY Anthropic failure, not just the two we first thought of.
    //
    // This used to read `if (!creditExhausted && !deadModel) throw e` — so a
    // rotated key (401), an outage (5xx), a timeout or a network blip skipped the
    // fallback chain entirely and the caller just died. "Multi-tier failover" was
    // real but only covered running out of money and a retired model id, which are
    // the two failures LEAST likely to hit at 3am. Any error now walks the chain;
    // the reason string still names the specific cases because they need different
    // human action (top up vs update the model id).
    const deadModel = isAnthropicModelNotFound(e);
    const reason = deadModel
      ? `Anthropic model not found (${model} — decommissioned? update the id)`
      : isAnthropicCreditExhaustion(e)
        ? 'Anthropic credit exhausted'
        : `Anthropic failed (${(e instanceof Error ? e.message : String(e)).slice(0, 90)})`;
    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (!groqKey && !XAI_KEY()) throw e;

    // Tier 2: Groq (free) — primary fallback.
    if (groqKey) {
      try {
        console.warn(`[${label}] ${reason} — falling back to Groq ${groqModel()}`);
        const groq = new Groq({ apiKey: groqKey });
        const messages: Array<{ role: 'system' | 'user'; content: string }> = systemPrompt
          ? [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }]
          : [{ role: 'user', content: userPrompt }];
        const groqResp = await groq.chat.completions.create({
          model: groqModel(),
          messages,
          max_tokens: Math.min(maxTokens, GROQ_MAX_TOKENS),
          temperature: 0.7,
        });
        const text = groqResp.choices[0]?.message?.content?.trim() || '';
        // An empty completion is a FAILURE, not an answer.
        //
        // Groq's post-August-2026 line-up is all reasoning models: given a small
        // max_tokens they spend the whole budget thinking privately and return
        // content:"". Returning that verbatim handed callers a blank string that
        // reads like a valid reply — a judge sees "no objection", a classifier
        // sees no flag. Treat it as a failure so the chain moves to the next
        // provider instead of failing open.
        if (!text) throw new Error(`Groq ${groqModel()} returned EMPTY (token budget likely spent reasoning)`);
        console.warn(`[${label}] Groq fallback returned ${text.length} chars`);
        return text;
      } catch (ge: unknown) {
        const gmsg = ge instanceof Error ? ge.message : String(ge);

        // Tier 3: Gemini (free tier, PLAIN model). It already existed in this file
        // as geminiComplete() but only specific callers used it directly — the
        // failover chain itself never touched it, so the cheapest working provider
        // sat outside the path that needed it most. It goes BEFORE the paid tiers
        // for cost, and it is the one provider verified to answer correctly at
        // tiny budgets (`npm run eval:llm`, SHORT shape).
        if (GEMINI_KEY() || GEMINI_FREE_KEY()) {
          try {
            console.warn(`[${label}] Groq failed (${gmsg.slice(0, 80)}) — falling back to Gemini ${GEMINI_MODEL()}`);
            const gem = (await geminiComplete(systemPrompt ?? null, userPrompt, maxTokens, label)).trim();
            if (gem) return gem;
            console.warn(`[${label}] Gemini returned empty — continuing down the chain`);
          } catch (gee: unknown) {
            console.warn(`[${label}] Gemini failed (${(gee instanceof Error ? gee.message : String(gee)).slice(0, 90)})`);
          }
        }

        // Tier 4: Grok (xAI team credits).
        if (!XAI_KEY()) return lastResortOpenAI(systemPrompt, userPrompt, maxTokens, label, gmsg);
        console.warn(`[${label}] falling back to Grok ${XAI_MODEL()}`);
        try {
          return await grokComplete(systemPrompt, userPrompt, maxTokens, label);
        } catch (xe: unknown) {
          return lastResortOpenAI(
            systemPrompt, userPrompt, maxTokens, label,
            xe instanceof Error ? xe.message : String(xe),
          );
        }
      }
    }
    // No Groq key configured — go straight to Grok, then OpenAI.
    console.warn(`[${label}] ${reason} — falling back to Grok ${XAI_MODEL()}`);
    try {
      return await grokComplete(systemPrompt, userPrompt, maxTokens, label);
    } catch (xe: unknown) {
      return lastResortOpenAI(
        systemPrompt, userPrompt, maxTokens, label,
        xe instanceof Error ? xe.message : String(xe),
      );
    }
  }
}

/**
 * Tier 4 — OpenAI, the last provider standing.
 *
 * The portfolio claims multi-tier failover across four providers, and until now
 * that was only true across the fleet as a whole: this chain knew about Anthropic,
 * Groq and xAI, so OpenAI never carried a single failover request (8 requests and
 * $1.26 of a topped-up balance, August 2026). Meanwhile Groq's free tier lost every
 * plain model in the same month, making tier 2 far less dependable.
 *
 * gpt-4o-mini is deliberate: it is a NON-reasoning model, so unlike the newer
 * OpenAI, Groq and Gemini models it still answers correctly when max_tokens is
 * small (verified 4/4 exact at 30 tokens) — which is precisely when the other
 * tiers fail open.
 */
const OPENAI_KEY = () => process.env.OPENAI_API_KEY?.trim() || '';
const OPENAI_FALLBACK_MODEL = () => (process.env.OPENAI_FALLBACK_MODEL || 'gpt-4o-mini').trim();

/**
 * Same five providers, ordered by what the call is FOR.
 *
 * One chain for everything is the expensive mistake: it sends a one-word voice
 * classification to Claude Opus at Opus prices, and it sends a customer-facing
 * draft to whatever happened to be free. Order follows use case:
 *
 *   quality  — a human reads every word (concierge drafts, replies to prospects).
 *              Claude first; it is worth paying for. Then OpenAI, then the free
 *              tiers.
 *   classify — short structured answers, high volume (intent, urgency, triage).
 *              Free PLAIN models first. Claude last: reaching it means four
 *              providers are down, which is the only time it is worth Opus money
 *              to label one word.
 *   bulk     — background text nobody is waiting for (blogs, enrichment).
 *              Free first, paid never unless everything else failed.
 *
 * Measured 2026-08-16 with `npm run eval:llm`: at the 30-token shape gemini
 * answered in 399ms, groq returned EMPTY. At 300 tokens all five answered. So
 * `classify` deliberately leads with Gemini and gives Groq room further down.
 */
export type ChainProfile = 'quality' | 'classify' | 'bulk';

type ProviderName = 'claude' | 'openai' | 'gemini' | 'groq' | 'grok';

// 25 Oct 2026 — ORDER RULE (Elena: no regular money to top up; agents must always work, at the best quality available):
// free providers that work today first (Gemini, Groq), then Grok, then OpenAI — wired, never removed: with credit it
// serves, without it refuses in ~0.1 s — and Claude by money: first in `quality` while there is Claude credit, moved
// last by MODEL_TIER=free (scripts/model-tier.cjs reads her Anthropic billing mail).
const CHAIN_ORDER: Record<ChainProfile, ProviderName[]> = {
  quality: ['claude', 'gemini', 'groq', 'grok', 'openai'],
  classify: ['gemini', 'groq', 'grok', 'openai', 'claude'],
  bulk: ['gemini', 'groq', 'grok', 'openai', 'claude'],
};

/**
 * 25 Oct 2026 (Elena: no budget to top up API credits). MODEL_TIER=free in .env (written by scripts/model-tier.cjs from
 * Anthropic's billing emails) moves Claude to the END of every chain while there is no Claude credit. OpenAI keeps its
 * place on purpose (Elena: "wired, just skipped — when credits are topped up it should function automatically"): without
 * credit it refuses in ~0.1 s and the next provider answers. Re-read every minute: no restart needed.
 */
const PAID: ProviderName[] = ['claude'];
let tierCache = { at: 0, free: false };
export function freeTier(): boolean {
  if (Date.now() - tierCache.at < 60_000) return tierCache.free;
  let free = (process.env.MODEL_TIER || '') === 'free';
  try {
    const m = require('fs').readFileSync(require('path').join(__dirname, '..', '.env'), 'utf8').match(/^MODEL_TIER=(\w+)/m);
    if (m) free = m[1] === 'free';
  } catch { /* no .env (Lambda): the process env decides */ }
  tierCache = { at: Date.now(), free };
  return free;
}
function chainFor(profile: ChainProfile): ProviderName[] {
  const order = CHAIN_ORDER[profile];
  return freeTier() ? [...order.filter((p) => !PAID.includes(p)), ...order.filter((p) => PAID.includes(p))] : order;
}

/** Reasoning models emit nothing below this. Never send a provider less. */
const MIN_REASONING_TOKENS = 300;

/**
 * Gemini model per use case — one id for everything is the same mistake as one
 * chain for everything.
 *
 * `classify` gets gemini-3.5-flash-lite: a PLAIN model that answers short
 * prompts correctly (~400ms) and REJECTS thinkingBudget with a 400, which is how
 * you identify one. The default GEMINI_MODEL is gemini-2.5-flash, which Google
 * documents as "for tasks that require reasoning" — fine for prose, wrong for a
 * one-word label, and measurably worse the smaller the budget gets.
 */
const GEMINI_FAST_MODEL = () => (process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite').trim();

async function callProvider(
  provider: ProviderName,
  systemPrompt: string | null,
  userPrompt: string,
  maxTokens: number,
  label: string,
  profile: ChainProfile = 'quality',
  image?: ChainImage,
): Promise<string> {
  // A model that never saw the picture must never describe it: text-only tiers refuse an image call.
  if (image && (provider === 'groq' || provider === 'grok')) throw new Error('no vision');
  if (provider === 'gemini') {
    const model = profile === 'classify' ? GEMINI_FAST_MODEL() : GEMINI_MODEL();
    return (await geminiComplete(systemPrompt, userPrompt, maxTokens, label, model, image)).trim();
  }
  if (provider === 'grok') return (await grokComplete(systemPrompt, userPrompt, maxTokens, label)).trim();
  if (provider === 'openai') {
    const key = OPENAI_KEY();
    if (!key) throw new Error('no OPENAI_API_KEY');
    const userContent = image
      ? [{ type: 'text', text: userPrompt }, { type: 'image_url', image_url: { url: `data:${image.mime};base64,${image.base64}` } }]
      : userPrompt;
    const messages = systemPrompt
      ? [{ role: 'system', content: systemPrompt }, { role: 'user', content: userContent }]
      : [{ role: 'user', content: userContent }];
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: OPENAI_FALLBACK_MODEL(), messages, max_completion_tokens: maxTokens }),
    });
    if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 120)}`);
    const j = (await r.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return (j.choices?.[0]?.message?.content || '').trim();
  }
  if (provider === 'groq') {
    const key = process.env.GROQ_API_KEY?.trim();
    if (!key) throw new Error('no GROQ_API_KEY');
    const groq = new Groq({ apiKey: key });
    const messages: Array<{ role: 'system' | 'user'; content: string }> = systemPrompt
      ? [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }]
      : [{ role: 'user', content: userPrompt }];
    const resp = await groq.chat.completions.create({
      model: groqModel(),
      messages,
      max_tokens: Math.min(maxTokens, GROQ_MAX_TOKENS),
      temperature: 0.7,
    });
    return (resp.choices[0]?.message?.content || '').trim();
  }
  // claude
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) throw new Error('no ANTHROPIC_API_KEY');
  const Anthropic = (await import('@anthropic-ai/sdk')).default;
  const client = new Anthropic({ apiKey: key });
  const resp = await client.messages.create({
    model: (process.env.CLAUDE_CHAIN_MODEL || 'claude-haiku-4-5-20251001').trim(),
    max_tokens: maxTokens,
    ...(systemPrompt ? { system: systemPrompt } : {}),
    messages: [{ role: 'user', content: image
      ? [{ type: 'image' as const, source: { type: 'base64' as const, media_type: image.mime as 'image/jpeg', data: image.base64 } },
         { type: 'text' as const, text: userPrompt }]
      : userPrompt }],
  });
  return resp.content
    .filter((b): b is Extract<typeof b, { type: 'text' }> => b.type === 'text')
    .map(b => b.text)
    .join('')
    .trim();
}

/**
 * Walk the profile's chain until a provider returns real text.
 *
 * An empty or whitespace reply counts as a FAILURE and moves to the next
 * provider — returning "" verbatim is what lets reasoning models fail callers
 * open. Throws only when every provider in the profile has failed, with each
 * reason attached so the log says why rather than going quiet.
 */
export async function completeWithProfile(
  profile: ChainProfile,
  systemPrompt: string | null,
  userPrompt: string,
  maxTokens: number,
  label: string,
): Promise<string> {
  return (await completeWithProfileDetailed(profile, systemPrompt, userPrompt, maxTokens, label)).text;
}

/**
 * Same walk, but it also says WHO answered and who refused on the way.
 *
 * "Five providers with intelligent fallback" is only a claim until a log line
 * names the one that actually produced the text a prospect will read. Callers
 * that put the answer in front of a human (the concierge card, the self-test
 * canary) surface `provider` so a drought is visible as a routing decision
 * rather than as an unexplained change in tone — and so "which provider wrote
 * this?" is answerable after the fact instead of guessed.
 */
export async function completeWithProfileDetailed(
  profile: ChainProfile,
  systemPrompt: string | null,
  userPrompt: string,
  maxTokens: number,
  label: string,
  image?: ChainImage,
): Promise<{ text: string; provider: ProviderName; skipped: string[]; ms: number }> {
  const budget = Math.max(maxTokens, MIN_REASONING_TOKENS);
  const reasons: string[] = [];
  const startedAt = Date.now();
  for (const provider of chainFor(profile)) {
    try {
      const text = await callProvider(provider, systemPrompt, userPrompt, budget, label, profile, image);
      if (text) {
        if (reasons.length) console.warn(`[${label}] ${profile}: ${provider} answered after ${reasons.length} failure(s)`);
        return { text, provider, skipped: reasons, ms: Date.now() - startedAt };
      }
      reasons.push(`${provider}: empty`);
    } catch (e) {
      reasons.push(`${provider}: ${(e instanceof Error ? e.message : String(e)).slice(0, 90)}`);
    }
  }
  throw new Error(`[${label}] all providers failed for profile '${profile}': ${reasons.join('; ').slice(0, 400)}`);
}

async function lastResortOpenAI(
  systemPrompt: string | null | undefined,
  userPrompt: string,
  maxTokens: number,
  label: string,
  priorError: string,
): Promise<string> {
  const key = OPENAI_KEY();
  if (!key) throw new Error(`all providers failed; no OPENAI_API_KEY for last resort (${priorError.slice(0, 120)})`);
  console.warn(`[${label}] every free tier failed (${priorError.slice(0, 90)}) — last resort OpenAI ${OPENAI_FALLBACK_MODEL()}`);
  const messages = systemPrompt
    ? [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }]
    : [{ role: 'user', content: userPrompt }];
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: OPENAI_FALLBACK_MODEL(), messages, max_completion_tokens: Math.min(maxTokens, 4000) }),
  });
  if (!r.ok) throw new Error(`OpenAI last resort ${r.status}: ${(await r.text()).slice(0, 160)}`);
  const j = (await r.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = j.choices?.[0]?.message?.content?.trim() || '';
  if (!text) throw new Error('OpenAI last resort returned EMPTY');
  console.warn(`[${label}] OpenAI last resort returned ${text.length} chars`);
  return text;
}

const DEEPSEEK_KEY = () => process.env.DEEPSEEK_API_KEY?.trim() || '';
const DEEPSEEK_MODEL = () => (process.env.DEEPSEEK_MODEL || 'deepseek-flash').trim();
const DEEPSEEK_BASE = () => (process.env.DEEPSEEK_API_BASE || 'https://api.deepseek.com').trim().replace(/\/$/, '');

export function deepseekConfigured(): boolean {
  return Boolean(DEEPSEEK_KEY());
}

/** DeepSeek V4.1 Flash (`deepseek-flash`). Additive helper — does not change quality/classify/bulk. */
export async function deepseekComplete(
  systemPrompt: string | null,
  userPrompt: string,
  maxTokens: number,
  label: string,
  opts?: { imageUrl?: string; temperature?: number },
): Promise<string> {
  const key = DEEPSEEK_KEY();
  if (!key) throw new Error('DEEPSEEK_API_KEY missing');
  const userContent = opts?.imageUrl
    ? [
        { type: 'image_url', image_url: { url: opts.imageUrl } },
        { type: 'text', text: userPrompt },
      ]
    : userPrompt;
  const messages = systemPrompt
    ? [{ role: 'system', content: systemPrompt }, { role: 'user', content: userContent }]
    : [{ role: 'user', content: userContent }];
  const res = await fetch(`${DEEPSEEK_BASE()}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL(),
      messages,
      max_tokens: Math.min(maxTokens, 8192),
      temperature: opts?.temperature ?? 0.9,
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`DeepSeek ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content?.trim() || '';
  if (text) console.warn(`[${label}] DeepSeek (${DEEPSEEK_MODEL()}) returned ${text.length} chars`);
  return text;
}
