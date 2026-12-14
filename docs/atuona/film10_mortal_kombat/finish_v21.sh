#!/bin/bash
# v21 = v20's finished pictures (stream copy, not encoded again) + the sound where the blade leaves the first word free. Args: phone | big
set -eo pipefail
export PATH="$PATH:/c/Users/kirav/AppData/Local/Python/pythoncore-3.14-64/Lib/site-packages/static_ffmpeg/bin/win32" PYTHONIOENCODING=utf-8 QC_SILENT_FROM=300
R=D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08; V=$R/render_film_v20/FINAL; F=$R/render_film_v21/FINAL; mkdir -p $F/PHONE $F/TABLET $F/LAPTOP_AND_TV
A=$R/03_MUSIC/own_track/MORTAL_KOMBAT_v21_MIX_ONYX_BLADE_WORD_FREE.wav; M=$R/render_film_v19/MORTAL_KOMBAT_v19_MASTER_picture_LOSSLESS.mp4; DUR=448.875
AF="volume=4.6dB,alimiter=limit=0.6:attack=1:release=80:level=false,adelay=4400|4400,apad=whole_dur=$DUR"
mux() { ffmpeg -v error -n -i $V/${1/v21/v20} -i $A -map 0:v -map 1:a -c:v copy -af "$AF" -c:a aac -b:a $2 -ar 48000 -ac 2 -t $DUR -movflags +faststart $F/$1; }
cd C:/Users/kirav/AppData/Local/Temp/claude/s/603309431180/scratchpad
Q="python -X utf8 D:/aideazz/ai-cofounders/cto-aipa/docs/atuona/film10_mortal_kombat/quality_check.py $M"
if [ "$1" = phone ]; then mux PHONE/MORTAL_KOMBAT_v21_PHONE.mp4 192k; $Q $F/PHONE/MORTAL_KOMBAT_v21_PHONE.mp4
else T=TABLET/MORTAL_KOMBAT_v21_TABLET_1080p.mp4; L=LAPTOP_AND_TV/MORTAL_KOMBAT_v21_LAPTOP_TV_1080p.mp4
mux $T 192k; mux $L 256k; $Q $F/$T $F/$L; (cd $F && md5sum */*.mp4 > MANIFEST.md5 && cat MANIFEST.md5); echo ALL FINAL; fi
