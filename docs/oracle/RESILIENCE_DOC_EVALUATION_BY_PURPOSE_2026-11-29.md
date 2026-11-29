# Resilience doc, judged against its three jobs — 29 Nov 2026

> **29 Nov 2026, later the same day:** on Elena's go the doc was rewritten in the shape proposed below; the old text is in `archive/`. This file is the record of why.

Companion to `RESILIENCE_DOC_AUDIT_2026-11-29.md` (same folder). That audit asked "is the doc correct?". This one asks the
question Elena set: **does the doc do its three jobs?**

1. **Product catalog by repository.** For every product, agent and system: what it is, which repo, where it runs, what
   goal it serves, its market fit, what works, what does not and why, what could be improved.
2. **Oracle rescue.** Stop agents dying silently, and bring the server back after a crash, a full disk or full memory.
3. **4everland rescue.** The sites deploy from GitHub `main`; 4everland stops when its prepaid wallet runs dry.

The doc (cto-aipa `docs/oracle/ORACLE_ALL_PRODUCTS_RESILIENCE.md` at `86df9ce6`) was **not edited**.

**Sources.** The doc itself. Live read-only checks on Oracle 29 Nov ~13:00–14:00 UTC (processes, crontab, result lines in
logs, git, backups). The 28 Nov per-repo inventories and the 29 Nov reviews in `docs/02-portfolio/EVAL_2026/`.
Where a fact below comes only from those inventories and I did not re-check it today, it says "(28 Nov inventory)".

**Grades:** ✅ present and still right · ⚠️ present but stale, scattered across dated sections, or partly wrong ·
❌ missing.

---

## Verdict in one paragraph

**Job 1 (catalog) fails.** The doc has one table that looks like a catalog: "All 11 AI Agents", line 1,259. It has only
"where it runs" columns: repo, process, health URL and local path. It has **no goal, market-fit, works, broken or improve
fields for any product.** Those facts exist, but only as changelog fragments spread over 62 dated sections, often
contradicting each other. It lists 13 agents. The real repos hold **about 45 products, agents and systems**: 24 of them
have no card at all, and 3 live products are not mentioned anywhere. **Job 2 (Oracle rescue)
is half done.** The disk and memory incidents are written up well, and their prevention is installed and verified. But
there is no "the server is dead" runbook, no after-reboot checklist, no off-box backup plan, and every alarm runs on the
box it watches. **Job 3 (4everland rescue) is the best covered**: cause, symptoms, allowance numbers and the Redeploy trap
are all there. But it is a story, not a procedure, it never says how to top up the wallet, and nothing watches for the
failure.

---

## Job 1 — Product catalog, repository by repository

Columns: **D** what it is · **R** repo · **W** where it runs · **G** goal · **F** market fit (29 Nov) · **OK** what works ·
**X** what is broken and why · **E** what could be improved.

### Repo `AIPA_AITCF` (laptop `cto-aipa`, Oracle PM2 `cto-aipa` + ~35 cron jobs + one AWS Lambda) — PUBLIC repo

