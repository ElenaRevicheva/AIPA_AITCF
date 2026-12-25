# AIdeazz products — where they run, what they are for, and how to rescue them

**Rewritten 29 Nov 2026 on Elena's go.** Every evaluation behind it lives in ONE folder, in the private repo:
aideazz-private-docs `docs/02-portfolio/EVAL_2026/` (index: `README.md` there). That holds the previous 3,329-line version, kept whole
(`resilience/archive/`), why it was rewritten (`resilience/RESILIENCE_DOC_AUDIT_2026-11-29.md`: 16 claims wrong against
live; `resilience/RESILIENCE_DOC_EVALUATION_BY_PURPOSE_2026-11-29.md`: no product had a full card), the market-fit
review and its re-check, and the EspaLuz evidence. This doc stays here because every agent reads it here.

This file has three jobs, and only three:

1. **Part 1 — the product catalog.** Repository by repository: every product, agent and system inside it, what it is,
   where it runs, the goal it serves, its market fit, what works, what is broken and why, what could be improved.
2. **Part 2 — Oracle rescue.** How agents die silently on the Oracle server, and how to bring them back.
3. **Part 3 — 4everland rescue.** How the websites go dark when the hosting wallet is empty, and how to bring them back.

**Rules for this file.**
- Every fact carries the date it was checked. Sources: **live** = read-only check on the date given (29 Nov 2026 when
  no date is given); **inv** = the 28 Nov
  per-repo inventory and the 29 Nov market-fit review (private repo `docs/02-portfolio/EVAL_2026/`); **unverified** = said
  somewhere, not re-checked. A fact without a date is a bug in this file.
- **Verify the live system before acting on anything here.** This file records what was true when it was checked.
- What is in flight and whose move it is: [`NOW.md`](./NOW.md). History and post-mortems: the archive, the AI Ops Wiki
  and `docs/`. Not here.
- **This repo is public.** No IPs, no port numbers, no keys or key prefixes, no personal or customer contacts, no
  HubSpot record ids, no security weaknesses (those go to the private repo
  `docs/02-portfolio/EVAL_2026/resilience/`).
- **Market fit** comes from the 29 Nov market-fit review, re-checked the same day in aideazz-private-docs `docs/02-portfolio/EVAL_2026/``review/REEVALUATION_2026-11-29.md`: **SELL** (a market pays for it), **PROOF** (it earns trust from
  employers or clients but is not sold), **KILL** (stop spending time on it; the lesson stays).

---

# PART 1 — Product catalog, by repository

## The server and the hosts at a glance (live 29 Nov)

| Host | What runs there | How it deploys |
|---|---|---|
| **Oracle VM** (SSH alias `oracle-cto-aipa`; Ubuntu, 12 GB RAM, 4 GB swap, Node 22.22.0) | 8 PM2 apps (+ `pm2-logrotate`), 7 systemd units, 1 systemd **user** unit, nginx, a local PostgreSQL 16, ~45 cron lines | Per product, below. Last reboot 4 Nov 19:30 UTC; the PM2 daemon restarted 26 Nov 06:47 UTC |
| **4everland** (IPFS hosting behind BunnyCDN) | aideazz.xyz, atuona.xyz, podcast.aideazz.xyz | GitHub `main` → 4everland build. See Part 3 |
| **Lovable + Supabase** | app.espaluz.lat (EspaLuz web app) and its 17 Edge Functions | Lovable **Publish** (by Elena) for the page; Supabase deploys for functions |
| **AWS Lambda** (us-east-1) | `sprint-briefing-agent` (the morning audio briefing) | Laptop build → `update_function_code`; see §1.1 |
| **Make.com** (cloud) | Publishing scenarios for the CMO LinkedIn post, the Influencer social posts and the concierge drafts | Edited in Make's own editor |
| **Google Play** | EspaLuz Android (closed test) | Play Console |

**Processes on Oracle (live 29 Nov):**
PM2 — `cto-aipa`, `whitespace`, `serpapi-jobs`, `n8n`, `dragontrade-main`, `dragontrade-dashboard`, `algom-poll`,
`algom-stream` (crash loop, see §1.8).
systemd — `espaluz-whatsapp`, `espaluz-familybot`, `espaluz-payments-webhook`, `espaluz-influencer`, `vibejobhunter`,
`vibejobhunter-web`, `aw-portal`. User unit — `openclaw-gateway`. Also running: `nginx`, `postgresql@16-main`, `pm2-ubuntu`.


## The 15 repositories Elena keeps (her list, 29 Nov)

Elena, 29 Nov: keep these 15 alive, each serving a purpose. No rebuilding and no big features: connect the pieces
that exist, debug and fix surgically. **Targets** (decision of 29 Nov, `PORTFOLIO_TWO_TARGETS_2026-11-29.md` in this
folder): **Job** = the job search; **EspaLuz** = make EspaLuz earn. "Neither" means kept by Elena, but serving neither
target today: a candidate for pausing its running jobs, never for deletion. **Clients** = paid client work (Elena,
30 Nov: a third target; a paid client research engagement was delivered with the research kit in `AIPA_AITCF`, details in private docs). "All three" =
serves job search, clients and EspaLuz.

