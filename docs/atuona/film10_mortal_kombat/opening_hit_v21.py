"""14 Dec 2026, MORTAL KOMBAT v21 = opening_hit_v20.py with one change. Elena on v20: the blade "partly eats the word you ... can we do
something about that without destroying all other elements". Kind A only: the slash starts 4 frames earlier, at the end of the black, so the
deep hit lands on Kira's very first frame (was 0.17 s after it), and the ring is gone before "You're", then glows again between the lines.
MORTAL KOMBAT v20 = v19 + an opening hit on Kira's first frame in the rain. Elena: "When actually second part starts,
it starts with a very neutral, mild beginning ... we should not change the soundtrack, but just make this beginning ... impressive,
like slashing, absolutely juicy, cool". v19's mix is kept sample for sample and the hit is laid ON it; the black pause stays silent
(nothing before Kira's first frame); the hit steps down under her poem's voice, which starts ~0.6 s later.
Sounds: the CC0 stems already in our own track (stems/SOURCES.txt) and synthesis. Free, nobody else's recording is added.
  A blade: a sword slash flying left to right, then a deep hit and the tam-tam ringing
  B drums: ta-ta-BOOM on the track's own 118 BPM: frame drums, darbuka, kick, growling bass
  C storm: a thunder crack with a growling low D chord, and the far wail of the track answering
    python opening_hit_v20.py A|B|C preview <out.wav>   (film 78-104 s)      python opening_hit_v20.py A|B|C full"""
import sys, os, subprocess
import numpy as np
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'; M3 = R + '/03_MUSIC/own_track'; SR = 48000; CARDS = 4.4
V19 = f'{M3}/MORTAL_KOMBAT_v19_MIX_ONYX_SMOKE_NOIR_OPENING.wav'; VOICE = R + '/04_VOICE/vo_mk_v12b_paced/mk_1a.mp3'
KIRA = (2123 + 36) / 24 - CARDS; LEN = 7.0; n = int(LEN * SR); u = np.arange(n) / SR; BEAT = 60 / 118
LEAD = 4 / 24; KIRA -= LEAD                              # the hit's own zero: 4 frames before her first frame
kind, what = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(2020)
def ld(p, af=None):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p] + (['-af', af] if af else []) + ['-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
def stem(k, af=None): x = ld(f'{M3}/stems/{k}.mp3', af); return x / np.abs(x).max()
def onset(x, th=.25): return x[max(0, int(np.argmax(np.abs(x).max(1) > th)) - 48):]
def band(x, lo, hi):
    F = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); w = 1 / (1 + (lo / np.maximum(f, 1)) ** 8) / (1 + (f / hi) ** 8)
    return np.fft.irfft(F * w[:, None], len(x), axis=0)
def noise(lo, hi): y = band(rng.standard_normal((n, 2)), lo, hi); return y / np.abs(y).max()
def env(a, d, at=0.): x = u - at; return (np.where(x < 0, 0, np.minimum(np.maximum(x, 0) / a, 1) * np.exp(-np.maximum(x - a, 0) / d)))[:, None]
dry, wet = np.zeros((n, 2)), np.zeros((n, 2))
def put(x, at=0., g=1., w=0.):
    if x.ndim == 1: x = np.repeat(x[:, None], 2, 1)
    k = int(at * SR); m = min(len(x), n - k); dry[k:k + m] += g * x[:m]; wet[k:k + m] += g * w * x[:m]
def boom(at, g, f0=30, drop=60, d=1.3):
    x = np.maximum(u - at, 0); s = np.sin(2 * np.pi * np.cumsum(f0 + drop * np.exp(-x / .12)) / SR)[:, None]
    put(np.tanh(2.2 * env(.003, d, at) * s), 0, g, .15)
    put(np.tanh(4 * env(.002, .13, at) * np.sin(2 * np.pi * 74 * x)[:, None]), 0, .8 * g, .5); put(env(.0005, .014, at) * noise(900, 15000), 0, g, .5)
def braam(at, g, d=1.6):                                     # a growling low D: detuned saws, the filter opens and closes
    y = np.zeros((n, 2)); x = np.maximum(u - at, 0); fc = 350 + 5200 * np.minimum(x / .05, 1) * np.exp(-x / .5)
    for f in (36.71, 73.42, 110.0, 146.83):
        for ch, det in ((0, -.0035), (1, .0035), (0, .0012), (1, -.0012)):
            for k in range(1, 26): y[:, ch] += np.sin(2 * np.pi * k * f * (1 + det) * x + k * ch) / k / np.sqrt(1 + (k * f / fc) ** 4)
    y = np.tanh(2.4 * y / np.abs(y).max()) * env(.02, d, at); put(y, 0, g, .35)