| Product inside | D | R | W | G | F | OK | X | E | What the doc misses or gets wrong |
|---|---|---|---|---|---|---|---|---|---|
| CTO AIPA Telegram bot (voice, Trello, document desk) | ⚠️ | ✅ | ✅ | ❌ | ⚠️ | ⚠️ | ⚠️ | ❌ | One table cell carrying 6 dated patches; newest state 19 Oct |
| **Atuona** creative agent (same process) | ✅ | ✅ | ✅ | ❌ | ✅ KILL as money | ⚠️ | ❌ | ❌ | Not said: films dormant since 12 Oct (28 Nov inventory) |
| Sprinter, the morning audio briefing (AWS Lambda) | ✅ | ✅ | ✅ | ⚠️ | ✅ PROOF | ⚠️ | ❌ | ❌ | Not said: no run evidence after 5 Nov (28 Nov inventory) |
| Daily blog + grounding gate | ⚠️ | ✅ | ✅ | ❌ | ✅ KILL as volume | ⚠️ | ⚠️ | ❌ | Spread over May, Aug and Oct sections. The 58 duplicate pages and the invented-numbers post are open |
| AI Ops Wiki + `wiki-ship` | ❌ | ✅ | ⚠️ | ❌ | ❌ | ⚠️ | ❌ | ❌ | Not said: no new chapter since 3 Nov |
| AI Visibility Audit API + $100 diagnostic + pay page | ⚠️ | ✅ | ⚠️ | ❌ | ✅ score KILL, diagnostic SELL? | ⚠️ | ⚠️ | ❌ | The payment path runs through the EspaLuz payments unit: stated, but only inside a table cell |
| Lead concierge / inquiry form / newsletter | ✅ | ✅ | ✅ | ⚠️ | ❌ | ⚠️ | ❌ | ❌ | Last proof is July/Aug. Today: self-test `✅ PASS — 5 checks` |
| Outreach email sender (`go-wa`, Resend) | ❌ | ⚠️ | ⚠️ | ❌ | ❌ | ❌ | ❌ | ❌ | Only history (Cc, attachments) lives in CLAUDE.md. Not said: 38/38 sent 22 Nov (28 Nov inventory) |
| Reply radar (`reply-radar.py`, every 10 min) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 0 mentions |
| `resend-reconcile` (delivery truth) | ⚠️ | ✅ | ✅ | ⚠️ | — | ⚠️ | ⚠️ | ❌ | Still logs `"checked": 0` today; the 401 key problem from Oct is unresolved in the doc |
| Apply kit → HubSpot job deals + apply queue | ✅ | ✅ | ✅ | ⚠️ | ❌ | ⚠️ | ⚠️ | ❌ | Newest state 19 Oct |
| Atlas lead machine (cron) | ⚠️ | ✅ | ✅ | ⚠️ | ✅ KILL as cold machine | ⚠️ | ❌ | ❌ | The 22 Nov refocus to EspaLuz partners is one table row; the AIGO lines are paused |
| Listeners (community, FB groups, Reddit weekly, RU daily) | ⚠️ | ✅ | ⚠️ | ⚠️ | ❌ | ⚠️ | ❌ | ❌ | August design is documented; the Nov listeners are one row |
| Instagram HOLA comment → DM webhook (own Meta app) | ⚠️ | ✅ | ⚠️ | ⚠️ | ❌ | ⚠️ | ❌ | ❌ | No operating notes: where the token lives, how to stop it, the App Review gate, the 28 Nov Meta restriction |
| Citation probe (Mondays) | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | ❌ | ❌ | Newest result is Aug/Oct. Today: cited in 3 of 25 AI answers (12%) |
| **Research fan-out + source-check** (`llm-fanout.ts`, `source-check.ts`) | ❌ | ❌ | ❌ | ❌ | ⚠️ SELL (29 Nov table only) | ❌ | ❌ | ❌ | **The only product that earned money in 2026 ($2,500, 27 Nov) has no card** |
| /ops own CRM (`queue-page`, `queue-routes`) | ⚠️ | ⚠️ | ⚠️ | ❌ | ✅ KILL | ❌ | ❌ | ❌ | Not said: frozen since 2 Nov, use unproven (28 Nov inventory) |
| OpenClaw feeder jobs (deal digest, proof sheet, production-truth sheet, study packs, fallback alert, fact-check every 2 min) | ⚠️ | ⚠️ | ⚠️ | ❌ | — | ❌ | ❌ | ❌ | Only the deal digest is documented; the 21–25 Oct jobs are missing |
| EspaLuz watch jobs (truth-sync, people-watch, chain alert, funnel, film scoreboard) | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | **Live bug not recorded:** the truth log today says `real_people: 305`, with `trials_active: 235`. Synthetic test families are still counted as real (the real count is 51 on 29 Nov: see `ESPALUZ_REAL_USERS_AND_WHY_NO_PAYERS_2026-11-29.md`) |
| Model-tier switch (`model-tier.cjs`, hourly) | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ❌ | 0 mentions. It decides which AI answers first for the whole fleet |
| Podcast publisher → podcast.aideazz.xyz | ⚠️ | ✅ | ✅ | ⚠️ | ✅ KILL as money | ⚠️ | ❌ | ❌ | Not said: no episode since 30 Oct |
| Small guards (GitHub token watch, Trello Cita sort, agents-team snapshot, hiring-lane sync) | ⚠️ | ⚠️ | ⚠️ | ⚠️ | — | ⚠️ | ❌ | ❌ | Only the token watch is described |