| Repository | Visibility | What it holds | Where it runs | Serves | Catalog |
|---|---|---|---|---|---|
| `aideazz-private-docs` | PRIVATE | All private documentation: every evaluation (`docs/02-portfolio/EVAL_2026/`), career, plans, the course | Nowhere (documents only). Same on GitHub `main`, the laptop and Oracle `~/aideazz-private-docs` (Oracle pulls every 15 min) | All three | — |
| `AIPA_AITCF` | PUBLIC | cto-aipa: the back office (CTO bot, apply kits, coach feeders, EspaLuz watchers, listeners, blog, wiki) | Oracle PM2 `cto-aipa` + ~35 crons + AWS Lambda | All three (apply kits = Job; leads + the research kit = Clients; EspaLuz watchers) | §1.1 |
| `VibeJobHunterAIPA_AIMCF` | PUBLIC | VibeJobHunter + the marketing co-founder (CMO) | Oracle systemd `vibejobhunter`, `vibejobhunter-web`; PM2 `serpapi-jobs` | Job | §1.2 |
| `openclaw-vibejob-shortlist` | PUBLIC | OpenClaw interview coach + the job shortlist | Oracle user unit `openclaw-gateway`; cron every 6 h | Job | §1.3 |
| `EspaLuzWhatsApp` | PRIVATE | EspaLuz on WhatsApp | Oracle systemd `espaluz-whatsapp` | EspaLuz | §1.4 |
| `EspaLuzFamilybot` | PRIVATE | EspaLuz on Telegram + the payments webhook (`paypal_webhook_server.py`) + the JSON guard (`json_store_guard.py`) | Oracle systemd `espaluz-familybot`, `espaluz-payments-webhook`, timer `espaluz-json-guard` (all run from `~/EspaLuzFamilybot`, live 29 Nov) | EspaLuz | §1.4 |
| `EspaLuz_Influencer` | PUBLIC | Nightly EspaLuz social posts and films | Oracle systemd `espaluz-influencer` + Make | EspaLuz | §1.4 |
| `ascent-saas-builder` | PRIVATE | app.espaluz.lat, the EspaLuz web app; also the server side of the EspaLuz Android app (Supabase `play-verify` checks Google Play purchases). The Android app opens this web app; its own project `D:\aideazz\espaluz-android` is not in git | Lovable + Supabase (not Oracle); the Android app on Google Play (closed test) | EspaLuz | §1.5, §1.6 |
| `aideazz` | PUBLIC | aideazz.xyz: portfolio, blog, AI Ops Wiki, pay page | 4everland (not Oracle) | Job + Clients (portfolio has an employer side and a client side; pay page) | §1.9 |
| `atuona` | PUBLIC | atuona.xyz: art gallery, films, poems, NFTs | 4everland | Neither (art; KILL as money) | §1.9 |
| `aideazz-podcast` | PUBLIC | podcast.aideazz.xyz | 4everland, pushed by cto-aipa | Neither (KILL as money) | §1.9 |
| `atlas-shifted` | PUBLIC | Atlas ad radar + WHITESPACE scanner | Oracle PM2 `whitespace` | Clients (Atlas emailing paused for now) | §1.7 |
| `atlas-captures` | PUBLIC | Weekly off-server backup of Atlas ad data | GitHub only, pushed by Atlas | Clients (keeps Atlas data safe) | §1.7, §2.9 |
| `dragontrade-agent` | PUBLIC | ALGOM: the X bot for crypto beginners | Oracle PM2 `dragontrade-*`, `algom-*` (`algom-stream` crash-loops) | Neither (pause candidate) | §1.8 |
| `aideazz-ops-dashboard` | PUBLIC | The first source of aideazz.xyz/ops (React, 3 commits, last push 29 Oct). GitHub shows it empty because its default branch is `docs`; the code is on `main`. The live /ops page has since been edited directly in `aideazz` (`public/ops/index.html`), its data from cto-aipa (`agents-team-snapshot.cjs`, own-CRM feed) | aideazz.xyz/ops on 4everland | All three (the /ops page: Employer, Client, EspaLuz, Team tabs) | §1.10 |

## Repositories going to the archive (Elena, 29 Nov)

Archived on GitHub means read-only and kept whole: never deleted, never wiped, unarchived with one click. Running
services do not use them (checked 29 Nov: no Oracle cron or script points at them).

| Repository | Visibility | What it is | Archive state |
|---|---|---|---|
| `AILA` | PRIVATE | Design docs only | **Archived 29 Nov** (GitHub shows it archived) |
| `hive` | PUBLIC | A fork of someone else's framework | **Archived 29 Nov** (GitHub shows it archived) |
| `aideazz-pitch-deck` | PUBLIC | 2025 pitch deck (last push June 2025) | **Archived 29 Nov** (GitHub shows it archived) |
| `aw-client-report-portal` | PUBLIC | Client report portal (excluded by Elena). Its Oracle copy `~/aw-portal` has no git link, so it keeps running | **Archived 29 Nov** (GitHub shows it archived) |
| `manukora-sop-brief` | PUBLIC | Excluded by Elena | **Archived 29 Nov** (GitHub shows it archived) |
| `AILA-licensed`, `AIPA_AITCF-licensed`, `EspaLuzWhatsApp-licensed`, `EspaLuzFamilybot-licensed`, `EspaLuz_Influencer-licensed`, `VibeJobHunterAIPA_AIMCF-licensed`, `atlas-captures-licensed`, `dragontrade-agent-licensed` | PRIVATE | The 8 mirrors behind the DataVendor listing ("8 Private Repos", $74,851, live since 10 Sep) | **Waiting for Elena's yes:** archiving may affect a live sale listing |

---

## 1.1 Repo `AIPA_AITCF` — laptop `D:\aideazz\ai-cofounders\cto-aipa`, Oracle `~/cto-aipa` (PUBLIC repo)

**One PM2 process (`cto-aipa`) + about 35 cron scripts + one AWS Lambda.** The back office of AIdeazz: it catches leads,
sends outreach, publishes daily, feeds the other bots and writes everything to HubSpot.

**Deploy (unchanged rule):** build on the laptop from LF sources → `scp` the named `dist/` files that changed → `pm2
restart cto-aipa --update-env` → prove it: md5 of each copied file = the build, process start time newer than the files,
and one *result* line in the log. Never `git pull`, `reset`, `clean` or `deploy-product.sh PRODUCT=cto_aipa` on Oracle:
its checkout lags GitHub on purpose (HEAD `bc471f80`, 19 Oct; 74 modified files — live 29 Nov), and Oracle-only commits
live there. Never `require()` `dist/cto-aipa.js` to test a deploy: it boots a second copy of the app.

