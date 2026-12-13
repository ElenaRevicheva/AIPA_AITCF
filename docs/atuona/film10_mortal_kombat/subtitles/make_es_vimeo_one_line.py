"""13 Dec 2026, MORTAL KOMBAT: the same literary Spanish for VIMEO only, one line at a time.
Why: Vimeo ignores the WebVTT "line:" position and draws subtitles at the bottom edge; two lines cover the English
typed into the film, one line fits under it. No word changes: a two-line cue becomes one line when short (<= MAX characters),
otherwise two cues in a row inside the same time slot, shared by length.
    python make_es_vimeo_one_line.py"""
import io, os, re
H = os.path.dirname(os.path.abspath(__file__)); MAX = 47
def sec(t): h, m, s = t.split(':'); return int(h) * 3600 + int(m) * 60 + float(s)
def fmt(x): ms = round(x * 1000); return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d}.{ms%1000:03d}'
src = io.open(f'{H}/MORTAL_KOMBAT_v17_es_literary.vtt', encoding='utf-8').read()
out, words_in, words_out = [], [], []
for b in src.split('\n\n'):
    if '-->' not in b: continue
    l = b.strip().split('\n'); i = next(k for k, y in enumerate(l) if '-->' in y)
    a, z = [sec(x) for x in re.findall(r'\d\d:\d\d:\d\d\.\d{3}', l[i])]; t = [x.strip() for x in l[i+1:] if x.strip()]
    words_in += ' '.join(t).split()
    if len(' '.join(t)) <= MAX: t = [' '.join(t)]
    tot = sum(map(len, t)); s = a
    for n, x in enumerate(t):
        e = z if n == len(t) - 1 else s + (z - a) * len(x) / tot
        out.append((s, e, x)); words_out += x.split(); s = e
assert words_in == words_out, 'a word changed'
io.open(f'{H}/MORTAL_KOMBAT_v17_es_vimeo.vtt', 'w', encoding='utf-8', newline='\n').write(
    'WEBVTT\n\n' + '\n\n'.join(f'{fmt(s)} --> {fmt(e)}\n{x}' for s, e, x in out) + '\n')
print(len(out), 'cues; longest line', max(len(x) for *_, x in out), '; shortest on screen', round(min(e - s for s, e, _ in out), 2), 's; fastest', round(max(len(x) / (e - s) for s, e, x in out), 1), 'characters/s')
for s, e, x in out:
    if e - s < 1.2 or len(x) / (e - s) > 17: print('  CHECK', fmt(s), round(e - s, 2), x)
