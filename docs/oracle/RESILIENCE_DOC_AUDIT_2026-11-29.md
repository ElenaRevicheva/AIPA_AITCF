# Audit of `ORACLE_ALL_PRODUCTS_RESILIENCE.md` — 29 Nov 2026

> **29 Nov 2026, later the same day:** on Elena's go the doc was rewritten in the shape proposed below; the old text is in `archive/`. This file is the record of why.

Elena asked for a critical, statement-by-statement check of the resilience doc before anything else is built on it.
**Nothing in the doc was edited.** The doc is cto-aipa `docs/oracle/ORACLE_ALL_PRODUCTS_RESILIENCE.md` (line numbers below refer to its version at `86df9ce6`). This file is the evaluation; the rewrite waits for her go. The full version, with one security finding, is in the private repo `docs/07-planning-tracking/oracle/`.

## Verdict

The doc is **not a source of truth today. It is a changelog with a map buried inside it.**

- 3,329 lines, 355 KB, **62 dated sections**, newest at the top except the 29 Nov review, which is appended at the bottom.
- **185 inline patches** ("updated 15 Oct" ×88, "updated 19 Oct" ×78, "superseded" ×19). Many true statements are still
  surrounded by the false ones they replaced, so a reader has to work out which sentence wins.
- The real map (server, products, paths, repos) starts at **line 1,249**, below 1,200 lines of history.
- The newest fleet table is from **19 Oct**. Since then the doc has gained only two small sections: 22–25 Nov and the 29 Nov review.
  Everything built from 21 Oct to 28 Nov is either missing or mentioned in a single line.
- In every section I read, the *rules and traps* are mostly still right. The *current-state facts*
  (commit ids, counts, disk usage, credit state, repo visibility) are mostly wrong.

## How this was checked

- **Read in full:** lines 1–1,081 (the Oct and Nov sections, memory, disk, 4everland, VJH judge, n8n, sitemap, citations,
  community listener, newsletter), 1,249–1,970 (the map, deploy, sync, systemd/PM2, health check, keep-alive, the DB wallet,
  Sprinter, Last Verified), and 3,157–3,329 (Aug 16–17 chains, sync audit, 29 Nov review).
- **Skimmed** (headings + the first 230 chars of each line): 1,082–1,248 and 1,970–3,156. These are May–July changelogs
  (HubSpot hub, X automation, blog pipeline, Groq/Buffer/podcast, Atuona film tools, concierge). I classified them as history.
  I did not verify each line in them against production, so their details are **unverified**, not confirmed.
- **Live check, read-only, 29 Nov ~13:00 UTC:** Oracle (`uptime`, `df`, `free`, `pm2 jlist`, `systemctl`, `crontab -l`,
  `git rev-list` in every checkout, md5 of the health scripts, `.env` flags by name only, `npm ls -g openclaw`, the
  model-tier log), GitHub (`gh repo view` visibility for 13 repos), and the laptop folders.
- **Not checked:** the Sprinter Lambda, 4everland, Supabase, HubSpot, Dev.to account status, Make.com.

## 1. Wrong today (doc vs live, 29 Nov)

| Doc says (line) | Live 29 Nov |
|---|---|
| Disk 53 %, 21 GB free (37, 316) | **66 %, 16 GB free** |
| Host "up 159 days" (37) | Booted **4 Nov 19:30** (the forced reboot); no reboot since |
| Oracle cto-aipa checkout HEAD `782abc2` (41, 132, 3289 + 5 more) | **`bc471f80`** (19 Oct), 2,316 behind GitHub, 5 ahead, 74 modified files. Running code is deployed by named file, so the HEAD lag alone is not a problem. The doc's commit id is wrong. |
| VJH at `87b02f1` (42, 133, 1472) | **`e8a8220`** (2 Nov), 1 behind |
| Atlas at `48ecab5` (45, 135) | **`305b1ac`** = GitHub |
| aideazz clone at `81cde4b` (46, 136) | **`051db41`** (28 Nov) |
| EspaLuz WhatsApp/Telegram "11 and 7 behind, deliberate hold" (47, 1478–79, 1860, 1867 + 3 more) | HEADs moved to **4 Nov**; now **101 and 93** behind GitHub. The rule "never `git pull` there" still holds. The numbers are stale. |
| DragonTrade at `17558e2` (48, 3196) | **`3ad5d5a`**, 8 behind, 1 ahead, 5 modified |
| `algom-stream` "online, 5-min heartbeat" (1236 note) | **Crash loop**: `waiting restart`, **9,250 restarts** since the PM2 daemon restarted 26 Nov 06:47 (~2,850/day) |
| **Anthropic credit EMPTY**, Claude calls fail (13 places: 225, 1022, 1179, 1895 …) | **`MODEL_TIER=claude`**. `model-tier.log` 12:30 UTC: `live Claude check: live (HTTP 200)`, credit bought 24 Nov. The single most misleading claim: an agent reading it would route around a working provider. |
| `pm2-ubuntu.service` "failed since 28 Jul" (670, 1580) | **active**. The doc already says so at line 227 and contradicts itself. |
| "Use the repo copy" of `oci_keepalive.sh` (1657, 1683) | Live md5 `ed4548f3` ≠ repo `2b1900f0` (both ping the same 3 local URLs). Live copy and repo copy have drifted. |
| Repo is public "until ~20 Nov" (112, 1414) | Date passed. AIPA_AITCF is **still public**. Private now: EspaLuzWhatsApp, EspaLuzFamilybot, AILA. EspaLuz_Influencer is **public** (the 23 Nov line says "bot repos are now private") |
| Scheduled one-off `~/nexus-gap/` fires 27 Nov, "do not kill it" (29) | Past. The folder remains; nothing is scheduled. |
| VJH `ats_cache` 738 MB (315) | **879 MB**, still unpruned |
| "All 11 AI Agents" (title, 1259) | The table has 13 rows + 8.1. Not the real product list (see §2). |
| Fleet chain HEAD column (3184–3196) | 17 Aug commit ids |

