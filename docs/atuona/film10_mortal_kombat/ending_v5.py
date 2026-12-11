"""11 Dec 2026, MORTAL KOMBAT v16: her poem in Russian typed over the WHOLE screen, page by page, exactly like the Gauguin story
(plan 10.153). Her words on v15: "you put the Gauguin painting description all along the screen. But my poem in Russian, it is
still typed just low down the screen, part by part. No, it should appear exactly like you've made appear the Gauguin painting
description all over the screen."
So the 62 Russian lines (stanzas_v1.json, = her poem metadata/101.json) go on full-screen pages: the command at the top, then the
stanzas typed one line after another and LEFT on the page, an empty line between stanzas, the stanzas' own terminal design
(JetBrains Mono from fonts_term, size 46, the same colours and shade as ending_v4.py's story and type_stanza.mjs). A full page
is held, the cursor blinking, then the next page starts clean with the command again, like a terminal clearing. Same darkened,
drifting canvas as v4's B. Nothing is split mid-stanza; every line of the poem is checked on the pages before rendering.
    python ending_v5.py     -> 07_GAUGUIN/nevermore_poem_ru_fullscreen_B.mp4"""
import subprocess, os, sys, json
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
G = f'{R}/07_GAUGUIN'
HERE = os.path.dirname(os.path.abspath(__file__))
WORK = f'{G}/ending_v5_work'
OUT = f'{G}/nevermore_poem_ru_fullscreen_B.mp4'
if os.path.exists(OUT): sys.exit(f'{OUT} exists, nothing written')
os.makedirs(WORK, exist_ok=True)
X, Y, FS = 110, 50, 46
MAXL = 17                                    # text lines a page holds under the command (46 px, as the story's 17)
PROMPT, CMD, OUTC, CURC, SHADE = '&H8A8A8A&', '&H4A3AD8&', '&HE6E6E6&', '&H2F14C0&', '&H60&'
B = '\\'
cmd = f'PS C:{B}atuona> Get-Content .{B}fragments{B}101.ru.txt'
ST = [s['ru'] for s in json.load(open(f'{HERE}/stanzas_v1.json', encoding='utf-8'))]
pages, cur = [], []
for s in ST:                                  # whole stanzas only; an empty line between stanzas
    need = len(s) + (1 if cur else 0)
    if cur and len(cur) + need > MAXL: pages.append(cur); cur = []
    cur += ([''] if cur else []) + s
pages.append(cur)
got = [l for p in pages for l in p if l]
assert got == [l for s in ST for l in s] and len(got) == 62, 'a line of the poem is missing or out of order'
assert max(len(l) for l in got) <= 64, 'a line is wider than the screen'   # 64 x ~27.6 px + 110 < 1920
PER_CHAR, HOLD, GAP0 = 0.036, 3.2, 1.2       # ~28 characters a second (0.045 made the ending 146.6 s; the page stays, so typing may run ahead of reading), the page held 3.2 s, 1.2 s in
def at(x):
    v = int(round(x * 100)); return f'{v // 360000}:{v // 6000 % 60:02d}:{v // 100 % 60:02d}.{v % 100:02d}'
def esc(ch): return B + 'h' if ch == ' ' else ch.replace('{', '').replace('}', '')
ev, t = [], GAP0
for pg in pages:
    lines = [cmd] + pg
    cells = []
    for li, l in enumerate(lines):
        for ci, ch in enumerate(l):
            cells.append([li, ci, ch, 0.5 if ch == ' ' else 2.0 if ch in '.,:;-?!' else 1.0])
        cells.append([li, len(l), '\n', 6.0 if (li + 1 < len(lines) and lines[li + 1] == '') else 2.5])   # a breath between stanzas
    times = []
    for c in cells: times.append(t); t += PER_CHAR * c[3]
    def state(k, cursor, layer):
        out, curtag = '', None
        def put(tag, txt):
            nonlocal out, curtag
            if tag != curtag: out += '{' + tag + '}'; curtag = tag
            out += txt
        for li, l in enumerate(lines):
            if li: out += B + 'N'; curtag = None
            typed = sum(1 for c in cells[:k] if c[0] == li and c[2] != '\n')
            for ci, ch in enumerate(l[:typed]):
                col = (PROMPT if ci < 14 else CMD) if li == 0 else OUTC
                put(f'{B}alpha{SHADE}' if layer == 'Shade' else f'{B}alpha&H00&{B}c{col}', esc(ch))
            if cursor and k < len(cells) and cells[k][0] == li:
                put(f'{B}alpha{SHADE}' if layer == 'Shade' else f'{B}alpha&H00&{B}c{CURC}', '█')
            elif typed == 0:
                out += B + 'h'
        return out
    def push(t0, t1, k, cursor):
        if t1 - t0 < 0.02: return
        for layer in ('Shade', 'Term'):
            extra = f'{B}blur8{B}bord4' if layer == 'Shade' else ''
            ev.append(f"Dialogue: {0 if layer == 'Shade' else 1},{at(t0)},{at(t1)},{layer},,0,0,0,,{{{B}an7{B}fs{FS}{B}pos({X},{Y}){extra}}}" + state(k, cursor, layer))
    for k in range(len(cells)):
        push(times[k], times[k + 1] if k + 1 < len(cells) else times[k] + 0.12, k + 1, True)
    end = times[-1] + 0.12; stop = end + HOLD
    while end < stop:                        # the full page held, the cursor blinking
        push(end, min(end + 0.5, stop), len(cells), int((end - times[-1]) / 0.5) % 2 == 0)
        end += 0.5
    t = stop + 0.25                          # the page clears; the next one starts with the command again
LEN = t + 1.8
head = open(f'{G}/ending_v3_work/a0.ass', encoding='utf-8').read().split('[Events]')[0]
ASS = f'{WORK}/B_ru_fullscreen.ass'
open(ASS, 'w', encoding='utf-8').write(head + '[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n' + '\n'.join(ev) + '\n')
vf = (f"scale=-2:1240,crop=1920:1080:x='(iw-1920)*t/{LEN:.2f}':y='(ih-1080)/2',"
      f"colorchannelmixer=rr=0.42:gg=0.42:bb=0.42,fade=in:st=0:d=2,fade=out:st={LEN - 2.2:.2f}:d=2.2,setsar=1,format=yuv420p,")
rel = os.path.relpath(ASS, R).replace(os.sep, '/')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-framerate', '24', '-i', f'{G}/nevermore_courtauld.jpg', '-vf',
                f"{vf}subtitles={rel}:fontsdir=fonts_term", '-t', f'{LEN:.3f}', '-r', '24', '-an', '-c:v', 'libx264', '-crf', '14',
                '-preset', 'slow', '-pix_fmt', 'yuv420p', OUT], check=True, cwd=R)
print('OK', OUT, round(LEN, 1), 's,', len(pages), 'full-screen pages,', [len([l for l in p if l]) for p in pages], 'lines each, 62 lines')
