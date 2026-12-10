"""10 Dec 2026, MORTAL KOMBAT: the bones glitch after the bed scene, free on the laptop (plan 10.120).
Her words: "a short glitch of the still with bones lying on the bed with a red ribbon around them and a katana nearby? - not a
video - just a glitch of the still - no cartoonish, realistic and scary". From the still mkbones1: ~1.2 s of a dying screen:
a slow creep in, sideways tears, red/cyan split, dark flicker, a red-only flash of the ribbon, cut to black noise.
Usage: python bones_glitch.py [still id, default mkbones1]. Reads 01_STILLS/<id>.jpg, writes 02_CLIPS/glitch/glitch_<id>.mp4
(mkbones1 -> glitch_bones.mp4, the first one); refuses to overwrite."""
import subprocess, os, sys
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
SID = sys.argv[1] if len(sys.argv) > 1 else 'mkbones1'
SRC, OUT = f'{R}/01_STILLS/{SID}.jpg', f'{R}/02_CLIPS/glitch'
NAME = 'glitch_bones.mp4' if SID == 'mkbones1' else f'glitch_{SID}.mp4'
if os.path.exists(f'{OUT}/{NAME}'): sys.exit(f'{NAME} exists, nothing written')
BASE = "scale=2112:1188,crop=1920:1080:96+{dx}:54,setsar=1,format=yuv420p"
TEAR = ("split=3[a][b][c];[a]crop=1920:300:0:0[a1];[b]crop=1920:260:0:300,pad=1920:260:0:0[b0];[b0]crop=1920:260:{t}:0,"
        "pad=1920:260:0:0[b1];[c]crop=1920:520:0:560[c1];[a1][b1][c1]vstack=3")
SEGS = [  # (seconds, filter after BASE)
    (0.30, "eq=brightness=-0.04:saturation=0.85,noise=alls=6:allf=t"),
    (0.08, "rgbashift=rh=-22:bh=22:gv=4,noise=alls=40:allf=t,eq=brightness=-0.08"),
    (0.08, TEAR.format(t=140) + ",rgbashift=rh=14:bh=-14,noise=alls=30:allf=t"),
    (0.12, "eq=brightness=-0.55:contrast=1.6,noise=alls=60:allf=t,drawgrid=w=1920:h=3:t=1:c=black@0.6"),
    (0.20, "eq=brightness=-0.02:saturation=0.8,noise=alls=8:allf=t"),
    (0.08, TEAR.format(t=260) + ",colorchannelmixer=gg=0.15:bb=0.15,eq=brightness=-0.15:contrast=1.4"),
    (0.06, "rgbashift=rh=-40:bh=40,noise=alls=70:allf=t,eq=brightness=-0.3"),
    (0.25, "eq=brightness=-0.92,noise=alls=50:allf=t"),
]
parts = []
for i, (d, f) in enumerate(SEGS):
    o = f'{OUT}/_seg{i}.mp4'
    vf = BASE.format(dx=int(i * 4)) + ',' + f
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-framerate', '24', '-t', str(d), '-i', SRC, '-filter_complex', vf,
                    '-r', '24', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', o], check=True)
    parts.append(o)
open(f'{OUT}/_list.txt', 'w').write(''.join(f"file '{p}'\n" for p in parts))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{OUT}/_list.txt', '-c:v', 'libx264', '-crf', '14',
                '-pix_fmt', 'yuv420p', '-r', '24', f'{OUT}/{NAME}'], check=True)
for p in parts: os.remove(p)
os.remove(f'{OUT}/_list.txt')
print('OK', f'{OUT}/{NAME}')
