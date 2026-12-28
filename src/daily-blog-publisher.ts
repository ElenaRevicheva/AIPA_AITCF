/**
 * Daily Hashnode publisher: Claude long-form → GraphQL publishPost.
 * Opt-in via HASHNODE_DAILY_ENABLED=true. Token + publication from env (same as scripts/hashnode-publish.mjs).
 *
 * Listed vs delisted: aideazz.xyz/blog loads posts via Hashnode *public* GraphQL (`publication.posts`).
 * Delisted posts are hidden from that feed and often 404 for logged-out visitors — so daily posts default
 * to **listed** (public). Opt into stealth with HASHNODE_DAILY_DELISTED=true or HASHNODE_DAILY_PUBLIC=false.
 *
 * **Pipeline (listed):** After publishPost, we poll the *same* unauthenticated GQL the portfolio uses
 * (`HASHNODE_HOST`, default aideazz.hashnode.dev) until `publication.post(slug)` returns — then we Dev.to
 * cross-post. If the post never appears in public GQ, we throw (Telegram failure, no Dev.to), so you do not
 * get a “success” when aideazz /blog would stay empty.
 * Set HASHNODE_HOST on the server to the same host as the site’s VITE_HASHNODE_HOST.
 */
import * as cron from "node-cron";
import * as fs from "fs";
import * as path from "path";
import type { Anthropic } from "@anthropic-ai/sdk";
import { saveContentLog } from "./database";
import { claudeWithGroqFallback, geminiComplete, groqModel, completeWithProfileDetailed, freeTier } from "./llm-resilience";
import { SITEMAP_COMMIT_MESSAGE, devtoCanonicalPreface } from "./blog-github-commit";
import {
  MIN_FACTS,
  collectProductionEvidence,
  composeEvidenceFallbackArticle,
  renderEvidenceForPrompt,
  renderLicensedNumbersForPrompt,
  salvageArticleAgainstEvidence,
  stripUnverifiedNumbers,
  verifyArticleAgainstEvidence,
  type EvidenceBundle,
} from "./blog-evidence";

/**
 * 2026-05-27 — Anthropic-credit-exhaustion resilience.
 *
 * Daily blog generation was a single point of failure: a 400 credit-balance
 * error from Anthropic took the whole publish cycle down. With Elena's tight
 * Anthropic budget, this would happen multiple days per month and the engine
 * would silently miss its daily blog post.
 *
 * Pattern matches src/lead-triage.ts (the canonical Groq-fallback pattern in
 * this repo): try Anthropic first → on credit-exhaustion 400, fall through to
 * Groq (model id via groqModel() — see llm-resilience.ts) using the official groq-sdk
 * (which sets a Cloudflare-compatible UA — bypasses the urllib 1010 bug
 * documented in EspaLuzWhatsApp/espaluz_bridge.py:2887).
 *
 * Non-credit errors re-throw normally so retry logic upstream still works.
 */
/**
 * 26 Oct 2026 (Elena: all five providers wired, nothing dead-ends). The blog's own chain (Gemini → Anthropic → Groq
 * → Grok) threw on a non-credit Anthropic error and when Groq + Grok were both down, and never reached OpenAI. It runs
 * unchanged; if it throws or returns nothing, the shared chain (Gemini, Groq, Grok, OpenAI, Claude) writes instead.
 */
async function generateTextWithGroqFallback(
  anthropic: Anthropic,
  model: string,
  maxTokens: number,
  system: string | null,
  userPrompt: string,
): Promise<string> {
  try {
    const own = await blogOwnChain(anthropic, model, maxTokens, system, userPrompt);
    if (own && own.trim()) return own;
    console.warn("📰 Blog's own chain returned nothing — shared chain writes");
  } catch (e: any) {
    console.warn(`📰 Blog's own chain failed (${String(e?.message || e).slice(0, 100)}) — shared chain writes`);
  }
  const r = await completeWithProfileDetailed("quality", system, userPrompt, maxTokens, "blog/article");
  return r.text;
}

async function blogOwnChain(
  anthropic: Anthropic,
  model: string,
  maxTokens: number,
  system: string | null,
  userPrompt: string,
): Promise<string> {
  // Free-first: Gemini's generous free tier writes the article at $0, decoupled from the
  // exhausted Anthropic credits / Groq daily cap that keep breaking the daily blog. Only
  // fall through to the paid/limited Anthropic→Groq→Grok chain if Gemini fails or is empty.
  try {
    const g = (await geminiComplete(system, userPrompt, maxTokens, "blog/article")).trim();
    if (g) { console.warn(`📰 Gemini wrote ${g.length} chars — blog cycle continues`); return g; }
  } catch (ge: any) {
    console.warn("📰 Gemini blog-gen failed, falling back to Anthropic/Groq/Grok:", String(ge?.message || ge).slice(0, 120));
  }
  try {
    // 30 Oct 2026: free mode skips Claude here; the shared chain (Groq, Grok, OpenAI, Claude last) writes instead.
    if (freeTier()) throw new Error("MODEL_TIER=free");
    const resp = await anthropic.messages.create({ // tier-gated
      model,
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages: [{ role: "user", content: userPrompt }],
    });
    const block = resp.content[0];
    return block && block.type === "text" ? block.text : "";
  } catch (e: any) {
    const msg = String(e?.message || e || "");
    const status = e?.status ?? e?.statusCode ?? null;
    const isCreditExhaustion =
      (status === 400 || msg.includes("400")) &&
      (msg.toLowerCase().includes("credit") || msg.toLowerCase().includes("balance"));
    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (!isCreditExhaustion || !groqKey) throw e;

    console.warn(`📰 Anthropic credit exhausted on blog generation — falling back to Groq ${groqModel()}`);
    const { default: Groq } = await import("groq-sdk");
    const groq = new Groq({ apiKey: groqKey });
    const messages: Array<{ role: "system" | "user"; content: string }> = system
      ? [{ role: "system", content: system }, { role: "user", content: userPrompt }]
      : [{ role: "user", content: userPrompt }];

    // Groq free tier = 12,000 tokens-per-minute. When Anthropic is fully exhausted,
    // EVERY agent's fallback competes for that budget in the same minute, so the big
    // blog-generation call can hit a 413/429 "tokens per minute" error. Retry with a
    // wait that lets the per-minute window reset — a transient congestion spike must
    // not kill the daily blog (the exact gap that made the fallback look "broken").
    const GROQ_MAX_RETRIES = 4;
    for (let attempt = 1; attempt <= GROQ_MAX_RETRIES; attempt++) {
      try {
        const groqResp = await groq.chat.completions.create({
          model: groqModel(),
          messages,
          max_tokens: Math.min(maxTokens, 8000), // Groq max for this model
          temperature: 0.7,
        });
        const reply = groqResp.choices[0]?.message?.content?.trim() || "";
        if (reply) console.warn(`📰 Groq fallback returned ${reply.length} chars — blog cycle continues`);
        return reply;
      } catch (ge: any) {
        const gmsg = String(ge?.message || ge || "");
        const gstatus = ge?.status ?? ge?.statusCode ?? null;
        // Daily token cap (TPD) — waiting seconds is pointless; jump straight to Grok.
        const isDailyCap = /tokens per day|\bTPD\b/i.test(gmsg);
        const isRateLimit =
          gstatus === 429 || gstatus === 413 ||
          /rate.?limit|tokens per minute|\bTPM\b|too large|\b429\b|\b413\b/i.test(gmsg);
        if (isDailyCap || !isRateLimit || attempt === GROQ_MAX_RETRIES) {
          console.error(`📰 Groq fallback failed (attempt ${attempt}/${GROQ_MAX_RETRIES}${isDailyCap ? ', daily cap' : ''}): ${gmsg.slice(0, 160)}`);
          // Tier 3: Grok (xAI team credits) — keeps the daily blog alive when both
          // Anthropic (credits) and Groq (daily cap) are down.
          if (process.env.XAI_API_KEY?.trim()) {
            const { grokComplete } = await import("./llm-resilience");
            console.warn("📰 Falling back to Grok (xAI) for blog generation");
            return grokComplete(system, userPrompt, maxTokens, "daily-blog/grok");
          }
          throw ge;
        }
        const waitMs = 30_000 + attempt * 5_000; // per-minute TPM window — wait it out
        console.warn(`📰 Groq ${gstatus ?? ""} TPM/rate limit — retry ${attempt + 1}/${GROQ_MAX_RETRIES} in ${Math.round(waitMs / 1000)}s`);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
    return "";
  }
}

const GQL = "https://gql.hashnode.com/";

/** Base site where /blog mirrors Hashnode via public GraphQL (see aideazz repo `src/lib/hashnode-public.ts`). */
const AIDEAZZ_SITE = (process.env.AIDEAZZ_SITE_URL || "https://aideazz.xyz").replace(/\/$/, "");

/**
 * Host for public, unauthenticated GraphQL — same as aideazz VITE_HASHNODE_HOST / `hashnode-public.ts`.
 * Portfolio lists posts only if this API returns the post.
 */
const HASHNODE_PUBLIC_HOST = (process.env.HASHNODE_HOST || "aideazz.hashnode.dev")
  .replace(/^https?:\/\//, "")
  .split("/")
  .at(0)
  ?.trim() || "aideazz.hashnode.dev";

/** True if posts are delisted (hidden from public feed + aideazz blog sync). Default: false = listed. */
export function dailyBlogIsDelisted(): boolean {
  if ((process.env.DAILY_BLOG_DELISTED ?? process.env.HASHNODE_DAILY_DELISTED) === "true") return true;
  if ((process.env.DAILY_BLOG_PUBLIC ?? process.env.HASHNODE_DAILY_PUBLIC) === "false") return true;
  return false;
}

/**
 * True when Dev.to is the only publish target (HASHNODE_ACCESS_TOKEN absent or DAILY_BLOG_DEVTO_ONLY=true). HASHNODE_ACCESS_TOKEN is the legacy Spanish-bundle GraphQL source token, unrelated to publishing.
 * In this mode runDailyBlogPost routes to runDailyDevToPost — no Hashnode API call is made.
 */
export function dailyBlogDevToOnly(): boolean {
  if ((process.env.DAILY_BLOG_DEVTO_ONLY ?? process.env.HASHNODE_DAILY_DEVTO_ONLY) === "true") return true;
  if (!process.env.HASHNODE_ACCESS_TOKEN?.trim()) return true;
  return false;
}

/**
 * 2 Nov 2026 (Elena: one funnel, without re-aiming the other products): an article that is ABOUT
 * EspaLuz ends with the one door families use. Deterministic, appended after the quality gates, and
 * a no-op for every other article. "About" = named in the title or at least twice in the body.
 */
export const ESPALUZ_DOOR = "https://aideazz.xyz/espaluz?utm_source=blog";
export function withEspaluzDoor(title: string, markdown: string): string {
  if (markdown.includes("aideazz.xyz/espaluz")) return markdown;
  const mentions = (markdown.match(/espaluz/gi) ?? []).length;
  if (!/espaluz/i.test(title) && mentions < 2) return markdown;
  return `${markdown.trimEnd()}\n\n*EspaLuz: live your new country in Spanish. Confidence, belonging and independence for international families in Latin America (web, WhatsApp, Telegram; 14 days free): [aideazz.xyz/espaluz](${ESPALUZ_DOOR})*\n`;
}

/** Convert article title to URL-safe slug for aideazz.xyz/blog/{slug} canonical. */
function titleToSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/-$/, "")
    .slice(0, 100);
}

/** Best-effort: confirm the Hashnode URL responds (may 403 from datacenter IPs — ignore then). */
async function verifyHashnodeUrlReachable(url: string): Promise<{ ok: boolean; status: number }> {
  try {
    const r = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        Accept: "text/html",
        "User-Agent": "Mozilla/5.0 (compatible; CTO-AIPA/1.0; +https://aideazz.xyz)",
      },
    });
    return { ok: r.ok, status: r.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

/** Public GraphQL (no token) — same query aideazz blog uses. If this fails, the portfolio will not list the post. */
async function publicGql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(GQL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) {
    throw new Error(`Public Hashnode GQL: ${json.errors.map((e) => e.message).join("; ")}`);
  }
  if (!json.data) throw new Error("Empty public Hashnode GQL data");
  return json.data;
}

/** True if the post is visible in the public publication (required for aideazz /blog + sitemap). */
export async function verifyPostInPublicHashnodeFeed(host: string, slug: string): Promise<boolean> {
  if (!slug) return false;
  const query = `
    query($host: String!, $slug: String!) {
      publication(host: $host) {
        post(slug: $slug) { id }
      }
    }
  `;
  try {
    const data = await publicGql<{
      publication: { post: { id: string } | null } | null;
    }>(query, { host, slug });
    return !!data?.publication?.post?.id;
  } catch {
    return false;
  }
}

/**
 * After publishPost, the public API can lag. Poll until the post is listable the same way aideazz fetches
 * the blog, or time out. Dev.to is only cross-posted after this passes (for listed posts).
 */
async function waitForPostInPublicHashnodeFeed(
  slug: string,
  maxAttempts: number,
  delayMs: number
): Promise<boolean> {
  for (let i = 0; i < maxAttempts; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, delayMs));
    const ok = await verifyPostInPublicHashnodeFeed(HASHNODE_PUBLIC_HOST, slug);
    if (ok) {
      console.log(`📰 Public feed: post available for aideazz (attempt ${i + 1}/${maxAttempts})`);
      return true;
    }
  }
  return false;
}

async function verifyUrlReachableWithRetries(
  url: string,
  opts: { maxAttempts: number; delayMs: number }
): Promise<{ ok: boolean; status: number }> {
  for (let i = 0; i < opts.maxAttempts; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, opts.delayMs));
    const r = await verifyHashnodeUrlReachable(url);
    if (r.ok || r.status === 403) return r;
    if (r.status !== 404) return r;
  }
  return verifyHashnodeUrlReachable(url);
}

/** Same bot as CTO AIPA; prefers HASHNODE-specific chat, else digest chat (so one ID works). */
function resolveTelegramNotifyChatId(): string | undefined {
  return (
    (process.env.TELEGRAM_DAILY_BLOG_NOTIFY_CHAT_ID ?? process.env.TELEGRAM_HASHNODE_NOTIFY_CHAT_ID)?.trim() ||
    process.env.TELEGRAM_LEADS_DIGEST_CHAT_ID?.trim()
  );
}

