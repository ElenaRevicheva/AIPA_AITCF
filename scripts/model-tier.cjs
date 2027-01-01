#!/usr/bin/env node
/**
 * model-tier.cjs — which models PrepClaw (OpenClaw), its fact-checker and study-pack coaching use, by what money
 * exists this month (25 Oct 2026).
 *
 * Why: Elena has no budget to top up API credits. Her Max plan put $100 of Claude API credit in on 20 Oct "expiring
 * November 8, 2026" — the only such email in 4 months, so nobody knows yet whether it renews. Opus on an expired
 * credit would drain whatever she later pays for. So on the 8th/9th of each month this looks for Anthropic's "$… in API
 * credits was added" email (read-only, the existing reply-radar mail search) and picks:
 *   opus   — the grant is fresh and large (set by hand; today's state until 8 Nov)
 *   claude — a new grant arrived: Sonnet (covered by the Max plan she already pays)
 *   free   — no grant: Gemini first (free tier), Claude only if Gemini fails
 *   Every tier wires ALL FIVE providers (Gemini, Groq, Grok, OpenAI, Claude) — only the order changes (Elena, 26 Oct).
 * and tells her in Telegram which one, and why.
 *
 *   node scripts/model-tier.cjs --auto          (cron daily; acts and messages her ONLY when the tier changes)
 *   node scripts/model-tier.cjs --tier=free|claude|opus [--dry]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HOME = process.env.HOME || '/home/ubuntu';
const ENV = path.join(__dirname, '..', '.env');
const OCJSON = path.join(HOME, '.openclaw', 'openclaw.json');
const DRY = process.argv.includes('--dry');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);

const TIERS = {
  opus: { env: { MODEL_TIER: 'claude', STUDY_PACK_MODEL: 'claude-opus-5-5', FACTCHECK_MODEL: 'claude-opus-5-5' },
    openclaw: { primary: 'anthropic/claude-opus-4-6', fallbacks: ['anthropic/claude-haiku-4-5', 'google/gemini-flash-latest', 'groq/openai/gpt-oss-120b', 'xai/grok-3', 'openai/gpt-4.1'] } },
  claude: { env: { MODEL_TIER: 'claude', STUDY_PACK_MODEL: 'claude-sonnet-5-5', FACTCHECK_MODEL: 'claude-sonnet-5-5' },
    // 6 Dec 2026 (Elena: "open claw should be a high profy … opus fits"): Opus, not claude-sonnet-4-5 — Anthropic retired
    // that id on 30 Nov, so the 18 Nov–3 Dec grant never reached OpenClaw (its one answer then came from Gemini).
    // opus-4-6 is the newest Claude in OpenClaw 2026.2.14's catalog and answered 96 times here before 18 Nov.
    openclaw: { primary: 'anthropic/claude-opus-4-6', fallbacks: ['google/gemini-flash-latest', 'groq/openai/gpt-oss-120b', 'xai/grok-3', 'openai/gpt-4.1'] } },
  free: { env: { MODEL_TIER: 'free', STUDY_PACK_MODEL: 'claude-sonnet-5-5', FACTCHECK_MODEL: 'claude-sonnet-5-5' },
    // 25 Oct 22:05: with Claude second, its billing failure ended the turn ("No backup answered") — in free mode the
    // next model after Gemini must come from another company; Claude (no credit) last, still wired.
    openclaw: { primary: 'google/gemini-flash-latest', fallbacks: ['google/gemini-2.5-flash', 'groq/openai/gpt-oss-120b', 'xai/grok-3', 'openai/gpt-4.1', 'anthropic/claude-opus-4-6'] } },
    // 25 Oct 23:40: gemini-flash-latest (served as gemini-3.8-flash, free) read slide 2 correctly where 2.5-flash
    // reversed its meaning; gemini-pro-latest is better still but not in OpenClaw 2026.2.14's model catalog.
};

function notify(text) {
  if (DRY) return console.log(`[dry] ${text}`);
  try {
    const main = JSON.parse(fs.readFileSync(path.join(HOME, '.openclaw', 'agents', 'main', 'sessions', 'sessions.json'), 'utf8'))['agent:main:main'] || {};
    const to = String(main.lastTo || '').replace(/^telegram:/, '');
    if (to) execFileSync('openclaw', ['message', 'send', '--channel', main.lastChannel || 'telegram', '--target', to, '--message', text], { stdio: 'ignore', timeout: 60000 });
  } catch (e) { console.log(`notify failed: ${String(e.message).slice(0, 120)}`); }
}

function search(words, days) {
  const out = execFileSync('python3', [path.join(__dirname, 'reply-radar.py'), '--search', words, '--days', String(days)],
    { timeout: 180000, maxBuffer: 32 * 1024 * 1024 }).toString();
  const i = out.indexOf('[');
  return (i < 0 ? [] : JSON.parse(out.slice(i))).filter((h) => /anthropic\.com/i.test(h.from || ''));
}

/**
 * The newest Anthropic BILLING event in her mail (read-only): a Max-plan grant ("API credits was added", with its own
 * expiry date), an API top-up receipt ("One-time credit purchase" — a plan subscription receipt does not count), or
 * "Your Claude API access is turned off". 25 Oct: she keeps only a $20 plan, so grants may never come again; she tops up
 * when she can. Returns { tier, why } or null when nothing happened in the window (= keep the current tier).
 */
