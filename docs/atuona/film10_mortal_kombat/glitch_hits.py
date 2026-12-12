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
def ring(n, partials, decay, seed, body=0.0):   # one metal part striking another: a noise tick + inharmonic ringing partials
    r = np.random.default_rng(seed); tt = np.arange(n) / SR
    tick = bp(r.standard_normal(n), 2000, 12000) * np.exp(-tt / 0.003)
    y = sum(np.sin(2 * np.pi * f * r.uniform(0.97, 1.03) * tt + r.uniform(0, 6)) * np.exp(-tt / (decay * r.uniform(0.7, 1.3))) for f in partials)
    if body: y += body * np.sin(2 * np.pi * 140 * tt) * np.exp(-tt / 0.04)
    y = 0.9 * tick / (np.abs(tick).max() + 1e-9) + y / (np.abs(y).max() + 1e-9)
    return y * np.minimum(1, tt / 0.0005)
def room(y, seed):                               # a small hard room, so the steel has a place
    r = np.random.default_rng(seed); n = int(0.25 * SR); ir = r.standard_normal(n) * np.exp(-np.arange(n) / SR / 0.05); ir[0] = 6
    out = np.convolve(y, ir)[: len(y) + n]; return out / (np.abs(out).max() + 1e-9)
def soft(seed):                                  # the small glitches: the hammer cocked, one dry click (her: "like gun reloading")
    n = int(0.12 * SR); y = room(ring(n, [2400, 3700, 5200, 7300], 0.018, seed), seed + 1)
    return np.stack([y, np.roll(y, int(0.003 * SR))], 1)
def hit(seed):                                   # the big glitches: the slide racked back (clack), a hiss of steel, slammed home (chunk)
    n = int(0.55 * SR); y = np.zeros(n); tt = np.arange(n) / SR
    a_ = ring(int(0.2 * SR), [1850, 2900, 4300, 6100], 0.035, seed); y[: len(a_)] += 0.8 * a_
    sl = bp(np.random.default_rng(seed + 5).standard_normal(n), 3000, 8000) * np.clip((tt - 0.02) / 0.09, 0, 1) * (tt < 0.13) * 0.12
    y += sl
    k = int(0.15 * SR); b_ = ring(int(0.3 * SR), [700, 1150, 1900, 3200, 4700], 0.06, seed + 2, body=1.2); y[k:k + len(b_)] += b_[: n - k]
    y = room(np.tanh(1.5 * y) / np.tanh(1.5), seed + 3)[:n]
    return np.stack([y, np.roll(y, int(0.005 * SR))], 1) / 1.0

N = int(d(MIX) * SR); L = np.zeros((N, 2)); used = []
for k, (b, s, du) in enumerate(ST):
    if 'glitch' not in b: continue
    if 'black' in b or abs(s - IMP) < 6.0 or 'nevermore' in b: continue
    big = any(x in b for x in ('curly_ule_glitch', 'p_glitch.mp4', 'bones_glitch'))
    h = hit(k) * 0.95 if big else soft(k) * 0.95 * 10 ** (-12 / 20)
    i = int(s * SR); L[i:i + len(h)] += h[: max(0, min(len(h), N - i))]; used.append((round(s, 2), 'BIG  ' if big else 'small', b))
tmp = OUT + '.layer.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0', tmp], input=L.astype(np.float32).tobytes(), check=True)
# the layer sits at about the crash's own level (crash: volume 3.2 into a 0.95 limiter); one limiter over the sum keeps the peak safe
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', MIX, '-i', tmp, '-filter_complex',
                '[1:a]volume=0.55[g];[0:a][g]amix=inputs=2:normalize=0,alimiter=limit=0.95:attack=1:release=60:level=false',
                '-c:a', 'pcm_f32le', OUT], check=True)
os.remove(tmp)
print(f'OK {OUT}: {len(used)} glitches ({sum(u[1] == "BIG  " for u in used)} big splashes, the rest soft; impact {IMP:.2f} kept silent)'); [print('  ', *u) for u in used]