async function notifyTelegramBlogPublished(title: string, urlOrMessage: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = resolveTelegramNotifyChatId();
  if (!token || !chatId) return;
  // If urlOrMessage already contains newlines it's a pre-built message, else build one
  const text = urlOrMessage.includes("\n") ? urlOrMessage : `📰 Daily blog published\n\n${title}\n${urlOrMessage}`;
  try {
    const { tgSafeText } = await import("./tg-text.js");
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        // Post titles carry emoji and this text was never length-capped — one long
        // post would 400. tgSafeText caps it without splitting an emoji.
        text: tgSafeText(text, 4090),
        disable_web_page_preview: false,
      }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error("📰 Telegram blog-published notify failed:", r.status, t);
    }
  } catch (e) {
    console.error("📰 Telegram blog-published notify error:", e);
  }
}

async function notifyTelegramBlogFailure(message: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = resolveTelegramNotifyChatId();
  if (!token || !chatId) return;
  const text = `🚨 Daily blog FAILED (no Dev.to cross-post until fixed)\n\n${message}`;
  try {
    const { tgSafeText } = await import("./tg-text.js");
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        // A failure alert that is itself unsendable is the worst kind of silence.
        text: tgSafeText(text, 4090),
        disable_web_page_preview: true,
      }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error("📰 Telegram blog-failure notify failed:", r.status, t);
    }
  } catch (e) {
    console.error("📰 Telegram blog-failure notify error:", e);
  }
}

/** Rotating briefs — 20 topics. Each has a long-tail keyword and an opinionated, story-driven brief. */
export const DAILY_BLOG_TOPIC_BRIEFS: Array<{ keyword: string; brief: string }> = [
  {
    keyword: "Oracle Always Free production AI agents",
    brief:
      "Running 10 AI agents on Oracle Always Free: exact VM shape, PM2 supervision, RAM ceiling, and what crashes first when you hit the limit. Written from 18 months of operating — not a setup tutorial.",
  },
  {
    keyword: "AI-assisted development non-technical founder",
    brief:
      "How I build production TypeScript as an executive with no CS degree: Claude Code as a permanent pair programmer, not a shortcut. Concrete workflow — what I can fully explain, what I trust blindly, and why that's the honest answer.",
  },
  {
    keyword: "LLM routing cost Groq vs Claude",
    brief:
      "Why 76% of my inference hits Groq/Llama instead of Claude: a real cost and latency matrix after 18 months. When frontier models are the wrong economics — and the one step where they're non-negotiable.",
  },
  {
    keyword: "HubSpot CRM automation AI agents dedup",
    brief:
      "My 10 AI agents fill HubSpot automatically — no SDR, no manual entry. The dedup failure that created 300 duplicate deals, the pipeline routing fix, and what breaks when one agent skips the schema.",
  },
  {
    keyword: "WhatsApp AI bot production webhook failures",
    brief:
      "Three things that killed my first WhatsApp bot in production: webhook delivery gaps, in-memory state resets on PM2 restart, and Twilio rate limits at 2 AM. What tutorials never say about running messaging bots continuously.",
  },
  {
    keyword: "AI job application automation ATS limitations",
    brief:
      "VibeJobHunter fires applications every hour. Here's what it misses, the ATS rejection patterns I discovered, and the ethics boundary I drew around auto-apply. ATS isn't the enemy — blind automation is.",
  },
  {
    keyword: "pgvector Oracle Autonomous DB RAG production",
    brief:
      "Six months of pgvector on Oracle Autonomous DB: embedding model trade-offs, IVFFlat vs HNSW for my data size, and why retrieval quality dropped at 10k vectors. Real numbers, not benchmark charts.",
  },
  {
    keyword: "LangGraph stateful agents production checkpointing",
    brief:
      "Three LangGraph rewrites before it clicked: a state schema mismatch that silently discarded every job for weeks, checkpoint corruption, and the one pattern that finally made multi-step pipelines stable.",
  },
  {
    keyword: "generative engine optimization structured data citations",
    brief:
      "GEO isn't SEO with AI buzzwords — it's a different game: structured facts, authorship signals, citation-ready format, and durable pages on domains you control. What I changed to appear in Perplexity answers.",
  },
  {
    keyword: "fractional CTO AI vendor lock-in audit",
    brief:
      "The vendor lock-in decisions I made at AIdeazz that I'd unmake: one API contract I can't escape, one database choice that costs more than expected, one infra bet that aged badly. What a fractional CTO should audit before you're locked in.",
  },
  {
    keyword: "AI language learning WhatsApp conversation memory",
    brief:
      "Why WhatsApp beat a web app for Spanish learning: EspaLuz architecture — two-layer memory without a paid vector store, conversation continuity across sessions, and what 3 paying users taught me that 100 free signups couldn't.",
  },
  {
    keyword: "BrightData web unlocker B2B lead enrichment",
    brief:
      "When BrightData Web Unlocker is worth $1.50/CPM and when it's wasted money: what I learned enriching B2B leads before HubSpot push. Real false-positive rate, extraction failure modes, and which signals are actually worth scraping.",
  },
  {
    keyword: "AI agent evaluation harness 131 tests production",
    brief:
      "131 tests, 4 layers, $0.03/run: why I built an eval harness before writing new features. The silent failure I would have shipped without it — and what AI agent tests catch that unit tests fundamentally cannot.",
  },
  {
    keyword: "small business AI automation client pipeline results",
    brief:
      "What actually happened when I wired a construction-adjacent business to AI automation: real lead conversion numbers, the manual step that couldn't be removed no matter what, and why clients don't care about the tech stack.",
  },
  {
    keyword: "B2B lead generation AI agent X Twitter signals",
    brief:
      "How Algom Alpha finds B2B leads on X using hiring-adjacent keyword signals: the scoring logic, the false-positive rate I'm not proud of, and what 'qualified lead' actually means when a bot is deciding.",
  },
  {
    keyword: "executive career pivot AI developer non-traditional",
    brief:
      "From Deputy CEO at a Russian digital infrastructure program to solo AI builder in Panama: what executive experience transferred to running a tech startup, what was completely useless, and why I stopped hiding the gap.",
  },
  {
    keyword: "AI startup infrastructure cost breakdown real numbers",
    brief:
      "Real monthly line items for an AI startup running 10 agents: Oracle $0, Groq $12, BrightData $40/run, Claude API $8, Resend $4. Where the hidden costs accumulate — and what 'free tier' actually means at operating scale.",
  },
  {
    keyword: "Telegram bot ops dashboard AI agents production",
    brief:
      "Why Telegram replaced my web dashboard for running AI agents: broadcast to subscribers, inline keyboards for approval flows, and why a chat interface beats a web UI for a solo operator managing 10 live systems.",
  },
  {
    keyword: "AI content pipeline GSC gap analysis automated publishing",
    brief:
      "The blog pipeline that writes and publishes itself: GSC gap analysis picks the topic, Claude drafts the article, Dev.to gets the post, aideazz.xyz caches it. What 'content gap' actually means when you have 15 GSC queries.",
  },
  {
    keyword: "AI hiring automation ethics auto-apply boundary",
    brief:
      "The ethics line I drew inside VibeJobHunter: what I automated without hesitation, what I kept manual on purpose, and why auto-apply is a bad product decision even when it works technically. Where AI should stop in a job search.",
  },
];

/**
 * BUYER-QUESTION MODE (28 Oct 2026). A 22-prompt baseline across Perplexity, ChatGPT and
 * Google AI Mode found aideazz.xyz cited once — for the category question, from /portfolio —
 * and never for a buyer's own question (dental, plastic surgery, immigration, yacht/villa).
 * The agencies that ARE cited own plain pages answering those questions for one sector; the
 * 201 posts here answer "what broke in my pipeline today". So, until this list is spent, the
 * daily article answers one buyer question. The evidence-angle path stays as the fallback.
 * Briefs carry no digits on purpose: every number comes from the evidence bundle.
 * Baseline: docs/aideazz/AI_CITATION_BASELINE_2026-10-28.md
 */
export const DAILY_BLOG_BUYER_QUESTIONS: Array<{ lane: string; keyword: string; brief: string }> = [
  {
    lane: "dental",
    keyword: "how to get ChatGPT to recommend a dental clinic in Panama to international patients",
    brief: "A dental clinic owner in Panama asks how ChatGPT decides which clinic to recommend to a patient abroad, what the clinic itself controls, and which audit checks decide it.",
  },
  {
    lane: "plastic-surgery",
    keyword: "plastic surgery clinic Panama appear in ChatGPT and Google AI answers",
    brief: "A plastic surgery clinic in Panama wants to appear when a patient in the US asks an AI assistant where to go: what the assistants read, what a clinic page must contain, and how to measure it monthly.",
  },
  {
    lane: "immigration",
    keyword: "immigration lawyer Panama recommended by ChatGPT and Perplexity to expats",
    brief: "An immigration lawyer in Panama asks why AI assistants name some firms to relocating expats and not others, and what to change on the firm's own site first.",
  },
  {
    lane: "yacht-villa",
    keyword: "yacht charter or luxury villa in Panama recommended by AI assistants",
    brief: "A yacht charter or villa owner in Panama asks how ChatGPT and Gemini pick what to recommend to a tourist, why listing sites win today, and what an owner-run site needs to be cited.",
  },
  {
    lane: "category",
    keyword: "AI visibility audit for a service business in Panama GEO AEO",
    brief: "What an AI visibility audit actually checks for a service business in Panama, group by group, and how to read the score before paying anyone for GEO or AEO work.",
  },
  {
    lane: "dental",
    keyword: "dental tourism clinic Panama cited by AI search engines",
    brief: "Why a dental tourism clinic with good reviews can still be invisible to AI search: the difference between being readable by a crawler and being quotable in an answer.",
  },
  {
    lane: "medical-tourism",
    keyword: "medical tourism clinic Panama ChatGPT recommendation signals",
    brief: "The signals an AI assistant uses to describe a medical tourism clinic to a foreign patient, which ones a clinic can fix in a week, and which take months.",
  },
  {
    lane: "relocation",
    keyword: "relocation services Panama how AI assistants recommend providers",
    brief: "A relocation agency asks how to become the provider an AI assistant names to a family moving to Panama, and how to check monthly whether it is happening.",
  },
  {
    lane: "yacht-villa",
    keyword: "luxury villa rental Panama City AI search visibility checklist",
    brief: "A checklist for a luxury villa or boutique resort page so an AI assistant can quote it: identity, answers, structure, and the technical floor.",
  },
  {
    lane: "category",
    keyword: "measure share of voice in ChatGPT Perplexity and Google AI Mode for a local business",
    brief: "How to run a monthly share-of-voice check for a local service business across three AI engines, with a fixed prompt set, and what to record each month.",
  },
  // 24 Dec 2026 (Elena): the first ten were spent, so buyer mode returned null daily and the blog fell back to
  // engineer voice. More owner questions, same shape, still no digits.
  {
    lane: "real-estate",
    keyword: "real estate agency Panama recommended by ChatGPT to foreign buyers",
    brief: "A real estate agency in Panama asks why AI assistants name a few agencies to foreign buyers and not others, and what its own listings and pages must show to be named.",
  },
  {
    lane: "law-firm",
    keyword: "corporate law firm Panama cited by AI assistants for company formation",
    brief: "A corporate law firm asks how AI assistants answer an investor who wants to open a company in Panama, and what the firm's site must say plainly to be quoted.",
  },
  {
    lane: "accounting",
    keyword: "accounting firm Panama visible in ChatGPT answers for expat business owners",
    brief: "An accounting firm asks what an expat business owner sees when asking an AI assistant for an accountant in Panama, and what the firm can fix on its own site first.",
  },
  {
    lane: "school",
    keyword: "private international school Panama how AI assistants recommend schools to relocating families",
    brief: "A private school asks how AI assistants describe schools to a family moving to Panama, and which facts on the school's own pages decide whether it is mentioned.",
  },
  {
    lane: "language-school",
    keyword: "Spanish school for expats Panama appear in AI assistant answers",
    brief: "A Spanish school for adults asks why AI assistants recommend directories instead of the school itself, and what to publish so the assistant can quote it directly.",
  },
  {
    lane: "hotel",
    keyword: "boutique hotel Panama recommended by ChatGPT and Google AI Mode",
    brief: "A boutique hotel owner asks how AI assistants pick hotels to suggest, why booking sites win today, and what the hotel's own site needs so it can be cited.",
  },
  {
    lane: "restaurant",
    keyword: "restaurant Panama City showing up when tourists ask AI where to eat",
    brief: "A restaurant owner asks what an AI assistant reads before answering where to eat in Panama City, and which simple changes on the restaurant's site matter most.",
  },
  {
    lane: "coworking",
    keyword: "coworking space Panama recommended by AI assistants to digital nomads",
    brief: "A coworking space asks how to become the place AI assistants name to remote workers arriving in Panama, and how to check whether it is happening.",
  },
  {
    lane: "veterinary",
    keyword: "veterinary clinic Panama found by expats through AI assistants",
    brief: "A veterinary clinic asks how expats moving with pets find a vet through AI assistants, and what the clinic's page must state so the assistant trusts it.",
  },
  {
    lane: "eye-clinic",
    keyword: "eye clinic Panama LASIK patients abroad asking AI assistants",
    brief: "An eye clinic asks how foreign patients researching eye surgery through AI assistants decide where to go, and what the clinic controls in that answer.",
  },
  {
    lane: "fertility",
    keyword: "fertility clinic Panama visibility in AI answers for international patients",
    brief: "A fertility clinic asks how AI assistants talk about clinics to international patients, and how to present credentials and answers plainly enough to be quoted.",
  },
  {
    lane: "dermatology",
    keyword: "cosmetic dermatology clinic Panama cited by ChatGPT",
    brief: "A cosmetic dermatology clinic asks why AI assistants describe some clinics in detail and skip others, and which pages to write first.",
  },
  {
    lane: "tour-operator",
    keyword: "tour operator Panama recommended by AI trip planners",
    brief: "A tour operator asks how AI trip planners choose which tours to suggest in Panama, and what its own site must contain to be part of the plan.",
  },
  {
    lane: "coffee-tour",
    keyword: "coffee farm tour Boquete recommended by AI assistants to travelers",
    brief: "A coffee farm in Boquete asks how travelers using AI assistants discover farm tours, and what the farm's page must say so the assistant can recommend it.",
  },
  {
    lane: "wedding",
    keyword: "wedding planner Panama found through ChatGPT by couples abroad",
    brief: "A wedding planner asks how couples abroad ask AI assistants for a planner in Panama, and what proof and answers the planner's site should show.",
  },
  {
    lane: "moving",
    keyword: "international moving company Panama visible in AI assistant answers",
    brief: "A moving company asks how a family planning a move asks an AI assistant for movers, and how the company can become a quoted option.",
  },
  {
    lane: "property-management",
    keyword: "property management company Panama recommended to foreign owners by AI",
    brief: "A property manager asks how foreign owners use AI assistants to find someone to run a rental, and what a trustworthy answer needs from the manager's site.",
  },
  {
    lane: "insurance",
    keyword: "insurance broker Panama for expats appear in ChatGPT answers",
    brief: "An insurance broker asks what an expat sees when asking an AI assistant for health insurance help in Panama, and what the broker can publish so it is named.",
  },
  {
    lane: "visa-consultant",
    keyword: "residency and visa consultant Panama cited by AI assistants",
    brief: "A residency consultant asks why AI assistants send people to government pages and forums, and how a consultant's plain answers can become the cited source.",
  },
  {
    lane: "fitness",
    keyword: "yoga or fitness studio Panama City found through AI assistants",
    brief: "A fitness studio asks how newcomers ask AI assistants where to train, and what small facts on the studio's page change whether it is mentioned.",
  },
  {
    lane: "category",
    keyword: "why good Google reviews do not get a business into ChatGPT answers",
    brief: "A business owner with strong Google reviews asks why AI assistants still do not mention the business, and what an assistant needs beyond reviews.",
  },
  {
    lane: "category",
    keyword: "should a small business pay an agency for GEO or fix it alone",
    brief: "A small business owner asks whether to pay an agency for AI search visibility or start alone, and which checks are worth doing before spending anything.",
  },
  {
    lane: "category",
    keyword: "how long until ChatGPT notices changes to a business website",
    brief: "A business owner asks how long it takes before AI assistants reflect changes to the website, and how to check progress without guessing.",
  },
  {
    lane: "category",
    keyword: "does a business need Spanish and English pages to be cited by AI assistants in Latin America",
    brief: "A business in Latin America asks whether AI assistants answer differently in Spanish and English, and whether both languages are needed on its site.",
  },
  {
    lane: "category",
    keyword: "what is llms.txt and does a small business website need one",
    brief: "A business owner hears about llms.txt and asks what it is in plain words, whether it helps AI assistants, and what to do before worrying about it.",
  },
  {
    lane: "category",
    keyword: "business with only Instagram and no website invisible to AI assistants",
    brief: "A business that lives on Instagram asks why AI assistants never recommend it, and what the smallest website it needs looks like.",
  },
  {
    lane: "category",
    keyword: "what a business owner should ask before hiring someone for AI search visibility",
    brief: "A business owner asks what questions separate a real AI visibility specialist from someone selling buzzwords, and how to check the work after a month.",
  },
  {
    lane: "category",
    keyword: "how AI assistants decide which local business to recommend",
    brief: "A local business owner asks in plain words how ChatGPT, Perplexity and Google AI Mode decide whom to recommend, and which parts of that the owner controls.",
  },
];

