"""11 Dec 2026, MORTAL KOMBAT v13: every stanza typed over the film exactly when the narrator starts reading it (plan 10.149).
Her words on v12: "the stanzas are not on each video shot ... Voice should be understandable, matching the stanzas, and loud
enough." Until v12 each shot carried its own burnt-in stanza while the voice ran on its own clock, so the words on screen and the
words heard drifted up to 16 s apart, and the bridge run (0:33-1:22) had a voice but no text. Now the shots are clean (rough_cut
NOTEXT) and this types each stanza from the voice plan (mix_voice.py ... clear -> <mix>.plan.json): the same terminal typing
(type_stanza.mjs, the compiler's termAss), starting 0.4 s before the voice. Her word on the v13 sample talk: "stanza should be
present on absolutely each shot, so that when I see the video, I always see the text" -> each stanza stays on screen until the
next one starts typing; the last one stays until <last_until> (the start of the Nevermore story).
    python stanza_overlay.py <plan.json> <film.mp4 (opening + flow, the mix's clock)> <out.mp4> [last_until seconds]"""
import sys, os, json, subprocess
PLAN, FILM, OUT = sys.argv[1:4]
LAST_UNTIL = float(sys.argv[4]) if len(sys.argv) > 4 else None
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
if os.path.exists(OUT): sys.exit(f'{OUT} exists, nothing written')
plan = json.load(open(PLAN))['voice']
lines = {}
for it in json.load(open(os.path.join(HERE, 'vo_mk_v11_lines.json'), encoding='utf-8'))['items']:
    k, n = it['sid'][3:].rsplit('_L', 1)
    lines.setdefault(k, []).append((int(n), it['stanza'].strip()))
work = os.path.splitext(OUT)[0] + '_ass'
os.makedirs(work, exist_ok=True)
head, events = None, []
for j, (k, a, e, f) in enumerate(plan):
    text = '|'.join(t for _, t in sorted(lines[k]))
    start = max(a - 0.4, 0)
    stop = plan[j + 1][1] - 0.4 - 0.05 if j + 1 < len(plan) else (LAST_UNTIL or e + 1.2)   # held until the next one types
    ass = f'{work}/s_{j:02d}_{k}.ass'
    if not os.path.exists(ass):
        subprocess.run(['node', 'docs/atuona/film10_mortal_kombat/type_stanza.mjs', f'text:{text}', f'{stop - start:.2f}', ass],
                       check=True, cwd=REPO, env={**os.environ, 'SHIFT': f'{start:.2f}'}, stdout=subprocess.DEVNULL)
    body = open(ass, encoding='utf-8-sig').read()
    i = body.index('[Events]')
    if head is None: head = body[:i]
    events += [l for l in body[i:].splitlines() if l.startswith('Dialogue:')]
    print(f'{k:>4} typed {start:7.2f} - {stop:7.2f}  {text[:70]}')
fmt = [l for l in open(ass, encoding='utf-8-sig').read().split('[Events]')[1].splitlines() if l.startswith('Format:')][0]
merged = f'{work}/all_stanzas.ass'
open(merged, 'w', encoding='utf-8').write(head + '[Events]\n' + fmt + '\n' + '\n'.join(events) + '\n')
rel = os.path.relpath(merged, R).replace(os.sep, '/')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', FILM, '-an', '-vf', f'subtitles={rel}:fontsdir=fonts_term',
                '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', OUT], check=True, cwd=R)
print('OK', OUT, len(plan), 'stanzas typed')