function billingDecision(days = Number(arg('days')) || 45) {
  const ev = [];
  for (const h of search('API credits was added', days)) {
    if (!/API credits was added/i.test(h.subject || '')) continue;
    const exp = Date.parse(((h.text || '').match(/expire on ([A-Z][a-z]+ \d{1,2}, \d{4})/) || [])[1] || '');
    ev.push({ at: Date.parse(h.date), tier: exp && exp < Date.now() ? 'free' : 'opus',
      why: exp && exp < Date.now() ? `your Max-plan Claude credit expired (${new Date(exp).toISOString().slice(0, 10)})` : `Max-plan Claude credit added (${String(h.date).slice(0, 10)})` });
  }
  for (const h of search('receipt Anthropic credit purchase', days)) {
    if (/credit purchase/i.test(h.text || '')) ev.push({ at: Date.parse(h.date), tier: 'claude', why: `you bought Claude API credit (${String(h.date).slice(0, 10)})` });
  }
  for (const h of search('Claude API access is turned off', days)) {
    if (/access is turned off/i.test(h.subject || '')) ev.push({ at: Date.parse(h.date), tier: 'free', why: `your Claude API credit ran out (${String(h.date).slice(0, 10)})` });
  }
  ev.sort((a, b) => b.at - a.at);
  return ev[0] || null;
}

/**
 * 13 Nov 2026 (Elena: "if Anthropic changes the wording, nobody will know and my bots will not use Claude even if I
 * purchased credits"). A SECOND signal beside the billing emails, not instead of them: ask Claude for one token with the
 * fleet's own key. 200 = credit is there; Anthropic's "credit balance is too low" = it is not; anything else (network,
 * 429, 5xx) = 'unknown' and the email decision stands exactly as before. Costs a fraction of a cent per hour with credit,
 * nothing without it. Key and model id come from cto-aipa's .env (all fleet keys draw on the same Anthropic balance).
 */
async function probeClaude() {
  try {
    const env = fs.readFileSync(ENV, 'utf8');
    const val = (k) => ((env.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1] || '').trim().replace(/^["']|["']$/g, '');
    const key = val('ANTHROPIC_API_KEY'), model = val('CLAUDE_SONNET_MODEL');
    if (!key || !model) return { state: 'unknown', note: 'no key or CLAUDE_SONNET_MODEL in .env' };
    const r = await fetch('https://api.anthropic.com/v1/messages', { // tier-gated: this call IS the tier check (1 token)
      method: 'POST', signal: AbortSignal.timeout(20000),
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 1, messages: [{ role: 'user', content: 'ok' }] }) });
    if (r.ok) return { state: 'live', note: 'HTTP 200' };
    const msg = String(((await r.json().catch(() => ({}))).error || {}).message || '');
    if (/credit balance|billing|purchase credits|access.*turned off/i.test(msg)) return { state: 'no-credit', note: `HTTP ${r.status}` };
    return { state: 'unknown', note: `HTTP ${r.status}` };
  } catch (e) { return { state: 'unknown', note: String(e.message).slice(0, 60) }; }
}