function buyerStatePath(): string {
  return path.join(path.dirname(statePath()), "daily-blog-buyer-questions.json");
}
function readBuyerDone(): Record<string, string> {
  try {
    return JSON.parse(fs.readFileSync(buyerStatePath(), "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}
export function markBuyerQuestionDone(keyword: string, slug: string): void {
  const done = readBuyerDone();
  done[keyword] = slug;
  fs.writeFileSync(buyerStatePath(), JSON.stringify(done, null, 2), "utf8");
}
/** Next buyer question not yet answered on this blog; null when the list is spent or the mode is off. */
export function pickBuyerQuestion(): { lane: string; keyword: string; brief: string } | null {
  if ((process.env.DAILY_BLOG_BUYER_MODE ?? "true") !== "true") return null;
  const done = readBuyerDone();
  for (const q of DAILY_BLOG_BUYER_QUESTIONS) {
    if (done[q.keyword]) continue;
    if (findNearDuplicate(q.keyword, titleToSlug(q.keyword))) continue;
    return q;
  }
  return null;
}

const BANNED_PHRASES = [
  /game[- ]changer/i,
  /revolutionary/i,
  /unlock the power/i,
  /in today's fast[- ]paced/i,
  /in this comprehensive guide/i,
  /leverage synergies/i,
  /cutting[- ]edge solution/i,
  /dive deep into/i,
];

const ME_QUERY = `
  query MePub {
    me {
      username
      publications(first: 10) {
        edges {
          node {
            id
            title
            domainInfo { hashnodeSubdomain }
          }
        }
      }
    }
  }
`;

const PUBLISH_MUTATION = `
  mutation PublishPost($input: PublishPostInput!) {
    publishPost(input: $input) {
      post { id title url slug }
    }
  }
`;

function authHeader(token: string): string {
  return token.trim().replace(/^Bearer\s+/i, "");
}

async function gql<T>(query: string, variables: Record<string, unknown> | undefined, token: string): Promise<T> {
  const res = await fetch(GQL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: authHeader(token),
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message).join("; "));
  }
  if (!json.data) throw new Error("Empty GraphQL data");
  return json.data;
}

function statePath(): string {
  const base = (process.env.DAILY_BLOG_TOPIC_STATE_DIR ?? process.env.HASHNODE_TOPIC_STATE_DIR) || path.join(process.cwd(), "data");
  if (!fs.existsSync(base)) fs.mkdirSync(base, { recursive: true });
  return path.join(base, "hashnode-last-topic.json");
}

function readTopicIndex(): number {
  try {
    const raw = fs.readFileSync(statePath(), "utf8");
    const j = JSON.parse(raw) as { lastIndex?: number };
    return typeof j.lastIndex === "number" && j.lastIndex >= 0 ? j.lastIndex : -1;
  } catch {
    return -1;
  }
}

function writeTopicIndex(i: number): void {
  fs.writeFileSync(statePath(), JSON.stringify({ lastIndex: i, updatedAt: new Date().toISOString() }, null, 2), "utf8");
}

/**
 * Write published post to data/blog-posts-cache.json so blog-es-bundle can serve
 * it without hitting dev.to's paginated API.
 *
 * `stream` says WHICH publisher produced the entry, and it matters because the
 * daily generator's cooldown reads this same file. Anything written here without
 * a stream is a daily post (every entry predating Aug 19 2026), so the default
 * preserves the old behaviour exactly. Hand-curated streams — the AI Ops Wiki
 * field notes — pass "fieldnote" so they stay servable and stay in the sitemap
 * without being mistaken for the daily cadence.
 */
export type BlogStream = "daily" | "fieldnote";

export function saveBlogPostCache(entry: {
  slug: string; title: string; markdown: string; devtoUrl: string; aideazzBlogUrl: string; stream?: BlogStream; esPublished?: boolean;
}): void {
  const cacheFile = path.join((process.env.DAILY_BLOG_TOPIC_STATE_DIR ?? process.env.HASHNODE_TOPIC_STATE_DIR) || path.join(process.cwd(), "data"), "blog-posts-cache.json");
  let cache: Record<string, typeof entry & { publishedAt: string }> = {};
  try { cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")); } catch { /* first run */ }
  cache[entry.slug] = { ...entry, stream: entry.stream ?? "daily", publishedAt: new Date().toISOString() };
  fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 2), "utf8");
}


/** Regenerate sitemap.xml from cache + static pages, commit to ElenaRevicheva/aideazz via GitHub API. */
/**
 * pushSitemapToGithub() was removed on 2026-08-23. The sitemap has ONE writer.
 *
 * It could not do its job from here and kept undoing the build's work. It
 * sourced blog URLs from this publisher's own JSON cache (59 entries) rather
 * than from the pages that actually ship (118), and emitted /blog/<slug> with
 * no trailing slash -- which on IPFS 301s to the directory form, reverting the
 * 4 Aug canonical fix. Every run it fired, the committed sitemap fell from ~134
 * URLs to ~73 with the slashes stripped.
 *
 * The reason is structural, not a bug to patch: this process runs on the VM and
 * has no copy of the shipped public/blog/<slug>/index.html tree, so it cannot
 * know what is actually live. A cache is the only source available to it, and a
 * cache is exactly the wrong one.
 *
 * scripts/generate-sitemap.mjs in the website repo already owns this. It runs
 * inside `npm run build`, before vite copies public/ into dist/, and it reads
 * the shipped files -- the only source that agrees with what a crawler fetches.
 * So the served sitemap ALWAYS came from that generator; this function only
 * ever wrote a worse fallback for the case where the build fails.
 *
 * If a sitemap needs regenerating outside a deploy, run that script in the
 * website repo and commit the result.
 */

/**
 * Put THIS article's static HTML, then the sitemap. One GitHub commit that
 * 4everland will actually build — never the all-articles skip-ci storm.
 * Returns whether the HTML PUT succeeded.
 */
async function shipNewArticleCanonical(article: {
  slug: string;
  title: string;
  markdown: string;
  devtoUrl: string;
  aideazzBlogUrl: string;
}): Promise<boolean> {
  const { pushOneArticleHtml } = await import("./blog-static-pages");
  const htmlOk = await pushOneArticleHtml({
    slug: article.slug,
    title: article.title,
    markdown: article.markdown,
    devtoUrl: article.devtoUrl,
    url: article.aideazzBlogUrl,
  });
  if (!htmlOk) {
    console.warn("📄 BlogStatic: canonical HTML push failed — GEO/AEO page will 404 until retry");
  }
  return htmlOk;
}

/**
 * 24 Dec 2026 (Elena): new posts only — a crawlable Spanish twin at /blog/<slug>/es/. Reuses the existing
 * translator (free Gemini first, cached) and the same page builder; then the English page is re-put with
 * hreflang pointing at the twin. Background only: a translation failure never touches the English post.
 */
async function shipSpanishTwin(a: { slug: string; title: string; markdown: string; devtoUrl: string; aideazzBlogUrl: string }): Promise<void> {
  if ((process.env.BLOG_ES_STATIC ?? "true") !== "true") return;
  try {
    const { getOrCreateSpanishBundle } = await import("./blog-es-bundle");
    const es = await getOrCreateSpanishBundle(a.slug);
    const { pushOneArticleHtml } = await import("./blog-static-pages");
    const esOk = await pushOneArticleHtml({ slug: a.slug, title: es.title, markdown: es.markdown, lang: "es" });
    if (!esOk) {
      console.warn(`📄 BlogStatic ES: Spanish page push failed for ${a.slug} — English stays as it is`);
      return;
    }
    saveBlogPostCache({ ...a, esPublished: true });
    const enOk = await pushOneArticleHtml({ slug: a.slug, title: a.title, markdown: a.markdown, devtoUrl: a.devtoUrl, url: a.aideazzBlogUrl, esPublished: true });
    console.log(`📄 BlogStatic ES: ✅ ${AIDEAZZ_SITE}/blog/${a.slug}/es/ shipped (English hreflang ${enOk ? "added" : "NOT added"})`);
  } catch (e) {
    console.warn(`📄 BlogStatic ES: skipped for ${a.slug} (${e instanceof Error ? e.message : String(e)})`);
  }
}

export function getBlogPostCachePath(): string {
  return path.join((process.env.DAILY_BLOG_TOPIC_STATE_DIR ?? process.env.HASHNODE_TOPIC_STATE_DIR) || path.join(process.cwd(), "data"), "blog-posts-cache.json");
}

/** Returns true if this slug already exists in the local cache (= canonical URL collision risk). */
function slugAlreadyPublished(slug: string): boolean {
  try {
    const cacheFile = getBlogPostCachePath();
    if (!fs.existsSync(cacheFile)) return false;
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Record<string, unknown>;
    return Object.prototype.hasOwnProperty.call(cache, slug);
  } catch {
    return false;
  }
}

/**
 * Overlap threshold, in percent, above which two articles are treated as the
 * same article. 60 was picked by replaying every slug already shipped: it
 * separates the 19 real cannibalising clusters from unrelated posts that merely
 * share vocabulary. Override with DAILY_BLOG_DUP_THRESHOLD if the corpus drifts.
 */
const DUP_OVERLAP_THRESHOLD = Number(process.env.DAILY_BLOG_DUP_THRESHOLD ?? 60);

/** Words that carry no topical signal, so they must not prop up a similarity score. */
/** Minimum shared topic-words before an overlap percentage is trusted at all. */
const DUP_MIN_SHARED_TOKENS = Number(process.env.DAILY_BLOG_DUP_MIN_SHARED ?? 3);

const DUP_STOPWORDS = new Set(
  ("the a an to in of for my is it and not what why how i with on at from that " +
   "this actually before you your me our we was were are be been has have had " +
   "its into over under than then when while about after also just only more most")
    .split(" "),
);

/** Topic-bearing tokens of a title/slug, with any -YYYY-MM-DD disambiguator stripped. */
function dupTokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/-20\d{2}-\d{2}-\d{2}\b/g, "")
      .split(/[^a-z0-9]+/)
      // A bare year is a date, not a topic: "Commit: aideazz — 2026-10-15" and "commit-aideazz-2026-10-04" shared
      // {commit, aideazz, 2026} = 3 tokens = 100%, and the 15 Oct measured-notes fallback was refused as a duplicate.
      .filter((w) => w.length > 2 && !DUP_STOPWORDS.has(w) && !/^20\d{2}$/.test(w)),
  );
}

/**
 * Near-duplicate detector.
 *
 * Exact-slug equality is the wrong test. The model rewords one brief into
 * "...-to-stop-losing-state" on Tuesday and "...-to-production-stability" on
 * Friday: different slug, same article, and a hasOwnProperty check sees nothing.
 * Both pages then answer the same query and split the authority between them
 * instead of compounding it. So measure overlap, not equality.
 *
 * Returns the closest already-published article at or above the threshold, or
 * null when today's piece is genuinely new.
 */
function findNearDuplicate(
  title: string,
  slug: string,
): { slug: string; overlapPct: number } | null {
  try {
    const cacheFile = getBlogPostCachePath();
    if (!fs.existsSync(cacheFile)) return null;
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Record<
      string,
      { title?: string } | undefined
    >;
    const mine = dupTokens(`${slug} ${title}`);
    if (!mine.size) return null;

    let closest: { slug: string; overlapPct: number } | null = null;
    for (const [existingSlug, entry] of Object.entries(cache)) {
      const theirs = dupTokens(`${existingSlug} ${entry?.title ?? ""}`);
      if (!theirs.size) continue;
      let shared = 0;
      for (const t of mine) if (theirs.has(t)) shared++;
      const overlapPct = Math.round((shared / Math.min(mine.size, theirs.size)) * 100);
      // A percentage alone over-fires on very short titles: a three-token slug
      // needs only two shared words to clear 60%. Require real shared substance
      // too, so a genuinely new short-titled post is never silently skipped.
      if (shared < DUP_MIN_SHARED_TOKENS) continue;
      if (overlapPct >= DUP_OVERLAP_THRESHOLD && (!closest || overlapPct > closest.overlapPct)) {
        closest = { slug: existingSlug, overlapPct };
      }
    }
    return closest;
  } catch {
    return null;
  }
}

