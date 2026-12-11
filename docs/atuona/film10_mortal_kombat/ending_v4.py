"""11 Dec 2026, MORTAL KOMBAT: the ending, fourth take (plan 10.150). Her words on v12: "I even like your information about
this painting of Gauguin. But I think it's like in a VS Code. It should cover, the information should cover not just the lower
part of the screen, but it should go all over the screen, all over this painting. Exactly like my poem ... This way, it will be
much shorter. It should be just typed and left on the screen. Typed and left on the screen. Typed and typed and typed."
So the story (the same checked facts as ending_v3.py, word for word) is ONE terminal over the whole painting: the command at the
top, then every line typed after the one before and left on screen, filling the canvas top to bottom, in the stanzas' own
terminal design (the JetBrains Mono style, colours and shade of type_stanza.mjs / termAss). A = the Nevermore torchlight with
the whole story (it was split over A and B, 8 screens x 5.5 s); B = the darkened canvas with only the poem in Russian, exactly
as v3 typed it. The ending is ~23 s shorter.
    python ending_v4.py     -> 07_GAUGUIN/nevermore_story_full_A.mp4, nevermore_poem_ru_only_B.mp4"""
import subprocess, os, sys, json, math
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
G = f'{R}/07_GAUGUIN'
REPO = 'D:/aideazz/ai-cofounders/cto-aipa'
WORK = f'{G}/ending_v4_work'
OUT_A, OUT_B = f'{G}/nevermore_story_full_A.mp4', f'{G}/nevermore_poem_ru_only_B.mp4'
for o in (OUT_A, OUT_B):
    if os.path.exists(o): sys.exit(f'{o} exists, nothing written')
os.makedirs(WORK, exist_ok=True)
STORY = [   # = ending_v3.py STORY (facts checked 11 Dec, sources there)
    'Paul Gauguin. Nevermore.|Tahiti, February 1897.',
    'Just before, the newborn child|of Gauguin and Pahura had died.',
    'That same year his daughter Aline|died of pneumonia, far away in Europe.',
    'He wrote: not the raven of Edgar Poe,|but the bird of the devil, keeping watch.',
    'Later he swallowed arsenic.|It did not kill him.',
    'He died in 1903 in Atuona, on Hiva Oa,|and lies in its cemetery on the hill.',
    'In 1978 Jacques Brel was buried near him:|another fanatical lover of Hiva Oa.',
    'Atuona.|The name of this gallery.',
]
dur = lambda p: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
A_SRC = f'{G}/nevermore_ending_v2_light.mp4'
A_LEN = dur(A_SRC)
T0, T_END = 2.0, A_LEN - 6.0                 # typing starts 2 s in; the last line is typed 6 s before A ends, then held
X, Y, FS = 110, 50, 46                       # top-left, the canvas filled downwards; 46 = the stanzas' own size (her word: 'the same style of words typed')
PROMPT, CMD, OUTC, CURC, SHADE = '&H8A8A8A&', '&H4A3AD8&', '&HE6E6E6&', '&H2F14C0&', '&H60&'
B = '\\'
cmd = f'PS C:{B}atuona> Get-Content .{B}fragments{B}101.story.txt'
lines = [cmd]
for i, s in enumerate(STORY):
    lines += s.split('|')
# the schedule: characters at an even pace, a little longer on punctuation and between facts
cells = []
for li, l in enumerate(lines):
    for ci, ch in enumerate(l):
        w = 0.5 if ch == ' ' else 2.0 if ch in '.,:;' else 1.0
        cells.append([li, ci, ch, w])
    cells.append([li, len(l), '\n', 4.0 if li % 2 == 0 else 1.5])   # a longer breath after each fact (2 lines)
tot = sum(c[3] for c in cells)
t, times = T0, []
for c in cells:
    times.append(t); t += (T_END - T0) * c[3] / tot
def esc(ch): return B + 'h' if ch == ' ' else ch.replace('{', '').replace('}', '')
def state(k, cursor, layer):   # cells before k typed; the cursor on cell k; a colour tag only where the colour changes
    out, cur = '', None
    def put(tag, txt):
        nonlocal out, cur
        if tag != cur: out += '{' + tag + '}'; cur = tag
        out += txt
    for li, l in enumerate(lines):
        if li: out += B + 'N'; cur = None
        typed_upto = sum(1 for c in cells[:k] if c[0] == li and c[2] != '\n')
        for ci, ch in enumerate(l[:typed_upto]):
            col = (PROMPT if ci < 14 else CMD) if li == 0 else OUTC
            put(f'{B}alpha{SHADE}' if layer == 'Shade' else f'{B}alpha&H00&{B}c{col}', esc(ch))
        if cursor and k < len(cells) and cells[k][0] == li:
            put(f'{B}alpha{SHADE}' if layer == 'Shade' else f'{B}alpha&H00&{B}c{CURC}', '█')
        elif typed_upto == 0:
            out += B + 'h'
    return out