tam = onset(stem('metal_tamtam_423475')); met = onset(stem('metal_hit_echo_413503'))
if kind == 'A':
    # the slash: air cut by the blade (a noise band sweeping up), then the steel singing (inharmonic partials), crossing left to right
    s = np.zeros(n); x = u
    for i, fc in enumerate(np.geomspace(1500, 11000, 14)): s += (np.exp(-((x - .012 * i) / .03) ** 2)[:, None] * noise(fc * .8, fc * 1.3))[:, 0]
    s = s / np.abs(s).max()
    for f in (2093, 2871, 3517, 4409, 5333, 6421, 7907, 9311):
        a = rng.uniform(.5, 1); s += .16 * a * np.minimum(x / .06, 1) ** 2 * np.exp(-x / rng.uniform(.35, .9)) * np.sin(2 * np.pi * f * x * (1 + .004 * np.exp(-x / .1)) + rng.uniform(0, 6))
    p = np.interp(x, [0, .22], [-.85, .6]); put(np.tanh(1.6 * s)[:, None] * np.stack([np.sqrt((1 - p) / 2), np.sqrt((1 + p) / 2)], 1) * 1.4, 0, 1.05, .7)
    boom(.17, 1.25); put(np.tanh(2 * met), .17, .55, .4); put(tam, .17, .9, .3)
elif kind == 'B':
    def drum(k, j=0):
        x = stem(k); m = np.abs(x).max(1); h = 480; e = m[: len(m) // h * h].reshape(-1, h).max(1); i = int(np.argsort(-e)[j]) * h
        y = x[max(0, i - 200): i + int(.9 * SR)].copy(); return y / np.abs(y).max() * np.linspace(1, 0, len(y))[:, None] ** 1.5
    fr, be, da = drum('drum_frame_18inch_548258'), drum('drum_bass_bendir_696751'), drum('drum_darbuka_538253')
    for at, g in ((0, .75), (BEAT / 2, .85), (BEAT, 1.35)):
        put(band(np.tanh(5 * fr), 140, 9000), at, 1.5 * g, .7); put(band(np.tanh(6 * be), 140, 9000), at, 1.6 * g, .6); put(band(np.tanh(3 * da), 250, 12000), at, 1.5 * g, .7)
        put(np.tanh(2 * met[: int(.5 * SR)]) * np.linspace(1, 0, int(.5 * SR))[:, None] ** 2, at, .5 * g, .5); boom(at, .4 * g, 34, 80, .18 if at < BEAT else 1.1)
    braam(BEAT, 1.0, .9); put(tam, BEAT, 1.0, .3)
else:
    boom(0, .75, 27, 50, 1.6); braam(0, 1.3, 1.5); put(tam, 0, .9, .3)
    roll = np.interp(u, np.arange(0, LEN + .1, .07), rng.uniform(.25, 1, len(np.arange(0, LEN + .1, .07))))[:, None]
    put(noise(90, 2600) * roll * env(.005, 1.1), 0, 2.2, .5)                                          # thunder rolling
    for at in (0, .035, .08, .15, .21): put(noise(1200, 14000) * env(.0005, .03, at), 0, rng.uniform(1.3, 2), .8)      # and its crack
    w = stem('voice_wails_25287'); e = np.convolve((w ** 2).mean(1), np.ones(SR) / SR, 'valid')[::4800]; i = int(np.argmax(e)) * 4800
    w = w[i:i + int(3.2 * SR)]; w = w / np.abs(w).max() * np.interp(np.arange(len(w)) / SR, [0, .25, 2, 3.2], [0, 1, .8, 0])[:, None]; put(w, .2, .75, .8)
# one big dark room for all of them
m = int(2.8 * SR); ir = rng.standard_normal((m, 2)) * np.exp(-np.arange(m) / SR / .75)[:, None]; ir = band(ir, 120, 5200); ir /= np.sqrt((ir ** 2).sum(0))
N2 = n + m; rv = np.fft.irfft(np.fft.rfft(wet, N2, axis=0) * np.fft.rfft(ir, N2, axis=0), N2, axis=0)[:n]
# strikes at full force, then falls away before the voice, and only its glow stays
fall = 10 ** (np.interp(u, [0, LEAD + .24, LEAD + .56, LEAD + 1.75, LEAD + 2.3, LEN], [0, 0, -22, -22, -9, -12]) / 20)[:, None]
hit = np.tanh(1.15 * (dry + .3 * rv)) * {'A': .68, 'B': .74, 'C': .6}[kind] * np.interp(u, [0, LEN - 3, LEN], [1, 1, 0])[:, None]
lo = band(hit, 1, 150); hit = lo * fall ** .4 + (hit - lo) * fall       # the deep bass may ring on: it covers no word
# under the voice: found in the mix by matching her poem's own recording, so the hit steps aside exactly when it speaks
z = ld(V19); k = int(round(KIRA * SR)); v = ld(VOICE); seg = z[k:k + 10 * SR].mean(1); vm = v.mean(1); L2 = len(seg) + len(vm)
cc = np.fft.irfft(np.fft.rfft(seg, L2) * np.conj(np.fft.rfft(vm, L2)), L2); lag = int(np.argmax(cc[: 4 * SR]))
vv = np.zeros(n); a = vm[: n - lag]; vv[lag:lag + len(a)] = a; h = int(.02 * SR); e = np.sqrt(np.convolve(vv ** 2, np.ones(h) / h, 'same'))
on = (e > e.max() * .04).astype(float); on = np.array([on[max(0, i - int(.25 * SR)): i + int(.10 * SR)].max() for i in range(0, n, 480)]); on = np.interp(np.arange(n), np.arange(0, n, 480), on)
h = int(.06 * SR); on = np.convolve(on, np.ones(h) / h, 'same')[:, None]; first = int(np.argmax(e > e.max() * .04)) / SR
low = band(hit, 1, 170); hit = low * 10 ** (-5 * on / 20) + (hit - low) * 10 ** (-7 * on / 20)
hit[:48] *= np.linspace(0, 1, 48)[:, None]
out = z.copy(); out[k:k + n] += hit
assert np.array_equal(out[:k], z[:k]) and np.array_equal(out[k + n:], z[k + n:])
rms = lambda x: round(float(20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)), 1); q = lambda x, a, b: rms(x[int(a * SR):int(b * SR)])
print(kind, 'voice starts', round(first, 2), 's after Kira; first 0.6 s: v19', q(z, KIRA, KIRA + .6), 'now', q(out, KIRA, KIRA + .6), '| crash 1st 0.6 s', q(z, 77.3, 77.9), '| black', q(out, KIRA - 1, KIRA),
      '| peak', round(float(np.abs(out[k:k + n]).max()), 2)); sp = np.zeros((n, 2)); sp[:] = vv[:, None]; g = (z[k:k + n].mean(1) @ vv) / (vv @ vv); V = band(sp * g, 300, 4000); H = band(hit, 300, 4000); M = band(z[k:k + n], 300, 4000)