// ── Bing (IndexNow) + Bluesky — 15 Oct 2026, Elena: "wire bing and bluesky" ─────────────────────────────────────────
// IndexNow tells Bing — whose index ChatGPT search and Copilot answer from — plus Yandex, Naver and Seznam about a new
// URL at once. The key file public/45140d69dde7068abddcad3d4ea73f0f.txt has been live on aideazz.xyz since 19 Jul
// (aideazz 57bfd42) and nothing ever submitted a URL with it. Bluesky gets a link card built from the title and the
// article's own first lines: no model writes it, so it cannot claim anything the article does not. Both run after the
// page actually answers 200, in the background, so neither can delay or break a publish.
const INDEXNOW_KEY = process.env.INDEXNOW_KEY?.trim() || "45140d69dde7068abddcad3d4ea73f0f";
const BLUESKY_PDS = "https://bsky.social/xrpc";

async function waitUntilLive(url: string, maxMinutes = 20): Promise<boolean> {
  for (let i = 0; i < maxMinutes; i++) {
    try {
      const r = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20_000) });
      if (r.ok) return true;
    } catch { /* not built yet */ }
    await new Promise((res) => setTimeout(res, 60_000));
  }
  return false;
}

export async function submitToIndexNow(urls: string[]): Promise<string> {
  if (process.env.INDEXNOW_ENABLED?.trim() === "0") return "off (INDEXNOW_ENABLED=0)";
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: new URL(AIDEAZZ_SITE).host,
      key: INDEXNOW_KEY,
      keyLocation: `${AIDEAZZ_SITE}/${INDEXNOW_KEY}.txt`,
      urlList: urls,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  return `HTTP ${r.status}`; // 200/202 = accepted
}