def at(x):
    v = int(round(x * 100)); return f'{v // 360000}:{v // 6000 % 60:02d}:{v // 100 % 60:02d}.{v % 100:02d}'
ev = []
def push(t0, t1, k, cursor):
    if t1 - t0 < 0.02: return
    for layer in ('Shade', 'Term'):
        extra = f'{B}blur8{B}bord4' if layer == 'Shade' else ''
        ev.append(f"Dialogue: {0 if layer == 'Shade' else 1},{at(t0)},{at(t1)},{layer},,0,0,0,,{{{B}an7{B}fs{FS}{B}pos({X},{Y}){extra}}}" + state(k, cursor, layer))
push(0.0, T0, 0, True)
for k in range(len(cells)):
    push(times[k], times[k + 1] if k + 1 < len(cells) else times[k] + 0.12, k + 1, True)
end = times[-1] + 0.12
blink = 0.5
while end < A_LEN - 0.6:                     # the finished page held, the cursor blinking on the last line
    push(end, min(end + blink, A_LEN - 0.6), len(cells), int((end - times[-1]) / blink) % 2 == 0)
    end += blink
head = open(f'{G}/ending_v3_work/a0.ass', encoding='utf-8').read().split('[Events]')[0]
fmt = 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'
A_ASS = f'{WORK}/A_full.ass'
open(A_ASS, 'w', encoding='utf-8').write(head + '[Events]\n' + fmt + '\n' + '\n'.join(ev) + '\n')

def burn(src_args, vf, assf, secs, out):   # run from the film folder: the stanzas' own font (fonts_term), as in the cut
    rel = os.path.relpath(assf, R).replace(os.sep, '/')
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + src_args + ['-vf', f"{vf}subtitles={rel}:fontsdir=fonts_term", '-t', f'{secs:.3f}', '-r', '24',
                    '-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', out], check=True, cwd=R)
# A: the torchlight, a little darker under the page so every word reads (the light and the canvas are untouched otherwise)
burn(['-i', A_SRC], f"colorchannelmixer=rr=0.72:gg=0.72:bb=0.72,", A_ASS, A_LEN, OUT_A)
print('OK', OUT_A, round(A_LEN, 2), len(lines), 'lines typed and left')
# B: v3's Russian screens only (the same .ass files, re-timed from 1.5 s), on the same drifting, darkened canvas
RU = sorted([f for f in os.listdir(f'{G}/ending_v3_work') if f.startswith('ru') and f.endswith('.ass')], key=lambda f: int(f[2:-4]))
RU_D, t, fb = 7.0, 1.5, []
for j, f in enumerate(RU):
    o = f'{WORK}/{f}'
    src = open(f'{G}/ending_v3_work/{f}', encoding='utf-8').read()
    first = [l for l in src.split('\n') if l.startswith('Dialogue:')][0].split(',')[1]
    h, m, s = first.split(':'); shift = t - (int(h) * 3600 + int(m) * 60 + float(s))
    def mv(x):
        h, m, s = x.split(':'); return at(int(h) * 3600 + int(m) * 60 + float(s) + shift)
    out = []
    for l in src.split('\n'):
        if l.startswith('Dialogue:'):
            p = l.split(',', 3); p[1], p[2] = mv(p[1]), mv(p[2]); l = ','.join(p)
        out.append(l)
    open(o, 'w', encoding='utf-8').write('\n'.join(out)); fb.append(o); t += RU_D
B_LEN = t + 2.0
hb, eb = None, []
for f in fb:
    L = open(f, encoding='utf-8').read().split('\n')
    if hb is None: hb = [l for l in L if not l.startswith('Dialogue:')]
    eb += [l for l in L if l.startswith('Dialogue:')]
B_ASS = f'{WORK}/B_ru.ass'
open(B_ASS, 'w', encoding='utf-8').write('\n'.join(hb).rstrip('\n') + '\n' + '\n'.join(eb) + '\n')
vf = (f"scale=-2:1240,crop=1920:1080:x='(iw-1920)*t/{B_LEN:.2f}':y='(ih-1080)/2',"
      f"colorchannelmixer=rr=0.42:gg=0.42:bb=0.42,fade=in:st=0:d=2,fade=out:st={B_LEN - 2.2:.2f}:d=2.2,setsar=1,format=yuv420p,")
burn(['-loop', '1', '-framerate', '24', '-i', f'{G}/nevermore_courtauld.jpg'], vf, B_ASS, B_LEN, OUT_B)
print('OK', OUT_B, round(B_LEN, 2), len(RU), 'Russian screens')
