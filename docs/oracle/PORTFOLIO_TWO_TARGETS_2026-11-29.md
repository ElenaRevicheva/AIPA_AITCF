# Portfolio order: TWO targets only (29 Nov 2026)

**Elena's decision (29 Nov 2026):** "focus on maximum two targets - job search and EspaLuz. Finally stop building products.
Keep what already works and make it serve my targets. Skip reinventing bicycles." Client-finding outreach (Atlas emails)
"doesn't work". Nexus follow-up only after March 2027 (Panama holidays). Everything below was read live on Oracle today.

Rule for every agent: a process or job that serves neither target is PAUSED (not deleted - reversible, backup first).
New building = no. Allowed: connect existing pieces, small additive fixes, debugging.

## KEEP — Target 1: job search
| What | Where | Why it stays |
|---|---|---|
| VibeJob Hunter (+ web) | systemd `vibejobhunter`, `vibejobhunter-web`; PM2 `serpapi-jobs` | finds roles |
| Apply kits, audit, apply queue | cron `hs-fill-apply-kit` (*/10), `hs-audit-apply-kit` 13:45, `apply-queue` 13:15, `queue-hiring-keep-act-today`, `sweep_i_act_today`, `judge_feedback_sync`, `job-board-watch` (Tue) | letters, CVs, defenses per role |
| Replies + follow-ups | `reply-radar` (*/10), `followup_radar` 12:00, `hs-watch-manual-emails` | no reply missed |
| OpenClaw interview coach | user unit `openclaw-gateway` + `hs-deal-prep`, `prod-truth-sheet`, `build-cards`, `hs-study-pack`, `openclaw-fallback-alert` | interview practice |
| Job shortlist | `job-list-filter/run_shortlist.sh` (*/6 h) | role filter |
| Portfolio proof | blog/wiki `wiki-ship` 21:30 (blog posts only when an incident earns it) | credibility for applications |

## KEEP — Target 2: EspaLuz
| What | Where |
|---|---|
| The product | systemd `espaluz-whatsapp`, `espaluz-familybot`, `espaluz-payments-webhook`; web app (Supabase/Lovable) |
| Films | systemd `espaluz-influencer` (+ Make) |
| Daily cards | cto-aipa EspaLuz groups listener 10:05 Panama (1 EN/ES + 1 RU card) |
| Truth + alerts | `espaluz-truth-sync` (hourly), `espaluz-people-watch` (*/5), `espaluz-chain-alert` (*/10), funnel + film report (13:30 Mon, 13:40 daily), DB dump 07:23 |

## KEEP — infrastructure (serves both)
Health check, health monitor, OCI keep-alive, pm2-logrotate, GitHub token watch, `model-tier` (cost tier), `resend-reconcile`,
`agents-team-snapshot`, Kira Cita list sort (Elena's own life board).

## PAUSE CANDIDATES — serve neither target (waiting for Elena's go, one by one or all)
| What | Where | What pausing means |
|---|---|---|
| Atlas lead machine (EspaLuz partner emails) | cron Mon 16:00 `atlas-lead-machine.cjs` | no more partner cold emails ("Atlas emailing doesn't work") |
| Atlas capture / GA4 sync / outcomes | crons Mon 14:00, daily 06:15, Mon 15:30; PM2 `whitespace` | Atlas data stops refreshing |
| Client outreach + lead triage | cto-aipa internal crons: Outreach 15:00 Panama "auto generate + send", Triage 08:00, Atlas lead sync hourly :15 | no automatic client emails or lead briefs |
| Client discovery | cto-aipa SerpProspects (every 6 h + on every restart) | no new consulting-lead alerts |
| Lead pipeline self-test, Hunter sweep | cron 12:45 daily `concierge-selftest`, monthly `hunter-owner-sweep` | AIGO lead pipeline no longer tested |
| AI citation probe | cron Mon 13:00 | AIdeazz visibility measure stops |
| Algom / DragonTrade trading bots | PM2 `dragontrade-main`, `dragontrade-dashboard`, `algom-stream`, `algom-poll` | trading bots stop (Bybit/Binance already paused since 28 Sep) |
| n8n | PM2 `n8n` (1 active workflow, not Meta) | to identify first, then decide |
| Reddit community listener (AIdeazz consulting) | cto-aipa Mon 09:25, 1 card/week | **Elena asked to keep it weekly (28 Nov)** - stays unless she says otherwise |

Pausing = PM2 stop / cron line commented with `# PAUSED 2026-11-29 (two targets)` / env flag off; crontab and env backed up
first; each resumable with one command. Nothing is deleted.