/** The article's own first real paragraph, plain text, cut at a word — never a model's summary. */
function blueskyTeaser(markdown: string): string {
  const para = markdown.replace(/```[\s\S]*?```/g, "").split(/\n\s*\n/).map((p) => p.trim())
    .find((p) => p.length > 40 && !/^[#>|*-]/.test(p)) || "";
  const plain = para.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_`#>]/g, "").replace(/\s+/g, " ").trim();
  return plain.length <= 220 ? plain : plain.slice(0, plain.lastIndexOf(" ", 217)) + "…";
}

export async function postToBluesky(a: { title: string; url: string; markdown: string }): Promise<string> {
  const handle = process.env.BLUESKY_HANDLE?.trim();
  const appPassword = process.env.BLUESKY_APP_PASSWORD?.trim();
  if (!handle || !appPassword) return "not configured (send /blueskykey <handle> <app-password> to the bot)";
  const s = await fetch(`${BLUESKY_PDS}/com.atproto.server.createSession`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: handle, password: appPassword }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!s.ok) return `login failed HTTP ${s.status}`;
  const { accessJwt, did } = (await s.json()) as { accessJwt: string; did: string };
  const auth = { Authorization: `Bearer ${accessJwt}` };
  const teaser = blueskyTeaser(a.markdown);
  let thumb: unknown;
  try { // the page's own OG picture; a card without one still links
    const img = await fetch(`${AIDEAZZ_SITE}/elena-og.jpg`, { signal: AbortSignal.timeout(20_000) });
    if (img.ok) {
      const up = await fetch(`${BLUESKY_PDS}/com.atproto.repo.uploadBlob`, {
        method: "POST",
        headers: { ...auth, "Content-Type": "image/jpeg" },
        body: Buffer.from(await img.arrayBuffer()),
        signal: AbortSignal.timeout(30_000),
      });
      if (up.ok) thumb = ((await up.json()) as { blob: unknown }).blob;
    }
  } catch { /* text card */ }
  const record = {
    $type: "app.bsky.feed.post",
    text: (a.title + (teaser ? "\n\n" + teaser : "")).slice(0, 290),
    createdAt: new Date().toISOString(),
    langs: ["en"],
    embed: {
      $type: "app.bsky.embed.external",
      external: { uri: a.url, title: a.title.slice(0, 300), description: teaser.slice(0, 300), ...(thumb ? { thumb } : {}) },
    },
  };
  const p = await fetch(`${BLUESKY_PDS}/com.atproto.repo.createRecord`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ repo: did, collection: "app.bsky.feed.post", record }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!p.ok) return `post failed HTTP ${p.status}`;
  const uri = ((await p.json()) as { uri?: string }).uri || "";
  return `posted https://bsky.app/profile/${handle}/post/${uri.split("/").pop()}`;
}

async function announceNewArticle(a: { title: string; url: string; markdown: string }): Promise<void> {
  if (!(await waitUntilLive(a.url))) {
    console.warn(`📡 [announce] ${a.url} not live after 20 min — IndexNow and Bluesky skipped`);
    return;
  }
  try { console.log(`📡 [IndexNow] ${await submitToIndexNow([a.url, `${AIDEAZZ_SITE}/blog/`])} — ${a.url}`); }
  catch (e) { console.warn("📡 [IndexNow] failed:", (e as Error).message); }
  try { console.log(`🦋 [Bluesky] ${await postToBluesky(a)}`); }
  catch (e) { console.warn("🦋 [Bluesky] failed:", (e as Error).message); }
}

/** Titles of the most recently published posts, newest first: the "do not repeat" list. */
function recentPublishedTitles(limit = 40): string[] {
  try {
    const cacheFile = getBlogPostCachePath();
    if (!fs.existsSync(cacheFile)) return [];
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Record<
      string,
      { title?: string; publishedAt?: string } | undefined
    >;
    return Object.entries(cache)
      .map(([slug, v]) => ({ title: (v?.title || slug).trim(), at: v?.publishedAt ?? "" }))
      .sort((a, b) => b.at.localeCompare(a.at))
      .map((x) => x.title)
      .slice(0, limit);
  } catch {
    return [];
  }
}

/**
 * Derive a fresh angle from the evidence collected today.
 *
 * Twenty fixed briefs are a finite supply and daily publishing exhausts them.
 * Once spent, the rotation can only hand back something already written, which
 * is how the corpus filled with near-copies. The work itself is not finite:
 * commits, incidents and outcome lines differ every day. So when the rotation
 * runs dry, take the angle from measured evidence rather than repeat a brief.
 * This is what keeps the blog daily instead of silent.
 */
async function deriveAngleFromEvidence(
  anthropic: Anthropic,
  evidence: EvidenceBundle,
  avoidTitles: string[],
): Promise<{ keyword: string; brief: string } | null> {
  try {
    const facts = evidence.facts.slice(0, 40).map((f) => "- " + f.label + ": " + f.value).join("\n");
    const avoid = avoidTitles.slice(0, 30).map((t) => "- " + t).join("\n");
    const raw = await claudeWithGroqFallback(
      anthropic,
      "claude-haiku-4-5-20251001",
      300,
      null,
      "These facts were measured from a production system today:\n" + facts +
        "\n\nThese articles already exist and must NOT be re-told in any form:\n" + avoid +
        "\n\nPropose ONE article angle grounded strictly in the facts above and clearly distinct from every existing title - a different system, a different failure, or a different measured outcome. Reply in exactly two lines:\nKEYWORD: <short search phrase>\nBRIEF: <one sentence naming the specific angle>",
      "daily-blog/angle-from-evidence",
    );
    const kw = raw.match(/KEYWORD:\s*(.+)/i)?.[1]?.trim();
    const br = raw.match(/BRIEF:\s*(.+)/i)?.[1]?.trim();
    if (!kw || !br) return null;
    console.log("[daily-blog] Angle derived from evidence: " + kw);
    return { keyword: kw, brief: br };
  } catch (e) {
    console.warn("[daily-blog] Evidence-angle derivation failed, using rotation:", e);
    return null;
  }
}

/**
 * ACHIEVEMENT FIRST, KEYWORD SECOND (Elena, 4 Dec 2026).
 *
 * The angle used to start from a search phrase and look for facts to fit it, so a true
 * set of numbers could carry a story that was not an achievement — the 3 Dec post was a
 * job-search topic. Now the story is picked first, deterministically, from the day's real
 * work: a wiki incident (a verified session) beats a commit that says something was fixed,
 * shipped or restored. Job-search and housekeeping lines are never a story. Only then is the
 * keyword chosen, by word overlap with the rotation keywords and the real Search Console
 * queries; the model is asked for a phrase only when nothing overlaps. No achievement today →
 * null, and the caller keeps the previous evidence-angle path.
 */
const ACHIEVEMENT_HOUSEKEEPING = /^(chore|ci|docs|style|test|merge)\b|regenerate|refresh journal|daily mirror|agent-memory:|\bclaim(ed)?\b|^CLAUDE\.md|^Contract\b|cursor rule/i;
const ACHIEVEMENT_PRIVATE = /\b(hubspot|deals?|cv|resume|cover letter|apply|applications?|interview|employers?|recruit\w*|vjh|job\w*|hiring|prospects?|clients?)\b/i;
const ACHIEVEMENT_RESULT = /\b(fix(ed|es)?|repair(ed)?|restored|recovered|shipped|deployed|live|verified|landed|launched|works|working|resolved|cut|reduced)\b/i;

export function pickAchievementCandidates(evidence: EvidenceBundle): Array<{ text: string; kind: "wiki" | "commit" }> {
  const out: Array<{ text: string; kind: "wiki" | "commit" }> = [];
  for (const f of evidence.facts) {
    if (!f.key.startsWith("wiki.")) continue;
    const text = `${f.label.replace(/^Wiki incident:\s*/, "")} — ${f.value}`;
    if (!ACHIEVEMENT_PRIVATE.test(text)) out.push({ text, kind: "wiki" });
  }
  for (const f of evidence.facts) {
    if (!/^git\.(cto-aipa|aideazz)\.\d+$/.test(f.key)) continue;
    // After a ";" outside brackets a commit usually lists what is still open — not an achievement.
    const subject = (f.value.replace(/^\S+ \([^)]*\)\s*/, "").replace(/^NOW:\s*/, "").split(/;\s(?![^(]*\))/)[0] ?? "").trim();
    if (ACHIEVEMENT_HOUSEKEEPING.test(subject) || ACHIEVEMENT_PRIVATE.test(subject)) continue;
    if (!ACHIEVEMENT_RESULT.test(subject)) continue;
    out.push({ text: subject, kind: "commit" });
  }
  return out.filter((c) => !findNearDuplicate(c.text, titleToSlug(c.text)));
}

export function bestKeywordFor(text: string, pool: string[]): string | null {
  const want = dupTokens(text);
  let best: string | null = null;
  let bestShared = 0;
  for (const kw of pool) {
    let shared = 0;
    for (const t of dupTokens(kw)) if (want.has(t)) shared++;
    if (shared > bestShared) { bestShared = shared; best = kw; }
  }
  return bestShared >= 2 ? best : null;
}

async function pickAchievementFirst(
  anthropic: Anthropic,
  evidence: EvidenceBundle,
  gscQueries: string[],
): Promise<{ keyword: string; brief: string; story: string; kind: "wiki" | "commit" } | null> {
  const candidates = pickAchievementCandidates(evidence);
  const story = candidates[0];
  if (!story) {
    console.log("[daily-blog] Achievement first: no achievement in today's evidence — previous angle path");
    return null;
  }
  const pool = [...DAILY_BLOG_TOPIC_BRIEFS.map((t) => t.keyword), ...gscQueries];
  let keyword = bestKeywordFor(story.text, pool);
  let from = keyword ? (gscQueries.includes(keyword) ? "Search Console" : "keyword list") : "";
  if (!keyword) {
    try {
      const raw = await claudeWithGroqFallback(
        anthropic,
        "claude-haiku-4-5-20251001",
        60,
        null,
        "This work was done and verified in production today:\n" + story.text +
          "\n\nReply with ONE short search phrase (3-7 words) that a CTO, founder or engineer would type into Google to find an article about this. Reply with the phrase only.",
        "daily-blog/achievement-keyword",
      );
      keyword = (raw.split("\n")[0] ?? "").replace(/^["'\s]+|["'\s.]+$/g, "").slice(0, 80) || null;
      from = "phrase for this achievement";
    } catch (e) {
      console.warn("[daily-blog] Achievement keyword phrase failed:", e);
    }
  }
  if (!keyword) keyword = (story.text.split(/[(;—]/)[0] ?? story.text).trim().slice(0, 80);
  console.log(`[daily-blog] Achievement first (${story.kind}): ${story.text.slice(0, 140)} → keyword "${keyword}" (${from || "achievement words"})`);
  return { keyword, brief: story.text, story: story.text, kind: story.kind };
}

/** Returns set of topic indices already present in the cache (by keyword match on slug). */
function getPublishedTopicIndices(): Set<number> {
  const excluded = new Set<number>();
  try {
    const cacheFile = getBlogPostCachePath();
    if (!fs.existsSync(cacheFile)) return excluded;
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Record<string, unknown>;
    const publishedSlugs = Object.keys(cache);
    // Substring matching decided this before, and it almost never fired: a brief
    // keyword rarely appears verbatim inside a generated slug, so spent topics
    // kept being offered back to the picker. Score overlap the same way the
    // duplicate guard does, against slug and title together.
    const publishedTokenSets = publishedSlugs.map((slug) => {
      const entry = cache[slug] as { title?: string } | undefined;
      return dupTokens(slug + " " + (entry?.title ?? ""));
    });
    DAILY_BLOG_TOPIC_BRIEFS.forEach((t, i) => {
      const kw = dupTokens(t.keyword);
      if (!kw.size) return;
      for (const pub of publishedTokenSets) {
        let shared = 0;
        for (const tok of kw) if (pub.has(tok)) shared++;
        if (shared < DUP_MIN_SHARED_TOKENS) continue;
        if (Math.round((shared / kw.size) * 100) >= DUP_OVERLAP_THRESHOLD) { excluded.add(i); return; }
      }
    });
  } catch { /* ignore */ }
  return excluded;
}

function pickNextTopic(): { index: number; keyword: string; brief: string } {
  const n = DAILY_BLOG_TOPIC_BRIEFS.length;
  const prev = readTopicIndex();
  const index = (prev + 1) % n;
  const t = DAILY_BLOG_TOPIC_BRIEFS[index]!;
  return { index, keyword: t.keyword, brief: t.brief };
}

function extractTag(text: string, tag: string): string | null {
  const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i");
  const m = text.match(re);
  return m ? m[1]!.trim() : null;
}

function cleanTitle(t: string): string {
  return (t || "")
    .replace(/<\/?TITLE>/gi, "")
    .replace(/\*\*/g, "")
    .replace(/^[#*\s"'`]+/, "")
    .replace(/["'`#*\s]+$/, "")
    .trim()
    .slice(0, 120)
    .trim();
}

/**
 * Tolerant article parser. The canonical contract is the XML envelope
 * <TITLE>..</TITLE><MARKDOWN>..</MARKDOWN> (Claude obeys it). But the Groq
 * fallback (and any future model) frequently drops the envelope — and because
 * ARTICLE_SYSTEM says "no H1", Groq returns a valid body with NO title line at
 * all. This parser recovers a usable {title, markdown} from any of those shapes
 * so a credit-exhaustion fallback never silently kills the daily blog.
 */
function parseArticle(raw: string): { title: string; markdown: string } | null {
  if (!raw || !raw.trim()) return null;

  // Strip a leading/trailing ```markdown code-fence wrapper some models add.
  let text = raw.trim()
    .replace(/^```(?:markdown|md)?\s*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trim();

  // 1. Canonical envelope.
  let title = extractTag(text, "TITLE");
  let markdown = extractTag(text, "MARKDOWN");
  if (title && markdown) return { title: cleanTitle(title), markdown: markdown.trim() };

  // 2. Tolerant TITLE detection (envelope missing or malformed).
  if (!title) {
    const titlePatterns = [
      /<TITLE>\s*([^\n<]+?)\s*(?:<\/TITLE>|\n|$)/i,                 // unclosed <TITLE>
      /^\s*(?:\*\*)?\s*TITLE\s*[:\-]\s*(?:\*\*)?\s*([^\n]+?)\s*$/im, // TITLE: / **TITLE:**
      /^\s*(?:\*\*)?\s*Title\s*[:\-]\s*(?:\*\*)?\s*([^\n]+?)\s*$/im, // Title:
      /^\s*#\s+(.+?)\s*$/m,                                          // first '# ' heading anywhere
    ];
    for (const re of titlePatterns) {
      const m = text.match(re);
      if (m && m[1] && m[1].trim().length >= 8) { title = m[1].trim(); break; }
    }
  }

  // 3. Body: use <MARKDOWN> if present, else strip envelope/title scaffolding.
  if (!markdown) {
    markdown = text
      .replace(/<\/?MARKDOWN>/gi, "")
      .replace(/<TITLE>[\s\S]*?<\/TITLE>/gi, "")
      .replace(/<\/?TITLE>/gi, "")
      .replace(/^\s*(?:\*\*)?\s*TITLE\s*[:\-].*$/im, "")
      .replace(/^\s*(?:\*\*)?\s*Title\s*[:\-].*$/im, "")
      .trim();
    if (title) {
      // Drop a leading '# {title}' heading from the body if it duplicates the title.
      const esc = title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      markdown = markdown.replace(new RegExp(`^\\s*#\\s+${esc}\\s*$`, "m"), "").trim();
    }
  }

  // 4. Last-resort title — derive from the first '## ' section or first real line so a
  //    quality body is NEVER discarded just because the model omitted the title.
  if (!title && markdown) {
    const h2 = markdown.match(/^##\s+(.+?)\s*$/m);
    if (h2 && h2[1]) {
      title = h2[1].trim();
    } else {
      const firstLine = markdown.split(/\r?\n/).find((l) => l.trim().replace(/^[#*>\s]+/, "").length > 12);
      if (firstLine) title = firstLine.replace(/^[#*>\s]+/, "").trim().slice(0, 90);
    }
  }

  if (title && markdown && markdown.length > 200) {
    return { title: cleanTitle(title), markdown };
  }
  return null;
}

/**
 * 24 Dec 2026 (Elena): the reader is a business owner or a non-engineer employer. Technical words may stay
 * (they show the work is real) but each must be explained the first time; raw error text never goes in the
 * prose; an effort claim ("two days of engineering time") must come from the evidence, and words dodge the
 * digit-based grounding gate, so they are refused here. Code blocks are not checked.
 */
const READER_JARGON: Array<[RegExp, string]> = [
  [/\bPM2\b/, "the program that keeps my agents running"],
  [/\bIMAP\b/, "the standard way a program reads a mailbox"],
  [/\bwebhooks?\b/i, "an automatic message one system sends another when something happens"],
  [/\bendpoints?\b/i, "an address where one program answers another"],
  [/\bpayloads?\b/i, "the data carried inside a message between programs"],
  [/\bJSON-LD\b/i, "hidden labels in a page that tell machines who you are and what you offer"],
  [/\bJSON\b(?!-LD)/, "a plain text format programs use to exchange data"],
  [/\bcron(?: jobs?)?\b/i, "a timer that starts a job on schedule"],
  [/\bregex\b/i, "a search pattern for text"],
  [/\bheap\b/i, "the working memory a program uses"],
  [/\bOOM\b/, "running out of memory"],
  [/\bembeddings?\b/i, "text turned into numbers so a machine can compare meaning"],
  [/\bcosine(?: similarity| distance)?\b/i, "a score of how close two meanings are"],
  [/\bvector store\b/i, "a database that searches by meaning"],
  [/\bmTLS\b/, "a connection where both sides prove who they are"],
  [/\bTTL\b/, "how long a saved copy stays valid"],
  [/\bidempoten\w*/i, "doing it twice has the same effect as doing it once"],
  [/\brace condition\b/i, "two jobs colliding because both run at the same moment"],
  [/\bprocess manager\b/i, "the program that starts and restarts other programs"],
  [/\bSIGTERM\b/, "the signal that asks a program to stop"],
  [/\bsockets?\b/i, "an open line between two programs"],
  [/\bstack trace\b/i, "the list of steps that led to an error"],
  [/\bfail[- ]closed\b/i, "when in doubt, it stops instead of going ahead"],
  [/\bpgvector\b/i, "a database add-on that searches by meaning"],
  [/\bRAG\b/, "the AI looks things up in your documents before it answers"],
  [/\bLangGraph\b/i, "a toolkit for building AI agents step by step"],
  [/\bLangChain\b/i, "a toolkit for connecting AI models to other tools"],
  [/\bdeterministic\b/i, "the same input always gives the same result"],
  [/\borchestration\b/i, "coordinating several programs so they work as one"],
  [/\bLLMs?\b/, "the kind of AI behind ChatGPT"],
  [/\bschema(?: markup)?\b/i, "an agreed layout that tells a machine what each piece of information is"],
  [/\bcrawlers?\b/i, "a program that reads web pages for search engines and AI assistants"],
  [/\bcanonical(?: (?:URL|link|tag|version|page))?\b/i, "the one version marked as the original"],
  [/\bfallback\b/i, "the backup used when the first choice fails"],
  [/\bretries\b/i, "automatic repeat attempts"],
  [/\blatency\b/i, "the waiting time before an answer"],
  [/\bthroughput\b/i, "how much work gets done in a given time"],
  [/\blogrotate\b/i, "a tool that archives old log files"],
  [/\bNode\.js\b/i, "the engine that runs the program"],
  [/\bmemory leak\b/i, "a program that slowly uses up memory and never gives it back"],
  [/\bresource leaks?\b/i, "something opened and never closed, until the machine runs out"],
  // 28 Dec 2026: words that reached a published post unexplained.
  [/\bmicrodata\b/i, "hidden labels inside a page that machines can read"],
  [/\brobots\.txt\b/i, "a small file that tells visiting programs which pages they may read"],
  [/\b(?:XML )?sitemaps?\b/i, "a list of all the pages on a site, made for search engines"],
  [/\bstructured data\b/i, "facts about a business written so that machines can read them"],
  [/\b(?:client-side )?JavaScript\b/i, "code that builds parts of a page inside the visitor's browser"],
  [/\b(?:raw |semantic )?HTML5?\b/, "the basic code a web page is made of"],
  [/\buser agents?\b/i, "the name a visiting program gives itself"],
  [/\bmeta (?:tags?|descriptions?|headers?)\b/i, "a short hidden note about the page for search engines"],
  [/\bOpen Graph(?: tags?)?\b/i, "labels that decide how a link looks when it is shared"],
  [/\bknowledge graph\b/i, "a map of known people, places and businesses that machines consult"],
  [/\bcorpora\b|\bcorpus\b/i, "the large collection of texts an AI learns from"],
  [/\bAPIs?\b/, "a way for one program to ask another for something"],
];
const EXPLAIN_CUE = /\(|—|–|\bwhich (?:means|is|keeps|lets|stops|makes)\b|\bmeaning\b|\bthat is\b|\bin plain words\b|\bi\.e\.|\bin other words\b|\bsimply put\b|\b(?:a|the) (?:tool|program|file|list|setting|service|step|way) (?:that|which)\b/i;
/** Code, headings and web addresses blanked out, same length, so a position here is a position in the article. */
function readerProse(markdown: string): string {
  const blank = (m: string) => " ".repeat(m.length);
  return markdown.replace(/```[\s\S]*?```/g, blank).replace(/`[^`\n]*`/g, blank).replace(/^#{1,6} .*$/gm, blank)
    .replace(/https?:\/\/[^\s)>\]]+/g, blank);
}
function unexplainedTerms(markdown: string): Array<{ term: string; end: number; plain: string }> {
  const prose = readerProse(markdown);
  const out: Array<{ term: string; end: number; plain: string }> = [];
  for (const [re, plain] of READER_JARGON) {
    const m = re.exec(prose);
    if (!m) continue;
    const end = m.index + m[0].length;
    if (!EXPLAIN_CUE.test(prose.slice(end, m.index + m[0].length + 140))) out.push({ term: m[0], end, plain });
  }
  return out;
}
/**
 * 28 Dec 2026: four rewrites from scratch each brought a NEW set of unexplained words, so the day had no post.
 * A draft with a few unexplained terms is now kept and each term gets its fixed plain-words explanation at first
 * use (no model involved, nothing to invent). Above the cap it is a developer article: still refused and rewritten.
 */
const MAX_TERMS_TO_EXPLAIN = 6;
export function explainReaderTerms(markdown: string, cap = MAX_TERMS_TO_EXPLAIN): { markdown: string; added: string[] } {
  const terms = unexplainedTerms(markdown);
  if (!terms.length || terms.length > cap) return { markdown, added: [] };
  let out = markdown;
  for (const t of [...terms].sort((x, y) => y.end - x.end)) {
    // Step past the rest of a hyphenated word and any closing bold/italic/quote mark.
    const tail = (/^(?:-\w+)*(?:\*{1,3}|_{1,2}|["”])?(?!\w)/.exec(out.slice(t.end)) || [""])[0].length;
    out = out.slice(0, t.end + tail) + ` (${t.plain})` + out.slice(t.end + tail);
  }
  return { markdown: out, added: terms.map((t) => t.term) };
}
export function readerGateProblems(markdown: string): string[] {
  const prose = markdown.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ");
  const problems: string[] = [];
  const rawError = prose.match(/\b[A-Z][A-Za-z]+(?:Error|Exception)\b|\bE[A-Z]{5,}\b|\bTraceback\b|\bimaplib\.|\bat [\w.]+ \(\/|\bHTTP [45]\d\d\b(?![^.]*\b(?:means|meaning|which)\b)/);
  if (rawError) problems.push(`raw error text in the prose ("${rawError[0]}")`);
  const effort = prose.match(/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|a few|several|many|countless)\s+(?:full\s+)?(?:hours?|days?|weeks?|months?)\s+of\s+(?:engineering|developer|debugging|work|effort|time)\b/i);
  if (effort) problems.push(`effort claim not taken from the evidence ("${effort[0]}")`);
  const unexplained = unexplainedTerms(markdown).map((t) => t.term);
  if (unexplained.length >= 2) problems.push(`technical terms used without a plain explanation: ${unexplained.slice(0, 6).join(", ")}`);
  return problems;
}

function validateArticle(markdown: string): { ok: true } | { ok: false; reason: string } {
  if (markdown.length < 1400) {
    return { ok: false, reason: `Body too short (${markdown.length} chars); need ≥1400 for substance.` };
  }
  const h2 = (markdown.match(/^## /gm) || []).length;
  if (h2 < 3) {
    return { ok: false, reason: `Need at least 3 ## sections; found ${h2}.` };
  }
  if (!/^## Frequently Asked Questions/m.test(markdown)) {
    return { ok: false, reason: 'Missing ## Frequently Asked Questions section (required for GEO).' };
  }
  const faqQs = (markdown.match(/^\*\*Q:/gm) || []).length;
  if (faqQs < 3) {
    return { ok: false, reason: `FAQ section needs ≥3 Q&A pairs; found ${faqQs}.` };
  }
  for (const re of BANNED_PHRASES) {
    if (re.test(markdown)) {
      return { ok: false, reason: `Banned generic phrase matched: ${re}` };
    }
  }
  const reader = readerGateProblems(markdown);
  if (reader.length) {
    return { ok: false, reason: `Reader gate (business owner must understand it): ${reader.join("; ")}. Explain each technical term in plain words the first time, remove raw error text, and drop effort claims the evidence does not hold.` };
  }
  return { ok: true };
}

async function resolvePublicationId(token: string): Promise<string> {
  const forced = process.env.HASHNODE_PUBLICATION_ID?.trim();
  if (forced) return forced;
  const data = await gql<{
    me: {
      publications: {
        edges: { node: { id: string; domainInfo?: { hashnodeSubdomain?: string } } }[];
      };
    };
  }>(ME_QUERY, undefined, token);
  const edges = data.me?.publications?.edges ?? [];
  const nodes = edges.map((e) => e.node).filter(Boolean);
  const sub = (process.env.HASHNODE_SUBDOMAIN || "aideazz").toLowerCase();
  const hit = nodes.find((n) => (n.domainInfo?.hashnodeSubdomain || "").toLowerCase() === sub);
  const pub = hit || nodes[0];
  if (!pub?.id) throw new Error("No Hashnode publication — create blog and set HASHNODE_PUBLICATION_ID");
  return pub.id;
}

const ARTICLE_SYSTEM = `You are the writing voice of Elena Revicheva / AIdeazz: executive-turned-AI-builder, single mother who relocated from Russia to Panama, shipping production AI agents on Oracle Cloud with zero VC funding.

Hard rules:
- Lead with the failure, the constraint, the hard number, or the decision — never with background or context-setting. The reader decides in the first three sentences whether to continue.
- Take a clear position. If you write "it depends", follow it immediately with your own specific answer. Hedging without a conclusion is not depth — it's padding.
- A specific number, a real error message, or an actual cost figure is worth more than three adjectives. Use them.
- Write for the practitioner who is already skeptical of AI hype. They stop reading the moment you state the obvious. Assume they have shipped something before.
- First person or neutral technical — never fake case studies or invented client names.
- No startup clichés: no "game-changer", "revolutionary", "in today's fast-paced world", "comprehensive guide", "unlock", "synergies", "seamlessly".
- Use Markdown: ## sections only (no H1, no "Introduction" or "Conclusion" as headings). At least four ## headings after the opening paragraph.
- Target length: 1,400–2,400 words of body (excluding title).
- Before the byline, add exactly this section (3–5 pairs, questions a skeptical practitioner would actually ask — not beginner FAQ):

## Frequently Asked Questions

**Q: [specific, non-obvious question about the topic]**
A: [direct, factual answer — 2-4 sentences, with a concrete number or tradeoff]

**Q: [another practitioner-level question]**
A: [answer]

(continue for 3–5 total Q&A pairs)

- End with: "— Elena Revicheva · [AIdeazz AI Lab](https://aideazz.xyz/sop-ai-ops.html) · [Portfolio](https://aideazz.xyz/portfolio) · [Professional Outlook (PDF)](https://aideazz.xyz/Elena_Revicheva_Professional_Outlook_2026.pdf)"
- Output EXACTLY in this envelope (XML tags, no text outside):

<TITLE>Your compelling title here (under 100 chars)</TITLE>
<MARKDOWN>
... full markdown ...
</MARKDOWN>`;

const SYSTEM_RULE_5 = `5. Write in first person about THIS system only, using the facts above as the
   spine. The reader should be able to trace every claim to a measurement.
   Prefer today's git, wiki incidents, and operator queue over a generic brief.`;

// 28 Oct 2026 — buyer-question mode. The article answers a business owner, not a practitioner,
// and its only "method" facts are the audit catalogue collected into the evidence bundle.
const BUYER_RULE_5 = `5. This article answers a BUSINESS OWNER's question — the angle above. Write as the
   consultant who runs the audit: explain in plain words how AI assistants (ChatGPT,
   Perplexity, Google AI Mode) decide whom to recommend for that kind of business, using
   the audit groups and checks in the evidence as the method — name the groups and the
   checks that matter most for this business type. Do not invent client stories, case
   studies, competitor names, or results. Where the evidence has this site's own audit
   result, you may use it as the worked example. Link the free audit exactly once as
   https://aideazz.xyz/api and the paid diagnostic exactly once as
   https://aideazz.xyz/pay/analisis-tecnico, each as a plain next step, not a pitch.
   Keep the FAQ to questions this owner would actually ask.`;

const GROUNDED_SYSTEM_ADDENDUM = `
Grounded-mode extra rules (these override any urge to sound specific):
- A number that is not on the licensed list is a rejected article, not a flourish.
- FAQ answers may say "I do not have that measured" instead of inventing a figure. A concrete number is required ONLY when it appears in the evidence.
- Ignore every digit in the angle/brief. Briefs are SEO hints. They are not sources. If the brief mentions a cost, a percentage, or a vendor unit price, do not copy it.
- Claude and Cursor work belongs in the article only as it appears in the evidence (commits, wiki incidents, operator queue, logs). Do not reconstruct a session you were not given.
`;

// ─────────────────────────────────────────────
// GSC: pull top queries so Claude can find gaps
// ─────────────────────────────────────────────

/** Minimal JWT builder for Google service account — no external lib needed */
async function buildGoogleJwt(sa: { client_email: string; private_key: string }, scope: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    iss: sa.client_email, sub: sa.client_email, scope, aud: "https://oauth2.googleapis.com/token",
    iat: now, exp: now + 3600,
  })).toString("base64url");
  const unsigned = `${header}.${payload}`;
  // Use Node crypto to sign — no external dep
  const { createSign } = await import("crypto");
  const sign = createSign("RSA-SHA256");
  sign.update(unsigned);
  const sig = sign.sign(sa.private_key, "base64url");
  return `${unsigned}.${sig}`;
}

async function getGoogleAccessToken(scope: string): Promise<string | null> {
  const raw = process.env.GOOGLE_ANALYTICS_CREDENTIALS?.trim();
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw) as { client_email: string; private_key: string };
    const jwt = await buildGoogleJwt(sa, scope);
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`,
    });
    const data = (await res.json()) as { access_token?: string };
    return data.access_token ?? null;
  } catch {
    return null;
  }
}

async function fetchGscTopQueries(): Promise<string[]> {
  const siteUrl = process.env.GSC_SITE_URL?.trim() || "sc-domain:aideazz.xyz";
  try {
    const token = await getGoogleAccessToken("https://www.googleapis.com/auth/webmasters.readonly");
    if (!token) return [];
    const end = new Date();
    const start = new Date(end);
    start.setDate(end.getDate() - 28);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    const res = await fetch(
      `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ startDate: fmt(start), endDate: fmt(end), dimensions: ["query"], rowLimit: 25 }),
      }
    );
    if (!res.ok) { console.warn(`📰 GSC fetch failed: ${res.status}`); return []; }
    const data = (await res.json()) as { rows?: { keys: string[]; clicks: number }[] };
    const queries = (data.rows || []).map((r) => r.keys[0] ?? "").filter(Boolean);
    console.log(`📰 GSC: ${queries.length} queries fetched for gap analysis`);
    return queries;
  } catch (e) {
    console.warn("📰 GSC fetch error:", e);
    return [];
  }
}

/** Ask Claude which topic from the rotation is least covered by current GSC queries. */
async function pickTopicWithGscGap(
  anthropic: Anthropic,
  gscQueries: string[],
  excludedIndices: Set<number> = new Set()
): Promise<{ index: number; keyword: string; brief: string }> {
  // Find fallback = next rotation topic that isn't already published
  const baseFallback = pickNextTopic();
  const fallback = excludedIndices.has(baseFallback.index)
    ? (() => {
        const n = DAILY_BLOG_TOPIC_BRIEFS.length;
        for (let d = 1; d < n; d++) {
          const idx = (baseFallback.index + d) % n;
          if (!excludedIndices.has(idx)) {
            const t = DAILY_BLOG_TOPIC_BRIEFS[idx]!;
            return { index: idx, keyword: t.keyword, brief: t.brief };
          }
        }
        return baseFallback; // all published, just use rotation
      })()
    : baseFallback;
  if (!gscQueries.length) return fallback;
  try {
    // Only offer topics not already in the cache
    const available = DAILY_BLOG_TOPIC_BRIEFS
      .map((t, i) => ({ i, t }))
      .filter(({ i }) => !excludedIndices.has(i));
    const topics = available.map(({ i, t }) => `${i}: ${t.keyword}`).join("\n");
    if (!topics) return fallback;
    const raw = await claudeWithGroqFallback(
      anthropic, "claude-haiku-4-5-20251001", 64, null,
      `These are the search queries already bringing traffic to aideazz.xyz:\n${gscQueries.slice(0, 20).join(", ")}\n\nThese are available article topics (index: keyword):\n${topics}\n\nWhich single index number has the biggest gap — i.e. is least represented in the current traffic? Reply with only the integer index.`,
      "daily-blog/topic-picker",
    );
    const idx = parseInt(raw, 10);
    if (!isNaN(idx) && idx >= 0 && idx < DAILY_BLOG_TOPIC_BRIEFS.length) {
      const t = DAILY_BLOG_TOPIC_BRIEFS[idx]!;
      console.log(`📰 GSC gap analysis: picked topic #${idx} (${t.keyword})`);
      return { index: idx, keyword: t.keyword, brief: t.brief };
    }
  } catch (e) {
    console.warn("📰 GSC gap pick failed, using rotation:", e);
  }
  return fallback;
}

// ─────────────────────────────────────────────
// Dev.to cross-posting — DA 90+, canonical back
// ─────────────────────────────────────────────

async function crossPostToDevTo(
  title: string,
  markdown: string,
  canonicalUrl: string
): Promise<string | null> {
  const apiKey = process.env.DEVTO_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    // Domain link, not italic "AIdeazz": wrapping this line in *…* made Dev.to
    // treat the I as the emphasis closer and render the brand as "Aldeazz".
    const body = `${devtoCanonicalPreface(canonicalUrl)}\n\n${markdown}`;
    const res = await fetch("https://dev.to/api/articles", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        article: {
          title,
          body_markdown: body,
          published: true,
          canonical_url: canonicalUrl,
          tags: ["ai", "programming", "machinelearning"],
        },
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.warn(`📰 Dev.to cross-post failed (${res.status}): ${err.slice(0, 200)}`);
      return null;
    }
    const data = (await res.json()) as { url?: string };
    console.log(`📰 Dev.to cross-posted: ${data.url}`);
    return data.url ?? null;
  } catch (e) {
    console.warn("📰 Dev.to cross-post error:", e);
    return null;
  }
}

/**
 * Dev.to-only publish path — used when Hashnode API is unavailable (paid wall) or
 * HASHNODE_DAILY_DEVTO_ONLY=true.  Dev.to article canonical_url points to
 * aideazz.xyz/blog/{slug} so aideazz gets the backlink credit and the blog page at
 * that slug can fetch content from Dev.to (fetchEnglishFromDevto in blog-es-bundle.ts
 * already matches dev.to slugs with numeric suffix against the clean title slug).
 */
export async function runDailyDevToPost(deps: { anthropic: Anthropic; model: string; maxTokens: number }): Promise<{
  title: string;
  url: string;
  slug: string;
  aideazzBlogUrl: string;
  topicIndex: number;
  devtoUrl: string;
  delisted: boolean;
}> {
  // 13 Oct 2026 (Elena): aideazz.xyz is the canonical home and publishes on its own. Dev.to is a
  // best-effort cross-post — a missing key, a 401 or DEVTO_PAUSED=1 (account suspended 11 Oct)
  // skips Dev.to; it never stops the daily article on her own site again.
  const devtoPaused = process.env.DEVTO_PAUSED === "1" || !process.env.DEVTO_API_KEY?.trim();
  if (devtoPaused) console.log("📰 Dev.to cross-post paused (DEVTO_PAUSED=1 or no key) — aideazz.xyz only today");

  const gscQueries = await fetchGscTopQueries();
  const publishedIndices = getPublishedTopicIndices();
  if (publishedIndices.size > 0) {
    console.log(`📰 Skipping ${publishedIndices.size} already-published topic(s): [${[...publishedIndices].join(', ')}]`);
  }
  const recentTitles = recentPublishedTitles();
  // eslint-disable-next-line prefer-const
  let { index, keyword, brief } = await pickTopicWithGscGap(deps.anthropic, gscQueries, publishedIndices);

  /**
   * GROUNDED MODE (23 Aug 2026) — measure first, then write, then verify.
   *
   * The unguarded path below hands the model a brief that asks for first-person
   * production specifics and supplies none, which makes invention the only way
   * to complete the task. Grounded mode collects the facts from the running
   * system first and passes them as the sole permitted source material. If the
   * day produced too little to say, it publishes nothing — silence is a correct
   * outcome and a plausible invention is not.
   */
  const grounded = (process.env.DAILY_BLOG_GROUNDED ?? "true") === "true";
  let evidence: EvidenceBundle | null = null;
  let buyer: ReturnType<typeof pickBuyerQuestion> = null;
  let achievement: { keyword: string; brief: string; story: string; kind: "wiki" | "commit" } | null = null;
  let baseUserPrompt: string;

  if (grounded) {
    evidence = await collectProductionEvidence();
    console.log(
      `📰 Evidence: ${evidence.facts.length} fact(s), ${evidence.stack.length} known technologies` +
        (evidence.failures.length ? ` — collector issues: ${evidence.failures.join('; ').slice(0, 200)}` : ''),
    );
    if (evidence.facts.length < MIN_FACTS) {
      const why = `only ${evidence.facts.length} verified fact(s), need ${MIN_FACTS}`;
      console.log(`📰 Daily blog: no article today — ${why}`);
      await notifyTelegramSkipped("Not enough production evidence", why);
      throw new Error(`SKIPPED_BY_COOLDOWN: insufficient evidence (${why})`);
    }
    // The rotation is finite and its briefs still ask for figures nobody
    // measured ("BrightData $40/run", "76% of inference"). Daily Claude/Cursor
    // work is not finite. Prefer an angle from today's evidence so the post
    // is about what actually happened; keep the rotation keyword only as SEO
    // fallback, with every digit stripped so the model cannot copy it.
    // 28 Oct 2026: a buyer question, while the list lasts, beats an angle about this system.
    // 24 Dec 2026 (Elena): a verified wiki incident is today's real story and goes first; a commit-only day
    // is never published as a work note — that day answers a buyer question instead (or derives a plain angle).
    achievement = await pickAchievementFirst(deps.anthropic, evidence, gscQueries);
    if (achievement?.kind === "commit") {
      console.log("📰 Commit-only achievement — no work-note post; answering a buyer question instead");
      achievement = null;
    }
    buyer = achievement ? null : pickBuyerQuestion();
    let derived = buyer || achievement ? null : await deriveAngleFromEvidence(deps.anthropic, evidence, recentTitles);
    // 15 Oct 2026: the model only sees the last 30 titles, so it proposed "GA4 sync zero rows" — published 6 Sep —
    // and every retry rewrote that same article. Check the angle against the WHOLE corpus and re-derive once.
    const angleDup = derived ? findNearDuplicate(derived.keyword, titleToSlug(derived.keyword)) : null;
    if (derived && angleDup) {
      console.log(`[daily-blog] Derived angle "${derived.keyword}" is already published as "${angleDup.slug}" — deriving again`);
      derived = await deriveAngleFromEvidence(deps.anthropic, evidence, [angleDup.slug, ...recentTitles]);
      if (derived && findNearDuplicate(derived.keyword, titleToSlug(derived.keyword))) derived = null;
    }
    if (buyer) {
      keyword = buyer.keyword;
      brief = buyer.brief;
      index = -1;
      console.log(`[daily-blog] Buyer question (${buyer.lane}): ${buyer.keyword}`);
    } else if (achievement) {
      keyword = achievement.keyword;
      brief = achievement.brief;
      index = -1;
    } else if (derived) {
      keyword = derived.keyword;
      brief = derived.brief;
      index = -1;
    } else {
      brief = stripUnverifiedNumbers(brief);
    }

    baseUserPrompt = `Target SEO keyword (natural use, not stuffing): "${stripUnverifiedNumbers(keyword)}"
${achievement ? `
THE STORY (required): this article tells ONE real piece of work from the evidence — "${stripUnverifiedNumbers(achievement.story)}". Open with what was done, the goal it served and the production proof from the evidence. The keyword shapes the title, headings and summary; it never changes the story.
` : ""}
Angle to explore (theme only — any figure in this sentence is NOT a fact unless it also appears in the evidence): ${stripUnverifiedNumbers(brief)}

${renderEvidenceForPrompt(evidence)}

ABSOLUTE RULES — the article is rejected automatically if any is broken:
1. Every number you write MUST appear in the evidence above, copied exactly.
   Do NOT compute anything: no percentages, no averages, no totals, no ratios,
   no "that works out to". A derived figure is an invented figure — the reader
   cannot trace it, so it fails. Rounding a measured number for readability is
   allowed; inventing one is not.
2. Do NOT copy numbers from the angle, the keyword, or from memory of older
   posts. The rotation briefs still contain unverified figures (unit prices,
   percentages, test counts). Those are bait. If it is not in the evidence
   block, it does not go in the article.
3. Do NOT name any technology, database, queue or vendor that is not in the
   evidence above. If you want to discuss something absent, describe the
   general problem without claiming this system uses it.
4. Where the evidence is silent, say so plainly or leave it out. "I do not
   have that measured" is an acceptable sentence, including in the FAQ; a
   plausible guess is not.
${buyer ? BUYER_RULE_5 : SYSTEM_RULE_5}

${buyer
  ? "Write for the business owner who asked the question; a developer may read it too, so name each concept once and explain it plainly."
  : "Write for business owners and employers who are not engineers first; a developer may read it too.\nKeep a few real technical terms so the work is visible, but explain each one in plain words the first\ntime it appears. Never paste raw error text or log lines into the prose. No effort or time claims\n(hours, days, weeks of work) unless that exact figure is in the evidence."}`;
  } else {
    baseUserPrompt = `Target SEO keyword (natural use, not stuffing): "${keyword}"

Topic brief:
${brief}

Write the article for developers and technical founders. Ground in AIdeazz reality: multi-agent systems, Oracle infra, Groq/Claude routing, Telegram/WhatsApp agents, real constraints.`;
  }

  // Prevention beats rejection: naming the existing corpus up front is cheaper
  // than generating a duplicate and throwing the day away.
  if (recentTitles.length) {
    baseUserPrompt +=
      "\n\nALREADY PUBLISHED - do not write another article on any of these, and do not reuse their framing or title vocabulary:\n" +
      recentTitles.slice(0, 30).map((t) => "- " + t).join("\n");
  }

  console.log(`📰 Dev.to direct: generating topic #${index} (${keyword})… [${grounded ? 'grounded' : 'UNGROUNDED'}]`);

  const MAX_GENERATION_ATTEMPTS = 4;
  /** Reason string if this title would cannibalise an existing post, else null. */
  const duplicateReason = (title: string): string | null => {
    const d = findNearDuplicate(title, titleToSlug(title));
    return d ? `near-duplicate of "${d.slug}" (${d.overlapPct}% overlap)` : null;
  };
  let parsed: ReturnType<typeof parseArticle> | null = null;
  const adoptEvidenceFallback = (why: string): boolean => {
    if (!evidence) return false;
    // 24 Dec 2026 (Elena): no more one-line work notes padded with a process dump. Silence beats a note nobody can read.
    if ((process.env.BLOG_EVIDENCE_FALLBACK ?? "false") !== "true") {
      console.log(`📰 Evidence fallback off (${why}) — no work-note post`);
      return false;
    }
    const fb = composeEvidenceFallbackArticle(evidence, { keyword, story: achievement?.kind === "commit" ? achievement.story : undefined });
    const fv = validateArticle(fb.markdown);
    const fg = verifyArticleAgainstEvidence(fb.markdown, evidence);
    const fd = duplicateReason(fb.title);
    if (!fv.ok || !fg.ok || fd) {
      console.warn(
        `📰 Evidence fallback unusable (${why}): style=${fv.ok ? "ok" : fv.reason} ground=${fg.ok ? "ok" : fg.reason} dup=${fd || "no"}`,
      );
      return false;
    }
    console.log(`📰 Evidence fallback: publishing measured-notes article (${why}) so the day still ships`);
    parsed = fb;
    index = -1;
    return true;
  };
  let lastValidationError = "";
  const articleSystem = grounded ? ARTICLE_SYSTEM + GROUNDED_SYSTEM_ADDENDUM : ARTICLE_SYSTEM;

  // 4 Dec 2026 — evidence sufficiency: a commit-only achievement is told by the deterministic note, not a model.
  // A wiki incident (verified symptom / cause / fix) is enough detail for the written article.
  const commitOnlyNote =
    achievement?.kind === "commit" && adoptEvidenceFallback("commit-only achievement — written story needs a wiki incident");

  for (let attempt = 1; !commitOnlyNote && attempt <= MAX_GENERATION_ATTEMPTS; attempt++) {
    // Last try (Elena, 28 Dec 2026): explain every listed word rather than lose the day over vocabulary.
    const explainCap = attempt === MAX_GENERATION_ATTEMPTS ? Infinity : MAX_TERMS_TO_EXPLAIN;
    const forbiddenNote = !lastValidationError
      ? ""
      : lastValidationError.startsWith("near-duplicate")
        ? "\n\nCRITICAL: The previous attempt was a " + lastValidationError +
          ". That subject is already covered. Pick a DIFFERENT angle from the evidence - a different system, a different failure, or a different measured outcome - and give it a title that shares little vocabulary with the existing one."
        : lastValidationError.startsWith("ungrounded") && evidence
          ? "\n\nCRITICAL: The previous draft used numbers that are not in the evidence (" + lastValidationError + ").\n" +
            renderLicensedNumbersForPrompt(evidence) +
            "\nRewrite from scratch. Copy licensed numbers exactly. Do not copy numbers from the angle, the keyword, or older posts. If a point needs a number you do not have, omit the point. FAQ answers may say \"I do not have that measured\"."
        : lastValidationError.startsWith("unreadable answer")
          ? "\n\nCRITICAL: The previous answer could not be read. Return exactly the envelope asked for: <TITLE>...</TITLE> then <MARKDOWN>...</MARKDOWN>."
        : lastValidationError.startsWith("Reader gate")
          ? "\n\nCRITICAL: The previous draft was refused. " + lastValidationError +
            "\nWrite for a business owner with no technical background: use everyday words instead of technical terms wherever you can."
          : "\n\nCRITICAL: The previous attempt failed quality gate - " + lastValidationError +
          ". Do NOT use that phrase anywhere in the article.";
    const userPrompt = baseUserPrompt + forbiddenNote;

    if (attempt > 1) {
      console.log(`📰 Dev.to direct: retry ${attempt}/${MAX_GENERATION_ATTEMPTS} (quality gate: ${lastValidationError})`);
    }

    // Anthropic with Groq fallback on credit exhaustion (see generateTextWithGroqFallback above)
    const rawText = await generateTextWithGroqFallback(
      deps.anthropic,
      deps.model,
      deps.maxTokens,
      articleSystem,
      userPrompt,
    );
    // One empty or broken answer is a failed try, not a lost day.
    parsed = rawText ? parseArticle(rawText) : null;
    if (!parsed) {
      const why = rawText ? "Could not parse TITLE/MARKDOWN from model output" : "Empty model response (Anthropic + Groq both returned empty)";
      if (attempt === MAX_GENERATION_ATTEMPTS) throw new Error(`${why} (failed after ${MAX_GENERATION_ATTEMPTS} attempts)`);
      lastValidationError = `unreadable answer — ${why}`;
      continue;
    }

    const explained = explainReaderTerms(parsed.markdown, explainCap);
    if (explained.added.length) {
      console.log(`📰 Plain-words explanations added on first use: ${explained.added.join(", ")}`);
      parsed.markdown = explained.markdown;
    }
    const v = validateArticle(parsed.markdown);
    if (v.ok) {
      // Grounding gate. The style gate above asks "is this well written?"; this
      // one asks "is every claim traceable?" — the question that would have
      // stopped eleven articles describing a database this system never ran.
      // Duplicate gate. Retry with a different angle rather than ending the day:
      // the blog is meant to publish daily, so exhausting every attempt is the
      // only acceptable reason to stay silent — and even then, a measured-notes
      // fallback ships if the day produced evidence.
      const dupHit = (): boolean => {
        const dr = duplicateReason(parsed!.title);
        if (!dr) return false;
        lastValidationError = dr;
        console.warn("[daily-blog] Duplicate gate rejected attempt " + attempt + ": " + dr);
        return true;
      };
      const bailIfLast = async (): Promise<boolean> => {
        if (attempt !== MAX_GENERATION_ATTEMPTS) return false;
        if (adoptEvidenceFallback("duplicate gate")) return true;
        await notifyTelegramSkipped("Near-duplicate after every attempt", lastValidationError);
        throw new Error("SKIPPED_BY_COOLDOWN: " + lastValidationError);
      };
      if (!evidence) {
        if (!dupHit()) break;
        if (await bailIfLast()) break;
        continue;
      }
      const g = verifyArticleAgainstEvidence(parsed.markdown, evidence);
      if (g.ok) {
        if (!dupHit()) break;
        if (await bailIfLast()) break;
        continue;
      }
      lastValidationError = `ungrounded — ${g.reason}`;
      console.warn(`📰 Grounding gate rejected attempt ${attempt}: ${g.reason}`);
      const salvaged = salvageArticleAgainstEvidence(parsed.markdown, evidence);
      if (salvaged.ok) {
        // Salvage may have removed the paragraph that held an explanation.
        salvaged.markdown = explainReaderTerms(salvaged.markdown, explainCap).markdown;
        const sv = validateArticle(salvaged.markdown);
        if (sv.ok) {
          parsed = { title: parsed.title, markdown: salvaged.markdown };
          if (!dupHit()) {
            console.log("📰 Grounding salvage kept the draft after removing unsourced claims");
            break;
          }
        } else {
          console.warn(`📰 Grounding salvage left a draft that failed style: ${sv.reason}`);
        }
      }
      if (attempt === MAX_GENERATION_ATTEMPTS) {
        if (adoptEvidenceFallback("grounding gate")) break;
        await notifyTelegramSkipped("Grounding gate", g.reason);
        throw new Error(`SKIPPED_BY_COOLDOWN: grounding gate — ${g.reason}`);
      }
      continue;
    }

    lastValidationError = v.reason;
    if (attempt === MAX_GENERATION_ATTEMPTS) {
      if (adoptEvidenceFallback("quality gate")) break;
      throw new Error(`Quality gate: ${v.reason} (failed after ${MAX_GENERATION_ATTEMPTS} attempts)`);
    }
  }

  if (!parsed) throw new Error("Article generation produced no output");

  // ── Near-duplicate guard ──────────────────────────────────────────────────
  // Refuse; do not disambiguate. The previous version appended today's date to
  // a colliding slug so the run would not crash on Dev.to's 422. That kept the
  // pipeline green while shipping a second page for a query we already ranked
  // for — the safety net silently absorbed a topic-exhaustion problem. A skipped
  // day costs one post; a cannibalising pair costs the cluster.
  let finalTitle = parsed.title;
  let slug = titleToSlug(finalTitle);
  const dup = findNearDuplicate(finalTitle, slug);
  if (dup) {
    const why = `"${finalTitle}" is ${dup.overlapPct}% topic-overlap with already-published "${dup.slug}"`;
    console.warn(`[daily-blog] Refusing to publish — ${why}`);
    await notifyTelegramSkipped("Near-duplicate — nothing published", why);
    throw new Error(`SKIPPED_BY_COOLDOWN: near-duplicate of ${dup.slug} (${dup.overlapPct}%)`);
  }

  const aideazzBlogUrl = `${AIDEAZZ_SITE}/blog/${slug}`;
  parsed.markdown = withEspaluzDoor(finalTitle, parsed.markdown);

  // Own site FIRST (13 Oct 2026): the article is recorded and shipped to aideazz.xyz before Dev.to
  // is tried. Until then a Dev.to failure threw here and silenced the site for 11–13 Oct.
  if (index >= 0) writeTopicIndex(index);
  if (buyer) markBuyerQuestionDone(buyer.keyword, slug);
  saveBlogPostCache({ slug, title: finalTitle, markdown: parsed.markdown, devtoUrl: "", aideazzBlogUrl });

  // Canonical GEO page first, then sitemap, then Telegram. Fire-and-forget bulk
  // regen used to (1) skip-ci every existing article in ~15s, (2) tell Telegram
  // "published" before GitHub even had public/blog/{slug}/index.html — so Dev.to
  // and /portfolio listed a URL that 4everland's IPFS pin did not contain.
  const htmlOk = await shipNewArticleCanonical({
    slug,
    title: finalTitle,
    markdown: parsed.markdown,
    devtoUrl: "",
    aideazzBlogUrl,
  });

  // Then the cross-post, best-effort. Dev.to canonical points to aideazz.xyz/blog/{slug} — backlink credit to aideazz.
  const devtoUrl = devtoPaused ? "" : (await crossPostToDevTo(finalTitle, parsed.markdown, aideazzBlogUrl)) || "";
  if (devtoUrl) saveBlogPostCache({ slug, title: finalTitle, markdown: parsed.markdown, devtoUrl, aideazzBlogUrl });
  else if (!devtoPaused) console.warn("📰 Dev.to cross-post failed — the article is live on aideazz.xyz anyway");

  // ADDITIVE (May 28 2026): also distribute this article to Buffer (LinkedIn etc.) with a
  // UTM-tagged link so click-throughs flow into /marketing/inquiry → triage → HubSpot.
  // Gated behind BUFFER_SOCIAL_ENABLED (default off) and fire-and-forget in a try-catch so a
  // Buffer outage or bad key can NEVER break the blog publish cycle. Runs in parallel to the
  // existing VJH CMO → Make.com → Buffer milestone path, which is untouched.
  import('./buffer-publisher').then(m => {
    if (!m.isBufferSocialEnabled()) return;
    return m.distributeArticleToBuffer(deps.anthropic, { slug, title: finalTitle, markdown: parsed!.markdown, aideazzBlogUrl })
      .then(r => console.log(`📣 [Buffer] article=${r.article} posted=${r.posted.filter(p => p.ok).length}/${r.posted.length} skipped=${r.skipped.length}`));
  }).catch(e => console.warn("[Buffer]", e instanceof Error ? e.message : String(e)));
  // ADDITIVE (15 Oct 2026): Bing (IndexNow) + Bluesky once the page is live. Background only — see announceNewArticle.
  if (htmlOk) void announceNewArticle({ title: finalTitle, url: aideazzBlogUrl.replace(/\/?$/, "/"), markdown: parsed.markdown });
  if (htmlOk) void shipSpanishTwin({ slug, title: finalTitle, markdown: parsed.markdown, devtoUrl, aideazzBlogUrl });
  await saveContentLog({
    channel: "devto_direct",
    keyword,
    title: parsed.title,
    url: aideazzBlogUrl,
    status: "published",
    topicIndex: index,
  });

  const lines = [
    "📰 Article published.",
    "",
    parsed.title,
    ...(buyer ? [`🎯 buyer question · ${buyer.lane}`] : []),
    "",
    "1) aideazz /blog (canonical):",
    aideazzBlogUrl,
    htmlOk
      ? "   static HTML committed to GitHub (4everland pin follows)."
      : "   ⚠️ canonical HTML push FAILED — GEO page may 404 until retry.",
    "",
    "2) Dev.to (cross-post):",
    devtoUrl || (devtoPaused ? "   skipped — DEVTO_PAUSED (account suspended 11 Oct)" : "   ⚠️ failed — article is live on aideazz.xyz anyway"),
    "",
    "3) Bing (IndexNow) + Bluesky: sent once the page answers 200 (log lines 📡 / 🦋).",
  ];
  await notifyTelegramBlogPublished(finalTitle, lines.join("\n"));

  return {
    title: finalTitle,
    url: aideazzBlogUrl,
    slug,
    aideazzBlogUrl,
    topicIndex: index,
    devtoUrl,
    delisted: false,
  };
}

// ============================================================================
// MAY 25 2026 FIX: sliding-window mutex + prefix dedup + always-notify
// ----------------------------------------------------------------------------
// Three problems caught on May 24 2026:
//   1. Two BrightData articles published within 20 minutes (00:30 + 00:50 UTC).
//      Cache shows both as fresh entries — dedup missed the second one because
//      it uses a topic-INDEX exclude that resets on restart, and the slugs were
//      only fuzzy-matched by keyword. Result: same content, two URLs, two
//      Dev.to + aideazz.xyz posts.
//   2. No Telegram notification fired for either publish. Existing notify path
//      only runs on the success branch and is silent on early exceptions / dedup
//      skips, so an operator has no way to know "what happened today" without
//      tailing logs.
//   3. The publisher has 3 trigger sources (cron, HTTP /hashnode/daily-run,
//      HASHNODE_DAILY_RUN_ON_START) — each can fire independently and previously
//      had no cross-trigger lockout.
//
// Fix shape (defensive, covers all trigger sources):
//   A. recentPublishCutoffOk: read the cache, find newest publishedAt, refuse
//      any publish within HASHNODE_DAILY_MIN_HOURS_BETWEEN_PUBLISHES (default 12h).
//   B. findPrefixConflict: before publishing, compute the new slug's 30-char
//      prefix and refuse if any cached slug shares it (catches BrightData-style
//      variants where the only difference is the suffix).
//   C. notifyTelegramSkipped: dedicated notify so operator always knows when
//      a daily run was suppressed and why.
//   D. runDailyBlogPost wrapped to: try mutex → run inner → always notify
//      Telegram with success / skip / failure outcome.
// ============================================================================

/**
 * Panama wall-clock (or DAILY_BLOG_TZ). Used to decide whether today's 14:30
 * window has already passed without a daily post.
 */
export function wallClockInZone(timeZone: string, now = new Date()): { ymd: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const g = (t: string): string => parts.find((p) => p.type === t)?.value ?? "0";
  return {
    ymd: `${g("year")}-${g("month")}-${g("day")}`,
    minutes: Number(g("hour")) * 60 + Number(g("minute")),
  };
}

function parseCronHourMinute(cronExpr: string): number | null {
  const bits = cronExpr.trim().split(/\s+/);
  if (bits.length < 2) return null;
  const minute = Number(bits[0]);
  const hour = Number(bits[1]);
  if (!Number.isFinite(minute) || !Number.isFinite(hour)) return null;
  return hour * 60 + minute;
}

/**
 * Catch up a missed day without stealing tomorrow's slot.
 *
 * If we are already past 14:30 Panama and the cache has no daily post for
 * today's Panama date (a skip does not write the cache), fire once on boot.
 * A morning restart tomorrow is still before 14:30, so it waits for the cron.
 */
export function shouldCatchUpMissedDailyPost(now = new Date()): boolean {
  if ((process.env.DAILY_BLOG_CATCHUP_ON_START ?? "true") !== "true") return false;
  const cronExpr = (process.env.DAILY_BLOG_CRON ?? process.env.HASHNODE_DAILY_CRON) || "30 14 * * *";
  const tz = (process.env.DAILY_BLOG_TZ ?? process.env.HASHNODE_DAILY_TZ) || "America/Panama";
  const cronHm = parseCronHourMinute(cronExpr);
  if (cronHm === null) return false;
  const clock = wallClockInZone(tz, now);
  if (clock.minutes < cronHm) return false;
  try {
    const cacheFile = getBlogPostCachePath();
    if (!fs.existsSync(cacheFile)) return true;
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Record<
      string,
      { publishedAt?: string; stream?: string }
    >;
    for (const v of Object.values(cache)) {
      if (v?.stream && v.stream !== "daily") continue;
      const t = v?.publishedAt ? Date.parse(v.publishedAt) : NaN;
      if (!Number.isFinite(t)) continue;
      if (wallClockInZone(tz, new Date(t)).ymd === clock.ymd) return false;
    }
    return true;
  } catch {
    return true;
  }
}

function recentPublishCutoffOk(): { ok: true } | { ok: false; reason: string; hoursAgo: number } {
  try {
    const cacheFile = getBlogPostCachePath();
    if (!fs.existsSync(cacheFile)) return { ok: true };
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Record<string, { publishedAt?: string; stream?: string }>;
    const minHours = Number((process.env.DAILY_BLOG_MIN_HOURS_BETWEEN_PUBLISHES ?? process.env.HASHNODE_DAILY_MIN_HOURS_BETWEEN_PUBLISHES) || "12");
    if (!Number.isFinite(minHours) || minHours <= 0) return { ok: true };
    const cutoffMs = Date.now() - minHours * 60 * 60 * 1000;
    let newest = 0;
    for (const v of Object.values(cache)) {
      /**
       * This mutex exists to stop the DAILY GENERATOR racing itself — it has
       * three independent trigger sources (cron, HTTP, run-on-start). It was
       * never meant to gate a second editorial stream.
       *
       * On Aug 19 2026 three AI Ops Wiki field notes were published by hand
       * into this same cache, and the next daily run refused with "last publish
       * was 0.2h ago": the blog looked down, when in fact a different stream had
       * simply written here. Judge the daily cadence by daily posts only.
       */
      if (v?.stream && v.stream !== "daily") continue;
      const t = v?.publishedAt ? Date.parse(v.publishedAt) : NaN;
      if (Number.isFinite(t) && t > newest) newest = t;
    }
    if (newest === 0) return { ok: true };
    if (newest >= cutoffMs) {
      const hoursAgo = (Date.now() - newest) / 3600_000;
      return { ok: false, reason: `last publish was ${hoursAgo.toFixed(1)}h ago (< ${minHours}h cooldown)`, hoursAgo };
    }
    return { ok: true };
  } catch {
    // If the cache can't be read, fail OPEN (allow the publish) so we don't
    // silently break the daily cadence on a transient FS error.
    return { ok: true };
  }
}

function findPrefixConflict(newSlug: string): { conflict: true; existingSlug: string } | { conflict: false } {
  try {
    const cacheFile = getBlogPostCachePath();
    if (!fs.existsSync(cacheFile)) return { conflict: false };
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf8")) as Record<string, { stream?: string }>;
    const prefixLen = Number((process.env.DAILY_BLOG_SLUG_PREFIX_LEN ?? process.env.HASHNODE_DAILY_SLUG_PREFIX_LEN) || "30");
    if (!Number.isFinite(prefixLen) || prefixLen < 8) return { conflict: false };
    const newPrefix = newSlug.slice(0, prefixLen);
    for (const [existingSlug, entry] of Object.entries(cache)) {
      if (existingSlug === newSlug) continue; // exact match already handled by slugAlreadyPublished
      /**
       * Only DAILY posts can conflict with a daily post.
       *
       * This guard exists to catch two near-identical generated articles (the
       * BrightData variants that differed only by suffix). A wiki field note is
       * a different article about a real incident — if one is titled after
       * pgvector and the generator later picks the pgvector topic, their 30-char
       * prefixes collide and the whole day's post is skipped for no reason.
       * Same lesson as the sliding-window mutex: a second editorial stream must
       * not be able to veto the first.
       */
      if (entry?.stream && entry.stream !== "daily") continue;
      if (existingSlug.startsWith(newPrefix) || newSlug.startsWith(existingSlug.slice(0, prefixLen))) {
        return { conflict: true, existingSlug };
      }
    }
    return { conflict: false };
  } catch {
    return { conflict: false };
  }
}

async function notifyTelegramSkipped(reason: string, detail: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = resolveTelegramNotifyChatId();
  if (!token || !chatId) return;
  const text = `\u23F8 Daily blog SKIPPED\n\nReason: ${reason}\nDetail: ${detail}\n\nNo Dev.to / aideazz.xyz publish from this run.`;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: (await import("./tg-text.js")).tgSafeText(text, 4090), disable_web_page_preview: true }),
    });
    if (!r.ok) {
      const t = await r.text();
      console.error("\ud83d\udcf0 Telegram skip-notify failed:", r.status, t);
    }
  } catch (e) {
    console.error("\ud83d\udcf0 Telegram skip-notify error:", e);
  }
}

