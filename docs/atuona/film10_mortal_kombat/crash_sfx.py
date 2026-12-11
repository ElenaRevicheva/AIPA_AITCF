"""11 Dec 2026, MORTAL KOMBAT v15: the sound of the stone lovers crushed by the car and the screen breaking (plan 10.151).
Her word: "we should make this sound drastically more solid, more fearful, more scary ... like the watcher feels something is
flowing inside his own screen". Made here from numbers (free, no download, nobody's recording), 48 kHz stereo, in five layers:
  1. dread  (-1.2..0 s): a low rumble and a reversed-noise swell rising into the hit; the music is pulled out under it (mix_voice)
  2. impact (0 s): a sub-bass drop 58 -> 26 Hz, a clipped body thump and a 15 ms crack: felt in the chest more than heard
  3. stone and metal (0..0.6 s): band-passed crunch, decaying
  4. glass (0.03..2 s): a sharp high crack, then hundreds of tinkles thrown left and right, thinning out
  5. the screen itself (0.25..4.5 s): a broken-monitor buzz (50 Hz and its harmonics, bit-crushed, stuttering, dropping out)
     with a whine falling 9 -> 1.5 kHz, wide in stereo: the sound that seems to come from inside the watcher's own device
    python crash_sfx.py <out.wav>          (0 s of the file = 1.2 s before the impact; PRE below)"""
import sys, subprocess
import numpy as np
SR, PRE, LEN = 48000, 1.2, 5.8
rng = np.random.default_rng(1101)
n = int(SR * LEN); t = np.arange(n) / SR - PRE            # t = 0 at the impact
L = np.zeros(n); Rr = np.zeros(n)
def add(sig, pan=0.0):                                    # pan -1 left .. +1 right
    global L, Rr
    L += sig * np.sqrt((1 - pan) / 2); Rr += sig * np.sqrt((1 + pan) / 2)
def env(a, d, start=0.0):                                 # attack a, exponential decay d (s), from `start`
    x = t - start
    return np.where(x < 0, 0, np.minimum(x / max(a, 1e-4), 1) * np.exp(-np.maximum(x - a, 0) / d))
def bandnoise(lo, hi, seed):
    w = np.random.default_rng(seed).standard_normal(n); F = np.fft.rfft(w); f = np.fft.rfftfreq(n, 1 / SR)
    F[(f < lo) | (f > hi)] = 0
    y = np.fft.irfft(F, n); return y / (np.abs(y).max() + 1e-9)

# 1. dread
pre = (t >= -PRE) & (t < 0)
rise = np.where(pre, ((t + PRE) / PRE) ** 2.5, 0)
add(0.55 * rise * np.sin(2 * np.pi * (34 + 6 * rise) * t) * (1 + 0.3 * np.sin(2 * np.pi * 7 * t)))
add(0.35 * rise ** 1.5 * bandnoise(200, 6000, 1), -0.3); add(0.35 * rise ** 1.5 * bandnoise(200, 6000, 2), 0.3)
# 2. impact
ph = 2 * np.pi * np.cumsum(26 + 32 * np.exp(-np.maximum(t, 0) / 0.18)) / SR
add(1.0 * env(0.003, 1.1) * np.sin(ph))
add(np.tanh(4 * env(0.002, 0.12) * np.sin(2 * np.pi * 70 * t)) * 0.7)
add(1.0 * env(0.0005, 0.015) * bandnoise(800, 16000, 3))
# 3. stone and metal
add(0.55 * env(0.004, 0.25) * bandnoise(250, 2200, 4), -0.2); add(0.55 * env(0.004, 0.3) * bandnoise(300, 2600, 5), 0.2)
# 4. glass
add(0.7 * env(0.001, 0.09, 0.03) * bandnoise(3500, 18000, 6), -0.15); add(0.7 * env(0.001, 0.09, 0.035) * bandnoise(3500, 18000, 7), 0.15)
for i in range(420):
    st = 0.04 + rng.exponential(0.35)
    if st > 2.0: continue
    f0, dec, amp = rng.uniform(2600, 9500), rng.uniform(0.015, 0.12), 0.22 * np.exp(-st / 0.6) * rng.uniform(0.4, 1)
    seg = (t >= st) & (t < st + dec * 6)
    s = np.zeros(n); x = t[seg] - st
    s[seg] = amp * np.exp(-x / dec) * np.sin(2 * np.pi * f0 * x + rng.uniform(0, 6.28)) * (1 + 0.5 * np.sin(2 * np.pi * f0 * 1.51 * x))
    add(s, rng.uniform(-0.95, 0.95))
# 5. the screen itself
on = np.clip((t - 0.25) / 0.15, 0, 1) * np.clip((4.5 - t) / 2.2, 0, 1)
hum = sum(np.sign(np.sin(2 * np.pi * 50 * k * t)) / k for k in (1, 2, 3, 5, 7))
hum = np.round(hum * 6) / 6                                # bit-crushed
blocks = np.repeat(rng.random(int(LEN / 0.045) + 2) > 0.28, int(SR * 0.045))[:n]   # stutter and drop-outs
whine = np.sin(2 * np.pi * np.cumsum(1500 + 7500 * np.exp(-np.maximum(t - 0.25, 0) / 0.9)) / SR)
crackle = (rng.random(n) > 0.9985) * rng.standard_normal(n) * 1.5
buzz = on * blocks * (0.16 * hum + 0.07 * whine) + on * 0.5 * crackle * 0.3
add(buzz * (1 + 0.2 * np.sin(2 * np.pi * 0.7 * t)), -0.7); add(np.roll(buzz, int(SR * 0.013)), 0.7)

st = np.stack([L, Rr], 1)
fade = np.clip((LEN - PRE - t) / 0.4, 0, 1); st *= fade[:, None]
st = st / np.abs(st).max()
st = np.tanh(2.6 * st) / np.tanh(2.6) * 0.89   # saturated: denser and louder for the same peak (first take measured 6 dB under the music)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', 'pipe:0', '-c:a', 'pcm_f32le', sys.argv[1]],
               input=st.astype(np.float32).tobytes(), check=True)
print('OK', sys.argv[1], f'{LEN} s, impact at {PRE} s')
