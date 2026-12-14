"""14 Dec 2026, MORTAL KOMBAT v18, an ADDITIONAL version for Elena (v17 stays the published and submitted film, untouched).
Her word: the first part of the film, until the stone cracks the screen, with Smoke Noir (the track she approved on 11 Dec: "Good,
approved ... I like the melody"); "the rest of the film, let it be as it is".
Sound only: v16's mix (the same voice at the same seconds, Smoke Noir under it) until the music has sunk before the crash, then
v17's own sound, sample for sample: the crash, the pause, all the rest, the final strike, the silence.
    python smoke_open_v18.py measure | build"""
import sys, os, json, subprocess
import numpy as np
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'; M3 = R + '/03_MUSIC/own_track'; SR = 48000
V17, V16 = f'{M3}/MORTAL_KOMBAT_v17_MIX_ONYX_clear_FINAL_STRIKE.wav', f'{M3}/MORTAL_KOMBAT_v16_MIX_ONYX_clear.wav'
OUT = f'{M3}/MORTAL_KOMBAT_v18_MIX_ONYX_SMOKE_NOIR_OPENING.wav'
IMP = 77.301667; J0, J1 = 75.6, 76.0                     # the join: the music is already 12 dB down, the crash sound starts at 76.1
def ld(p, dur=None):
    raw = subprocess.run(['ffmpeg', '-v', 'error'] + (['-t', str(dur)] if dur else []) + ['-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
a, b = ld(V17), ld(V16, 80)
plan = [v for v in json.load(open(V16 + '.plan.json'))['voice'] if v[2] < IMP]
def hp(x): X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < 400) | (f > 4000)] = 0; return np.fft.irfft(X, len(x))
def voice_gain(mix):
    """how loud the narrator is in a mix, stanza by stanza (projection on the recorded voice, 400-4000 Hz)"""
    g = []
    for k, s, e, f in plan:
        v = hp(ld(f).mean(1)); best = 0
        for lag in range(-2400, 2401, 24):
            i = int(int(s * 1000) * SR / 1000) + lag; m = mix[i:i + len(v)].mean(1); g0 = (v @ m) / (v @ v); best = max(best, g0)
        g.append(best)
    return np.array(g)
ga, gb = voice_gain(a), voice_gain(b)
print('voice in v17', np.round(ga, 2), 'in v16', np.round(gb, 2), 'ratio dB', np.round(20 * np.log10(ga / gb), 1))
G = float(np.exp(np.mean(np.log(ga / gb)))); print(f'one gain for the Smoke Noir part: {20 * np.log10(G):+.1f} dB')
# under the voice: the gain that makes the narrator as loud as in v17; between stanzas: 0 dB, so the music alone is as loud as v17's was
tb = np.arange(len(b)) / SR; up = np.zeros(len(b))
for k, s_, e_, f_ in plan: up = np.maximum(up, np.clip(np.minimum((tb - (s_ - .5)) / .4, ((e_ + .6) - tb) / .4), 0, 1))
b = b * (G ** (up - 1))[:, None]                          # multiplied by G below
print('   s  v17  SmokeNoir(after gain)'); 
for q in range(0, 78, 3): print(f'{q:4d} {db(a[q * SR:(q + 3) * SR]):6.1f} {db(G * b[q * SR:(q + 3) * SR]):6.1f}')
if sys.argv[1] == 'build':
    if os.path.exists(OUT): sys.exit(f'{OUT} exists, nothing written')
    t = np.arange(int(J1 * SR)) / SR; w = np.interp(t, [J0, J1], [1, 0])[:, None]; n = len(w)
    out = a.copy(); out[:n] = G * b[:n] * np.sqrt(w) + a[:n] * np.sqrt(1 - w)
    assert np.array_equal(out[n:], a[n:])
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', 'pipe:0', '-c:a', 'pcm_f32le', OUT], input=out.astype(np.float32).tobytes(), check=True)
    z = ld(OUT); print(f'OK {OUT} {len(z) / SR:.2f} s (v17 {len(a) / SR:.2f} s); after {J1} s equal to v17: max diff {np.abs(z[n:] - a[n:]).max():.1e}; peak {np.abs(z[:n]).max():.2f}')