// Wrapped entry point: guards via mutex + prefix dedup, then runs inner, always
// notifies Telegram on outcome. The inner runDailyDevToPost is unchanged.
async function _runDailyBlogPost_inner_may25(
  deps: { anthropic: Anthropic; model: string; maxTokens: number }
): ReturnType<typeof runDailyDevToPost> {
  // Guard 1: sliding-window mutex (any-content, any-trigger-source lockout)
  const cutoff = recentPublishCutoffOk();
  if (!cutoff.ok) {
    console.log(`\ud83d\udcf0 Daily blog SKIPPED: ${cutoff.reason}`);
    await notifyTelegramSkipped("Sliding-window cooldown", cutoff.reason);
    throw new Error(`SKIPPED_BY_COOLDOWN: ${cutoff.reason}`);
  }
  // Guard 2: actually run the publisher
  return await runDailyDevToPost(deps);
}

export async function runDailyBlogPost(deps: { anthropic: Anthropic; model: string; maxTokens: number }): Promise<{
  title: string;
  url: string;
  slug?: string;
  aideazzBlogUrl: string;
  topicIndex: number;
  devtoUrl?: string | undefined;
  delisted: boolean;
}> {
  // May 25 2026 FIX: always notify Telegram on outcome (success / skip / failure)
  // and run mutex/dedup guards via _runDailyBlogPost_inner_may25.
  try {
    const result = await _runDailyBlogPost_inner_may25(deps);
    // Post-publish prefix-conflict check: if the SLUG we just emitted collides
    // with an older slug by prefix, flag it (don't unpublish — Dev.to already
    // accepted it — but warn the operator so they can manually de-list / delete).
    try {
      const conflict = findPrefixConflict(result.slug || "");
      if (conflict.conflict) {
        const warn = `Slug prefix collision: just-published "${result.slug}" shares prefix with cached "${conflict.existingSlug}"`;
        console.warn(`\ud83d\udcf0 ${warn}`);
        await notifyTelegramSkipped("Prefix collision (already published)", warn);
      }
    } catch { /* ignore — post-check is advisory only */ }
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.startsWith("SKIPPED_BY_COOLDOWN:")) {
      // Already notified via notifyTelegramSkipped — re-throw silently for caller awareness.
      throw err;
    }
    // Real failure — notify Telegram via the existing failure-notify path.
    try {
      await notifyTelegramBlogFailure(msg);
    } catch { /* swallow — we don't want notify failures to mask the original error */ }
    throw err;
  }
}

