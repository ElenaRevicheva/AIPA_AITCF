"""11 Dec 2026, MORTAL KOMBAT v16: a loud splash on EVERY glitch of the film (her words: "remember the glitches. The glitches
should be mentioned with this sound ... the high volume of the sound, like splashing").
Reads the cut's own clock (as mix_voice.py does), finds every glitch piece, and lays one hit on its first frame:
a gun being reloaded (her words, same evening: "It should be like gun reloading"): the slide racked back (clack), a hiss of
steel, slammed home (chunk), in a small hard room; synthesized metal (ticks + inharmonic partials), numpy, free.
Graded, her worry the same evening ("19 glitches ... it may become noisy and irritating"): only the 4 BIG glitches (the curly
Ule glitch that opens and the one that closes, the cut from the club to the room, the bones) get the full splash; the 14 small
still / melt / print glitches get one dry cocking click, 12 dB lower and a fifth as long, a texture under the voice, not a hit.
Kept silent on purpose: the black hold after the crash (her pause: "when the stone crashes the screen, make a pause, and then
the music continues") and anything within 6 s of the impact; and the closing Nevermore, which has its own quiet.
The layer is added on top of the finished voice+music mix, so the voice duck does not swallow it.
    python glitch_hits.py <cut version> <mix.wav> <mix.plan.json> <out.wav>"""
import sys, os, json, subprocess
import numpy as np
V, MIX, PLAN, OUT = sys.argv[1:5]
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
SR = 48000
rng = np.random.default_rng(1112)
d = lambda p: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
parts = [l.split("'")[1] for l in open(f'{R}/render_rough_cut_{V}/work/list.txt', encoding='utf-8') if l.strip()]
t, pg, ST = 11.5, True, []
for p in parts:
    g = 'glitch' in os.path.basename(p)
    if not pg and not g: t -= 0.6
    ST.append((os.path.basename(p), t, d(p))); t += ST[-1][2]; pg = g
IMP = json.load(open(PLAN, encoding='utf-8'))['impact']

def lp(x, fc):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F / np.sqrt(1 + (f / fc) ** 4), len(x))
def bp(x, lo, hi):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); F[(f < lo) | (f > hi)] = 0; return np.fft.irfft(F, len(x))
# v16 third take, her ear: "I do not like glitches sounds. Can you bring here ... glitches sounds from our approved movie and make
# them sound a little different for different glitches so that the watcher is not irritated with 19 glitches sounding equally."
# So: the approved v15's own glitch sound (own_track.py boom(): the CC0 metal hit, the tam-tam, a long squared fade and a
# reverb send), played from the same recordings, each glitch in its own variation: pitch, length, side, and now and then
# the tam-tam instead of the metal or a reversed swell into the cut. The synthesized reload (second take) is kept in git history.
STEMS = f'{R}/03_MUSIC/own_track/stems'
def stem(name):
    p = next(os.path.join(STEMS, f) for f in os.listdir(STEMS) if f.startswith(name) and f.endswith('.mp3'))
    x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']), np.float32).reshape(-1, 2).astype(np.float64)
    return x / (np.abs(x).max() + 1e-9)
METAL, TAM = stem('metal_hit_echo'), stem('metal_tamtam')
L_ = int(1.2 * SR); IR = np.random.default_rng(5).standard_normal((L_, 2)) * np.exp(-np.arange(L_) / SR / 0.35)[:, None]; IR /= np.sqrt((IR ** 2).sum(0))
def verb(x):                                   # FFT convolution with a short dark room
    n = len(x) + L_; nf = 1 << int(np.ceil(np.log2(n)))
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c], nf) * np.fft.rfft(IR[:, c], nf), nf)[:n] for c in range(2)], 1)
def pan(x, p): return x * np.array([np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)]) * np.sqrt(2)
def boom(src, ratio, secs, p, rev=False):
    x = src[: int(secs * SR * ratio) + 1]
    idx = np.arange(0, len(x) - 1, ratio); x = np.stack([np.interp(idx, np.arange(len(x)), x[:, c]) for c in range(2)], 1)   # re-pitched
    x = x * (np.linspace(1, 0, len(x)) ** 2)[:, None]                                                                         # v15's squared fade
    y = np.concatenate([x, np.zeros((L_, 2))]); w = verb(x[: int(4 * SR)]); y[: len(w)] += 0.35 * w
    if rev:                                       # a reversed swell that ends on the cut, then the hit itself, short
        sw = y[: int(0.9 * SR)][::-1] * np.linspace(0, 1, int(0.9 * SR))[:, None] ** 2
        return pan(y, p), pan(sw, -p)
    return pan(y, p), None
# the variations, walked in order so two glitches in a row never sound alike (ratio = pitch: <1 lower, >1 higher)
SMALL = [(METAL, 1.00, 2.2, -0.3, False), (METAL, 1.19, 1.6, 0.4, False), (TAM, 1.12, 2.4, 0.1, False), (METAL, 0.89, 2.0, -0.5, True),
         (METAL, 1.33, 1.3, 0.5, False), (TAM, 0.94, 2.8, -0.2, False), (METAL, 1.06, 1.8, 0.25, False)]
BIG = {'opening': (METAL, 1.00, 7.0, 0.0, False), 'p_glitch.mp4': (METAL, 0.94, 7.0, 0.0, True), '8a_bones_glitch': (TAM, 0.89, 7.0, 0.0, False),
       'closing': (METAL, 0.84, 7.0, 0.0, True)}

N = int(d(MIX) * SR); L = np.zeros((N, 2)); used = []
for k, (b, s, du) in enumerate(ST):
    if 'glitch' not in b: continue
    if 'black' in b or abs(s - IMP) < 6.0 or 'nevermore' in b: continue
    big = next((v for k_, v in BIG.items() if k_ in b), None)
    if big: v, g = big, 1.0
    else: v, g = SMALL[sum(1 for u in used if u[1] == 'small') % len(SMALL)], 0.75   # v15: the stills at 0.75 of the big ones
    h, sw = boom(*v); i = int(s * SR)
    L[i:i + len(h)] += g * h[: max(0, min(len(h), N - i))]
    if sw is not None: j = i - len(sw); L[max(0, j):i] += g * 0.6 * sw[max(0, -j):]
    used.append((round(s, 2), 'BIG  ' if big else 'small', b, f"{'tam-tam' if v[0] is TAM else 'metal'} pitch x{v[1]} {v[2]} s{' +swell' if v[4] else ''}"))
tmp = OUT + '.layer.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0', tmp], input=L.astype(np.float32).tobytes(), check=True)
# the layer sits at about the crash's own level (crash: volume 3.2 into a 0.95 limiter); one limiter over the sum keeps the peak safe
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', MIX, '-i', tmp, '-filter_complex',
                '[1:a]volume=0.5[g];[0:a][g]amix=inputs=2:normalize=0,alimiter=limit=0.95:attack=1:release=60:level=false',
                '-c:a', 'pcm_f32le', OUT], check=True)
os.remove(tmp)
print(f'OK {OUT}: {len(used)} glitches ({sum(u[1] == "BIG  " for u in used)} big, the rest small, each its own variation; impact {IMP:.2f} kept silent)'); [print('  ', *u) for u in used]
