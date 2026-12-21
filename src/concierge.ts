/**
 * Lead Concierge — one-tap send bridge (July 12 2026).
 *
 * Flow: Make.com scenario (HubSpot new contact → Claude Fable 5 draft) POSTs the
 * draft to /concierge/draft → we message Elena's Telegram with the draft and a
 * [✅ Send now] button → tap sends the reply to the lead via Resend (same
 * verified aipa@aideazz.xyz sender as marketing-notify) and logs the outcome.
 *
 * Drafts persist as JSON files under data/concierge/ (data/ is gitignored) so a
 * pm2 restart between draft arrival and Elena's tap loses nothing.
 *
 * Env: CONCIERGE_SECRET (Bearer auth for Make), CONCIERGE_TG_CHAT (Elena's chat id),
 *      CONCIERGE_REPLY_TO (reply-to on outgoing mail), CONCIERGE_FROM (optional).
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as express from 'express';
import type { Express, Request, Response } from 'express';
import type { Bot } from 'grammy';
import { getResendApiKey } from './marketing-notify';
import { findOffCatalogPrices, CATALOG_PRICES_LABEL } from './concierge-prompt';

const DRAFT_DIR = path.join(process.cwd(), 'data', 'concierge');

interface ConciergeDraft {
  id: string;
  name: string;
  email: string;
  inquiry: string;
  subject: string;
  draft: string;
  status: 'pending' | 'sent' | 'skipped';
  createdAt: string;
  /** sha1(email|message) — lets redundant drafters collapse to one card. */
  fingerprint?: string;
  sentAt?: string;
  tgMessageId?: number;
  /** Resend's message id — the only handle for tracing delivery after acceptance. */
  resendId?: string;
}

function draftPath(id: string): string {
  return path.join(DRAFT_DIR, `${id}.json`);
}

function saveDraft(d: ConciergeDraft): void {
  fs.mkdirSync(DRAFT_DIR, { recursive: true });
  fs.writeFileSync(draftPath(d.id), JSON.stringify(d, null, 2), 'utf8');
}

function loadDraft(id: string): ConciergeDraft | null {
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  try {
    return JSON.parse(fs.readFileSync(draftPath(id), 'utf8')) as ConciergeDraft;
  } catch {
    return null;
  }
}

/**
 * Did a draft for this lead already land since `sinceMs`? (July 29 2026)
 *
 * Read-only helper for the concierge watchdog. Make stays the primary drafter —
 * the watchdog only steps in when Make demonstrably produced NOTHING, and this
 * is how it proves that. Any draft counts, whoever created it (Make, the chat
 * fallback, an earlier watchdog run), so we can never double-draft a lead.
 */
/**
 * Id of a draft already answering this exact message, or null.
 *
 * Keyed on person + message so that redundant drafters collapse into one card
 * while a genuine second message still gets its own reply. See the storage point.
 */
export function findDraftByFingerprintSince(fingerprint: string, sinceMs: number): string | null {
  if (!fingerprint) return null;
  try {
    for (const f of fs.readdirSync(DRAFT_DIR)) {
      if (!f.endsWith('.json')) continue;
      try {
        const d = JSON.parse(fs.readFileSync(path.join(DRAFT_DIR, f), 'utf8')) as ConciergeDraft;
        if (d.fingerprint !== fingerprint) continue;
        if (Date.parse(d.createdAt || '') >= sinceMs) return d.id;
      } catch {
        /* a half-written draft file is not evidence either way */
      }
    }
  } catch {
    /* no draft dir yet */
  }
  return null;
}

export function hasDraftForEmailSince(email: string, sinceMs: number): boolean {
  const target = email.trim().toLowerCase();
  if (!target) return false;
  try {
    for (const f of fs.readdirSync(DRAFT_DIR)) {
      if (!f.endsWith('.json')) continue;
      try {
        const d = JSON.parse(fs.readFileSync(path.join(DRAFT_DIR, f), 'utf8')) as ConciergeDraft;
        if ((d.email || '').trim().toLowerCase() !== target) continue;
        if (Date.parse(d.createdAt || '') >= sinceMs) return true;
      } catch {
        /* a half-written draft file is not evidence either way */
      }
    }
  } catch {
    /* no drafts dir yet — nothing has ever been drafted */
  }
  return false;
}

/**
 * Make DID fire and Fable 5 judged the inquiry spam. Recorded so the watchdog
 * does not "helpfully" draft a reply to spam that Make deliberately refused.
 * Silence after a spam verdict is a decision, not a failure.
 */
const spamVerdicts = new Map<string, number>();

export function noteConciergeSpamVerdict(email: string): void {
  const key = email.trim().toLowerCase();
  if (key) spamVerdicts.set(key, Date.now());
}