| Product inside | What it is | Runs as | Goal | Fit (29 Nov) | Works (with proof) | Broken / why | Could improve |
|---|---|---|---|---|---|---|---|
| **CTO AIPA bot** | Elena's Telegram assistant: voice in → voice out (EN/ES), tasks to Trello, reads PDFs and screenshots, makes PDF/Word/HTML on request | `cto-aipa` | Run her day and the fleet from her phone | PROOF (back office) | Process online since 22 Dec 16:34 UTC; the daily Telegram briefing was sent on each of the last 10 days (live 24 Dec) | Voice in → voice out is still not proven end to end: 0 `[Voice] transcribed` lines in the logs of 15–24 Dec, because no voice note came in (live 24 Dec). The code tries Groq Whisper 3 times, then OpenAI Whisper | One test voice note, then grep `[Voice] spoke the reply` |
| **Atuona** creative agent | Telegram bot + AI film studio that turns her poems into films; serves `films.json` | `cto-aipa` (same process) | Art and showcase | KILL as money (→ /horizon) | Films list serves 11 films; the newest are from 14 and 20 Dec (live 24 Dec; corrects "no new film since 12 Oct") | `~/cto-aipa/data/atuona` is 4.4 GB (2.3 GB on 29 Nov); the server disk is 83% full (live 24 Dec) | Archive old film assets to the laptop before the disk alarm |
| **Sprinter** morning briefing | Daily audio briefing at 8 AM Panama: tasks, voice notes and activity of 12 repos (11 active: `AILA` is archived) | AWS Lambda `sprint-briefing-agent`; reads tasks through the `/cto/sprint-knowledge` endpoint | A morning plan without opening anything | PROOF | **Runs daily:** AWS logs of 20, 21, 22 and 23 Dec show `Groq narrative succeeded`, `free voice used`, `marked as sent`, 57–65 s each; the schedule is enabled. It reads the Oracle memory every morning. Its GitHub token is the same working one CTO AIPA uses (fingerprints compared) (live 24 Dec) | Gemini refuses every morning (`402`, the paid key is empty; the free key is not set there), so Groq writes the text (live 24 Dec). What the repo section says out loud is unverified. `/ghtoken` does not update its copy of the token | Add the free Gemini key (needs Elena's yes); listen to one briefing and check the repo section |
| **Daily blog** + grounding gate | One article a day on aideazz.xyz; the gate blocks unsourced numbers and near-duplicates | `cto-aipa` scheduler (19:30 UTC) | Search and AI-answer visibility | KILL as volume; keep the ~12 buyer posts | At least one post announced to search engines (`IndexNow HTTP 200`) on each of the last 10 days (live 24 Dec) | 58 near-duplicate pages still live, none consolidated; one June post has invented numbers (inv) | Canonical tags on the duplicates (canonical only, never delete) |
| **AI Ops Wiki** + `wiki-ship` | Public log of production failures; nightly build + optional blog cross-post | cron 21:30 UTC → pushes `~/aideazz` | Employer proof ("how I handle failure") | PROOF | Last run `── done`, 23 Dec 21:30 UTC (live 24 Dec) | No new chapter since 3 Nov (inv) | One chapter per real incident |
| **AI Visibility Audit API** + $100 diagnostic + pay page | Scores a site for AI-search readiness; the diagnostic and the $100/$200/$500 pay page (PagueloFacil) | `cto-aipa`; payments arrive through `espaluz-payments-webhook` | A first paid step for clinics | Score: KILL as a product (our own site scores 100 yet is cited ~12%). Diagnostic: **TEST** (re-evaluated 29 Nov: one clinic page + 20 sends) | Catalog endpoint live (inv) | 0 outside buyers; only Elena's own test payment (inv) | Test the diagnostic on 20 clinics before building more |
| **Lead concierge** + inquiry form + newsletter | Website inquiry → HubSpot + Telegram at once; an AI writes the draft reply; one tap in Telegram sends it from her domain and logs it in HubSpot; double opt-in newsletter | `cto-aipa` + Make scenario | Never lose an inbound lead | PROOF | Daily self-test `✅ PASS — 5 checks` on 22 Dec 16:34 and 23 Dec 12:45 UTC; the draft was written by free Gemini in 4.7 s; 26 replies sent since it started, our own tests included, the last on 21 Oct (live 24 Dec) | The self-test failed on 19, 21 and 22 Dec at 12:45 UTC: a Telegram network error and one 121 s draft. Both fixed 21–22 Dec (`dd91b3a0`, `3808da34`). Few inquiries: 21,936 visitors → 0 inquiries (inv, 28 Oct) | — (demand problem, not code) |
| **Outreach sender** (`go-wa`, Resend) + **reply radar** + `resend-reconcile` | One-click email with Cc and PDF/.docx attachments, logged in HubSpot; radar notices any reply on any deal | `cto-aipa`; `reply-radar.py` every 10 min; reconcile hourly | Follow-up that never drops | PROOF | Reply radar runs every 10 min: 138 mails scanned, 0 errors at 11:30 UTC (live 24 Dec). 38/38 Atlas letters sent 22 Nov, 0 errors (inv) | The separate daily outreach job (`outreach-auto`) writes emails and sends them at once, without her approval: it sent 18 in October (NOW.md), and 0 since 15 Dec because it found no new address (live 25 Dec). `resend-reconcile` still logs `"checked": 0` (live 24 Dec): it proves nothing until a send is in its window | Her decision: make the daily outreach job wait for her tap. Probe its key once; then trust or fix it |
| **Apply kit** + apply queue | Every job deal gets a company brief, role defense, posting-shaped CV, letter and Comet prompt; daily queue to Telegram | crons every 10 min + 13:15 / 13:45 UTC | Apply fast with a full kit | PROOF | Daily audit 23 Dec 13:45 UTC: 3 job deals, 3 complete, 0 gaps; 24 Dec 10:41 UTC: full kit copied for 1 of 1 live deals (live 24 Dec) | — | — |
| **Atlas lead machine** | Monday prospecting of EspaLuz family partners (was AIGO clients until 22 Nov) | cron Mon 16:00 UTC with `ATLAS_OFFER=espaluz`; the AIGO lines are **paused on purpose** | Partners who send families to EspaLuz | KILL as a cold lead machine (0 replies / ~75) | Last run Mon 21 Dec 16:02 UTC: `staged 8` (live 24 Dec) | — | Measure replies from the 8/week before scaling |
| **Google prospect search** (`SerpProspects`) | Searches Google for people asking for a CTO, automation, chatbots or AI video, sorts them, and puts real leads into HubSpot | `cto-aipa`, about 5 times a day | New client leads | — | Since 15 Dec: 53 runs read 2,397 results, found 14 possible leads and added 4 to HubSpot (live 25 Dec) | Most searches bring nothing usable | — |
| **Listeners** (community, FB groups, Reddit weekly, RU daily) | Find questions, draft replies; **never post** | `cto-aipa` jobs | Be the answer where buyers ask | unrated | Scheduled and drafting: 2 weekly community runs in the last 10 days each delivered 1 draft (live 24 Dec) | Hard cap: 1/day FB, 1/day RU, Reddit 1/week | — |
| **Instagram HOLA → DM** | Own Meta app answers "HOLA" comments by DM | `cto-aipa` webhook; token in a gitignored file on Oracle | Turn Reel viewers into chats | unrated | Built and proven 22 Nov (NOW.md) | **Paused:** `IG_DM_ENABLED` / `IG_CHAT_ENABLED` are `false` (live 24 Dec). Meta restricted the EspaLuz business on 28 Nov; App Review not submitted. Never browser-automate Meta | Submit App Review (Elena's recording) |
| **Citation probe** | Asks AI engines buyer questions; counts how often aideazz.xyz is cited | cron Mon 13:00 UTC | Measure AI visibility honestly | PROOF | Runs every Monday. 21 Dec: cited in 1 of 26 AI answers (4%); it was 3 of 25 (12%) in November (live 24 Dec) | Google's engine could not be measured on 21 Dec (`BLIND on gemini-grounded`), so the 4% is without it | — |
| **Research fan-out + source-check** | Asks several AI engines in parallel with sources, then checks every number against its source | `src/llm-fanout.ts`, `src/source-check.ts`; run by hand | Paid research and due diligence | **SELL** — the only 2026 revenue (one paid engagement, Nov) | 18/18 source-check tests (inv) | The client's source files (~1 GB) are on the laptop only (inv) | A priced menu (3 sizes) and one referral ask |
| **/ops own CRM** | Elena's own CRM and the whiteboard of all her agents: two-lane daily queue (hiring / client) + Team tab on aideazz.xyz/ops; runs in parallel to HubSpot and takes over one job at a time | `cto-aipa` routes + sync crons (hiring lane hourly at :41, Team tab every 10 min) | Her cockpit; step by step it replaces HubSpot as the original (golden rule 4) | **LIVE, growing step by step** (corrects: "KILL" — was KILL, now LIVE, because Elena uses it daily and the hourly sync proves it, 4 Dec) | Hourly hiring sync ran 24 Dec 10:41 UTC: `kit copied: 1/1 live deals`, full kit on 1 (live 24 Dec). 3 Dec: HubSpot "Sent" = done in /ops, write-back path checked | Corrects "frozen since 2 Nov; sign-in never verified" (inv 28 Nov) — was stale: Elena used it 3 and 4 Dec; HubSpot still the original for deals | Move one more job from HubSpot when she decides; never a big switch-over |
| **OpenClaw feeders** | Build the coach's sheets from HubSpot: deals, proof, production truth, study packs; watch its model fallbacks and fact-check its replies | crons `*/30`, `*/2`, hourly, daily, weekly | Keep the interview coach grounded | — | Deal sheet and production sheet both rebuilt 24 Dec 11:30 UTC (live 24 Dec) | — | — |
| **EspaLuz watchers** | Truth-sync (who is a real person), people-watch, all-models-failed alert, funnel and film scoreboard | crons hourly / 5 min / 10 min / daily | One honest count of EspaLuz users and money | — | Truth-sync ran 24 Dec 10:53 UTC: 50 real people, 0 active trials, 0 paid, 493 test ids excluded (live 24 Dec) | — (corrects "counts the synthetic test families as real" — was 305 on 29 Nov, now 50, because the test ids are excluded; live 24 Dec) | — |
| **Model-tier switch** (`model-tier.cjs`) | Every hour asks Claude directly whether there is credit and reads her Anthropic billing mail; then sets `MODEL_TIER` (free / claude / opus) | cron hourly | Use paid Claude only while there is credit | — | 24 Dec 10:30 UTC: `live Claude check: no-credit`, `tier stays free`. Promotion proven: 18 Nov no credit at 11:30, `live (HTTP 200)` at 12:30, Claude first until 3 Dec (live 24 Dec) | — | — |
| **Podcast publisher** | Turns her voice notes into episodes on podcast.aideazz.xyz (pushes the site through the GitHub API) | `cto-aipa` | Voice proof | KILL as money | 12 episodes (inv) | Silent since 30 Oct (live 24 Dec) | — |
| **Small guards** | GitHub token expiry watch, Trello Cita sorting, agents-team snapshot, hiring-lane sync, hourly HubSpot e-mail watch | crons | Hygiene | — | Team snapshot ran 24 Dec 11:27 UTC (live 24 Dec); the other cron lines are present | — | — |
| **Automatic code review** (GitHub webhook) | Every push to `main`, and every pull request, is read by an AI that writes a review on GitHub | `cto-aipa`, GitHub webhooks | A second pair of eyes on every change | — | 132 of 136 pushes got a written review since 15 Dec, 94 of them on 16–25 Dec (live 25 Dec; corrects "155 in 10 days", which was counted for 14–23 Dec), in `AIPA_AITCF`, `aideazz`, `VibeJobHunterAIPA_AIMCF` and `atuona`; last pull request reviewed 13 Oct | 4 pushes got no review, all on 15 Dec: CTO AIPA was restarted seconds after each push, so the half-written review was lost; nothing starts it again (live 24 Dec). `ascent-saas-builder` is connected for pull requests only; the ops dashboard and private docs are not connected | After a push to its own repo, wait about a minute before the restart |
| **AI provider failover** (`llm-resilience`) | Five AI providers in one chain. Without Claude credit: free Gemini → Groq → Grok → OpenAI → Claude. With credit, Claude first for the quality work | `cto-aipa`, shared by its agents | Keep working through any outage and an empty account | — | Working with three empty accounts (Claude, Grok, paid Gemini): free Gemini, Groq and OpenAI answered, and no log line says all providers failed on 15–24 Dec (live 24 Dec). A retired model is replaced in settings (`GROQ_MODEL`), one line in each place | The free tiers run out: for the code reviews of 15–24 Dec the shared chain logged OpenAI 84 times, Grok 18 and Groq 15. Grok is now empty too; the free Gemini key joined on 21 Dec (live 24 Dec) | — |
| **Research commands** (`/research_company`, `/research_employer`, `/research_competitor`) | A report with sources on a company, an employer or a competitor. With Claude credit, Claude searches through Bright Data; without it, Perplexity writes the report and Bright Data is skipped | `cto-aipa`, from Telegram | Prepare a call or an interview | — | Last proven run: 15 Oct test by Perplexity, 12 s, 10 sources (NOW.md) | Not used on 15–24 Dec (0 log lines). The "~90 seconds" in the portfolio text was never measured (live 24 Dec) | Run one before the next interview and note the time |
| **Memory** (Oracle database) | Keeps her notes, tasks, voice notes and the agents' state; the morning briefing reads it | `cto-aipa` + Oracle DB | Agents remember between days | — | `Memory saved` 146 times on 15–24 Dec; the read endpoint answered today (live 24 Dec) | No voice note, diary entry or task from the last days in it, so the briefing had nothing personal to say (live 24 Dec) | — |
| **Shared CRM door** (`/api/crm-event`) | The one address the other agents call to put a job, a lead or a new user into HubSpot; CTO AIPA checks for duplicates, writes it and logs who sent it | `cto-aipa` | One writer, so agents do not make double deals | — | Since 15 Dec VibeJobHunter sent 54 records through it (last 25 Dec). EspaLuz Telegram last sent a lead on 2 Dec and WhatsApp on 5 Dec; the EspaLuz influencer still reports its posts (24 Dec); Atlas reports weekly (21 Dec). OpenClaw does not send: it reads the sheets CTO AIPA makes every 30 min (live 25 Dec) | ALGOM has sent nothing since 21 Aug. Some VibeJobHunter scripts (follow-up radar, sweeps, judge feedback) still call HubSpot directly (live 25 Dec) | — |

## 1.2 Repo `VibeJobHunterAIPA_AIMCF` — laptop `D:\aideazz\VibeJobHunterAIPA_AIMCF`, Oracle `~/VibeJobHunterAIPA_AIMCF` (PUBLIC)

**Three processes on one checkout** (systemd `vibejobhunter`, systemd `vibejobhunter-web`, PM2 `serpapi-jobs`) + cron jobs.
Oracle HEAD `e8a8220` (2 Nov), 1 behind GitHub (live 29 Nov). Deploy: git fast-forward, then **after any change to
`llm_judge.py`, `fit_gate.py` or `job_gate.py`, restart all three** and prove each start time. **Restarting
`serpapi-jobs` spends a paid Bright Data run**: restart it only when its own code changed.

| Product inside | What it is | Runs as | Goal | Fit | Works | Broken / why | Could improve |
|---|---|---|---|---|---|---|---|
| **VibeJobHunter** + self-learning judge | Hourly search of ~12 boards, rules + an AI judge that learns from her HubSpot marks; fits go to HubSpot "🔥 I act today" | `vibejobhunter`; judge sync cron hourly (`17 * * * *`, `venv/bin/python` — keep it) | Find right-fit roles fast | PROOF (employer story); KILL as a product to sell | 13,961 jobs screened, 605 judged, 66 applications sent (inv 28 Nov) | "They replied" (127 deals) is noisy: many are automated mails (inv). LinkedIn source dormant (0 of 3,565) | One lane, one CV, measure the second-round rate |
| **Marketing co-founder (CMO)** | One LinkedIn post a day for her brand, sent through Make | inside `vibejobhunter` | Brand presence | PROOF | Post days logged: 312 in 2026 (inv) | "Post completed" = Make accepted it, not proof LinkedIn published it (inv) | Read one post back from LinkedIn |
| **Dashboard** + `/api/tech-update` | FastAPI: dashboard, CTO milestone hand-off, hourly ATS count | `vibejobhunter-web` | Hand-offs between bots | — | Process active (live) | — | — |
| **Job-board feed** | Bright Data job-board ingest (the PM2 name is legacy) | `serpapi-jobs`, every 12 h | Supply for the hunter | — | Online (live) | A restart = an immediate paid run | — |
| **Follow-up radar**, dead-posting sweep | Daily "whose turn is it" digest; moves closed postings out of "I act today" | crons 12:00 / 12:55 UTC | Nothing rots in the pipeline | — | Cron lines present (live) | — | — |

## 1.3 Repo `openclaw-vibejob-shortlist` — laptop `D:\aideazz\ai-cofounders\job-list-filter` (branch `docs`), Oracle `~/job-list-filter` (a copy, no git) + `~/.openclaw` (PUBLIC)

| Product inside | What it is | Runs as | Goal | Fit | Works | Broken / why | Could improve |
|---|---|---|---|---|---|---|---|
| **OpenClaw interview coach** | Mock interviews, live mode, Spanish mode with voice; Telegram + her WhatsApp "Message yourself" | user unit `openclaw-gateway` (lingering is on, so it survives logout) | Pass interviews | PROOF (employer prep) | npm `openclaw@2026.2.14` pinned (live 29 Nov) | Two local one-line patches in its `dist/` are lost on any reinstall | **Never upgrade it in place:** the newer versions need a newer Node than the system's 22.22.0 |
| **YC shortlist export** | Exports 20 companies every 6 h | cron `0 */6` | (none now) | KILL | Runs (live cron) | VJH never uses the export | Stop it on Elena's yes |

Oracle is the source for the workspace files (`AGENTS.md`, `IDENTITY.md`, `SKILL.md`): back them up from Oracle first,
never copy the repo copies onto Oracle. Voice behaviour is set in `~/.openclaw/settings/tts.json`, which outranks
`openclaw.json`.

## 1.4 Repos `EspaLuzWhatsApp` (PRIVATE), `EspaLuzFamilybot` (PRIVATE), `EspaLuz_Influencer` (PUBLIC) — Oracle `~/EspaLuzWhatsApp`, `~/EspaLuzFamilybot`, `~/EspaLuz_Influencer`

**EspaLuz** is a bilingual companion for families settling in a Spanish-speaking country (21 countries in code).
**Never `git pull`, `reset`, `clean` or `stash drop` in these Oracle checkouts:** live customer data is untracked there.
They are 101 and 93 commits behind GitHub (live 29 Nov); code is deployed by named file. After any Familybot deploy,
`grep -c AIDEAZZ_SVC_HOOK_START ~/EspaLuzFamilybot/paypal_webhook_server.py` must print `1`.

| Product inside | What it is | Runs as | Goal | Fit | Works | Broken / why | Could improve |
|---|---|---|---|---|---|---|---|
| **EspaLuz WhatsApp** | The main chat channel; every new contact becomes a quiet HubSpot deal | systemd `espaluz-whatsapp` | Paying family subscriptions | PROOF (demo for WhatsApp-agent clients) | Active (live); synthetic-family round chat 12/12 (23 Nov) | 0 outside payers ever; 51 real people, 43 of them gone after day one; first reply is a 2,764-char canned menu (live 29 Nov, aideazz-private-docs `docs/02-portfolio/EVAL_2026/``espaluz/`) | First reply + traffic, not price |
| **EspaLuz Telegram** | Same brain on Telegram | systemd `espaluz-familybot` | Same | KILL as a separate channel (keep the brain) | Active (live) | — | — |
| **Payments webhook** | One receiver for PagueloFacil (EspaLuz and the aideazz pay page) and PayPal; a payment counts once however often it arrives | systemd `espaluz-payments-webhook` | Money in, counted once | — | Active (live) | Only family/owner payers so far (inv) | — |
| **JSON guard + DB dump** | Snapshots 27 JSON files every 15 min; nightly dumps of the EspaLuz databases (14 days) | timer `espaluz-json-guard`; cron 07:23 UTC `~/backups/espaluz-pg/dump.sh` | Never lose customer state | — | Dump files dated 28 and 29 Nov (live) | The dumps stay on the server (see Part 2, "Lose the server") | Copy them off the server |
| **EspaLuz Influencer** | Nightly social post (photo/video) to the @EspaLuz channel and to Make → Instagram / Facebook / YouTube | systemd `espaluz-influencer` | Bring families to the app | KILL / freeze (524 views → 5 visitors → 0 chats, inv) | Active (live) | **Still sends to Make after Meta's 28 Nov restriction:** `Sent to Make.com webhook … 200` at 23:00 on 28 Nov (live) | Turn off Make's Instagram/Facebook modules (Elena) |

## 1.5 Repo `ascent-saas-builder` — EspaLuz web app (not on Oracle)

| What it is | Runs on | Goal | Fit | Works | Broken / why | Could improve |
|---|---|---|---|---|---|---|
| app.espaluz.lat: chat, voice rehearsal, photo reading, Pro English, PayPal + Google Play billing, one payment record shared with the bots | Lovable (page) + Supabase (17 Edge Functions, database) | $11/month family subscriptions | PROOF | Live, sign-up works for strangers, the "Try 20 messages" links fixed and live 29 Nov (NOW.md) | No demand: 524 YouTube views → 9 visitors → 0 chats (inv). Supabase over the free quota, grace until **4 Dec**, not checked (inv) | Check the Supabase usage page before 4 Dec |

**Deploy:** push to the `ascent` repo `main` **usually** deploys the Supabase functions, but not always: always check each
function's `updated_at`. The page goes live only when Elena clicks **Lovable → Publish**.

## 1.6 `espaluz-android` — Google Play closed test (**not in git**)

| What it is | Fit | State | Risk |
|---|---|---|---|
| The EspaLuz Android app, package `lat.espaluz.app` | KILL / freeze | Closed test; Google needs 12 active testers, there are 6 (inv) | **The code exists only on the laptop** (`D:\aideazz\espaluz-android`) |

## 1.7 Repo `atlas-shifted` — laptop `D:\aideazz\whitespace`, Oracle `~/whitespace` (PUBLIC) + data repo `atlas-captures` (PUBLIC)

| Product inside | What it is | Runs as | Goal | Fit | Works | Broken / why | Could improve |
|---|---|---|---|---|---|---|---|
| **Atlas ad radar** | Every Monday reads public ads, finds crowded vs open sales messages, writes and illustrates a campaign idea | PM2 `whitespace`; cron Mon 14:00 UTC; snapshot pushed to `atlas-captures` | Market insight for campaigns | PROOF (3,894 ads captured since June, inv) | Monday runs 9, 16, 23 Nov (inv); HEAD `305b1ac` = GitHub (live) | Ad sorting is on its word-overlap fallback (OpenAI embeddings quota used up, inv). **The outcomes job crashed 23 Nov:** `fatal: HubSpot 429` (live log) | Space out the HubSpot calls; next run Mon 30 Nov |
| **WHITESPACE scanner** | Free public ad scanner (LatAm, Spain, US) | same process | Lead magnet | KILL as a lead machine | Page answers (inv) | Its form produced no real lead (inv) | — |

## 1.8 Repo `dragontrade-agent` — ALGOM, Oracle `~/dragontrade-agent` (PUBLIC)

| What it is | Runs as | Fit | State | Broken / why |
|---|---|---|---|---|
| X bot (@reviceva) for crypto-beginner education | PM2 `dragontrade-main`, `dragontrade-dashboard`, `algom-poll`, `algom-stream` | **KILL** | Nothing posted since 20 Aug (inv) | X API credits are $0. **`algom-stream` is in a crash loop:** 9,250 restarts since 26 Nov 06:47 UTC (live). Stopping the 4 processes is Elena's call. Never `git pull` this checkout (8 behind, 1 Oracle-only commit) |

## 1.9 Websites on 4everland — repos `aideazz`, `atuona`, `aideazz-podcast` (all PUBLIC)

| Site | What it is | Fit | Works | Broken / why |
|---|---|---|---|---|
| **aideazz.xyz** (repo `aideazz`, laptop `D:\aideazz\aideazz`) | Portfolio, daily blog, SOP runbooks EN/ES, AI Ops Wiki, PDFs, free audit, pay page | PROOF; home-page hero KILL | 200 (live 29 Nov); last builds 28–29 Nov | Traffic → 0 inquiries (inv). ES runbook ~2 months behind (inv). Portfolio still claims ALGOM "LIVE · 10K+ users" |
| **atuona.xyz** (repo `atuona`) | Art gallery, 9 AI films, 99 poems, 45 NFTs | KILL as money (→ /horizon) | 200 (live) | **Never delete `atuona/public/nft/`**: all 45 tokens read their metadata from it |
| **podcast.aideazz.xyz** (repo `aideazz-podcast`) | 12 short voice episodes | KILL as money | 200 (live) | Silent since 30 Oct (inv) |

Oracle also keeps a **push clone** of `aideazz` at `~/aideazz` (branch `main`, for the wiki and blog). It is not the deploy
source. If it ever lands in detached HEAD: save both tips as `rescue/<date>` branches first, then
`git checkout -B main origin/main`. Never `reset --hard`.

## 1.10 Everything else on Oracle

| Thing | What it is | Fit / state | Note |
|---|---|---|---|
| **n8n** (PM2 `n8n`, data in `~/.n8n`) | Feeds the old ops dashboard | Its only job (`/var/www/ops`) was dropped in the 29 Nov review | Keep or stop: Elena's call. Bound to localhost |
| **Ops dashboard** (`/var/www/ops`, static, password-protected) | Old CRM view | Drop (replaced by /ops) | Lost the password? `/opspw <new>` in the CTO bot (it rolls back if the lock would open) |
| **aw-portal** (systemd, `~/aw-portal`, no git) | Client report portal | Excluded by Elena 28 Nov ("dead") | Still running |
| **PostgreSQL 16** (local) | EspaLuz databases, the dragontrade database, a leftover `aela` database | Core for EspaLuz | Dumped nightly (§1.4) |
| `~/bridges`, `~/_mentora3`, `~/nexus-gap` | Private project folders | — | Not services. Details only in the private repo |

## 1.11 Repos with no running product

| Repo | State | Fit |
|---|---|---|
| `AILA` (PRIVATE, laptop `D:\aideazz\AILA`, branch `docs`) | Design docs only; last real commit 26 May (inv). The old doc said "paused, Elena is returning to it"; the 29 Nov review says dead as a product | KILL (Elena's call) |
| `hive` | A fork of someone else's framework, 2 doc commits by Elena | KILL |
| `cmo-aipa`, `SprintBriefingAgent` (laptop folders) | A stub; an empty leftover (Sprinter code lives in cto-aipa) | KILL |
| `manukora-sop-brief`, `aw-client-report-portal` | Excluded by Elena | — |

**Laptop rule:** one clone per repo, at the paths above. Never create a second checkout of the same remote.

---

# PART 2 — Oracle rescue

**The four ways agents die here, and what catches each (live 29 Nov):**

| Failure | What catches it today | Gap |
|---|---|---|
| A process stops or stops answering | `~/check_oracle_health.sh`, every 5 min (repo copy `scripts/oracle-resilience/check_oracle_health.sh`, md5 `83c5b93f` = live). It restarts `cto-aipa`, the 4 EspaLuz units, `vibejobhunter`, `vibejobhunter-web`, `dragontrade-main/dashboard`. Log `/var/log/oracle-health.log`. It really did restart cto-aipa on 4 and 22 Nov | **Not watched:** `whitespace`, `serpapi-jobs`, `algom-stream`, `algom-poll`, `openclaw-gateway`, `n8n`, `aw-portal`. Nothing counts restarts, so a crash loop is invisible |
| The disk fills | `~/health_monitor.sh` (md5 `67347129` = repo `docs/oracle/health_monitor.sh`): Telegram at 85 / 90 / 95 %, reminder every 12 h at 95 %+, "back below 80 %" | Disk 53 % (19 Oct) → 66 % (29 Nov). The biggest folders: `~/cto-aipa/data/atuona` 2.3 GB, VJH `autonomous_data/ats_cache` 879 MB (never pruned) |
| Memory runs out (4 Nov freeze) | Every SSH session is capped (`MemoryMax=3G`, `TasksMax=1500`); 4 GB swap; Telegram at 85 / 95 % RAM | — |
| **The whole server stops answering** | **Nothing.** Every alarm above runs on the server itself | When the server dies, all alarms die with it. On 4 Nov every bot was down for 3 hours until Elena noticed |

## 2.1 The server does not answer (SSH times out, bots silent)

1. **Check from outside first.** Do the websites answer? They are on 4everland, so they can be fine while Oracle is
   dead (Part 3). Does `https://webhook.aideazz.xyz/cto/` answer? If not, Oracle or its nginx is down.
2. `ssh oracle-cto-aipa` (one try, ~30 s). A "banner exchange" timeout means the box is alive but starved (4 Nov).
3. **OCI console** (Elena: cloud.oracle.com → Compute → Instances → the instance). "Running" in the console proves
   nothing: on 4 Nov it said Running for 3 hours while SSH was dead. Use **Reboot**; if it hangs, **Force reboot**.
4. After the reboot, run §2.2.

## 2.2 After any reboot, or any PM2 restart

```bash
ssh oracle-cto-aipa
uptime -s; df -h /; free -h; swapon --show                  # booted when? disk, RAM, 4 GB swap
pm2 list                                                     # 8 apps online (compare with ~/.pm2/dump.pm2)
systemctl is-active espaluz-whatsapp espaluz-familybot espaluz-payments-webhook espaluz-influencer \
  vibejobhunter vibejobhunter-web aw-portal nginx postgresql@16-main pm2-ubuntu
systemctl --user is-active openclaw-gateway
curl -s -o /dev/null -w '%{http_code}\n' https://webhook.aideazz.xyz/cto/marketing/inquiry-status   # the website form still reaches Oracle
pm2 logs cto-aipa --lines 50 --nostream | grep -i "Connected to Oracle"                             # the DB wallet works
```

`pm2-ubuntu` brought all 8 apps back by itself after the 4 Nov reboot. Bring back by hand only what is missing. Then
read one *result* line per product (a post sent, a cycle finished), not just "active".

## 2.3 The disk is filling

- **Before any write to Oracle:** `df -h /`.
- Find the growth: `du -xsh ~/* | sort -h | tail`.
- Remove only through the tools (dry run by default, they refuse anything a running process holds):
  `scripts/oracle-resilience/safe-remove.sh <list> [--apply]`, `archive-to-laptop.sh` (copies and md5-checks before
  removal), `compress-verified.sh`.
- **Never render video on Oracle.** One film build froze the box for ~50 min on 8 Oct. Films are built on the laptop.
- Log windows are short on purpose (pm2 `retain 10`, journal 1 GB, app logs `rotate 4`). Archive rotated logs to the laptop
  at least every 10 days if history matters.

## 2.4 Memory runs out

- The 3 GB session cap kills a runaway SSH command, not the bots. It applies only to new sessions.
- **Agent rule:** never name a shell function after a real command (that is what froze the box on 4 Nov); anything
  multi-line on Oracle goes in a script file; check `free -m` after ad-hoc jobs.
- Re-apply the protection after any rebuild: `scripts/oracle-resilience/memory-prevention-apply.sh`.

## 2.5 A process crash-loops

- `pm2 jlist | jq -r '.[] | [.name, .pm2_env.status, .pm2_env.restart_time] | @tsv'`: a large or fast-growing
  `restart_time` is a loop.
- systemd: `StartLimitIntervalSec=` sits under `[Service]` in our units, where systemd 255 ignores it, so a unit can
  restart forever. Move it to `[Unit]` only on purpose.
- Known loop today: `algom-stream` (§1.8). Stopping it is Elena's call.

## 2.6 An AI provider runs out of credit (looks healthy, answers worse)

- The whole fleet uses a waterfall: free providers first, Claude last while `MODEL_TIER=free`; Claude first when there is
  credit. `model-tier.cjs` sets the tier hourly from her billing mail (live 29 Nov: `claude`, live check HTTP 200).
- **Probe, never trust config:** a key that exists proves nothing about the balance behind it. Alerts:
  `openclaw-fallback-alert.cjs --probe` (daily) and `espaluz-chain-alert.py` (every 10 min).
- Topping up is Elena's call.

## 2.7 The GitHub token dies (pushes or API calls fail)

The token has **three homes**: `~/.git-credentials` (git), `GITHUB_TOKEN` in `~/cto-aipa/.env` (7 modules' API calls) and
the **Sprinter Lambda env** (off the server). `/ghtoken <new>` in the CTO bot writes the first two and restarts
`cto-aipa`. Then also run `GH=<token> python scripts/update-sprinter-token.py`. **Regenerate, never delete** the token:
deleting it deletes a live deploy key. Expiry alarm: `~/bin/github-token-watch.sh`, daily.

## 2.8 The database wallet (cto-aipa → Oracle Autonomous DB)

The wallet lives in `~/cto-aipa/wallet/`; `sqlnet.ora` must point at that absolute path. The server runs thick mode on the
auto-login wallet; the log line to look for is `Connected to Oracle Autonomous Database (mTLS)`. The Lambda cannot use the
wallet (its password is lost), so it reads through the `/cto/sprint-knowledge` HTTP endpoint.

## 2.9 Lose the server entirely

**There is no rebuild plan yet.** What exists off the server today:

| Piece | Off-server copy |
|---|---|
| Code | GitHub (all repos), except `espaluz-android` (laptop only) and the Oracle-only cto-aipa / dragontrade commits |
| Atlas ad data | `atlas-captures` repo, weekly |
| Crontab | Only the 9 Oct snapshot in `scripts/oracle-resilience/live-2026-10-09/crontab.txt` (≈20 lines older than the live one) |
| EspaLuz databases | **None:** the nightly dumps stay on the server |
| `.env` files, the DB wallet, `~/.openclaw`, `~/.n8n` | **None recorded** |

Closing these gaps is work for Elena's yes. They are listed in NOW.md.

## 2.10 Rules that keep agents from breaking it

- Never `git pull`, `reset`, `clean` or `stash drop` on Oracle checkouts. Deploy named files and prove each with md5 +
  start time + a result line.
- One deployer at a time: check a service's uptime before restarting it.
- Line endings: the laptop checks out CRLF. Build from LF (`git show origin/main:<file>`) and compare md5 after `tr -d '\r'`.
- Keep-alive (`~/oci_keepalive.sh`, every 4 h) stops Oracle reclaiming the free instance. Its live copy differs from the
  repo copy `scripts/oracle-resilience/oci_keepalive.sh` (both ping the same three local services; live 29 Nov).

---

# PART 3 — 4everland rescue

**The three sites:** aideazz.xyz (repo `aideazz`), atuona.xyz (repo `atuona`), podcast.aideazz.xyz (repo
`aideazz-podcast`, pushed by cto-aipa through the GitHub API). Each one: push to GitHub `main` → 4everland builds → IPFS
→ BunnyCDN serves it. **None of them runs on Oracle:** Oracle can be healthy while a site is down, and the reverse.

## 3.1 How it fails when the wallet is empty (29 Oct 2026)

1. **First, silence.** Pushes stop producing builds, with no failure and no message. (Podcast: one build at 19:15 UTC,
   then nothing for four pushes.)
2. **Then every page answers** `403 Insufficient data volume, unable to access temporarily!` (`Server: BunnyCDN`). All
   three sites went down together at ~20:40 UTC. 4everland's status page stayed green: this is **our account's
   allowance**, not their outage.
3. Free allowance (pricing page, 29 Oct): **100 GB bandwidth + 250 build minutes a month.** Beyond that: $10 per 100 GB
   and $3 per 100 build minutes, paid from a **wallet balance in crypto** (Polygon / Ethereum / BSC / Arbitrum). The
   dashboard read 800 build minutes on 22 Aug. Whether that was one month or a running total was never established, so
   check the usage page before assuming the free minutes are enough.

## 3.2 Check it (anyone, any time)

```bash
curl -s https://aideazz.xyz/ | head -c 80            # the 403 body names the cause
curl -sI https://aideazz.xyz/ | head -1
gh api repos/ElenaRevicheva/aideazz/deployments --jq '.[0:3][] | "\(.created_at) \(.sha[0:7])"'   # did the newest push build?
git -C D:/aideazz/aideazz log -1 --format='%h %cI' origin/main                                    # compare with the newest push
```

A newest push older than ~10 minutes with no matching deployment = the stall has started, even while the site still
shows 200.

## 3.3 Bring it back

1. **Top up the 4everland wallet** (Elena: 4everland dashboard → billing / wallet). The exact screen path and the coin
   she uses are **not recorded yet**: write them here the next time she does it.
2. **Push a fresh commit** (not `[skip ci]`). The dashboard **Redeploy** button rebuilds the *last built* commit, not
   `main` (seen 22 Aug and again 29 Oct), so it republishes the old site.
3. Wait **180 s** before calling an image stale: the CDN caches images for 180 s; HTML is `no-cache`.
4. Verify: the `x-ipfs-path` header changed, the new page answers 200, and `sitemap.xml` did not shrink.

## 3.4 Other 4everland traps (still true)

- **A trailing slash is required.** `/blog/<slug>` redirects (301) to `/blog/<slug>/`, so canonicals and the sitemap must
  use the slash.
- **One writer per file.** Only the website build (`scripts/generate-sitemap.mjs`) writes `sitemap.xml`.
- **Before unblocking a stuck deploy,** diff what is queued against what is live (deleted files, sitemap, page counts).
  Everything that piled up behind the block ships at once.
- `www.aideazz.xyz` redirects to the apex through a Cloudflare rule. If `www` ever shows an old site, the rule is gone:
  fix it in Cloudflare, not 4everland.

## 3.5 Early warning — missing

**Nothing watches 4everland today** (no cron, no script; checked 29 Nov). The first sign of an empty wallet is a broken
site. A daily check (403 body + "newest push has no build") to Telegram is listed as work in NOW.md, waiting for
Elena's yes.