/**
 * 4 Dec 2026 (Elena: "check OpenAI and Grok top-ups too and also Gemini — just make this check available, but the
 * waterfall should function as it is encoded"). REPORT ONLY: one 1-token call per provider per hour, the same keys and
 * default models as the shared chain (src/llm-resilience.ts). It changes NO order and NO .env: free tiers stay first
 * because she tops up rarely. It only remembers each provider's last answer (provider-credit.json) and writes
 * "TOP-UP SEEN" when one goes from no-credit to live. Cost: a fraction of a cent per hour on a provider WITH credit,
 * nothing on one without it; Gemini's call comes out of its free quota.
 */
const PROVIDERS = {
  openai: (v) => ({ url: 'https://api.openai.com/v1/chat/completions', key: v('OPENAI_API_KEY'),
    headers: (k) => ({ authorization: `Bearer ${k}` }),
    body: { model: v('OPENAI_FALLBACK_MODEL') || 'gpt-4o-mini', max_tokens: 1, messages: [{ role: 'user', content: 'ok' }] } }),
  grok: (v) => ({ url: 'https://api.x.ai/v1/chat/completions', key: v('XAI_API_KEY'),
    headers: (k) => ({ authorization: `Bearer ${k}` }),
    body: { model: v('XAI_MODEL') || 'grok-4.20-0309-non-reasoning', max_tokens: 1, messages: [{ role: 'user', content: 'ok' }] } }),
  gemini: (v) => ({ key: v('GEMINI_API_KEY'), headers: () => ({}),
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(v('GEMINI_MODEL') || 'gemini-2.5-flash')}:generateContent`,
    body: { contents: [{ parts: [{ text: 'ok' }] }], generationConfig: { maxOutputTokens: 1 } } }),
};
async function probeOthers() {
  const env = fs.readFileSync(ENV, 'utf8');
  const v = (k) => ((env.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1] || '').trim().replace(/^["']|["']$/g, '');
  const out = {};
  for (const [name, make] of Object.entries(PROVIDERS)) {
    const p = make(v);
    if (!p.key) { out[name] = { state: 'unknown', note: 'no key in .env' }; continue; }
    try {
      const url = name === 'gemini' ? `${p.url}?key=${encodeURIComponent(p.key)}` : p.url;
      const r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { 'content-type': 'application/json', ...p.headers(p.key) }, body: JSON.stringify(p.body) });
      if (r.ok) { out[name] = { state: 'live', note: `HTTP ${r.status}` }; continue; }
      const msg = JSON.stringify(await r.json().catch(() => ({}))).toLowerCase();
      const empty = /insufficient_quota|exceeded your current quota|billing|credit|spending limit|payment|balance/.test(msg);
      const freeUsed = name === 'gemini' && r.status === 429;   // free daily quota used up: not a money question
      out[name] = { state: empty ? 'no-credit' : freeUsed ? 'free-quota-used' : 'unknown', note: `HTTP ${r.status}` };
    } catch (e) { out[name] = { state: 'unknown', note: String(e.message).slice(0, 60) }; }
  }
  return out;
}
const CREDIT = path.join(HOME, '.openclaw', 'private', 'provider-credit.json');
function reportOthers(now) {
  let prev = {}; try { prev = JSON.parse(fs.readFileSync(CREDIT, 'utf8')); } catch { /* first run */ }
  const ts = new Date().toISOString();
  console.log(`${ts} live check (report only, order unchanged): ${Object.entries(now).map(([n, s]) => `${n} ${s.state} (${s.note})`).join(' · ')}`);
  const next = { ...prev };
  for (const [n, s] of Object.entries(now)) {
    if (s.state === 'unknown') continue;   // a network hiccup never overwrites what we last knew
    if (s.state === 'live' && prev[n] && prev[n].state === 'no-credit') console.log(`${ts} TOP-UP SEEN: ${n} answered again (was no-credit since ${prev[n].since})`);
    next[n] = { state: s.state, since: prev[n] && prev[n].state === s.state ? prev[n].since : ts, checked: ts };
  }
  if (!DRY) fs.writeFileSync(CREDIT, JSON.stringify(next, null, 2));
}

function apply(tier) {
  const t = TIERS[tier];
  if (!t) throw new Error(`unknown tier ${tier}`);
  const stamp = new Date().toISOString().slice(0, 10);
  // .env: replace each key in place, or append it — never touch any other line.
  let env = fs.readFileSync(ENV, 'utf8');
  for (const [k, v] of Object.entries(t.env)) {
    env = new RegExp(`^${k}=.*$`, 'm').test(env) ? env.replace(new RegExp(`^${k}=.*$`, 'm'), `${k}=${v}`) : `${env.replace(/\n?$/, '\n')}${k}=${v}\n`;
  }
  const oc = JSON.parse(fs.readFileSync(OCJSON, 'utf8'));
  const before = JSON.stringify(oc.agents.defaults.model);
  oc.agents.defaults.model = { ...oc.agents.defaults.model, ...t.openclaw };
  if (DRY) return console.log(`[dry] ${tier}: .env ${JSON.stringify(t.env)} · openclaw ${before} → ${JSON.stringify(oc.agents.defaults.model)}`);
  fs.copyFileSync(ENV, `${ENV}.bak-model-tier-${stamp}`);
  fs.copyFileSync(OCJSON, `${OCJSON}.bak-model-tier-${stamp}`);
  fs.writeFileSync(ENV, env);
  fs.writeFileSync(OCJSON, `${JSON.stringify(oc, null, 2)}\n`);   // OpenClaw hot-reloads its model config
  // 30 Oct 2026 (Elena: "A"): the other bots get the same switch, so a top-up or an empty account changes the order
  // fleet-wide, not only in cto-aipa. Only the MODEL_TIER line is touched; each bot re-reads it on every call.
  for (const bot of FLEET_ENVS) {
    if (!fs.existsSync(bot)) continue;
    const b = fs.readFileSync(bot, 'utf8');
    const line = `MODEL_TIER=${t.env.MODEL_TIER}`;
    const next = /^MODEL_TIER=.*$/m.test(b) ? b.replace(/^MODEL_TIER=.*$/m, line) : `${b.replace(/\n?$/, '\n')}${line}\n`;
    if (next !== b) { fs.copyFileSync(bot, `${bot}.bak-model-tier-${stamp}`); fs.writeFileSync(bot, next); }
  }
  console.log(`tier ${tier} applied (${stamp}) — cto-aipa, OpenClaw and ${FLEET_ENVS.length} bot .env files`);
}

const FLEET_ENVS = ['VibeJobHunterAIPA_AIMCF', 'EspaLuzWhatsApp', 'EspaLuzFamilybot', 'EspaLuz_Influencer', 'dragontrade-agent']
  .map((d) => path.join(HOME, d, '.env'));

const STATE = path.join(HOME, '.openclaw', 'private', 'model-tier.json');
/**
 * 1 Jan 2027 (Elena: "other agents are not given chances to use Claude … only if the kids' classroom is not used"): all
 * keys draw on one Claude balance, so while the kids classroom was used in the last 48 h the bots stay free-first and the
 * class (which asks Claude first by itself) gets the credit. Reads only the time of the newest lesson row.
 * Returns that time, or null = not used OR could not be read: then everything works exactly as before this rule.
 */
const CLASSROOM_HOURS = 48;
async function classroomLastUsed() {
  const forced = arg('classroom');   // test only: used | idle
  if (forced) return forced === 'used' ? new Date().toISOString() : null;
  try {
    const env = fs.readFileSync(ENV, 'utf8');
    const val = (k) => ((env.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1] || '').trim().replace(/^["']|["']$/g, '');
    const url = val('ESPALUZ_SUPABASE_URL'), key = val('ESPALUZ_SUPABASE_SERVICE_KEY');
    if (!url || !key) throw new Error('ESPALUZ_SUPABASE_URL / _SERVICE_KEY missing');
    const since = new Date(Date.now() - CLASSROOM_HOURS * 3600e3).toISOString();
    const r = await fetch(`${url}/rest/v1/learning_sessions?select=created_at&session_type=in.(classroom,classroom_ru)` +
      `&created_at=gte.${since}&order=created_at.desc&limit=1`,
      { headers: { apikey: key, authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return ((await r.json())[0] || {}).created_at || null;
  } catch (e) { console.log(`classroom check failed, rule skipped: ${String(e.message).slice(0, 80)}`); return null; }
}

function current() {
  try { return JSON.parse(fs.readFileSync(STATE, 'utf8')).tier; } catch { /* first run */ }
  const env = fs.readFileSync(ENV, 'utf8');
  if ((env.match(/^MODEL_TIER=(\w+)/m) || [])[1] === 'free') return 'free';
  return /^FACTCHECK_MODEL=claude-sonnet/m.test(env) ? 'claude' : 'opus';
}

(async () => {
  let tier = arg('tier'), why = 'set by hand';
  if (process.argv.includes('--auto')) {
    let d = billingDecision();
    const now = current();
    // 13 Nov 2026: the live check has the last word only when it is SURE; 'unknown' leaves everything as before.
    // An email OLDER than a live-check decision is old news: it must not undo that decision on a network hiccup.
    let st = {}; try { st = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { /* first run */ }
    if (d && d.at && /live 1-token check/.test(st.why || '') && d.at < Date.parse(st.at || 0)) d = null;
    const want = d ? d.tier : now;
    const p = arg('probe') ? { state: arg('probe'), note: 'forced for a test' } : await probeClaude();
    if (p.state === 'live' && want === 'free') d = { tier: 'claude', why: `Claude answered a live 1-token check (${p.note}) - credit is there even though no billing email said so` };
    if (p.state === 'no-credit' && want !== 'free') d = { tier: 'free', why: `Claude refused a live 1-token check (${p.note}): credit balance too low` };
    console.log(`${new Date().toISOString()} live Claude check: ${p.state} (${p.note})`);
    try { reportOthers(await probeOthers()); } catch (e) { console.log(`report-only check failed: ${String(e.message).slice(0, 80)}`); }
    if ((d ? d.tier : now) !== 'free') {
      const used = await classroomLastUsed();
      if (used) d = { tier: 'free', why: `the kids classroom was used in the last ${CLASSROOM_HOURS} h (${used.slice(0, 16)} UTC), so it keeps the Claude credit` };
    }
    // 25 Oct (Elena: "no daily garbage about my credits"): daily check, but it acts and messages ONLY on a change.
    if (!d || d.tier === now) return console.log(`${new Date().toISOString()} tier stays ${now}${d ? ` (${d.why})` : ' (no billing email in 45 days)'}`);
    tier = d.tier; why = d.why;
  }
  if (!tier) throw new Error('use --auto or --tier=free|claude|opus');
  apply(tier);
  if (!DRY) fs.writeFileSync(STATE, JSON.stringify({ tier, why, at: new Date().toISOString() }, null, 2));
  const say = {
    opus: 'Opus (strongest) for PrepClaw, its fact-checker and study packs.',
    claude: 'Claude first for all your bots: Opus for PrepClaw, Sonnet for its fact-checker and study packs — paid from your Max-plan credit, no top-up needed.',
    free: 'FREE mode: Gemini first for all your bots (PrepClaw, its fact-checker, study packs, CTO AIPA drafts); Claude only if Gemini fails and credit is left. Expect a few more 🔎 corrections.',
  }[tier];
  notify(`💳 Model mode: ${say}\nWhy: ${why}.`);
})().catch((e) => { console.log(`⚠️ model-tier: ${e.message}`); process.exitCode = 1; });