**Also in the 29 Nov review** (VERDICTS.md, private repo): "ALGOM restarts: 9,085 since the **26 Nov reboot**". The server was not
rebooted on 26 Nov. The **PM2 daemon** restarted then (ps start time 26 Nov 06:47:46), and every PM2 app restarted with it.
The restart rate is right; the cause named is wrong.

## 2. Missing — live on 29 Nov, absent or one line in the doc

- **EspaLuz web app** (app.espaluz.lat: Lovable + Supabase, repo `ascent-saas-builder`). It is a paying-path product. The doc
  says nothing about where it runs or how it deploys: 0 mentions of Lovable or `app.espaluz.lat`, 1 of Supabase.
- **EspaLuz Android** (`espaluz-android`, Google Play), **not in git**.
- **Local PostgreSQL 16 on the VM**, holding the EspaLuz databases, the DragonTrade database and a leftover `aela` database. There is
  a nightly dump (`~/backups/espaluz-pg/dump.sh`, 07:23 UTC, 14 days). 0 mentions of either.
- **Model-tier switch** (`scripts/model-tier.cjs`, hourly cron, sets `MODEL_TIER` from billing mail). It decides which AI
  answers first across the fleet. 0 mentions.
- **No cron inventory at all.** The live crontab has ~45 lines. At least 20 were added 21 Oct – 22 Nov and appear nowhere:
  OpenClaw fact-check every 2 min, fallback alert/probe/rules, study packs ×2, production-truth sheet,
  `espaluz-people-watch` every 5 min, `espaluz-chain-alert` every 10 min, `espaluz-truth-sync`, the EspaLuz funnel and film
  scoreboard, `agents-team-snapshot`, the EspaLuz DB dump, the hiring-lane sync, and the Atlas EspaLuz line with the 2 paused AIGO lines.
- **Instagram on our own Meta app** (webhook, token file, App Review gate): one table row in the 22–25 Nov section, no
  operating notes (where the token lives, how to stop it, what the gate is).
- **The research / fan-out kit** (`src/llm-fanout.ts`, `src/source-check.ts`): the only product that earned money in 2026.
  Not in the doc.
- **Oracle folders with no row:** `~/bridges`, `~/_mentora3`, `~/nexus-gap`.

## 3. Still true — verified 29 Nov (keep in the new doc)

- SSH alias `oracle-cto-aipa`; Ubuntu, 12 GB RAM; Node **22.22.0**.
- **16 processes**: 8 PM2 apps (+ logrotate), 7 systemd units, 1 user unit (`openclaw-gateway`). Names match the doc.
- `check_oracle_health.sh` live md5 **= repo `83c5b93f`**. Its **blind spots are still real**: it does not watch
  `whitespace`, `serpapi-jobs`, `algom-stream`, `algom-poll`, `openclaw-gateway`, `aw-portal` or `n8n`.
  That is why the ALGOM crash loop raises no alarm.
