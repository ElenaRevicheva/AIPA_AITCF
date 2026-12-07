#!/usr/bin/env bash
# atuona-pull-cuts.sh — bring Atuona Director's Cuts from Oracle to drive D and PROVE each copy (md5).
#
# Elena, 7 Dec 2026: cuts live on the laptop, not on Oracle ("saving to Oracle put space at risk").
# The bot can only write on Oracle, and Luma's link dies after one hour, so a finished cut rests on Oracle
# (data/atuona/films/shots/dcut-*.mp4) until this script copies it. sync-check.sh calls it with --list, so every
# session sees a cut that is on Oracle only and pulls it before closing.
#
# Run on the LAPTOP (Git Bash):
#   bash scripts/atuona-pull-cuts.sh           copy what is missing, verify md5, record it in MANIFEST.md5
#   bash scripts/atuona-pull-cuts.sh --list    read-only: say which cuts are not on drive D yet
#
# It never deletes or overwrites: a file already on drive D under the same name with a different md5 is reported
# and left alone. Freeing Oracle stays a separate, deliberate step: put the VERIFIED names in a list file and run
# ~/disk-prevention-2026-10-09/safe-remove.sh on Oracle (dry run first, then --apply), on Elena's word.
set -u
ORACLE=${ORACLE:-oracle-cto-aipa}
SRC='cto-aipa/data/atuona/films/shots'
DEST=${ATUONA_CUTS_DIR:-/d/aideazz/04.04.2026_Atuona Gallery materials}
MODE=${1:-pull}
[ -d "$DEST" ] || { echo "ATUONA CUTS: laptop folder missing: $DEST"; exit 2; }

remote=$(ssh -o ConnectTimeout=20 "$ORACLE" "cd ~/$SRC 2>/dev/null && ls dcut-*.mp4 2>/dev/null | xargs -r md5sum") \
  || { echo "ATUONA CUTS: ORACLE UNREACHABLE: not checked"; exit 2; }
remote=$(printf '%s\n' "$remote" | sed -E 's/^\\?([0-9a-f]{32}) [ *]?/\1  /' | grep -E '^[0-9a-f]{32}  dcut-[A-Za-z0-9._-]+\.mp4$')

total=0; here=0; problems=0
while read -r sum name; do
  [ -n "${name:-}" ] || continue
  total=$((total+1))
  f="$DEST/$name"
  if [ -f "$f" ]; then
    have=$(md5sum "$f" | sed -E 's/^\\?([0-9a-f]{32}).*/\1/')
    if [ "$have" = "$sum" ]; then
      here=$((here+1))
      grep -qs "^$sum  $name\$" "$DEST/MANIFEST.md5" || { [ "$MODE" = "--list" ] || echo "$sum  $name" >> "$DEST/MANIFEST.md5"; }
      continue
    fi
    echo "   MISMATCH $name: drive D has a different file under this name — left alone, look at both"
    problems=$((problems+1)); continue
  fi
  if [ "$MODE" = "--list" ]; then
    echo "   ONE PLACE ONLY (Oracle, Atuona cut): $name — run: bash scripts/atuona-pull-cuts.sh"
    problems=$((problems+1)); continue
  fi
  scp -q "$ORACLE:$SRC/$name" "$f.part" && got=$(md5sum "$f.part" | sed -E 's/^\\?([0-9a-f]{32}).*/\1/') || got=""
  if [ "$got" = "$sum" ]; then
    mv -n "$f.part" "$f" && echo "$sum  $name" >> "$DEST/MANIFEST.md5" && echo "   VERIFIED $name" && here=$((here+1))
  else
    echo "   COPY FAILED $name (md5 differs or no file) — still on Oracle only"; problems=$((problems+1))
  fi
done <<EOF
$remote
EOF
echo "atuona cuts: $total on Oracle, $here of them on drive D ($DEST)"
exit $([ $problems -eq 0 ] && echo 0 || echo 1)