### Repo `VibeJobHunterAIPA_AIMCF` (Oracle systemd `vibejobhunter` + `vibejobhunter-web`, PM2 `serpapi-jobs`, 4 cron jobs) — PUBLIC

| Product inside | D | R | W | G | F | OK | X | E | What the doc misses or gets wrong |
|---|---|---|---|---|---|---|---|---|---|
| VibeJobHunter job hunter + self-learning judge | ✅ | ✅ | ✅ | ⚠️ | ✅ PROOF, KILL as product | ⚠️ | ⚠️ | ❌ | Numbers frozen in Oct. 28 Nov inventory: 13,961 jobs screened, 605 judged, 66 applications |
| **Marketing co-founder (CMO)**: daily LinkedIn post via Make | ⚠️ | ✅ | ✅ | ❌ | ❌ | ⚠️ | ⚠️ | ❌ | Not said: "Post completed" means Make accepted it, not that LinkedIn published it; is the 18 Oct double-post still happening? |
| Dashboard + `/api/tech-update` (`vibejobhunter-web`) | ✅ | ✅ | ✅ | ⚠️ | — | ⚠️ | ⚠️ | ❌ | — |
| Job-board feed (`serpapi-jobs`, Bright Data) | ✅ | ✅ | ✅ | ✅ | — | ⚠️ | ⚠️ | ❌ | Not said: the LinkedIn source is dormant, 0 surfaced of 3,565 (28 Nov inventory) |
| Follow-up radar, dead-posting sweep, judge sync | ⚠️ | ✅ | ✅ | ⚠️ | — | ⚠️ | ❌ | ❌ | — |

### Repo `openclaw-vibejob-shortlist` (Oracle `~/job-list-filter` copy + user unit `openclaw-gateway`) — PUBLIC

| Product inside | D | R | W | G | F | OK | X | E | What the doc misses or gets wrong |
|---|---|---|---|---|---|---|---|---|---|
| OpenClaw interview coach (Telegram + WhatsApp self-chat) | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | ✅ | ⚠️ | The best-covered product, but its newest state is 19 Oct; the 21–25 Oct study packs and fact-check are missing |
| YC shortlist export (every 6 h) | ✅ | ✅ | ✅ | ✅ | ✅ KILL | ✅ | ✅ | — | Runs for nothing: VJH never uses it |

### Repos `EspaLuzWhatsApp` + `EspaLuzFamilybot` (PRIVATE now) + `EspaLuz_Influencer` (PUBLIC) — Oracle systemd ×4

| Product inside | D | R | W | G | F | OK | X | E | What the doc misses or gets wrong |
|---|---|---|---|---|---|---|---|---|---|
| EspaLuz WhatsApp bot | ✅ | ✅ | ✅ | ⚠️ | ✅ PROOF | ⚠️ | ⚠️ | ❌ | The newest product facts are June/Aug. Not said: 0 outside payers, 51 real people (29 Nov recount) |
| EspaLuz Telegram bot | ✅ | ✅ | ✅ | ⚠️ | ✅ KILL as separate channel | ⚠️ | ⚠️ | ❌ | Same |
| Payments webhook (PagueloFacil + PayPal; also takes aideazz service payments) | ✅ | ✅ | ✅ | ✅ | — | ⚠️ | ✅ | — | The Oracle-only hook block is documented well |
| JSON-state guard timer + nightly DB dump | ⚠️ | ⚠️ | ⚠️ | ⚠️ | — | ⚠️ | ❌ | ❌ | The dump (`~/backups/espaluz-pg/`, 07:23 daily) is not mentioned, and **it sits on the same disk as the database** |
| EspaLuz Influencer (nightly posts to Make → IG/FB/YouTube) | ⚠️ | ✅ | ✅ | ❌ | ✅ KILL / freeze | ⚠️ | ❌ | ❌ | **Not said, and live today:** it still sent to Make on 28 Nov 23:00, the day Meta restricted the account (`Sent to Make.com webhook … 200`) |

### Repo `ascent-saas-builder` — EspaLuz web app (Lovable + Supabase, not Oracle)

| Product | D | R | W | G | F | OK | X | E | What the doc misses |
|---|---|---|---|---|---|---|---|---|---|
| app.espaluz.lat (17 Supabase functions, PayPal + Play billing, one payment record across channels) | ❌ | ❌ | ❌ | ❌ | ⚠️ PROOF (29 Nov table) | ❌ | ❌ | ❌ | **Entire product missing:** 0 mentions of Lovable, Supabase deploys, app.espaluz.lat, the Publish step, or the 4 Dec Supabase over-quota grace |