export function hasSpamVerdictSince(email: string, sinceMs: number): boolean {
  const at = spamVerdicts.get(email.trim().toLowerCase());
  return at !== undefined && at >= sinceMs;
}

/**
 * Fable 5's contract (see docs/make-fable5/LEAD_CONCIERGE_SETUP.md):
 *   DRAFT REPLY:\n<reply>\n\nSUBJECT: <subject>\n\nWHY THESE LINKS: <line>
 * Spam verdict is the bare token `SPAM — no reply needed`.
 */
/**
 * Markdown emphasis has to go before a draft ever reaches a prospect.
 *
 * Fable writes **bold** out of habit; the reply is sent as an email and shown in
 * Telegram, and in neither place does that render — the reader just sees literal
 * asterisks around words (Elena, July 27 2026). Stripped here rather than in a
 * prompt, so it holds for Make's drafts and our fallback drafts alike, whatever
 * either model decides to emit.
 */
function stripMarkdownEmphasis(s: string): string {
  return s
    .replace(/\*\*\*(.+?)\*\*\*/gs, '$1') // ***both***
    .replace(/\*\*(.+?)\*\*/gs, '$1') // **bold**
    .replace(/(^|[\s(])\*(?!\s)([^*\n]+?)\*(?=[\s).,;:!?]|$)/g, '$1$2') // *italic*, never a bullet
    .replace(/__(.+?)__/gs, '$1'); // __bold__
}

function parseClaudeOutput(raw: string): { draft: string; subject: string; spam: boolean } {
  const text = (raw || '').trim();
  if (/^SPAM\b/.test(text)) return { draft: '', subject: '', spam: true };
  const subjectMatch = text.match(/^SUBJECT:\s*(.+)$/m);
  const subject = stripMarkdownEmphasis(subjectMatch?.[1]?.trim() || 'Re: your inquiry — AIdeazz');
  let draft = text;
  const replyMatch = text.match(/DRAFT REPLY:\s*\n?([\s\S]*?)(?:\n\s*SUBJECT:|$)/);
  if (replyMatch?.[1]?.trim()) draft = replyMatch[1].trim();
  return { draft: stripMarkdownEmphasis(draft), subject, spam: false };
}

const escHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Hands the reply to Resend and returns Resend's message id.
 *
 * A 2xx here means Resend ACCEPTED the mail — not that it reached an inbox. The id is the
 * only thread back to what actually happened (delivered / bounced / spam), because our API
 * key is send-only and cannot query events: look the id up in the Resend dashboard.
 * Discarding it, as this used to, made every "not received" report unfalsifiable.
 */
async function sendReplyEmail(d: ConciergeDraft): Promise<string | null> {
  const apiKey = getResendApiKey();
  if (!apiKey) throw new Error('RESEND_API_KEY not set');
  const from = process.env.CONCIERGE_FROM?.trim() || 'Elena Revicheva <aipa@aideazz.xyz>';
  // Reply-to comes from .env only. A personal inbox written into source is PII in a repo
  // licensed to DataVendor (pii-guard blocks the commit), and Oracle has always set this var.
  const replyTo = process.env.CONCIERGE_REPLY_TO?.trim() || undefined;
  if (!replyTo) console.warn('[concierge] CONCIERGE_REPLY_TO unset — sending without reply-to; replies land in the From mailbox');
  const html = `<div style="white-space:pre-wrap;font-family:inherit;">${escHtml(d.draft)}</div>`;
  // Send multipart (text + html). HTML-only is a spam signal from an unestablished sender —
  // real people's mail clients produce both, bulk senders often don't. The draft is already
  // plain prose, so the text part is the draft itself; no separate copy to keep in sync.
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [d.email], subject: d.subject, html, text: d.draft, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const body = (await r.json().catch(() => ({}))) as { id?: string };
  const id = body.id ?? null;
  console.log(`[concierge] Resend accepted ${d.email} — id=${id ?? 'UNKNOWN'} from=${from}`);
  return id;
}

/** Raw Bot API send so the HTTP route works without holding the grammY instance. */
/**
 * Remove a card the bot itself posted. Used for the daily self-test: the drill
 * must prove a card CAN be delivered, but the card itself is not for her. It
 * used to stay in the chat every morning as a fake "New lead" -- the cron line
 * promised "silent on PASS" and the chat said otherwise (Elena, 6 Oct 2026).
 */
