"""8 Dec 2026, film #10 MORTAL KOMBAT: how long does fragment #101 take to SPEAK? Free, no model.
1. the real pace of the AREAREA narrator (onyx, tts-1, 0.9): words and seconds of every voiced line of cut v17
2. that pace applied to the English of #101, shot by shot (the table of 2026-12-08_MORTAL_KOMBAT_FILM_PLAN.md)
Run from the repo root: python docs/atuona/film10_mortal_kombat/pace_check.py"""
import json, re, subprocess, os, sys
FB = 'C:/Users/kirav/AppData/Local/Python/pythoncore-3.14-64/Lib/site-packages/static_ffmpeg/bin/win32/ffprobe.exe'
R17 = 'C:/Users/kirav/Pictures/Atuona-film9-private/render_v17'
dur = lambda f: float(subprocess.run([FB, '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
words = lambda s: len(re.findall(r"[A-Za-zÀ-ÿ0-9'’]+", s))
cut = json.load(open('docs/atuona/film9_stanza_work/cut_v17_2026-10-12.json', encoding='utf-8'))
W = S = n = 0
for it in cut['items']:
    if not it.get('stanza') or it.get('lang') != 'en' or it.get('term_stream'): continue
    f = next((p for p in (f"{R17}/vo_new/{it['sid']}.mp3", f"{R17}/vo/{it['sid']}.mp3") if os.path.exists(p)), None)
    if not f: continue
    W += words(it['stanza']); S += dur(f); n += 1
pace = W / S
print(f'AREAREA narrator: {n} lines, {W} words in {S:.1f} s = {pace:.2f} words a second')
plan = open('docs/atuona/2026-12-08_MORTAL_KOMBAT_FILM_PLAN.md', encoding='utf-8').read()
rows = [r.split(' | ') for r in plan.splitlines() if re.match(r'\| \d+[abc]? \|', r)]
rows = [r for r in rows if len(r) >= 6]          # the shot table only (the money table has 3 columns)
tot_w = tot_ru = 0; out = []
for r in rows:
    sid = r[0].strip('| '); ru, en = r[1], r[2]
    w = words(en.replace(' / ', ' ')); ruw = len(re.findall(r'[А-Яа-яЁё0-9]+', ru)); lines = en.count(' / ') + 1
    sec = w / pace + 0.35 * (lines - 1)          # a line break is a short breath
    tot_w += w; tot_ru += ruw; out.append((sid, lines, ruw, w, sec))
    print(f'{sid:4} lines {lines}  ru {ruw:3} words  en {w:3} words  voice ~{sec:5.1f} s')
voice = sum(o[4] for o in out); N = len(out)
print(f'{N} shots, Russian {tot_ru} words, English {tot_w} words, voice ~{voice:.0f} s = {int(voice//60)}:{int(voice%60):02d}')
for lead, tail, name in ((0.7, 1.9, 'tight (film #9 defaults)'), (1.0, 2.4, 'breathing (the v12 pauses)')):
    body = sum(max(o[4] + lead + tail, 8.0) for o in out) - 1.3 * (N - 1)
    total = body + 4.5 + 7 + 9 - 3 * 1.3
    print(f'{name}: shots {body:.0f} s + cards = {total:.0f} s = {int(total//60)}:{int(total%60):02d}')
json.dump([{'shot': r[0].strip('| '), 'ru': r[1].split(' / '), 'en': r[2].split(' / ')} for r in rows],
          open('docs/atuona/film10_mortal_kombat/stanzas_v1.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
