"""10 Dec 2026, MORTAL KOMBAT: a short glitch of the old Ule (vmkjet6q) before the new one (plan 10.132).
Her words (between 21:41 and 21:45 UTC): "Кстати, старый Ули тоже был неплох. Его можно сделать гличем. Его можно сделать
кратковременным гличем перед этим новым Уля." Free, on the laptop, ~1.3 s from the old take: his face with the diamond, torn
sideways, red/cyan split, dark flicker, a flash to white, then the new Ule. Writes 02_CLIPS/glitch/glitch_old_ule.mp4 only."""
import subprocess, os, sys
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
SRC, OUT = f'{R}/02_CLIPS/vmkjet6q__venice-kling-o3-pro.mp4', f'{R}/02_CLIPS/glitch'
NAME = 'glitch_old_ule.mp4'
if os.path.exists(f'{OUT}/{NAME}'): sys.exit(f'{NAME} exists, nothing written')
BASE = "scale=1920:1080,setsar=1,format=yuv420p"
TEAR = ("split=3[a][b][c];[a]crop=1920:330:0:0[a1];[b]crop=1920:280:0:330,pad=1920:280:0:0[b0];[b0]crop=1920:280:{t}:0,"
        "pad=1920:280:0:0[b1];[c]crop=1920:470:0:610[c1];[a1][b1][c1]vstack=3")
SEGS = [  # (start s in the old take, seconds, filter)
    (3.4, 0.30, "eq=saturation=0.85,noise=alls=6:allf=t"),
    (3.7, 0.08, "rgbashift=rh=-24:bh=24,noise=alls=40:allf=t"),
    (3.78, 0.08, TEAR.format(t=180) + ",rgbashift=rh=16:bh=-16,noise=alls=30:allf=t"),
    (3.86, 0.10, "eq=brightness=-0.5:contrast=1.6,noise=alls=60:allf=t"),
    (3.96, 0.22, "eq=saturation=0.8,noise=alls=8:allf=t"),
    (4.18, 0.08, TEAR.format(t=300) + ",colorchannelmixer=gg=0.2:bb=0.2,eq=contrast=1.4"),
    (4.26, 0.08, "rgbashift=rh=-44:bh=44,noise=alls=70:allf=t"),
    (4.34, 0.10, "eq=brightness=0.6:contrast=0.4,noise=alls=40:allf=t"),
]
parts = []
for i, (ss, d, f) in enumerate(SEGS):
    o = f'{OUT}/_ou{i}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-t', str(d), '-i', SRC, '-vf', BASE + ',' + f, '-r', '24',
                    '-an', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', o], check=True)
    parts.append(o)
open(f'{OUT}/_oul.txt', 'w').write(''.join(f"file '{p}'\n" for p in parts))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{OUT}/_oul.txt', '-c:v', 'libx264', '-crf', '14',
                '-pix_fmt', 'yuv420p', '-r', '24', f'{OUT}/{NAME}'], check=True)
for p in parts: os.remove(p)
os.remove(f'{OUT}/_oul.txt')
print('OK', f'{OUT}/{NAME}')