- `health_monitor.sh` live md5 **= repo `67347129`**. The session memory cap exists (`MemoryMax=3G`, `TasksMax=1500`). Swap: 4 GB.
- `espaluz-webhook.service` **disabled**. OpenClaw **pinned at 2026.2.14**.
- Judge sync `17 * * * *` with `venv/bin/python`, and `hs-watch-manual-emails` on `3-59/10`, are in the crontab as described.
- `DEVTO_PAUSED=1` is still set.
- **The rules and traps that hold:** never `git pull`/`reset`/`clean` on the lagging Oracle checkouts; deploy cto-aipa by
  laptop build → named-file `scp` → `pm2 restart --update-env` → md5 + start time; CRLF stripping; no renders on Oracle;
  `serpapi-jobs` restart = a paid run; systemd `StartLimitIntervalSec` under `[Service]` is ignored; the GitHub token's
  three homes (git, `.env`, Lambda); the ops-password reset recipe; 4everland (the allowance 403, Redeploy replays the pin,
  trailing slash, one sitemap writer); n8n bound to localhost; the DB wallet layout and Sprinter's HTTP proxy with its freshness window.

## 4. Duplicates — the same fact told several times, often in different versions

| Fact | Times told | Lines |
|---|---|---|
| Fleet sync table | 4 versions (19 Oct, 15 Oct, 7 Oct, 30 Jun) + the 17 Aug HEAD column | 35, 128, 1469, 1497, 3182 |
| Anthropic credit is empty / Claude out of credit | 13 | 225, 1022, 1166, 1176, 1179, 1213, 1895, 2458, 2735, 2784, 2798, 2988, 3011 |
| Health-check blind spots | 3 | 228, 1534, 1594 |
| Judge cron cadence | 4 (weekly / daily / hourly) | 173, 232, 512, 1196 |
| Restart all three VJH units | 4 | 105, 133, 576, 1201 |
| Never `git pull` on Oracle | 11 | 132, 137, 229, 1268, 1270, 1432, 1480, 1488, 1513, 2841, 3286 |
| Dev.to suspended | 5 | 84, 198, 726, 1223, 1957 |
| SerpAPI cancelled | 5 | 894, 1043, 1229, 2020, 3219 |
| `pm2-ubuntu` failed / fixed | 3, contradicting each other | 227, 670, 1580 |
| Log retention | 2 | 233, 317 |
| No renders on Oracle | 3 | 234, 309, 1564 |

## 5. History that should leave this file

These sections tell how a past problem was found and fixed. Their lessons are already in the AI Ops Wiki, `docs/`, memory or
git history, so they do not belong in a "what runs and how to keep it alive" document:

4everland Aug 21–22 (360–503) · VJH judge Aug 14 (505–580) · sitemap + Ahrefs Aug 4 (682–831) · proof surfaces (833–877) ·
citation tracking (879–927) · community listener (929–1025) · newsletter (1027–1080) · HubSpot outcomes audit and
`detected_responses` (1082–1128) · Groq deprecation (1130–1172) · June LLM / July VJH / concierge / selling pivot (1174–1247) ·
Last Verified Jun–Aug (1845–1968) · every May section §9–§13 and May 20–June 15 (1969–3061) · concierge Jul 26–27 (3062–3156) ·
Aug 16–17 changelog (3157–3296).

A few lines inside them are still live operating facts. They move into the new map, not into the archive. For example: the newsletter
isolation rule, "long jobs behind nginx return 202", the HubSpot Service Key scopes, the citation probe's keys, the community
listener's flag, and the `/opspw` reset.

## 5b. Security finding

One security finding is kept in the private repo (`aideazz-private-docs/docs/07-planning-tracking/oracle/`), not here: this repo is public.

## 6. Proposed shape of the new doc (for Elena's go)

One screen per part. Every line is either verified with a date or marked unverified:

1. **Server**: alias, size, OS, Node, disk/RAM/swap now, memory cap, last reboot.
2. **Products table**: one row per product that exists today, including the EspaLuz web app, Android, Lambda, 4everland sites,
   and the local Postgres. Columns: runs where, process name, repo, Oracle path, laptop path, health check, how it deploys,
   hold/never-do, and the SELL/PROOF/KILL verdict from the 29 Nov review.
3. **Cron inventory**: generated from `crontab -l`, so it cannot drift silently (one script, re-run on every sync).
4. **Credentials and switches** (names only): token homes, `MODEL_TIER`, `DEVTO_PAUSED`, IG gates, Atlas switches.
5. **Standing traps that are still true**: one table, de-duplicated.
6. **Held for Elena / known broken**: one short list. Today: ALGOM crash loop, health-check blind spots, keep-alive drift,
   `ats_cache` growth, Influencer repo still public, 1 GB research sources laptop-only, Android not in git.
7. **Recovery recipes**: the token rotation, ops password, 4everland unstick, DB wallet, memory/disk cleanup tools.
8. **History**: one line per incident with a link (wiki chapter, `docs/` file, or the commit that holds the old text).

The current file would be kept whole as `docs/oracle/archive/ORACLE_ALL_PRODUCTS_RESILIENCE_until_2026-11-29.md`.
**Moved, never deleted.**