export function startDailyBlogPublisher(deps: { anthropic: Anthropic; model: string; maxTokens: number }): cron.ScheduledTask | null {
  if ((process.env.DAILY_BLOG_ENABLED ?? process.env.HASHNODE_DAILY_ENABLED) !== "true") {
    console.log("📰 Daily blog: off (set DAILY_BLOG_ENABLED=true to schedule)");
    return null;
  }
  // Default: 14:30 (2:30 PM) every day, America/Panama (UTC-5, Panama City — no DST)
  const cronExpr = (process.env.DAILY_BLOG_CRON ?? process.env.HASHNODE_DAILY_CRON) || "30 14 * * *";
  const tz = (process.env.DAILY_BLOG_TZ ?? process.env.HASHNODE_DAILY_TZ) || "America/Panama";
  const job = cron.schedule(
    cronExpr,
    async () => {
      try {
        await runDailyBlogPost(deps);
      } catch (e) {
        console.error("📰 Daily blog error:", e);
      }
    },
    { timezone: tz }
  );
  const mode = dailyBlogDevToOnly()
    ? "Dev.to-only (HASHNODE_ACCESS_TOKEN absent or DAILY_BLOG_DEVTO_ONLY=true)"
    : `Dev.to + aideazz.xyz cross-post — listed: ${dailyBlogIsDelisted() ? "no (DELISTED)" : "yes"}`;
  console.log(`📰 Daily blog: scheduled ${cronExpr} (${tz}) — mode: ${mode}`);

  const runOnStart = (process.env.DAILY_BLOG_RUN_ON_START ?? process.env.HASHNODE_DAILY_RUN_ON_START) === "true";
  const catchUp = !runOnStart && shouldCatchUpMissedDailyPost();
  if (runOnStart || catchUp) {
    const why = runOnStart
      ? "DAILY_BLOG_RUN_ON_START=true"
      : "catch-up — today's 14:30 Panama window passed with no daily post";
    console.log(`📰 Daily blog: ${why} — firing in 10s…`);
    setTimeout(async () => {
      console.log("📰 Daily blog: startup/catch-up run starting…");
      try {
        await runDailyBlogPost(deps);
      } catch (e) {
        console.error("📰 Daily blog (startup/catch-up run) error:", e);
      }
    }, 10_000);
  }

  return job;
}
