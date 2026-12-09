"""9 Dec 2026, MORTAL KOMBAT piece 4: the sound of the viewer's screen breaking, laid on the finished film (laptop, free).

Her words (22:58-23:00 UTC): "Yes, and make the sound like you suggested of that will make this screen crashed like you
suggest." The one sound she approved downloading: Pixabay "Slow Motion Glass Shatter" by freesound_community (id 6898,
Pixabay licence, no attribution needed), kept in 03_SOUND with its md5 in MANIFEST.md5. A deep thud (a 48 Hz sine with a
fast decay, made here, nothing downloaded) lands on the same frame so the hit is felt, not only heard.

The hit is found, not typed: the white flash of screenbreak_fx.py is the brightest frame in the last third of the film.

python screenbreak_sound.py <final.mp4> <shatter.mp3> <out.mp4>"""
import subprocess, sys, numpy as np

FILM, SFX, OUT = sys.argv[1:4]
probe = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', FILM], capture_output=True, text=True)
dur = float(probe.stdout.strip())
W, H, FPS = 160, 90, 24
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', FILM, '-vf', f'fps={FPS},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
                     capture_output=True).stdout
y = np.frombuffer(raw, np.uint8).reshape(-1, H, W).mean(axis=(1, 2))
start = int(len(y) * 0.55)
jump = np.diff(y[start:])                             # the flash is the biggest jump up in brightness
i = start + 1 + int(np.argmax(jump))
hit = i / FPS
print(f'flash at {hit:.2f}s of {dur:.1f}s (brightness {y[i-1]:.0f} -> {y[i]:.0f})')
assert y[i] > 170 and y[i] - y[i - 1] > 60, 'no white flash found: refusing to guess where the hit is'

ONSET = 0.12                                          # the shatter recording starts sounding 0.12 s in (measured)
d_ms = int(max(0, hit - ONSET) * 1000)
t_ms = int(hit * 1000)
H = hit                                               # the music falls away under the hit, then comes back (tested 9 Dec:
duck = (f"volume='1-0.8*clip((t-{H - 0.25:.3f})/0.1,0,1)*clip(({H + 3.2:.3f}-t)/0.9,0,1)':eval=frame")  # unducked, the shatter was buried)
fc = (f"[0:a]aresample=48000,{duck}[m];[1:a]aresample=48000,volume=4,adelay={d_ms}|{d_ms}[g];"
      f"sine=f=48:d=0.9:sample_rate=48000,volume=6,afade=t=out:st=0.02:d=0.85:curve=exp,aformat=channel_layouts=stereo,adelay={t_ms}|{t_ms}[t];"
      f"[m][g][t]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.95[a]")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', FILM, '-i', SFX, '-filter_complex', fc, '-map', '0:v', '-map', '[a]',
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', OUT], check=True)
print('OK', OUT)
