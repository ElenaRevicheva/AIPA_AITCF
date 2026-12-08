#!/bin/bash
# 8 Dec 2026, MORTAL KOMBAT: one status pass over the running film-generator videos (Oracle, ~/atuona-film9).
# When Kling answers "provider_content_policy" (credits refunded) the generator would keep polling for 20 minutes and hold
# the next shots back: this stops that one poll and keeps the provider's answer in refused/. A refusal is final: no re-try here.
cd ~/atuona-film9 || exit 1
mkdir -p refused
for f in clips/vmk*.mp4.part; do
  [ -f "$f" ] || continue
  if grep -q provider_content_policy "$f" 2>/dev/null; then
    shot=$(basename "$f" | sed 's/__venice.*//')
    pid=$(pgrep -f "gen.mjs video ${shot} venic[e]" | head -1)
    [ -n "$pid" ] && kill "$pid"
    mv "$f" "refused/${shot}_kling_refusal.json"
    echo "REFUSED $shot (poll stopped)"
  fi
done
echo "running: $(pgrep -fc 'gen.mjs video vm[k]')  done: $(grep -h '^OK' logs/vmk_act1_*.log 2>/dev/null | wc -l)  refused: $(ls refused | wc -l)  $(date -u +%H:%M:%S)"
