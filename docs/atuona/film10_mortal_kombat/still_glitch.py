"""11 Dec 2026, MORTAL KOMBAT: her kept stills as short glitches (plan 10.145). Her words, with 11 stills shown from
06_NOT_APPROVED_KEPT/stills_not_taken: "add all those stills with glitches in appropriate places of the film. this is my last
correction. do not shorten or wipe other parts of the film already made". A still shown as a still "is integrated like a
photography and looks unnatural" (her note on v2), so each one lives only as a glitch, in the language of the curly Ule
glitch (old_ule_glitch.py): ~1.5 s, a slow push so it is never frozen, torn sideways, red/cyan split, a dark flicker, a flash.
Writes 02_CLIPS/glitch/glitch_still_<name>.mp4 (the 'glitch' in the name gives it hard cuts in flow_cut.py). Free, laptop.
    python still_glitch.py mk2 mk8a3 ..."""
import subprocess, os, sys
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
SRC, OUT = f'{R}/06_NOT_APPROVED_KEPT/stills_not_taken', f'{R}/02_CLIPS/glitch'
TEAR = ("split=3[a][b][c];[a]crop=1920:330:0:0[a1];[b]crop=1920:280:0:330,pad=1920:280:0:0[b0];[b0]crop=1920:280:{t}:0,"
        "pad=1920:280:0:0[b1];[c]crop=1920:470:0:610[c1];[a1][b1][c1]vstack=3")
SEGS = [  # (seconds, filter): clean, split, tear, dark, clean, tear in one colour, split, flash
    (0.42, "eq=saturation=0.9,noise=alls=6:allf=t"),
    (0.08, "rgbashift=rh=-24:bh=24,noise=alls=40:allf=t"),
    (0.08, TEAR.format(t=180) + ",rgbashift=rh=16:bh=-16,noise=alls=30:allf=t"),
    (0.10, "eq=brightness=-0.5:contrast=1.6,noise=alls=60:allf=t"),
    (0.42, "eq=saturation=0.85,noise=alls=8:allf=t"),
    (0.08, TEAR.format(t=300) + ",colorchannelmixer=gg=0.2:bb=0.2,eq=contrast=1.4"),
    (0.08, "rgbashift=rh=-44:bh=44,noise=alls=70:allf=t"),
    (0.10, "eq=brightness=0.6:contrast=0.4,noise=alls=40:allf=t"),
]
TOTAL = sum(d for d, _ in SEGS)
for name in sys.argv[1:]:
    out = f'{OUT}/glitch_still_{name}.mp4'
    if os.path.exists(out): print('have', out); continue
    # the push: the whole still drifts 1.00 -> 1.06 over the glitch (zoompan on a 2x canvas for smooth motion)
    push = f'{OUT}/_sg_{name}.mp4'
    n = round(TOTAL * 24) + 2
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-i', f'{SRC}/{name}.jpg', '-vf',
                    f"scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160,zoompan=z='1+0.06*on/{n}':"
                    f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s=1920x1080:fps=24,setsar=1,format=yuv420p",
                    '-frames:v', str(n), '-c:v', 'libx264', '-crf', '12', push], check=True)
    parts, t = [], 0.0
    for i, (d, f) in enumerate(SEGS):
        o = f'{OUT}/_sg_{name}_{i}.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.3f}', '-t', str(d), '-i', push, '-vf', f, '-r', '24',
                        '-an', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', o], check=True)
        parts.append(o); t += d
    lst = f'{OUT}/_sg_{name}.txt'
    open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c:v', 'libx264', '-crf', '14',
                    '-pix_fmt', 'yuv420p', out], check=True)
    for p in parts + [push, lst]: os.remove(p)
    print('OK', out)