print('  what a phone speaker plays (300+ Hz), first 0.6 s:', q(band(hit, 300, 16000), 0, .6), '; the voice there', q(band(sp * g, 300, 16000), first, first + .5))
for a_, b_ in ((first, first + .5), (first + .5, first + 1), (first + 1, first + 1.5), (first + 3.4, first + 4.2)): print('  speech band', round(a_, 2), 'voice', q(V, a_, b_), 'film', q(M, a_, b_), 'hit', q(H, a_, b_))
print('  hit vs v19 under it, each 0.5 s:', [(round(float(b), 1), float(rms(hit[int(b * SR):int((b + .5) * SR)])), q(z, KIRA + b, KIRA + b + .5)) for b in np.arange(0, 5, .5)])
old = ld(f'{M3}/MORTAL_KOMBAT_v20_MIX_ONYX_OPENING_HIT_A.wav'); o = np.zeros((n, 2)); o[:] = old[k:k + n] - z[k:k + n]; HO = band(o, 300, 6000); V6 = band(sp * g, 300, 6000); H6 = band(hit, 300, 6000)
print('  s after Kira: voice | v20 blade | v21 blade (300-6000 Hz)'); [print('   ', round(float(b - LEAD), 2), q(V6, b, b + .05), '|', q(HO, b, b + .05), '|', q(H6, b, b + .05)) for b in LEAD + np.arange(0, 1.5, .05)]
assert np.array_equal(out[k + n + SR:], old[k + n + SR:])
def save(p, x): subprocess.run(['ffmpeg', '-v', 'error', '-n', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', 'pipe:0', '-c:a', 'pcm_f32le', p], input=x.astype(np.float32).tobytes(), check=True)
if what == 'preview': save(sys.argv[3], out[int((78 - CARDS) * SR): int((104 - CARDS) * SR)])
else:
    O = f'{M3}/MORTAL_KOMBAT_v21_MIX_ONYX_BLADE_WORD_FREE.wav'
    if os.path.exists(O): sys.exit(f'{O} exists, nothing written')
    save(O, out); print('OK', O)
