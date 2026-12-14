#!/bin/bash
# v20 = v19 picture + the blade on Kira's first frame (opening_hit_v20.py A full): the same delivery settings as v17 and v19. Args: phone | big
set -eo pipefail
export PATH="$PATH:/c/Users/kirav/AppData/Local/Python/pythoncore-3.14-64/Lib/site-packages/static_ffmpeg/bin/win32" PYTHONIOENCODING=utf-8 QC_SILENT_FROM=300
R=D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08; D=$R/render_film_v20; F=$D/FINAL; mkdir -p $F/PHONE $F/TABLET $F/LAPTOP_AND_TV
A=$R/03_MUSIC/own_track/MORTAL_KOMBAT_v20_MIX_ONYX_OPENING_HIT_A.wav; M=$R/render_film_v19/MORTAL_KOMBAT_v19_MASTER_picture_LOSSLESS.mp4; DUR=448.875
AF="volume=4.6dB,alimiter=limit=0.6:attack=1:release=80:level=false,adelay=4400|4400,apad=whole_dur=$DUR"
enc() { ffmpeg -v error -n -i $M -i $A -map 0:v -map 1:a -vf "$2" -c:v libx264 -preset slow -profile:v $3 -level $4 -crf $5 $6 -pix_fmt yuv420p -af "$AF" -c:a aac -b:a $7 -ar 48000 -ac 2 -t $DUR -movflags +faststart $F/$1; }
cd C:/Users/kirav/AppData/Local/Temp/claude/s/603309431180/scratchpad
Q="python -X utf8 D:/aideazz/ai-cofounders/cto-aipa/docs/atuona/film10_mortal_kombat/quality_check.py $M"
if [ "$1" = phone ]; then enc PHONE/MORTAL_KOMBAT_v20_PHONE.mp4 scale=960:540 main 3.1 30 "" 192k; $Q $F/PHONE/MORTAL_KOMBAT_v20_PHONE.mp4
else
enc TABLET/MORTAL_KOMBAT_v20_TABLET_1080p.mp4 null high 4.1 15 "-maxrate 30M -bufsize 45M" 192k & P1=$!
enc LAPTOP_AND_TV/MORTAL_KOMBAT_v20_LAPTOP_TV_1080p.mp4 null high 4.1 13 "-maxrate 45M -bufsize 62M" 256k & P2=$!
wait $P1; wait $P2; $Q $F/TABLET/MORTAL_KOMBAT_v20_TABLET_1080p.mp4 $F/LAPTOP_AND_TV/MORTAL_KOMBAT_v20_LAPTOP_TV_1080p.mp4
(cd $F && md5sum */*.mp4 > MANIFEST.md5 && cat MANIFEST.md5); echo ALL FINAL; fi