async function deleteTelegram(messageId: number): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.CONCIERGE_TG_CHAT?.trim();
  if (!token || !chatId) return false;
  const r = await fetch(`https://api.telegram.org/bot${token}/deleteMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, message_id: messageId }),
  });
  return r.ok;
}

async function sendTelegram(
  text: string,
  keyboard?: { text: string; callback_data: string }[][],
  silent = false,
): Promise<number | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.CONCIERGE_TG_CHAT?.trim();
  if (!token || !chatId) {
    console.warn('[concierge] TELEGRAM_BOT_TOKEN or CONCIERGE_TG_CHAT not set — no TG notify');
    return null;
  }
  const { tgSafeText } = await import('./tg-text.js');
  const body = JSON.stringify({
    chat_id: chatId,
    // Last line of defence: callers slice this text too, and a slice through an
    // emoji makes the whole message unsendable. Sanitise here so no caller can
    // lose a lead by trimming a prospect's message at an unlucky offset.
    text: tgSafeText(text, 4090),
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
    ...(silent ? { disable_notification: true } : {}),
  });
  // 21 Dec 2026: a network blip to api.telegram.org ("TypeError: fetch failed") used to
  // THROW out of here, before the caller's saveDraft() — the lead's draft was lost and the
  // webhook answered 500. Now: one retry after 2s, and a failure returns null, so the draft
  // is still stored and the caller logs "TG card was NOT delivered" (fail loud, never lose).
  let r: Awaited<ReturnType<typeof fetch>> | null = null;
  for (let attempt = 1; attempt <= 2 && !r; attempt++) {
    try {
      r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
    } catch (e) {
      console.error(`[concierge] TG send attempt ${attempt} network error: ${(e as Error).message}`);
      if (attempt < 2) await new Promise((res) => setTimeout(res, 2000));
    }
  }
  if (!r) return null;
  if (!r.ok) {
    console.error('[concierge] TG send failed:', (await r.text()).slice(0, 200));
    return null;
  }
  const data = (await r.json()) as { result?: { message_id?: number } };
  return data.result?.message_id ?? null;
}

/**
 * CRM trail (fire-and-forget): after a successful send, log the reply as a
 * note on the lead's HubSpot contact so the CRM shows what was sent and when.
 */
function logReplyToHubSpot(d: ConciergeDraft, edited: boolean): void {
  setImmediate(async () => {
    try {
      const { findContactByEmail, addNoteToContact, markDealsAsSentForContact } = await import('./hubspot-client');
      const contactId = await findContactByEmail(d.email);
      if (!contactId) {
        console.warn(`[concierge] CRM trail: no HubSpot contact for ${d.email} — note not logged`);
        return;
      }

      /**
       * The board has to agree with what actually happened.
       *
       * Tapping ✅ Send produced a note and an Email activity but left the deal
       * in "🤖 AI working — ignore", so a lead Elena had personally answered was
       * indistinguishable from one nobody had touched. Move it to "⏳ Sent —
       * passive wait"; the helper only ever advances, so a prospect who has
       * already replied is never dragged back out of her action column.
       */
      const moved = await markDealsAsSentForContact(contactId);
      if (moved) console.log(`[concierge] ${moved} deal(s) moved to "Sent" for ${d.email}`);
      const esc = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
      await addNoteToContact(
        contactId,
        `<strong>📧 Lead Concierge reply SENT${edited ? ' (edited in Telegram)' : ' (one-tap)'}</strong><br>` +
          `Sent: ${d.sentAt}<br>From: aipa@aideazz.xyz · Subject: ${esc(d.subject)}<br><br>${esc(d.draft)}`
      );
      console.log(`[concierge] CRM trail: note logged on contact ${contactId} (${d.email})`);

      // A note is not an email. Until now a concierge reply left no trace in the
      // deal's Emails tab or the Activities timeline, so a sent reply looked unsent
      // (July 27 2026, Elena on the UTM track). Log a real HubSpot EMAIL activity
      // and register the send so the Resend webhook can stamp ✅ ENTREGADO on
      // delivery — the same machinery the one-click FU sends already use.
      if (!d.resendId) {
        console.warn('[concierge] no Resend id — Email activity skipped (nothing to trace)');
        return;
      }
      try {
        const { findDealIdsForContact } = await import('./hubspot-client');
        const dealIds = await findDealIdsForContact(contactId).catch(() => [] as string[]);
        const dealId = dealIds[0];
        const { logEmailEngagement, recordResendSend } = await import('./resend-webhook.js');
        const engagementId = await logEmailEngagement({
          ...(dealId ? { dealId } : {}),
          contactId,
          to: d.email,
          subject: d.subject,
          body: d.draft,
          resendId: d.resendId,
        });
        recordResendSend(d.resendId, {
          ...(dealId ? { dealId } : {}),
          slug: `concierge-${d.id}`,
          to: d.email,
          subject: d.subject,
          ...(engagementId ? { engagementId } : {}),
        });
        console.log(
          `[concierge] HubSpot EMAIL activity ${engagementId ?? 'FAILED'} logged for ${d.email}` +
            (dealId ? ` (deal ${dealId})` : ' (contact only)'),
        );
      } catch (e) {
        console.warn('[concierge] Email activity logging failed (non-fatal):', (e as Error).message?.slice(0, 90));
      }
    } catch (e) {
      console.warn('[concierge] CRM trail failed (non-fatal):', (e as Error).message?.slice(0, 80));
    }
  });
}

/** Find a pending draft by the Telegram message that carries its buttons. */
function findDraftByTgMessage(messageId: number): ConciergeDraft | null {
  try {
    for (const f of fs.readdirSync(DRAFT_DIR)) {
      if (!f.endsWith('.json')) continue;
      const d = JSON.parse(fs.readFileSync(path.join(DRAFT_DIR, f), 'utf8')) as ConciergeDraft;
      if (d.tgMessageId === messageId) return d;
    }
  } catch {
    /* no drafts dir yet */
  }
  return null;
}

/**
 * Write the reply ourselves, on Oracle, through the five-provider waterfall.
 *
 * Until now every card in Elena's Telegram was written by an `anthropic-claude`
 * module INSIDE a Make scenario, so the whole money path terminated at a single
 * prepaid balance: when it hit zero (Aug 15-19 2026) Make answered `[400] credit
 * balance is too low` every 15 minutes and not one lead got a draft. Meanwhile
 * the fleet's own chain — claude → openai → gemini → groq → grok, the same one
 * shipped to the other five products — was sitting right here answering in under
 * a second on providers that cost nothing.
 *
 * So the drafting brain moves in-process. Make may keep its Anthropic module and
 * keep failing; nothing downstream depends on it any more. `quality` is the right
 * profile because a human reads every word of this: Claude first when it is
 * funded, OpenAI next, then the free tiers — never a silent drop to whatever
 * happened to be cheapest.
 */
export async function draftConciergeReply(lead: {
  name?: string;
  email?: string;
  inquiry?: string;
}): Promise<{ raw: string; provider: string; skipped: string[]; ms: number }> {
  const { CONCIERGE_RULES } = await import('./concierge-prompt.js');
  const { completeWithProfileDetailed } = await import('./llm-resilience.js');
  const first = (lead.name || lead.email || 'there').split(/[\s@]/)[0];
  const userPrompt =
    `Their message: "${lead.inquiry || '(no message text captured — they reached out via the site)'}"\n` +
    `Their name: ${first}` +
    (lead.email ? `\nTheir email: ${lead.email}` : '');
  const out = await completeWithProfileDetailed('quality', CONCIERGE_RULES, userPrompt, 700, 'concierge-draft');
  console.log(
    `[concierge] draft written by ${out.provider} in ${out.ms}ms (${out.text.length} chars)` +
      (out.skipped.length ? ` — skipped: ${out.skipped.join('; ').slice(0, 200)}` : ''),
  );
  return { raw: out.text, provider: out.provider, skipped: out.skipped, ms: out.ms };
}

export function registerConciergeRoutes(app: Express): void {
  // Make's HTTP module can't JSON-escape multi-line drafts; form-urlencoded
  // fields are encoded natively by Make, so accept both content types here.
  app.post('/concierge/draft', express.urlencoded({ extended: true, limit: '1mb' }), async (req: Request, res: Response) => {
    const secret = process.env.CONCIERGE_SECRET?.trim();
    if (!secret) {
      res.status(503).json({ error: 'Concierge not configured — set CONCIERGE_SECRET' });
      return;
    }
    if (req.headers.authorization !== `Bearer ${secret}`) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const b = (req.body || {}) as Record<string, unknown>;
    let email = typeof b.email === 'string' ? b.email.trim() : '';
    let name = typeof b.name === 'string' ? b.name.trim() : '';
    let inquiry = typeof b.inquiry === 'string' ? b.inquiry.trim() : '';
    let claudeOutput =
      typeof b.claude_output === 'string' ? b.claude_output : typeof b.draft === 'string' ? b.draft : '';
    /**
     * A pipeline verification, not a prospect.
     *
     * Self-testing this path used to be impossible: the rules tell the model to
     * answer `SPAM` to anything that reads like a test, so every probe Elena or
     * I sent was correctly judged spam and dropped — indistinguishable in her
     * Telegram from a dead pipeline (Aug 18 2026, "TEST — GBP product UTM check").
     * The cure is NOT to weaken the spam rule. The canary writes a realistic
     * inquiry the model answers normally, and carries the flag out-of-band in
     * this field, where only our own code sees it. The model's judgement is
     * unchanged; the card is just labelled, and the reply is never mailed out.
     */
    const selfTest = b.selftest === '1' || b.selftest === 'true' || b.selftest === true;
    // Make's per-property chips can arrive blank (the raw-record chip is the
    // reliable one — see LEAD_CONCIERGE_SETUP.md second fix). Fall back to
    // extracting from the raw HubSpot record JSON when direct fields are empty.
    const raw = typeof b.raw === 'string' ? b.raw : '';
    const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
    if (!emailOk(email) && raw) {
      const m = raw.match(/"email"\s*:\s*"([^"]+@[^"]+)"/i);
      if (m?.[1] && emailOk(m[1])) email = m[1];
      if (!name) {
        const fn = raw.match(/"firstname"\s*:\s*"([^"]*)"/i)?.[1] || '';
        const ln = raw.match(/"lastname"\s*:\s*"([^"]*)"/i)?.[1] || '';
        name = `${fn} ${ln}`.trim();
      }
      if (!inquiry) {
        const msg = raw.match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/i)?.[1] || '';
        inquiry = msg
          .replace(/\\n/g, '\n')
          .replace(/\\"/g, '"')
          .replace(/^\[AIDEAZZ-FORM\]\s*/i, '')
          .slice(0, 1000);
      }
    }
    /**
     * No draft text supplied → write it here instead of rejecting the lead.
     *
     * This endpoint used to hard-require `claude_output`, which quietly made
     * Make's prepaid Anthropic balance a single point of failure for the entire
     * money path: no credits → no `claude_output` → 400 → no card, no matter how
     * many healthy providers Oracle had. Now the caller may post nothing but the
     * lead itself and get the same card back. Make keeps working exactly as
     * before when it does send text; it simply is no longer required to.
     */
    let draftedHere: { provider: string; ms: number } | null = null;
    if (!claudeOutput.trim()) {
      if (!emailOk(email) && !inquiry.trim()) {
        res.status(400).json({ error: 'need claude_output, or an email/inquiry to draft from' });
        return;
      }
      try {
        const written = await draftConciergeReply({ name, email, inquiry });
        claudeOutput = written.raw;
        draftedHere = { provider: written.provider, ms: written.ms };
      } catch (e) {
        // Every provider refused. Say so loudly and page Elena — a lead arriving
        // during a total LLM outage must not disappear just because no machine
        // could phrase the answer.
        const why = (e as Error).message?.slice(0, 300) || 'unknown';
        console.error(`[concierge] ALL PROVIDERS FAILED for ${email || name || 'unknown lead'}: ${why}`);
        await sendTelegram(
          `🆘 A lead arrived and every LLM provider failed — reply by hand.\n\n` +
            `👤 ${name || '(no name)'}\n📧 ${email || '(no email)'}\n\n` +
            (inquiry ? `💬 ${inquiry.slice(0, 900)}\n\n` : '') +
            `Chain error: ${why.slice(0, 300)}`,
        );
        res.status(503).json({ error: 'all providers failed', detail: why });
        return;
      }
    }

    const { draft, subject, spam } = parseClaudeOutput(claudeOutput);
    if (spam && selfTest) {
      // The canary is supposed to exercise the whole path. If the model still
      // rules SPAM on realistic wording that is a real finding about the rules —
      // report it as a failed check rather than swallowing it as a spam drop.
      console.error('[concierge] SELF-TEST judged SPAM by the model — the canary wording needs work');
      await sendTelegram(
        `🧪 Concierge self-test: reached the model, but it ruled the probe SPAM — no card produced.\n` +
          `The plumbing works; the canary wording needs to look less like a test.`,
      );
      res.json({ ok: true, selftest: true, spam: true });
      return;
    }
    if (spam) {
      // Tell the watchdog Make already ruled on this one — it must not re-draft.
      if (email) noteConciergeSpamVerdict(email);
      // Only page Elena when the flagged sender is identifiable — a named/emailed
      // contact judged SPAM might be a misjudged real lead worth her eyes. An
      // "unknown" spam verdict is Make chewing on HubSpot auto-import junk
      // (CalendarSync et al.); notifying about it every 15-min poll is pure noise.
      if (name || email) {
        await sendTelegram(`🚫 Concierge: Fable 5 flagged the inquiry from ${name || email} as SPAM — no reply drafted.`);
      } else {
        console.log('[concierge] SPAM verdict for unidentifiable sender — dropped quietly (auto-import junk)');
      }
      res.json({ ok: true, spam: true });
      return;
    }

    // Make forwards only the draft text; resolve the recipient from HubSpot.
    // Prefer portfolio-inquiry contacts (stamped / linked to recent CLIENT-CTO-INQUIRY
    // deals) so re-tests that reused an old contact still resolve. Fall back to
    // findRecentContacts (own-app createdate window) for brand-new contacts.
    // Window = 90 min: Make's draft arrives ≤15 min after the contact
    // is created, so 90 min is ample headroom — and a narrow window makes the
    // junk-drop below decisive (junk only slips into "warn" mode during the
    // brief period right after a genuine inquiry).
    let formContactsInWindow = 0;
    if (!emailOk(email)) {
      try {
        const { findRecentInquiryContacts, findRecentContacts } = await import('./hubspot-client');
        const inquiryHits = await findRecentInquiryContacts(90);
        const recentRaw = inquiryHits.length
          ? inquiryHits
          : await findRecentContacts(90);
        const recent = recentRaw.filter((c) => emailOk(c.email));
        formContactsInWindow = recent.length;
        const head = draft.slice(0, 300).toLowerCase();
        const named = recent.filter((c) => c.firstname && head.includes(c.firstname.toLowerCase()));
        // Name match REQUIRED. The old "exactly one recent contact" fallback
        // could attach a junk auto-import draft to a real lead who happened to
        // be the only contact in the window — a wrong-recipient send. A draft
        // that names nobody stays unresolved.
        const pick = named.length === 1 ? named[0]! : null;
        if (pick) {
          email = pick.email;
          if (!name) name = `${pick.firstname} ${pick.lastname}`.trim() || pick.email;
          if (!inquiry) inquiry = (pick.message || '').slice(0, 1000);
          console.log(`[concierge] recipient resolved from HubSpot: ${email}`);
        }
      } catch (e) {
        console.warn('[concierge] HubSpot recipient lookup failed:', (e as Error).message?.slice(0, 80));
      }
    }
    if (!emailOk(email)) {
      // No form-created contact exists in the window → this draft cannot
      // belong to a real portfolio inquiry. It is Make reacting to a HubSpot
      // auto-import (CalendarSync dumped ~90 inbox contacts July 16). Drop it
      // quietly — paging Elena with junk drafts trains her to ignore the bot.
      if (formContactsInWindow === 0) {
        console.log(`[concierge] draft dropped — no form contact in window (auto-import noise): "${draft.slice(0, 80)}…"`);
        res.json({ ok: true, dropped: 'no-form-contact' });
        return;
      }
      // Real form contacts DO exist but none matched unambiguously — that may
      // be a real lead. Warn loudly.
      await sendTelegram(
        `⚠️ Concierge: a Fable 5 draft arrived but the recipient could not be determined unambiguously — reply manually.\n\n${draft.slice(0, 3200)}`
      );
      res.json({ ok: true, unresolved: true });
      return;
    }

    /**
     * Idempotency — the reason three drafters can all fire without spamming her.
     *
     * Every lead is now handed to the real-time webhook scenario, but the 15-min
     * polling scenario may still pick the same contact up afterwards, and the
     * watchdog covers anything that looks unanswered. Redundancy is deliberate:
     * it is what makes a silent death impossible. Duplicate cards are not.
     *
     * So dedupe on the person AND what they said, not on the person alone. Two
     * paths reacting to one message carry identical text and collapse to a
     * single card; a genuine follow-up an hour later says something different
     * and rightly gets its own.
     */
    /**
     * Normalise before hashing, or the dedupe silently stops deduping.
     *
     * The same message reaches this endpoint in two different shapes. The inline
     * and watchdog paths pass what the visitor typed ("hello"). Make passes only
     * its draft text, so the recipient — and the inquiry — get resolved from the
     * HubSpot contact, whose `message` property carries the routing stamp
     * ("[AIDEAZZ-FORM] hello"). Hashing those raw produces two different
     * fingerprints for one lead, and the moment Make is switched back on Elena
     * would get TWO cards for every enquiry, with both paths reporting success.
     *
     * Strip the stamp and flatten whitespace so every drafter hashes the same
     * thing. Dedupe is only as good as the agreement between its inputs.
     */
    const fingerprintText = (inquiry || '')
      .replace(/^\s*\[AIDEAZZ-FORM\]\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 500);
    const fingerprint = crypto
      .createHash('sha1')
      .update(`${email.trim().toLowerCase()}|${fingerprintText}`)
      .digest('hex');
    const DEDUPE_WINDOW_MS = 6 * 60 * 60 * 1000;
    const dupe = findDraftByFingerprintSince(fingerprint, Date.now() - DEDUPE_WINDOW_MS);
    if (dupe) {
      console.log(
        `[concierge] duplicate draft suppressed for ${email} — ${dupe} already answered this message`,
      );
      res.json({ ok: true, duplicate: true, existing: dupe });
      return;
    }

    const d: ConciergeDraft = {
      id: crypto.randomBytes(8).toString('hex'),
      fingerprint,
      name: name || email,
      email,
      inquiry,
      subject,
      draft,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    // Say who wrote it. With five providers behind one card, "Fable 5 draft" was
    // a lie whenever Anthropic was dry — and the routing decision is exactly the
    // thing Elena needs to see to know whether the waterfall is doing its job.
    const writtenBy = draftedHere ? `✍️ Draft (${draftedHere.provider}, ${draftedHere.ms}ms)` : '✍️ Fable 5 draft (Make)';
    // A price the business does not sell must never look send-ready (Sep 30 2026: a
    // draft quoted "$1,500" for nothing on the catalog). Warn, never rewrite — the
    // human at the ✅ button is the gate; this just makes sure she sees it.
    const offCatalog = findOffCatalogPrices(draft);
    const priceWarning = offCatalog.length
      ? `⚠️ PRICE CHECK — this draft quotes ${offCatalog.map((n) => `$${n.toLocaleString('en-US')}`).join(', ')}, ` +
        `which is not a price you sell (${CATALOG_PRICES_LABEL}). Edit before sending.\n\n`
      : '';
    if (offCatalog.length) {
      console.warn(`[concierge] ⚠️ off-catalog price in draft ${d.id} for ${d.email}: ${offCatalog.join(', ')}`);
    }
    const tgMessageId = await sendTelegram(
      (selfTest ? `🧪 SELF-TEST — pipeline check, do NOT send\n\n` : '') +
        priceWarning +
        `📨 New lead: ${d.name} <${d.email}>\n` +
        (inquiry ? `\n💬 They wrote:\n${inquiry.slice(0, 500)}\n` : '') +
        `\n${writtenBy}:\n──────────\n${draft}\n──────────\n📧 Subject: ${subject}`,
      [
        [
          { text: '✅ Send now', callback_data: `cz:send:${d.id}` },
          { text: '✏️ Edit', callback_data: `cz:edit:${d.id}` },
          { text: '🗑 Skip', callback_data: `cz:skip:${d.id}` },
        ],
      ],
      selfTest,
    );
    // Self-test: delivery is proven by the message id; then the card goes.
    let selfTestCardRemoved = false;
    if (selfTest && tgMessageId) {
      selfTestCardRemoved = await deleteTelegram(tgMessageId).catch(() => false);
      console.log(`[concierge] SELF-TEST card ${tgMessageId} delivered, removed=${selfTestCardRemoved}`);
    }
    if (tgMessageId && !selfTest) d.tgMessageId = tgMessageId;
    saveDraft(d);
    // Say what actually happened. This line used to claim "TG notify sent"
    // unconditionally, so the day Telegram rejected the card (Aug 15 2026) the log
    // read like a success and the failure stayed invisible until Elena asked why
    // no draft had arrived. A stored draft nobody can see is not a delivered one.
    if (tgMessageId) {
      console.log(`[concierge] draft ${d.id} stored for ${d.email}, TG card DELIVERED (msg ${tgMessageId})`);
    } else {
      console.error(
        `[concierge] draft ${d.id} stored for ${d.email} but the TG card was NOT delivered — ` +
          `Elena has no Send button for this lead`,
      );
    }

    // Mirror pending draft onto HubSpot deal Notes so Elena can review→edit→send from CRM too
    setImmediate(async () => {
      try {
        const { findContactByEmail, findDealIdsForContact, addNoteToDeal, addNoteToContact } =
          await import('./hubspot-client');
        const contactId = await findContactByEmail(d.email);
        if (!contactId) return;
        const esc = (s: string) =>
          s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
        const pendingNote =
          `<strong>✍️ PENDING CONCIERGE DRAFT — review in Telegram or edit here, then send</strong><br>` +
          (priceWarning ? `<strong>${esc(priceWarning.trim())}</strong><br><br>` : '') +
          `To: ${esc(d.email)}<br>Subject: ${esc(d.subject)}<br><br>` +
          (d.inquiry ? `<strong>They wrote:</strong><br>${esc(d.inquiry.slice(0, 800))}<br><br>` : '') +
          `<strong>Draft:</strong><br><pre style="white-space:pre-wrap;font-family:inherit">${esc(d.draft)}</pre><br>` +
          `[ ] Edit · [ ] Send via Telegram ✅ button or Resend · [ ] Move deal stage`;
        const dealIds = await findDealIdsForContact(contactId);
        if (dealIds.length) {
          for (const dealId of dealIds.slice(0, 3)) await addNoteToDeal(dealId, pendingNote);
          console.log(`[concierge] pending draft mirrored to ${dealIds.length} HubSpot deal(s)`);
        } else {
          await addNoteToContact(contactId, pendingNote);
          console.log(`[concierge] pending draft mirrored to HubSpot contact ${contactId} (no deal assoc)`);
        }
      } catch (e) {
        console.warn('[concierge] HubSpot draft mirror failed (non-fatal):', (e as Error).message?.slice(0, 80));
      }
    });

    res.json({ ok: true, id: d.id, ...(selfTest ? { tgDelivered: !!tgMessageId, tgRemoved: selfTestCardRemoved } : {}) });
  });
}

/** Must be called BEFORE the catch-all chat handlers and bot.start(). */
export function registerConciergeCallbacks(bot: Bot): void {
  bot.callbackQuery(/^cz:(send|skip|edit):([a-f0-9]{16})$/, async (ctx) => {
    const allowedChat = process.env.CONCIERGE_TG_CHAT?.trim();
    if (allowedChat && String(ctx.chat?.id) !== allowedChat) {
      await ctx.answerCallbackQuery({ text: 'Not authorized' });
      return;
    }
    const action = ctx.match![1] as 'send' | 'skip' | 'edit';
    const id = ctx.match![2]!;
    const d = loadDraft(id);
    if (!d) {
      await ctx.answerCallbackQuery({ text: 'Draft not found (expired?)' });
      return;
    }
    if (d.status !== 'pending') {
      await ctx.answerCallbackQuery({ text: `Already ${d.status}` });
      return;
    }

    if (action === 'edit') {
      await ctx.answerCallbackQuery();
      await ctx.reply(
        `✏️ To send your own version to ${d.name} <${d.email}>:\n\nREPLY to the draft message above (swipe/long-press it → Reply) with the full edited text. I'll email exactly what you write, same subject line. The buttons on the original stay active until you send or skip.`
      );
      return;
    }

    if (action === 'skip') {
      d.status = 'skipped';
      saveDraft(d);
      await ctx.answerCallbackQuery({ text: 'Skipped' });
      await ctx.editMessageText(`🗑 Skipped — no reply sent to ${d.name} <${d.email}>.`);
      return;
    }

    try {
      const resendId = await sendReplyEmail(d);
      d.status = 'sent';
      d.sentAt = new Date().toISOString();
      if (resendId) d.resendId = resendId;
      saveDraft(d);
      await ctx.answerCallbackQuery({ text: 'Sent ✅' });
      await ctx.editMessageText(
        `✅ SENT to ${d.name} <${d.email}> at ${d.sentAt}\n📧 Subject: ${d.subject}` +
          `\n🧾 Resend id: ${resendId ?? 'unknown'} — accepted by Resend; if they say it never arrived, check their spam, then this id in the Resend dashboard.` +
          `\n\n${d.draft.slice(0, 3300)}`
      );
      logReplyToHubSpot(d, false);
      console.log(`[concierge] draft ${d.id} SENT to ${d.email} (resend id=${resendId ?? 'unknown'})`);
    } catch (e) {
      const msg = (e as Error)?.message || String(e);
      console.error(`[concierge] send failed for ${d.id}:`, msg);
      await ctx.answerCallbackQuery({ text: 'Send failed — see message' });
      await ctx.reply(`❌ Concierge send to ${d.email} failed: ${msg.slice(0, 300)}\nDraft ${d.id} is still pending — tap Send again to retry.`);
    }
  });

  // Edited-draft path: a text reply to a concierge draft message sends the
  // edited text to the lead. Anything else falls through to the normal bot.
  bot.on('message:text', async (ctx, next) => {
    const repliedTo = ctx.message.reply_to_message?.message_id;
    if (!repliedTo) return next();
    const allowedChat = process.env.CONCIERGE_TG_CHAT?.trim();
    if (allowedChat && String(ctx.chat?.id) !== allowedChat) return next();
    const d = findDraftByTgMessage(repliedTo);
    if (!d) return next();
    if (d.status !== 'pending') {
      await ctx.reply(`This draft was already ${d.status} — nothing sent.`);
      return;
    }
    const edited = ctx.message.text.trim();
    if (edited.length < 20) {
      await ctx.reply('That looks too short to be a full reply — nothing sent. Reply again with the complete edited text.');
      return;
    }
    try {
      d.draft = edited;
      const resendId = await sendReplyEmail(d);
      d.status = 'sent';
      d.sentAt = new Date().toISOString();
      if (resendId) d.resendId = resendId;
      saveDraft(d);
      await ctx.reply(
        `✅ Your edited version was SENT to ${d.name} <${d.email}>.\n📧 Subject: ${d.subject}` +
          `\n🧾 Resend id: ${resendId ?? 'unknown'}`
      );
      logReplyToHubSpot(d, true);
      console.log(`[concierge] draft ${d.id} SENT (edited) to ${d.email} (resend id=${resendId ?? 'unknown'})`);
    } catch (e) {
      const msg = (e as Error)?.message || String(e);
      console.error(`[concierge] edited send failed for ${d.id}:`, msg);
      await ctx.reply(`❌ Send failed: ${msg.slice(0, 300)}\nDraft is still pending — reply again or tap Send.`);
    }
  });
}
