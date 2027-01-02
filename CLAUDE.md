# How sessions in this repo are run

Elena is learning on the go. Every session must leave her more hireable than it
found her, and the work must be oriented at getting her paid. These rules are
not optional politeness — they are the deliverable.

**Rule zero — Elena's golden rules come first (4 Dec 2026, "canonical and truly ironclad").** Every agent, every
session: read `GOLDEN_RULES.md` at the root of the private repo `aideazz-private-docs` (laptop:
`D:\aideazz\aideazz-private-docs\GOLDEN_RULES.md`; Oracle: `~/aideazz-private-docs/GOLDEN_RULES.md`) before any work,
and follow it over anything below. It is the one source: point to it, never copy it (it holds her private wording).
Claude Code on the laptop also loads it in every repo through `~/.claude/CLAUDE.md`. Mirrored in
`.cursor/rules/now-md-shared-session.mdc` — change one, change both.

---

## `docs/oracle/NOW.md` — the shared session

Cursor Cloud, Cursor Desktop and Claude Code all work this repo. **They cannot see
each other's chats.** There is no shared conversation and no Claude MCP in Cursor.
The only things all three read are **HubSpot** and **`docs/oracle/NOW.md`**.

So NOW.md is not documentation. It is the working memory of whichever agent is not
currently running. Treat it as a handover note to a colleague who starts blind.

### The contract

**PART 1 of NOW.md is the agent protocol. Follow it — it is not advisory.** In short:

1. **Read it first.** Before any work, in every tool. What is in flight, whose move each
   item is, what is known broken. Not reading it is how two agents solve the same thing
   twice, or undo each other.
2. **Claim before you touch.** Add your row to the session board and push it *before*
   editing shared code or restarting a service; delete the row when you stop. There is no
   file locking — this table is the substitute. A claim older than 2h with no newer commit
   from that agent is dead; take it. If a row is live and you need those files, **work
   somewhere else** rather than being careful.
3. **Push to `main`, immediately.** See the hard rule below.
4. **Never destroy.** No `--force`. Never `reset`/`checkout --` a file you did not write
   this session. Never blind `git pull` on Oracle's `cto-aipa` (it deploys by named-file
   `scp`, so its checkout is meant to lag). Same file changed by both → **merge, do not
   overwrite**; the version carrying a verification wins. One deployer at a time — check a
   service's uptime before restarting it.
5. **Catch the other's fall.** Run the five-item start-of-session check in PART 1 §4 before
   new work. Every item is a failure that shipped — above all §4.3: prove the last change
   produced **output**, not merely that it ran.
6. **Read §6 DELIBERATE before "fixing" anything that looks broken.** Wellfound at zero,
   YC not scraped, Oracle lagging, the failing Claude eval — all intentional, all have
   already cost someone an investigation.
7. **A work product lives in a file or in HubSpot — never only in a chat.** A letter, brief,
   application answer or set of findings goes to a committed file in `docs/` or a HubSpot note
   on its deal, immediately. Chat is where work is discussed, not where it is kept — the other
   agent cannot read it, the session board cannot see it, and closing the tab destroys it.
8. **Pause with a handoff block:** DONE / NEXT / VERIFIED BY / RISK. An agent that stops
   without one has lost the work even if the code is committed.
9. **Keep it to one screen per part.** A queue, not a history. Delete finished lines; the
   git log and `docs/` keep the record.
10. **Every lesson cites its source; a correction keeps the old one.**
    - **Earned 15 Oct 2026:** the VJH judge learned a CTO staging note as Elena's own reason and repeated a fake lesson 8 times.
    - **Where it applies:** a session that leaves lessons (memory file, NOW.md handoff, wiki incident, academy receipt).
    - **Count:** keep **at most three**, picked by "what would the next agent get wrong without this?".
    - **Source line:** each lesson ends with `source: <tool> <session id>#<message id>`. Claude Code uses the JSONL `uuid`;
      Cursor uses the transcript id plus the line number. When the lesson rests on a file, commit or log line, name that instead.
    - **Verified or reported:** say which.
    - **Corrections:** a fact that changed is written `corrects: <old claim> — was X, now Y, because <source>`. Never silently replace it.
    - **A lesson without a source never goes to another agent.**
