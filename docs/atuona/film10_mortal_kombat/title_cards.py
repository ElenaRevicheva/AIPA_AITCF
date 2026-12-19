"""11 Dec 2026, MORTAL KOMBAT: the film studio's cards, the compiler's own design (scripts/atuona-film9.mjs makeCard,
FILM_COMPILATION_GUIDE "Title cards"): DejaVu Sans Mono, UPPERCASE, a space between letters, the title at most size 40 and
the subtitle in grey 30, over the darkened cover (eq=brightness=-0.36:saturation=0.8); the intro has NO fade-in (frame 0 is
the gallery's poster), only a fade-out. Her word: "the film should sit on my film studio with Mortal kombat name on the
initial first screen opening the film". The outro is the gallery's own: A T U O N A, atuona.xyz // Paradise.js.
    python title_cards.py <cover image> <out dir>"""
import sys, os, subprocess
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
cover, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
FONT = 'fonts_term/DejaVuSansMono.ttf'            # relative to R (no drive colon inside the filter); copied from the gallery box
track = lambda s: ' '.join(s.upper())
def card(name, title, sub, d, size_max, bg, fade_in):
    o = f'{out}/{name}.mp4'
    if os.path.exists(o): return o
    t = track(title); size = min(size_max, int(1770 / (len(t) * 0.602)))
    tf, sf = f'{out}/{name}_t.txt', f'{out}/{name}_s.txt'
    open(tf, 'w', encoding='utf-8').write(t); open(sf, 'w', encoding='utf-8').write(sub.upper())
    rel = lambda p: os.path.relpath(p, R).replace(os.sep, '/')
    draw = (f"drawtext=fontfile={FONT}:textfile={rel(tf)}:expansion=none:text_shaping=0:fontcolor=white:fontsize={size}:x=(w-text_w)/2:y=(h-text_h)/2-39,"
            f"drawtext=fontfile={FONT}:textfile={rel(sf)}:expansion=none:text_shaping=0:fontcolor=0xBBBBBB:fontsize=30:x=(w-text_w)/2:y=(h/2)+60")
    fades = ('' if not fade_in else 'fade=t=in:st=0:d=0.8,') + f'fade=t=out:st={d - 0.8:.2f}:d=0.8,format=yuv420p'
    src = (['-loop', '1', '-framerate', '24', '-i', bg] if bg else ['-f', 'lavfi', '-i', f'color=c=black:s=1920x1080:r=24:d={d}'])
    look = ('scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,eq=brightness=-0.36:saturation=0.8,' if bg else '')
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + src + ['-vf', f'{look}{draw},{fades}', '-t', str(d), '-r', '24',
                    '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', o], check=True, cwd=R)
    return o
if os.environ.get('CARD_TITLE'):   # 19 Dec: another film's opening card in the same design (her word for #082: "Dolls' Postmortems
    # should sit exactly like Mortal Kombat sits, like a name of the movie"): CARD_NAME, CARD_TITLE, CARD_SUB; nothing else is made
    print(card(os.environ['CARD_NAME'], os.environ['CARD_TITLE'], os.environ['CARD_SUB'], 4.4, 40, cover, False)); sys.exit(0)
print(card('intro_mortal_kombat', 'Mortal Kombat', '11.12.2026 · ATUONA.XYZ GALLERY · FRAGMENTS #101', 4.4, 40, cover, False))
print(card('outro_atuona', 'Atuona', 'atuona.xyz // Paradise.js · by Kira Velerevich', 4.2, 56, None, True))
