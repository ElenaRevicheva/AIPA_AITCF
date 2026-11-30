# /ops truth audit: does the Team card show real agent outcomes? (30 Nov 2026)

Goal (Elena, 30 Nov): her own CRM (aideazz.xyz/ops) must show the **collaboration outcomes of every agent in
the 15 kept repos**, clear, clean, valid, current and valuable. Once that holds, she updates /portfolio from it.

Read-only audit. Nothing was changed. Counts are from Oracle on 30 Nov 2026, covering the last 30 days. They are
counts only; this repo is public.

## How /ops gets its Team card today

`scripts/agents-team-snapshot.cjs` (cron every 10 min) → `data/agents-team.json` → /ops Team tab.
It reads only two tables: `crm_event_log` (each hand-off into HubSpot) and `daily_queue` (what waits for Elena).
Six agents are listed: CTO AIPA, VibeJobHunter, EspaLuz, OpenClaw, Atlas, Algom.

## What is wrong

| # | Problem | Evidence (30 days) | Effect on /ops |
|---|---|---|---|
| 1 | **Test families counted as signups** | `espaluz_telegram` user_signup: 98 created. The truth snapshot finds 9 real Telegram people | EspaLuz shows "37 delivered this week". Most are the 23 Nov and 29 Nov test runs |
| 2 | **Every event shown twice** | user_signup: 98 created + 97 "duplicate" a few seconds apart | The feed is mostly echo. 60 of its 62 lines are HubSpot write receipts |
| 3 | **"Verified" is a label, not a check** | `agent_outcomes`: every row says `verified_delivered`, and `verified_at` is empty on all of them (0 of ~1,900) | Any "verified" wording would be false |
| 4 | **Real outcomes are left out** | 30 blog posts published (`content_log`); 64 Atlas outreach emails sent, 0 replies recorded (`outreach_log`); 11 Atlas radar insights; 1,123 CTO code reviews (`agent_outcomes`) | Atlas and the blog look idle while they are working |
| 5 | **Feed items have no names** | EspaLuz and most VJH lines have `item: null` | "user_signup · client" with no who, so nothing to act on |
| 6 | **Some agents have no outcome source** | OpenClaw (study packs, coaching) and Algom write nothing to any table; Algom shows "down" although it is a pause candidate | Rows show 0 forever, which reads as broken |
| 7 | **9 of the 15 repos are missing from /ops** | Listed: VJH, EspaLuz (WhatsApp, Telegram, Influencer), OpenClaw, Atlas, Algom (dragontrade), CTO. Missing: ascent-saas-builder (EspaLuz web app), aideazz (site + blog), atlas-captures, ops-dashboard, private-docs, atuona, podcast | No view of the whole fleet |

The cause of #1 is the same as on the truth snapshot (fixed earlier today): test data was added after the
filter was written, so nothing knew to exclude it. Here the feed has no filter at all.

## Fix plan: connect and fix only, no new page and no new agent

1. **One definition of "real person"** for every count and feed line: the truth snapshot classification,
   which is already fixed. EspaLuz signups on /ops come from the truth snapshot (new real people), not from raw
   HubSpot write receipts.
2. **One line per outcome**: a `duplicate` receipt joins its `created` line as "already in CRM" and is never a
   separate line.
3. **Honest status words**: "logged" when nothing checked it; "verified" only where a real check ran (live URL
   answers 200, reply detected, payment captured). No database change; the snapshot maps the words.
4. **Add the outcomes that already exist** to the feed and the agent rows: blog posts (live URL), Atlas
   outreach (sent / replied), Atlas radar insights, CTO reviews (one daily total, not 1,123 lines).
5. **All 15 repos on the Team card**, each in one of three states: *agent* (produces outcomes),
   *support* (site, data, docs: shows last deploy or commit) or *paused* (atuona, podcast, dragontrade: one
   grey line, no alarm).
6. **Freshness on every row**: the date of the last real outcome; amber after 7 days with nothing.
7. **Regression check**: after each snapshot run, a test fails loudly if any feed line or count contains a test
   id (9990000… numbers, family.espaluz.lat twins, owner addresses). That way today's drift cannot return quietly.

Only `agents-team-snapshot.cjs` and the /ops Team-tab rendering change. No agent's own code changes.