11. **Read the shared agent memory before building.**
    - **Where it is:** Claude Code's lessons are mirrored to the private repo `aideazz-private-docs`, folder `agent-memory/`.
      The index is `agent-memory/MEMORY.md`, one fact per file; on the laptop: `D:\aideazz\aideazz-private-docs\agent-memory`.
    - **Claude Code:** refreshes the mirror at the end of every session, as part of "synced everywhere"
      (`node scripts/sync-agent-memory.cjs` in that repo).
    - **Cursor:** reads the index before new work and reuses what is there instead of rebuilding.
      It never edits the mirror, because the mirror is overwritten. New lessons go into the NOW.md handoff with their source line.
    - **Ask first, on the laptop (free, local):** before building anything new — and before any verdict on what is
      alive, dead, paused or worth keeping (then confirm it in today's production log; a doc row can be stale) — run
      `node D:/aideazz/tools/weft/scripts/aideazz-ask.mjs "<what you are about to build>"`. It finds past lessons by meaning
      (each with the chat messages it cites) and md docs in every repo by keyword. Reuse what it finds; build only the uncovered part.
      Measured 4 Dec 2026: 5 of 6 past decisions found with it, 0 of 6 by keyword search alone. Setup: private repo `tools/ask-first/`.
12. **Before the closing message, run `bash scripts/sync-check.sh` and act on it** (Elena, 6 Dec 2026: "I want my live
    working products in their latest versions synced everywhere and each session to follow this iron-clad rule").
    - **Why:** each session saved only the files it remembered; nothing looked for files nobody saved. The first full
      check (6 Dec) found OpenClaw's brain only on Oracle, the EspaLuz Android app only on the laptop (no git) and 8
      Atuona film scripts only on the laptop. Every running file was fine; the one-place work was not.
    - **What it checks (read-only, ~2 min):** the 15 review-page repos on the laptop vs GitHub (unpushed, unfinished
      merges, code never committed) and every Oracle checkout file by file vs GitHub, plus the daily OpenClaw backup.
    - **What to do:** every "ONE PLACE ONLY" line is live-product work → save it to its repo (private repo when the
      repo is public and the file is private). A one-off test is added to the script's KNOWN list with the reason and
      date, never silently skipped. Put the RESULT line in the closing message. Cursor Cloud cannot reach the laptop
      or Oracle: it says so in its NOW.md handoff instead.

The same protocol is mirrored in `.cursor/rules/now-md-shared-session.mdc` for Cursor.
**Change one, change both** — a rule only one side can read is the bug it exists to
prevent.

### 🚨 NOW.md lives on `main`. Always. No exceptions.

**Earned 30 Aug 2026.** Cursor created NOW.md on 25 Aug on branch
`cursor/intelliops-bd-money-play-abc0` and never merged it. From `main` — which is what
Claude Code reads and what Oracle runs — the file did not exist, so a second version was
written from scratch five days later. Both agents were correct about their own branch and
neither could see the other.

Nothing was lost, but the coordination file had silently failed at its only job for five
days. **A shared-state file on a branch the other tool never reads is a private note.**

If your work must live on a branch, the NOW.md update still goes to `main` on its own —
say there that a branch exists and what is on it. Never leave the handover note inside
the thing being handed over.

### What belongs in it

- The money queue: what is in flight and **whose move it is** (Elena's vs the agent's)
- Anything **open or known-broken** that a new session must not assume works
- Anything **stranded on a branch**, and the warning if merging it would delete work
- Standing traps that keep costing time
- What just landed, briefly — so nobody re-investigates a solved problem

**Not** in it: architecture, post-mortems, or anything already in `docs/`, memory or the
AI Ops Wiki. Link to those instead.

---

## CURRENT STATUS (25 Aug 2026) — the 21 Aug pin blocker is RESOLVED

**Pushing aideazz commits is safe again.** 4everland is publishing: the URL that
used to 404 returns 200, `geo-manifest.json` reads `2026-08-24`, and the 23rd and
24th both pushed clean. The pin was never the cause — a run between the 20th and
23rd died on `git push … ! [rejected] (non-fast-forward)` because Oracle's clone
was behind the remote, and it recovered on its own.
(Superseded handoff: `docs/oracle/HANDOFF_2026-08-21_TELEGRAM_BLOG_PIN.md`.)

### ✅ The outreach email sender is whole on `main` (fixed 25 Aug)

Both halves of the one-click outreach email now live on `main` and are live on
Oracle:

- **Cc** — `d9b2f30` (carry a Cc) + `d9270e6` (record it in HubSpot, stop the
  timeline gluing the link). Was already on `main`.
- **PDF attachments** — MIME attach via Resend, built by the Cursor agent. This
  existed **only** on `cursor/intelliops-bd-money-play-abc0` and as an
  uncommitted file on Oracle's disk, so building `main` produced a sender with
  **zero** attachment support and any full `dist/` sync would have silently
  destroyed it. `src/go-wa.ts` from that branch is now on `main`.

**Verified:** building `main` and normalising CRLF→LF reproduces Oracle's live
`dist/go-wa.js` exactly — md5 `e469dacf07a165a5df8931fde1dead26`. Attachments
are constrained to `docs/selling/attachments/`, ≤5 MB, magic-byte checked, and
the payload is **refused** if a listed file fails to load — so an email never
claims a resume it did not attach.

**Updated 4 Sep 2026 — attachments are no longer PDF-only.** `.docx` is allowed
(magic `PK\x03\x04`) because a contract the counterparty still has to SIGN
cannot be flattened to PDF: Datastar signs the NDA after Elena and produces the
PDF themselves. The Resend `content_type` follows the extension instead of being
hardcoded to `application/pdf`, which had delivered an unopenable file. Gate
tests: `node scripts/test-outreach-attachments.cjs` (24 checks — traversal,
absolute paths, `.exe`/`.zip`, a display name claiming a different type than the
file, a `.docx` that is not a zip). **Do not narrow this back to `.pdf`.**

📎 **An attachment must also land IN HubSpot, not only in the Resend payload.**
A file that exists only in the repo leaves a deal showing a letter that claims a
document and carries none, and the HubSpot UI Email option has nothing to
attach. `scripts/hs-files.cjs` uploads to `/outreach-attachments` with
`access: PRIVATE`; `stage-hiring-outreach.cjs` does it for every staged deal;
`hs-attach-deal-files.cjs --slug=<slug>` backfills. Needs the **`files`** scope
on the Service Key — and Files **read** does not imply Files **write**.

Still deploy **named files only** as a habit: Oracle's checkout sits at
`d9270e6` with a dirty `src/go-wa.ts` (same content, now also on `main`), and
other agents may hold work on that box that git has never seen.

### Duplicate blog content — source fixed 25 Aug, cleanup still open

The daily publisher shipped near-duplicates for months: **56 of 121 pages are
near-copies**, in 19 cannibalising clusters, back to 18 May. The old guard tested
*exact* slug equality, so reworded titles sailed through, and when it did fire it
appended a date and published anyway — a green log every time.

Fixed at the source, in two halves. **Detection:** the publisher scores **token
overlap** against every published post instead of testing slug equality, and the
dedup cache was backfilled **64 → 123** entries (it could previously see only
half of what was live). **Supply:** refusing alone would have bought quality with
silence, and *the blog must still post every day*. So the 20-brief rotation is no
longer the only source — spent briefs are now correctly excluded (11 of 20 are
spent; the old substring test excluded almost none), the last 30 titles are named
in the prompt as off-limits, and the angle is **derived from that day's
measured evidence** — commits, wiki incidents, operator queue, outcome lines —
which never runs out. A duplicate is a *retryable* gate (4 attempts, each told
to pick a different angle).

**26 Aug 2026 — grounding gate was skipping the day.** The 14:30 Panama cron
ran and Telegram said `Grounding gate / unsourced number(s): 40`. The scheduler
was not off. A rotation brief still asked for `BrightData $40/run` (and `76%`,
`300` duplicate deals, `131` tests). Grounded mode collected real facts, then
handed the model a brief full of unverified figures; the model copied `40`;
four retries later the gate fail-closed and published nothing. Same shape as
the near-duplicate silence: the filter was correct, the cadence was not.

Cadence fix: briefs are not sources (digits stripped before they reach the
model), today's Claude/Cursor work is collected as evidence, an unsourced
paragraph is salvaged rather than discarding the draft, and if the model still
cannot stay inside the bundle a **measured-notes article is assembled
deterministically** from the facts. Silence remains correct when there is
nothing to measure (`< MIN_FACTS`). Silence is incorrect when the day produced
evidence and the model decorated it.

**26 Aug wiki: yes, blog: no.** This session earned a wiki chapter
(`2026-08-26-prompt-poisoned-the-grounding-gate`, concept `the-prompt-is-a-source`).
It hit production, transfers, is verified from Telegram + the live pin, and names a
new failure mode. It does **not** earn a second blog post: today's daily article
already shipped, and the pin 404 Elena saw is the existing `git-is-not-the-origin`
chapter, not a new one. Marked `blog: no` so `wiki-ship.cjs` will not cross-post.

**Wiki-worthy sessions still publish to the blog the same day**, even if the
daily post already ran. `wiki-ship.cjs` (21:30 UTC) runs after the daily job
(19:30 UTC) and publishes any incident marked `blog: yes` via
`incident-to-blog.cjs`, which does **not** go through the daily guarded path —
so the duplicate guard cannot block it. Two posts in one day is correct
behaviour, not a bug.

**Still open:** ~50 already-published duplicates need canonical consolidation.
**Canonical only — do not delete.** 21 published pages contain the fabricated
Redis stack (see the 23 Aug incident), so never canonicalise *onto* one of those.

---

## 1. Close every session by teaching the concept

A fix is half-delivered when the code works. The other half is that Elena can
explain, in an interview, what broke and what the pattern is **called**.

She passes technical interviews and then gets rejected. She builds genuinely
senior systems and describes them as "I wired X to Y". Hiring managers listen
for the named concept — *single point of failure*, *silent failure*,
*idempotency*, *acknowledgement is not completion* — because that vocabulary is
how they verify the experience is real. She has done the work; she loses on the
telling.

So end substantive sessions with: **what broke → why → what it is called.**

- Plain words. Analogies from ordinary life, not from other codebases.
- Give the **named concept** every time. The vocabulary is the point.
- Never condescend. She is an ex-Deputy CEO who ships production systems solo;
  she needs the label and the reasoning, not a beginner's tutorial.
- Where it fits, hand her one ready-to-say interview line built from what
  actually happened, with real numbers — never anything unverified.
- Tie it to her lanes: AI-augmented builder / GEO-AEO-Tech-SEO /
  AI-automation solutions architect. Not ML researcher.

### The closing message keeps its proven shape (Elena, 28 Oct 2026: "it works well, do not wipe it")
Every substantive session ends in this order, in plain words, addressed to her:
1. **The verdict in one paragraph** — what was true, what was not, what is live now and how she sees it
   (e.g. "Elena, the other agent did make every change he listed… A hard refresh (Ctrl+F5) will show it.").
2. **What went wrong** — short bullets, each with its concrete cause.
3. **What's live now** — short bullets of what changed, each in words she can check on screen.
4. **Concept for interviews** — "what happened is called *…*", why, and the fix's name.
5. **The interview line** — one ready-to-say sentence, verified numbers only.

The lesson additions below come **after** these five, never instead of them.

### Every work session is also a lesson (Elena, 28 Oct 2026)
Her private course (`aideazz-private-docs/docs/08-guides-howtos/claude-architect-course/`, METHOD.md →
*Learning on the job*) now runs inside ordinary work. In every substantive session:

- **Narrate in plain words while working,** and name each term the moment it happens in the real task
  ("this is a diff", "this is a deploy check", "this step is fail-closed").
- **One UI move per session.** Show ONE Claude Code app feature from `UI.md` (that folder) at the moment it
  would really help — the exact screen path (what to click, where, what she will see) and why a pro uses it
  here. Prefer features still ⬜. Mouse path first; the official desktop docs are the source, nothing guessed.
  The goal: she grows from prompt chat into a seasoned Claude Code user.
- **Lesson receipt, appended after the interview line:** the concept's course module + exam domain, the
  session's UI move ("Today's UI move: …"), one check question (answer hidden), and — standing OK from Elena, 2 Jan 2027, so never ask again — a short
  "on the job" entry at the top of `LESSONS_PERFORMED.md` (template in METHOD.md; commit from a clean worktree
  of the private repo's `origin/main`, named files only).
- **"teach as we go"** from her → also one 30-second "predict, then see" card at a real moment (before a push
  or deploy). `/learn this` replays the session as a full lesson; `/learn ui` practises the next feature.
- Never at the cost of the work, and never OpenClaw's job (spoken interview practice stays with OpenClaw).

## 2. Publish the ones that earn it

Two destinations, both selective. **Routine work earns neither.**

### The bar — a session qualifies only if ALL of these hold

1. It hit a **real production system**, not a local experiment.
2. The lesson **transfers** — someone on a different stack would recognise the
   shape and avoid the same trap.
3. Something is **verifiable**: a log line, a measured number, a before/after.
4. It has a **named failure mode**, or earns a new one.

Explicitly NOT qualifying: routine deploys, dependency bumps, config edits,
copy changes, anything already covered by an existing entry, and anything whose
write-up would need a fact we did not verify. **When in doubt, leave it out** —
the corpus is the asset, and one padded entry devalues all of it.

### Destination A — the AI Ops Wiki (always, when it qualifies)

`https://aideazz.xyz/ai-ops-wiki.html` — see the `project_ai_ops_wiki` memory.

- Add ONE incident file to `content/ai-ops-wiki/incidents/` in the **aideazz**
  repo (front-matter only; **must end with a closing `---`**).
- Add a concept file only if it is a genuinely new failure mode.
- Run `node scripts/generate-ai-ops-wiki.mjs`. **Never hand-edit the HTML** —
  it is overwritten every build.
- Leak-scan before publishing. Push **without** `[skip ci]` or 4everland will
  not rebuild.

### Destination B — the blog (only the strongest)

**Elena, 4 Dec 2026:** only true, truly significant achievements, proven from production logs — never hallucinated,
simulated or low-value. Written for HER first, then business owners, founders, clients and vibe coders: jargon only when
explained in plain words. Never name a company she applied to or a client; never publish what would cost her a job or a
client. A number gate is not a quality gate: the daily auto-post checks numbers only.
Same day: the FIRST reader is Elena herself — an AI-augmented engineer, not a dev. She opens her wiki and blog to
remember and be proud of what she achieved. Every post says in plain words what was achieved, the goal it served and
the production proof; a post she cannot understand is trash. Never edit already-published posts; this applies forward.

Her blog is the visible half of her AEO/GEO/Tech-SEO machine, so a weak post
costs more than no post. Mark the incident `blog: yes` only when it would stand
on its own in front of a stranger.

```bash
node scripts/incident-to-blog.cjs --list
node scripts/incident-to-blog.cjs <slug>            # draft only, publishes nothing
node scripts/incident-to-blog.cjs <slug> --publish  # blog page + Dev.to canonical
```

The article is assembled **deterministically** from the incident's verified
fields. There is no generation step, so there is nothing to hallucinate. Keep
it that way: *"I do not want to scam anybody"* is a hard constraint, not a
preference. Never let a model re-tell an incident.

## 3. Never publish anything unverified

- Verify from **logs, not config**. Grep the line that proves the behaviour
  happened, and quote it. A key that exists proves nothing about the balance
  behind it.
- No customer data, emails, credentials, hostnames, IPs, ports, or internal
  record identifiers (HubSpot deal/contact ids) on any public page.
- If a number cannot be shown from production, it does not go in.

## 4. Standing rules for this repo

- **Elena sends a job posting by hand → it gets the SAME kit as a VJH deal. Never hand-build one.** Stage it with
  `node scripts/stage-manual-job.cjs --url=<posting> --title="<role>" --company="<company>" [--info="…"]`, then on Oracle
  `cd ~/cto-aipa && node scripts/hs-fill-apply-kit.cjs --apply --only=<dealId>` (run it twice: the 📋 Comet note comes on
  the second pass, after the letter exists). Done = the deal carries 🔎 company brief (Perplexity), 🎯 role defense,
  🛡️ technical defense + the posting-shaped CV, ✅ cover letter, 📋 Comet prompt — and `node scripts/hs-audit-apply-kit.cjs`
  on Oracle shows the deal ✓ in every column. Read the notes back from HubSpot before saying it is done.
- **Never call Claude directly — go through the cost-aware waterfall** (Elena, 30 Oct 2026). Order: free first (Gemini → Groq → Grok → OpenAI), Claude LAST while `MODEL_TIER=free`, Claude first when there is credit; `scripts/model-tier.cjs` sets the tier from her Anthropic billing mail. Use `completeWithProfile` / `claudeWithGroqFallback` (cto-aipa) or `llm_chain` / `claude_helper` (Python bots). A direct `messages.create` must sit behind `if (freeTier())` and carry a `tier-gated` comment — `scripts/pii-guard.cjs` blocks any added line that does not. Model ids come from `.env` (`CLAUDE_SONNET_MODEL`, EspaLuz `CLAUDE_MODEL_NAME`), never a literal.
- **Several models at once? Use the FAN-OUT, never a new script** (Elena, 10 Nov 2026). The waterfall (`llm-resilience.ts`) is
  failover: one answer wins. When a job needs *several independent answers to compare* (research, fact cross-checks, "how do
  AI engines answer X"), use `src/llm-fanout.ts` → `fanOut(prompt, {engines, models})`: Perplexity / OpenAI / Gemini / Grok /
  Claude in parallel, each with its retrieved sources, usage, `grounded` flag, NO-CREDIT fail-fast and 429 retry; Claude only
  when not on the free tier or `allowPaidClaude`. `bundleForCrossCheck()` hands the answers to a verifier. To check that a
  claim's number is really written in its source, use `src/source-check.ts` → `checkClaim()` (built on the blog grounding
  gate `blog-evidence.ts`, plus RU/EU number formats). Tests: `node scripts/test-source-check.cjs`. First user: a private client
  research engagement (details only in private memory, never in this public repo). Before ANY new script or install, grep the fleet for
  that capability first and say what is reused vs new.
- **Never `git add -A`** here — stage named files only.
- Build locally, `scp` to Oracle, then **always `pm2 restart cto-aipa
  --update-env`**. Node caches modules; a copied file with no restart means the
  running process and the file on disk silently disagree.
- After any deploy, prove it: `grep` the compiled `dist/` for the change, and
  check the process start time is newer than the file.
- Never wipe or overwrite anything not created in this session without a backup
  and an explicit go-ahead.
- Contract for anything touching Oracle, `main`, or PM2:
  **Teach → Plan → Confirm → Build → Document.** A status question is not
  authorisation to deploy.
- Wire it *and* fire it. She is a single mother working on the go — do not end a
  turn with steps for her to run herself.
- **End every session synced everywhere, and prove it** (Elena, 28 Oct 2026): every touched repo
  pushed and `ahead=0 behind=0`; every Oracle service with live-file md5 = commit, start time newer than
  the file, and a *result* line; hosted deploys (Lovable publish, Supabase function version) verified by a
  live call; creatives mirrored and `md5sum -c` clean; NOW.md, the private plan and memory updated. The
  closing message names each place and its proof. A change that lives in one place is a private note.
  Proof of "everywhere" = the RESULT line of `bash scripts/sync-check.sh` (contract 12, 6 Dec 2026).