### `espaluz-android` (Google Play closed test; **not in git**)

| Product | D | R | W | G | F | OK | X | E |
|---|---|---|---|---|---|---|---|---|
| EspaLuz Android | ❌ | ❌ | ❌ | ❌ | ⚠️ KILL / freeze (table) | ❌ | ❌ | ❌ |

### Repo `atlas-shifted` (Oracle PM2 `whitespace`) + `atlas-captures` (data, PUBLIC)

| Product inside | D | R | W | G | F | OK | X | E | What the doc misses or gets wrong |
|---|---|---|---|---|---|---|---|---|---|
| Atlas Monday ad radar (capture → brief → concepts) | ✅ | ✅ | ✅ | ⚠️ | ✅ PROOF | ⚠️ | ❌ | ❌ | **Not said, live today:** the outcomes job last ran 23 Nov and ended `fatal: HubSpot 429`; the ad sorter is on its word-overlap fallback because the OpenAI embeddings quota ran out (28 Nov inventory) |
| WHITESPACE free scanner (built 20–21 Oct) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 0 mentions |

### Repo `dragontrade-agent` — ALGOM (Oracle PM2 ×4)

| Product | D | R | W | G | F | OK | X | E | What the doc misses or gets wrong |
|---|---|---|---|---|---|---|---|---|---|
| ALGOM X bot | ✅ | ✅ | ✅ | ⚠️ | ✅ KILL | ❌ | ⚠️ | ❌ | Says "online, 5-min heartbeat". Live: crash loop, 9,250 restarts since 26 Nov; nothing posted since 20 Aug (28 Nov inventory) |

### Websites on 4everland: repos `aideazz`, `atuona`, `aideazz-podcast`

| Product | D | R | W | G | F | OK | X | E | What the doc misses or gets wrong |
|---|---|---|---|---|---|---|---|---|---|
| aideazz.xyz (portfolio, blog, SOP, wiki, pay page) | ⚠️ | ✅ | ✅ | ❌ | ⚠️ | ⚠️ | ⚠️ | ❌ | Deploy and SEO lessons are strong. No product card: traffic → 0 inquiries, ES runbook 2 months behind (28 Nov inventory) |
| atuona.xyz + 45 NFTs | ✅ | ✅ | ✅ | ⚠️ | ✅ KILL as money → /horizon | ✅ | ✅ | ❌ | Good (22–25 Nov section) |
| podcast.aideazz.xyz | ⚠️ | ✅ | ✅ | ⚠️ | ✅ KILL as money | ⚠️ | ❌ | ❌ | Deploy is described (GitHub API reseed); the silence since 30 Oct is not |

### Other things on Oracle

| Thing | Doc | What is missing |
|---|---|---|
| n8n + ops dashboard (`/var/www/ops`) | ✅ well documented | The 29 Nov review drops the dashboard (replaced by /ops), so n8n's only job is gone. Keep or stop? Not stated |
| aw-portal | ✅ path | Elena excluded it on 28 Nov ("dead"); still running |
| AILA | ✅ "paused, Elena is returning to it" | The 29 Nov review says DEAD as a product. The two contradict: Elena's call |
| Local PostgreSQL 16 (EspaLuz ×3 DBs, dragontrade, leftover `aela`) | ❌ | Not in the doc. One security note about it is kept in the private repo |
| `~/bridges`, `~/_mentora3`, `~/nexus-gap` | ❌ | No row |
| Make.com scenarios (CMO, Influencer, concierge) | ⚠️ | Make is a deploy target for 3 products but has no row |

**Count:** about 45 products, agents and systems. **None** has all eight fields. **24 have no card at all.**
**3 are not mentioned anywhere**: the EspaLuz web app, the research fan-out kit and the model-tier switch.

---

## Job 2 — Oracle rescue

