#!/usr/bin/env bash
# sync-check.sh — is Elena's work saved in EVERY place (laptop, GitHub, Oracle)? Read-only, ~2 min.
#
# Elena, 6 Dec 2026: "I build on the go and in public … I want my live working products in their latest versions
# synced everywhere and I want each session to follow this iron-clad rule" (golden rule 7). Before this check, each
# session saved only the files it remembered, and nothing looked for files nobody saved: OpenClaw's brain (28 files,
# Oracle only), the EspaLuz Android app (laptop only, no git) and 8 Atuona film scripts (laptop only) were found that way.
#
# EVERY session (Claude Code, Cursor) runs it before its closing message and puts its last block in that message:
#   bash scripts/sync-check.sh
# Output: one line per repo; "ONE PLACE ONLY" = save it (or tell Elena why not) before closing.
# It runs only `git fetch` (remote refs). It never pulls, commits, pushes, moves or deletes anything.
set -u
ROOT=/d/aideazz
ORACLE=oracle-cto-aipa
HERE="$(cd "$(dirname "$0")" && pwd)"
# The 15 repos of the review page (build.cjs REPOS): laptop folder -> GitHub repo.
REPOS="VibeJobHunterAIPA_AIMCF ai-cofounders/job-list-filter whitespace atlas-captures EspaLuzWhatsApp EspaLuzFamilybot
EspaLuz_Influencer ascent-saas-builder ai-cofounders/cto-aipa aideazz aideazz-ops-dashboard aideazz-private-docs atuona
aideazz-podcast dragontrade-agent"
# Checked one-place files that are NOT part of a live product (one-off tests/diagnostics). Reported as "known", so a
# NEW one-place file stands out. Add a line only with the reason and the date you checked.
# 6 Dec 2026: all below are one-off tests, Oracle diagnostics, single-use fixers or local helpers; none is run by a
# live product (no cron, no import). Live product code never goes on this list: it gets saved to git.
KNOWN_LAPTOP='
ai-cofounders/cto-aipa:engagement-bot.js|stream-listener.js|test-oracle.js|test-oracle2.js|scripts/oracle-[a-z0-9-]+\.(sh|py|mjs)|scripts/hs-fix-truncated-email-links.cjs|scripts/hs-refresh-manual-emails.cjs|scripts/patch_espaluz_translate.py|scripts/update-sprinter-token.py|scripts/build-toptal-teleprompter.py|build-shims/.*|dist-lambda/.*|docs/espaluz/russian-classroom-art/sheet.sh
EspaLuzFamilybot:deploy/parse_webhook_journal.py
whitespace:scripts/oracle-deploy-ui-fix.sh|scripts/update-luma-key.py
'
CODE='\.(ts|tsx|js|cjs|mjs|py|sh|java|kt|gradle)$'
problems=0
echo "== LAPTOP vs GitHub ($(date -u +%FT%TZ))"
for r in $REPOS; do
  d="$ROOT/$r"
  [ -d "$d/.git" ] || { echo "$r: NOT A GIT REPO"; problems=$((problems+1)); continue; }
  git -C "$d" fetch -q origin 2>/dev/null
  br=$(git -C "$d" rev-parse --abbrev-ref HEAD)
  ab=$(git -C "$d" rev-list --left-right --count HEAD...@{u} 2>/dev/null | tr '\t' '/')
  mod=$(git -C "$d" diff --ignore-cr-at-eol --name-only HEAD 2>/dev/null | wc -l)
  state=""
  [ -e "$(git -C "$d" rev-parse --git-path MERGE_HEAD)" ] && state=" MERGE-IN-PROGRESS"
  [ -d "$(git -C "$d" rev-parse --git-path rebase-merge)" ] && state=" REBASE-IN-PROGRESS"
  um=$(git -C "$d" diff --name-only --diff-filter=U 2>/dev/null | wc -l)
  [ "$um" -gt 0 ] && state="$state UNFINISHED-MERGE($um file(s) in conflict)"
  pat=$(printf '%s\n' "$KNOWN_LAPTOP" | grep "^$r:" | cut -d: -f2-)
  unt=$(git -C "$d" ls-files --others --exclude-standard | grep -E "$CODE" | grep -vE '__pycache__|node_modules|\.bak|BACKUP|backup')
  new=$(printf '%s\n' "$unt" | grep -v '^$' | { [ -n "$pat" ] && grep -vxE "$pat" || cat; })
  nk=$(printf '%s\n' "$unt" | grep -v '^$' | wc -l); nn=$(printf '%s\n' "$new" | grep -v '^$' | wc -l)
  ahead=${ab%%/*}; [ -z "$ab" ] && ahead="?"
  printf "%-32s branch=%-10s ahead/behind=%-7s changed=%-3s one-place-code=%-3s known=%s%s\n" "$r" "$br" "${ab:-no-upstream}" "$mod" "$nn" "$((nk-nn))" "$state"
  [ "$ahead" != "0" ] && problems=$((problems+1))
  [ "$nn" -gt 0 ] && problems=$((problems+1)) && printf '%s\n' "$new" | sed 's/^/   ONE PLACE ONLY (laptop): /' | head -20
  [ -n "$state" ] && problems=$((problems+1))
done
[ -d "$ROOT/espaluz-android" ] && [ ! -f "$ROOT/espaluz-android/MOVED_TO_GIT.txt" ] && { echo "espaluz-android: laptop only"; problems=$((problems+1)); }

echo "== ORACLE vs GitHub (running files, line endings ignored)"
if scp -q "$HERE/sync-check-oracle.py" "$ORACLE:/tmp/sync-check-oracle.py" 2>/dev/null; then
  out=$(ssh -o ConnectTimeout=20 "$ORACLE" 'cd ~ && timeout 900 python3 /tmp/sync-check-oracle.py ~/cto-aipa ~/VibeJobHunterAIPA_AIMCF ~/EspaLuzWhatsApp ~/EspaLuzFamilybot ~/EspaLuz_Influencer ~/dragontrade-agent ~/whitespace ~/whitespace/data ~/aideazz ~/aideazz-private-docs ~/openclaw-vibejob-shortlist; rm -f /tmp/sync-check-oracle.py
    echo "openclaw-workspace backup: $(tail -1 ~/logs/openclaw-backup.log 2>/dev/null || echo NEVER RAN)"')
  echo "$out"
  n=$(printf '%s\n' "$out" | grep -c 'ONE PLACE ONLY'); problems=$((problems+n))
  printf '%s\n' "$out" | grep -q 'openclaw-workspace backup: .*\(pushed\|unchanged\)' || problems=$((problems+1))
else
  echo "ORACLE UNREACHABLE: not checked"; problems=$((problems+1))
fi
# Atuona Director's Cuts live on drive D (Elena, 7 Dec 2026); the bot can only leave them on Oracle. Read-only here.
echo "== ATUONA CUTS: Oracle vs drive D"
cuts=$(bash "$HERE/atuona-pull-cuts.sh" --list 2>&1); echo "$cuts"
n=$(printf '%s\n' "$cuts" | grep -cE 'ONE PLACE ONLY|MISMATCH|UNREACHABLE|folder missing'); problems=$((problems+n))
echo "== RESULT: $problems thing(s) not in every place$([ $problems -eq 0 ] && echo ' — synced everywhere')"
exit $([ $problems -eq 0 ] && echo 0 || echo 1)
