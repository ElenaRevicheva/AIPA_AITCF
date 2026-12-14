"""14 Dec 2026, MORTAL KOMBAT v19 = v18 after Elena's ear: "smoke noir fits this first part ... But when it finishes, the tiny part of
other soundtrack belonging to another part of the film appears - it should not. And pause between two parts of the film sitting in
this black screen should be little bit longer". An additional version: v17 stays the published and submitted film.
Sound: Smoke Noir sinks to nothing at the hit; the crash and its ring alone (v17's own crash, same loudness) without any old music under
it; then silence; the old music starts with Kira's first frame, never in the black (measured: in v17/v18 a -7 dB hit of it came 0.25 s
before her). From 0.6 s after Kira's first frame: v17 sample for sample, 1.5 s later. Picture: v17's master + 36 frames in the black.
    python smoke_open_v19.py sound | picture"""
import sys, os, json, subprocess
import numpy as np
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'; M3 = R + '/03_MUSIC/own_track'; SR = 48000; D = R + '/render_film_v19'
V18 = f'{M3}/MORTAL_KOMBAT_v18_MIX_ONYX_SMOKE_NOIR_OPENING.wav'; V15 = f'{M3}/MORTAL_KOMBAT_v15_MIX_ONYX_clear.wav'
V16, D16 = f'{M3}/MORTAL_KOMBAT_v16_MIX_ONYX_clear.wav', f'{M3}/MORTAL_KOMBAT_v16_MIX_ONYX_clear_nogl.wav.music_ducked.wav'
V17 = f'{M3}/MORTAL_KOMBAT_v17_MIX_ONYX_clear_FINAL_STRIKE.wav'; OUT = f'{M3}/MORTAL_KOMBAT_v19_MIX_ONYX_SMOKE_NOIR_OPENING.wav'
IMP, CARDS, KIRA, ADD = 77.301667, 4.4, 2123, 36           # impact (sound clock); Kira's first frame in v17's master; frames added to the black
if sys.argv[1] == 'picture':
    # the cursor's whole blink once more (frames 2083-2106: 12 on, 12 off), then 12 more of the dimmed still one (2112, now 2136)
    out = D + '/MORTAL_KOMBAT_v19_MASTER_picture_LOSSLESS.mp4'
    if os.path.exists(out): sys.exit(f'{out} exists')
    os.makedirs(D, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{R}/render_film_v17/MORTAL_KOMBAT_v17_MASTER_picture.mp4', '-an', '-vf',
                    'loop=loop=1:size=24:start=2083,loop=loop=12:size=1:start=2136,setpts=N/(24*TB)', '-r', '24', '-c:v', 'libx264', '-qp', '0', '-preset', 'ultrafast',
                    '-pix_fmt', 'yuv420p', out], check=True); sys.exit('picture OK')
def ld(p, dur=None, af=None):
    raw = subprocess.run(['ffmpeg', '-v', 'error'] + (['-t', str(dur)] if dur else []) + ['-i', p] + (['-af', af] if af else []) + ['-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
if os.path.exists(OUT): sys.exit(f'{OUT} exists, nothing written')
v17, v18, v15, v16 = ld(V17), ld(V18, 90), ld(V15, 90), ld(V16, 90); duck, d16 = ld(V15 + '.music_ducked.wav', 90), ld(D16, 90)
i_ = lambda q: int(round(q * SR)); d = int((IMP - 1.2) * 1000)
sfx = ld(f'{R}/03_MUSIC/sfx/crash_screen_v1.wav', af=f'aresample=48000,aformat=channel_layouts=stereo,adelay={d}|{d},volume=3.2,alimiter=limit=0.95:attack=1:release=60:level=false')
N = i_(90); sfx = np.concatenate([sfx, np.zeros((N, 2))])[:N]
# the crash's own gain in the approved mix, followed in 0.1 s windows (its loudness step rides the volume)
tc, gc, er = [], [], []
for q in np.arange(76.1, 81.9, .1):
    i, j = i_(q), i_(q + .1); m = (sfx + duck)[i:j].ravel(); y = v15[i:j].ravel(); g = (m @ y) / (m @ m)
    tc.append(q + .05); gc.append(g); er.append(10 * np.log10(((y - g * m) ** 2).mean() / (y ** 2).mean()))
print('crash gain', np.round(gc, 2)); print('rebuild error dB: median', round(float(np.median(er)), 1), 'worst', round(float(max(er)), 1), 'at', round(tc[int(np.argmax(er))], 2))
if np.median(er) > -30: sys.exit('STOP: the rebuild is not the approved crash')
# v16's last limiter delays its mix by about a millisecond: find the shift, or the two would not be the same music
i, j = i_(75.0), i_(76.0); lag = max(range(-200, 201), key=lambda L: float((d16[i - L:j - L] * v16[i:j]).sum())); d16 = np.roll(d16, lag, 0); print('shift', lag, 'samples')
g16 = (d16[i:j].ravel() @ v16[i:j].ravel()) / (d16[i:j] ** 2).sum()
print('Smoke Noir rebuilt: gain', round(float(g16), 3), 'error dB', round(float(10 * np.log10(((v16[i:j] - g16 * d16[i:j]) ** 2).mean() / (v16[i:j] ** 2).mean())), 1))
# after the hit: the gain v17 itself gives the crash (0.25 s windows, as pause_v17.py), so the ring is exactly as loud as approved
tc = [q for q in tc if q < 77.5]; gc = gc[:len(tc)]
for q in np.arange(77.6, 81.85, .25):
    i, j = i_(q), i_(q + .25); m = sfx[i:j].ravel(); tc.append(q + .125); gc.append((m @ v17[i:j].ravel()) / (m @ m))
X = ADD / 24; s = i_(X); K = KIRA / 24 - CARDS; n = len(v17) + s; t = np.arange(n) / SR; J = i_(75.5)
out = np.zeros((n, 2)); t9 = t[:N]
# v16's plain mix is Smoke Noir alone here (no voice after 64.4 s); v18 blended towards the old music from 75.6, so it is used only before
smoke = g16 * d16[:N] * np.interp(t9, [IMP - 1.2, IMP - .05], [1, 0])[:, None] ** 1.5
r = float((smoke[J - SR:J] * v18[J - SR:J]).sum() / (smoke[J - SR:J] ** 2).sum()); print('v18 level there x', round(r, 3))
out[:J] = v18[:J]; out[J:N] = (r * smoke + np.interp(t9, tc, gc)[:, None] * sfx)[J:N]
out[i_(82.4):] = 0                                           # nothing in the black
k = i_(K + X); late = np.concatenate([np.zeros((s, 2)), v17]); fade = np.clip((t - (K + X)) / .6, 0, 1)[:, None] ** 2
out[k:] = (late * fade)[k:]
subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', 'pipe:0', '-c:a', 'pcm_f32le', OUT], input=out.astype(np.float32).tobytes(), check=True)
z = ld(OUT); f = i_(K + X + .61); lv = lambda x, q: int(round(20 * np.log10(np.sqrt((x[i_(q):i_(q + .2)] ** 2).mean()) + 1e-9)))
print(f'OK {len(z) / SR:.2f} s; before {J / SR} s equal to v18: {np.abs(z[:J] - v18[:J]).max():.0e}; after Kira equal to v17 1.5 s later: {np.abs(z[f:] - v17[f - s:]).max():.0e}')
print('film second: v18 | v19', [(round(CARDS + q, 1), lv(v18, q) if q < 89 else None, lv(z, q)) for q in np.arange(74.6, 87.4, .4)])
print('Kira appears at film second', round(KIRA / 24 + X, 2))