| Rescue need | In the doc? | Grade | Gap |
|---|---|---|---|
| A full disk (9 Oct) | Cause, cleanup tools (`safe-remove.sh`, `archive-to-laptop.sh`), prevention, Telegram alarm at 85/90/95 % | ✅ | The trend is not tracked: 53 % (19 Oct) → 66 % (29 Nov), about 2 months to the 85 % alarm. Growth: cto-aipa `data/` 2.3 GB, VJH `ats_cache` 879 MB |
| Memory freeze (4 Nov) | Cause, 3 GB session cap, 4 GB swap, Telegram memory alarm, agent rule | ✅ | All verified live today |
| A process dies or hangs | Health check every 5 min restarts 9 processes; it really did (cto-aipa 22 Nov, 4 Nov) | ⚠️ | **7 processes are unwatched** (Atlas, job-board feed, ALGOM ×2, OpenClaw, n8n, aw-portal). Nothing counts restarts, so a crash loop is invisible (ALGOM: 9,250) |
| **The whole server stops answering** | Only inside the 4 Nov story ("Elena's OCI console Force reboot") | ❌ | No runbook. Every alarm runs on the server itself: when it dies, **all alarms die with it**. On 4 Nov every bot was down 3 hours, until Elena noticed. No outside watcher exists |
| After a reboot | One trap line: compare `pm2 list` with `~/.pm2/dump.pm2` | ❌ | No checklist: 7 systemd units, 8 PM2 apps, the OpenClaw user unit (lingering is on, but undocumented), the swap, the DB wallet, nginx, Postgres, then one result line per product |
| Lose the server entirely | — | ❌ | No rebuild plan and no boot-volume backup policy. Off-box copies are partial: GitHub, the weekly Atlas push, the 9 Oct crontab snapshot. **The EspaLuz database dumps sit on the same disk.** `.env` files, the wallet, `~/.openclaw` and the live crontab have no recorded off-box copy |
| Provider credit runs out (silent fallback) | Many lines, mostly outdated ("Anthropic EMPTY") | ⚠️ | The current mechanism (`model-tier.cjs`, the OpenClaw probe, the EspaLuz chain alert) is not described |
| Free-tier reclamation | Keep-alive every 4 h | ✅ | The live script differs from the repo copy |
| Agents breaking things | Rules: never pull, named-file deploy, no renders, no shell-function names | ✅ | — |

## Job 3 — 4everland rescue

| Rescue need | In the doc? | Grade | Gap |
|---|---|---|---|
| Which sites are on 4everland | aideazz.xyz and atuona.xyz in the map; the podcast only in the Aug section | ⚠️ | No single list of the 3 projects, their repos and how each deploys |
| The wallet runs dry | 29 Oct section: the 403 "Insufficient data volume" body, builds stop first and silently, the free allowance (100 GB + 250 build minutes a month) | ✅ | Written as a story, not a procedure |
| **How to top up** | Only "Elena topped up the wallet" and the accepted chains | ❌ | No steps: where in the dashboard, which coin, how much lasts how long, who does it |
| Unstick after a top-up | Redeploy replays the old pin, so push a fresh commit; the CDN caches images 180 s | ✅ | — |
| Early warning | A manual `curl` rule only | ❌ | **Nothing watches.** No job checks for the 403 page or for a push that never built. Build minutes read 800 on 22 Aug against 250 free a month, and nobody tracks usage |
| CDN and domain layers | Bunny pull zone, `www` redirect on Cloudflare, "Oracle healthy while the site is down" | ✅ | — |
| A pinned SHA / stuck host | 21–22 Aug section with a verification recipe | ✅ | Good, but buried at line 360 |

---

## What a rewrite would need (for Elena's go; nothing done)

1. **A catalog part, one block per repo, one card per product, with all eight fields.** Market fit comes from the 29 Nov
   review. Works and broken get a result line and a date. About 45 cards, the research kit first.
2. **An Oracle rescue part written as procedures:** server dead → console reboot → after-reboot checklist; disk; memory;
   crash loop; credits; lose the server → rebuild + where the off-box copies are.
3. **A 4everland rescue part written as procedures:** the 3 projects, the warning signs, the top-up steps, the unstick
   steps, the verification recipe.
4. **Gaps that are work, not writing** (each needs Elena's yes): an outside watcher, so alarms survive a dead server; a
   daily 4everland check; health-check coverage for the 7 unwatched processes plus a restart counter; off-box copies of
   the DB dumps, `.env` files and wallet; the EspaLuz truth-sync synthetic-family bug; the Atlas outcomes 429 crash;
   the Influencer still posting to Make after the Meta restriction.
