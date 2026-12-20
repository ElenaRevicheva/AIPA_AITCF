"""11 Dec 2026, MORTAL KOMBAT v16: three new soundtrack directions, 45 s samples for her ear first (plan 10.153). Her words on
the v15 track: "очень монотонный ... другой вариант, более интересный, такой же атмосферный, такой же для взрослых, такой же
андерграундный, артхаусный, дипхаус, электро ... более насыщенную, дымную". She picks one; then it is laid on the film's clock.
Made the same way as own_track.py (her pick of 11 Dec: our own track, never a generated one): the same 14 CC0 human recordings
(stems/SOURCES.txt) + machines synthesized here (kick, bass, hats, claps, keys), D minor, free, laptop, numpy + ffmpeg.
  A  SMOKE ROOM   - deep house, 120 BPM: a warm rolling bass that breathes with the kick, minor-ninth keys, shuffled hats, the
                    humming cut into chops, dub echoes, tape hiss and vinyl dust: a club at 4 a.m.
  B  IRON NERVE   - dark electro, 124 BPM: a squelching acid bassline whose filter opens and closes, the metal stems as percussion,
                    claps, a gated drone: tension, danger.
  C  OPIUM DUB    - smoky downtempo dub, 90 BPM: a broken swung groove of the hand drums, a deep dub bass, the duduk and the
                    chant floating in long echoes: slow, heavy, hypnotic.
    python music_styles.py <stems dir> <out dir>     -> MK_v16_music_A_smoke_room.mp3, _B_iron_nerve.mp3, _C_opium_dub.mp3"""
import sys, os, subprocess, json, re
import numpy as np
STEMS, OUT = sys.argv[1], sys.argv[2]
SR, LEN = 48000, float(os.environ.get('MS_LEN', 45.0))   # MS_LEN / MS_STYLES / MS_TAG: one style, any length (v16 film sample)
STYLES, TAG = os.environ.get('MS_STYLES', 'ABC'), os.environ.get('MS_TAG', '')
CALM, HITS, OFF = [], [], 0.0
if os.environ.get('MS_CUT'):            # v16 (her pick D, 11 Dec): the whole film, on the film's own clock (as own_track.py reads it)
    RR = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
    _d = lambda p: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
    _parts = [l.split("'")[1] for l in open(f"{RR}/render_rough_cut_{os.environ['MS_CUT']}/work/list.txt", encoding='utf-8') if l.strip()]
    _t, _pg, ST = 11.5, True, []
    for _p in _parts:
        _g = 'glitch' in os.path.basename(_p)
        if not _pg and not _g: _t -= 0.6
        ST.append((os.path.basename(_p), _t)); _t += _d(_p); _pg = _g
    at = lambda k: next((t for b, t in ST if k in b), None) or next(t for b, t in ST if k.replace('t_', 'p_', 1) in b)
    CK = dict(car=at('lotus1'), glitch2=at('p_glitch.mp4'), room=at('8a_heel'), bones=at('8a_bones_glitch'), after=at('t_14b.mp4'),
              jet=at('t_jet'), glitch3=at('curly_ule_glitch_closing'), never=at('nevermore'))
    LEN = _t + 1.0
    # calm = no kick, no hats, no bass: the painting opening, the cut to the room, the breath after the bones, Nevermore and her poem
    CALM = [(0, CK['car'] - 0.3), (CK['glitch2'], CK['room']), (CK['after'], CK['jet'] - 4.0), (CK['glitch3'], LEN)]
    HITS = [(3.45, 'tam'), (6.25, 'tam'), (11.5, 'metal'), (CK['glitch2'], 'metal'), (CK['bones'], 'tam'), (CK['glitch3'], 'metal')]
    OFF = CK['car']                      # the grid: a bar starts exactly on the car
    print('clock', {k: round(v, 2) for k, v in CK.items()}, 'film', round(_t, 2), 'calm', [(round(x, 1), round(y, 1)) for x, y in CALM])
N = int(LEN * SR)
rng = np.random.default_rng(1611)
D3 = 146.83

def ff(name, extra=''):
    p = next(os.path.join(STEMS, f) for f in os.listdir(STEMS) if f.startswith(name) and f.endswith('.mp3'))
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p] + (['-af', extra] if extra else []) + ['-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'])
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.1
semis = lambda k: f'rubberband=pitch={2 ** (k / 12):.6f}'

def bandnoise(n, lo, hi, seed):
    w = np.random.default_rng(seed).standard_normal(n); F = np.fft.rfft(w); f = np.fft.rfftfreq(n, 1 / SR)
    F[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(F, n); return y / (np.abs(y).max() + 1e-9)
def env(n, a, d):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def lowpass(x, fc):                          # FFT brick-ish low-pass with a soft knee (offline, whole buffer)
    F = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR)
    F *= (1 / np.sqrt(1 + (f / fc) ** 4))[:, None] if x.ndim == 2 else 1 / np.sqrt(1 + (f / fc) ** 4)
    return np.fft.irfft(F, len(x), axis=0)

class Mix:
    def __init__(s):
        s.DRY = np.zeros((N, 2)); s.PAD = np.zeros((N, 2)); s.VERB = np.zeros((N, 2)); s.DUB = np.zeros((N, 2)); s.K = np.zeros(N)
    def put(s, bus, x, t, g=1.0, pan=0.0):
        i = int(t * SR)
        if i >= N or i + len(x) <= 0 or i < 0: return
        x = x[: N - i] if x.ndim == 2 else np.repeat(x[: N - i, None], 2, 1)
        L, R = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        getattr(s, bus)[i:i + len(x)] += g * x * np.array([L, R]) * np.sqrt(2)
    def duck(s, t, depth=0.8, rel=0.3):     # the club pump: pads and bass breathe with the kick
        i = int(t * SR); n = int(rel * SR)
        s.K[i:i + n] = np.maximum(s.K[i:i + n], depth * np.linspace(1, 0, len(s.K[i:i + n])) ** 1.6)
    def render(s, dub_time, dub_fb, verb_g, hiss=0.0, dust=0.0, warm=9000):
        pump = (1 - s.K)[:, None]
        L = int(3.2 * SR); tt = np.arange(L) / SR
        IR = rng.standard_normal((L, 2)) * np.exp(-tt * 1.9)[:, None]; IR /= np.sqrt((IR ** 2).sum(0))
        nf = 1 << int(np.ceil(np.log2(N + L)))
        WET = np.stack([np.fft.irfft(np.fft.rfft(s.VERB[:, c], nf) * np.fft.rfft(IR[:, c], nf), nf)[:N] for c in range(2)], 1)
        D = np.zeros((N, 2)); d = int(dub_time * SR); src = s.DUB.copy()
        for k in range(1, 7):                # dub echoes: each repeat darker, ping-pong
            src = lowpass(src, 2600 / k ** 0.5) * dub_fb
            sh = np.zeros((N, 2)); sh[d * k:] = src[: N - d * k]
            D += sh[:, ::-1] if k % 2 else sh
        M = s.DRY + s.PAD * pump + verb_g * WET * (0.6 + 0.4 * pump) + D * (0.7 + 0.3 * pump) + s.DUB
        if hiss: M += hiss * lowpass(np.stack([bandnoise(N, 300, 12000, 7), bandnoise(N, 300, 12000, 8)], 1), 6000) * 0.02
        if dust:
            clicks = (rng.random((N, 2)) > 0.99965) * rng.standard_normal((N, 2)); M += dust * lowpass(clicks, 5000) * 0.6
        M = lowpass(M, warm)
        M = np.tanh(1.4 * M / (np.abs(M).max() + 1e-9)) / np.tanh(1.4) * 0.8
        fade = np.minimum(1, np.arange(N) / (1.5 * SR)) * np.minimum(1, (N - np.arange(N)) / (2.5 * SR))
        return M * fade[:, None]

def keys_note(f, d, bright=1.0):            # a Rhodes-like electric piano: body, bell, slow tremolo
    n = int(d * SR); t = np.arange(n) / SR
    y = (np.sin(2 * np.pi * f * t) * np.exp(-t * 0.9) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 2.5)
         + 0.12 * bright * np.sin(2 * np.pi * 7.1 * f * t) * np.exp(-t * 9))
    return y * (1 + 0.18 * np.sin(2 * np.pi * 4.6 * t)) * np.minimum(1, t / 0.006) * np.minimum(1, (d - t) / 0.08)
def chord(notes, d, g=0.12, bright=1.0):
    return sum(keys_note(D3 * 2 ** (k / 12), d, bright) for k in notes) * g
def pad(notes, d, cut=1400):                # detuned saws through a soft low-pass: the smoke under everything
    n = int(d * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for k in notes:
        f = D3 * 2 ** (k / 12) / 2
        for det in (-0.07, 0.0, 0.08):
            ff_ = f * 2 ** (det / 12)
            y += sum(np.sin(2 * np.pi * h * ff_ * t + h) / h / np.sqrt(1 + (h * ff_ / cut) ** 4) for h in range(1, 14))
    e = np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.0)
    return y * e / (np.abs(y).max() + 1e-9) * 0.5
def kick(kind):
    t = np.arange(int(0.45 * SR)) / SR
    if kind == 'house': f = 48 + 90 * np.exp(-t * 26); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.0); y = np.tanh(1.5 * y)
    elif kind == 'electro': f = 52 + 160 * np.exp(-t * 40); y = np.tanh(3.2 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8)) + 0.3 * bandnoise(len(t), 1500, 9000, 3) * np.exp(-t * 300)
    else: f = 44 + 70 * np.exp(-t * 18); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.2)
    return y / np.abs(y).max()
HAT_C = bandnoise(int(0.06 * SR), 7000, 16000, 11) * env(int(0.06 * SR), 0.001, 0.018)
HAT_O = bandnoise(int(0.30 * SR), 6000, 15000, 12) * env(int(0.30 * SR), 0.002, 0.11)
SHAK = bandnoise(int(0.05 * SR), 4000, 11000, 13) * env(int(0.05 * SR), 0.006, 0.02)
def clap():
    n = int(0.3 * SR); y = np.zeros(n); b = bandnoise(n, 900, 4200, 14)
    for k, g in ((0, 0.7), (0.011, 0.8), (0.022, 1.0)):
        i = int(k * SR); y[i:] += g * b[: n - i] * env(n - i, 0.001, 0.012 if g < 1 else 0.11)
    return y / np.abs(y).max()
def bass(f, d, kind):
    n = int(d * SR); t = np.arange(n) / SR
    if kind == 'deep':                      # round, warm, a touch of growl
        y = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t) + 0.1 * np.sin(2 * np.pi * 3 * f * t)
        y = np.tanh(1.8 * y) * np.minimum(1, t / 0.005) * np.minimum(1, (d - t) / 0.03) * np.exp(-t * 1.5)
    else:                                   # dub: a long round sub that swells
        y = np.sin(2 * np.pi * f * t) * np.minimum(1, t / 0.03) * np.minimum(1, (d - t) / 0.06)
        y += 0.15 * np.tanh(3 * np.sin(2 * np.pi * f * t)) * np.exp(-t * 4)
    return y
def acid(f, d, cut, res=0.9, accent=False):  # the squelch: a saw whose harmonics near the cutoff are lifted (resonance)
    n = int(d * SR); t = np.arange(n) / SR; fc = cut * (1 + (2.2 if accent else 1.2) * np.exp(-t * 14))
    y = np.zeros(n)
    for k in range(1, 40):
        hk = k * f
        if hk > 16000: break
        g = 1 / k / np.sqrt(1 + (hk / fc) ** 6) * (1 + res * 5 * np.exp(-((hk - fc) / (0.18 * fc)) ** 2))
        y += g * np.sin(2 * np.pi * hk * t)
    y = np.tanh(2.6 * y) * np.minimum(1, t / 0.003) * np.minimum(1, (d - t) / 0.01)
    return y / (np.abs(y).max() + 1e-9)
def chops(src, n_, dur_, seed):             # the humming cut into short slices: the vocal chops of a house record
    r = np.random.default_rng(seed); out = []
    for _ in range(n_):
        a = int(r.uniform(2, max(3, len(src) / SR - 2)) * SR); s = src[a:a + int(dur_ * SR)].copy()
        s *= (np.minimum(1, np.arange(len(s)) / (0.01 * SR)) * np.minimum(1, (len(s) - np.arange(len(s))) / (0.05 * SR)))[:, None]
        out.append(s / (np.abs(s).max() + 1e-9))
    return out
def murmur(srcs, seed, n_syl=(3, 7)):   # v16, her ear: the misty woman's voice "with different accents, different words": syllables
    # cut from several human recordings, each re-pitched (resampled), some backwards, strung into a phrase with breaths between:
    # an almost-language, a different one every time, then fogged (low-passed) by the caller's echo and reverb
    r = np.random.default_rng(seed); out = []
    for _ in range(r.integers(*n_syl)):
        x = srcs[r.integers(len(srcs))]; dur = r.uniform(0.11, 0.42); a = int(r.uniform(1, len(x) / SR - 1.5) * SR)
        sy = x[a:a + int(dur * SR * 1.3)].copy(); ratio = r.uniform(0.82, 1.22)
        idx = np.arange(0, len(sy) - 1, ratio); sy = np.stack([np.interp(idx, np.arange(len(sy)), sy[:, c]) for c in range(2)], 1)
        if r.random() < 0.3: sy = sy[::-1]
        e = np.sin(np.pi * np.linspace(0, 1, len(sy))) ** 0.6; sy = sy * e[:, None] / (np.abs(sy).max() + 1e-9)
        out.append(sy * r.uniform(0.6, 1.0)); out.append(np.zeros((int(r.uniform(0.02, 0.16) * SR), 2)))
    y = np.concatenate(out); return lowpass(y, 3400)

def save(M, name):
    raw = M.astype(np.float32).tobytes(); tmp = os.path.join(OUT, name + '.tmp.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0', tmp], input=raw, check=True)
    m = json.loads(re.search(r'\{[^{}]*"input_i"[^{}]*\}', subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af',
        'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr).group(0))
    out = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f"loudnorm=I=-14:TP=-1.5:LRA=11:linear=true:measured_I={m['input_i']}:"
                    f"measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']},aresample=48000",
                    '-c:a', 'libmp3lame', '-b:a', '256k', out], check=True)
    os.remove(tmp); print('OK', out)

os.makedirs(OUT, exist_ok=True)
hum = ff('voice_humming'); humc = ff('voice_humming_cathedral'); cellos = ff('drone_cellos', semis(-7)); duduk = ff('duduk')
chant = ff('voice_chant', semis(3)); metal = ff('metal_hit_echo'); tam = ff('metal_tamtam'); scrape = ff('drone_cello_scrapes')
wails = ff('voice_wails'); darb = ff('drum_darbuka'); frame = ff('drum_frame_18inch'); bendir = ff('drum_bass_bendir')
def slice_hits(x, k=8, low=True):            # human drum hits at their onsets (as own_track.py's hits)
    m = x.mean(1); h = 240; e = np.sqrt(np.convolve(m ** 2, np.ones(h) / h, 'same')[::h] + 1e-12)
    thr = np.median(e) * 3 + 0.02; on = [i for i in range(1, len(e)) if e[i] > thr and e[i - 1] <= thr]
    out = []
    for o in on:
        a = max(0, o * h - 96); s = x[a:a + int(0.3 * SR)].copy()
        if len(s) < int(0.3 * SR): continue
        s *= np.linspace(1, 0, len(s))[:, None] ** 1.5
        sp = np.abs(np.fft.rfft(s.mean(1))); fr = np.fft.rfftfreq(len(s), 1 / SR); cen = (sp * fr).sum() / (sp.sum() + 1e-9)
        out.append((np.abs(s).max(), cen, s / (np.abs(s).max() + 1e-9)))
    sel = [o for o in out if (o[1] < 900) == low] or out
    sel.sort(key=lambda o: -o[0]); return [o[2] for o in sel[:k]]
DOUM, TAK = slice_hits(darb, 6, True), slice_hits(frame, 8, False) + slice_hits(darb, 6, False)

# ---------------- A  SMOKE ROOM: deep house, 120 BPM
if 'A' in STYLES:
  m = Mix(); BPM = 120; B_ = 60 / BPM; BAR = 4 * B_; KK = kick('house'); CL = clap()
  PROG = [[0, 3, 7, 10, 14], [-4, 0, 3, 7, 10], [-7, -2, 2, 5, 9], [-5, -1, 2, 7, 10]]       # Dm9  Bbmaj9  Gm9  A7sus-ish
  BASSL = [[0, None, 0, 12], [-4, None, -4, -2], [-7, None, -7, -5], [-5, None, -5, -3]]        # off-beat, rolling
  CH = chops(hum, 6, 0.42, 5)
  for b in range(int(LEN / BAR)):
      t0 = b * BAR; ch = b % 4; full = 4 <= b < int(LEN / BAR) - 4 and not (12 <= b % 16 < 14)   # breakdown every 16 bars
      m.put('PAD', pad(PROG[ch], BAR + 0.3), t0, 0.55)
      if b >= 2: m.put('PAD', chord(PROG[ch], BAR * 0.9, 0.10), t0 + 0.5 * B_, 2.2, -0.15); m.put('VERB', chord(PROG[ch], BAR * 0.9, 0.05), t0 + 0.5 * B_)
      for q in range(4):
          tb = t0 + q * B_
          if 4 <= b < int(LEN / BAR) - 3 and not (12 <= b % 16 < 14): m.put('DRY', KK, tb, 0.5); m.duck(tb, 0.75, 0.32)
          if b >= 2: m.put('DRY', HAT_O, tb + B_ / 2, 0.5 if full else 0.28, 0.3)
          for s in range(4):
              sw = 0.035 if s % 2 else 0.0      # the shuffle
              if b >= 1: m.put('DRY', SHAK, tb + s * B_ / 4 + sw, (0.3 if s % 2 else 0.16) * (1 if full else 0.6), -0.4)
          if full and q in (1, 3): m.put('DRY', CL, tb, 0.42); m.put('VERB', CL, tb, 0.25)
          if b >= 4:
              k = BASSL[ch][q]
              if k is not None: m.put('PAD', bass(D3 / 4 * 2 ** (k / 12), B_ * 0.42, 'deep'), tb + B_ / 2, 0.22)
      if full and b % 2 == 1:
          c = CH[b % len(CH)]; m.put('DUB', c, t0 + 2.5 * B_, 0.5, 0.4); m.put('DUB', CH[(b + 3) % len(CH)], t0 + 3.75 * B_, 0.38, -0.4)
  m.put('PAD', humc[int(10 * SR):int(19 * SR)] * np.linspace(0, 1, int(9 * SR))[:, None] ** 2, 23.5, 0.5); m.put('VERB', humc[int(10 * SR):int(19 * SR)], 23.5, 0.25)
  save(m.render(0.75 * B_, 0.45, 0.6, hiss=1.0, dust=1.0, warm=15000), 'MK_v16_music_A_smoke_room' + TAG)

# ---------------- B  IRON NERVE: dark electro, 124 BPM
if 'B' in STYLES:
  m = Mix(); BPM = 124; B_ = 60 / BPM; BAR = 4 * B_; KK = kick('electro'); CL = clap()
  ACID = [0, 0, 12, 0, 1, 0, 10, 0, 0, 13, 0, 12, 3, 0, 1, -2]   # 16 steps, D Phrygian (the flat second = the danger)
  ACC = {2, 6, 9, 12}
  MH = slice_hits(metal, 6, False) + slice_hits(tam, 4, True)
  for b in range(int(LEN / BAR)):
      t0 = b * BAR; full = 2 <= b < 20 and not (13 <= b < 15)
      cut = 300 + 1700 * (0.5 - 0.5 * np.cos(2 * np.pi * b / 8))      # the filter breathes over 8 bars
      m.put('PAD', cellos[int(b * BAR * SR) % (len(cellos) - int(BAR * SR)):][: int(BAR * SR)], t0, 0.2)
      for q in range(4):
          tb = t0 + q * B_
          if full or b >= 15: m.put('DRY', KK, tb, 0.55); m.duck(tb, 0.6, 0.22)
          if full and q in (1, 3): m.put('DRY', CL, tb, 0.5); m.put('VERB', CL, tb, 0.3)
          for s in range(4):
              if b >= 1: m.put('DRY', HAT_C, tb + s * B_ / 4, 0.38 if s == 2 else 0.2, 0.25)
      if b >= 3:
          for st in range(16):
              k = ACID[st]
              if (b >= 13 and b < 15) and st % 2: continue
              m.put('DRY', acid(D3 / 2 * 2 ** (k / 12), B_ / 4 * 0.9, cut, 0.95, st in ACC), t0 + st * B_ / 4, 0.32 if st in ACC else 0.24, 0.1)
      if b % 2 == 0 and b >= 2:
          m.put('DUB', MH[b % len(MH)], t0 + 3.5 * B_, 0.35, -0.5); m.put('VERB', MH[(b + 1) % len(MH)], t0 + 1.75 * B_, 0.3)
      if b in (12, 13): m.put('PAD', scrape[int(4 * SR):int(4 * SR + BAR * SR)], t0, 0.6)
  save(m.render(0.375 * B_, 0.4, 0.55, hiss=0.4, dust=0.0, warm=16000), 'MK_v16_music_B_iron_nerve')

# ---------------- C  OPIUM DUB: smoky downtempo dub, 90 BPM
if 'C' in STYLES:
  m = Mix(); BPM = 90; B_ = 60 / BPM; BAR = 4 * B_; KK = kick('dub'); CL = clap()
  DUBL = [(0, 0.0, 1.4), (0, 1.5, 0.4), (-2, 2.0, 0.9), (3, 3.0, 0.5), (-4, 3.5, 0.45)]   # (semitone, beat, length in beats)
  for b in range(int(LEN / BAR)):
      t0 = b * BAR; full = 1 <= b < 15 and b != 9
      m.put('PAD', pad([0, 3, 7] if b % 2 == 0 else [-4, 0, 3], BAR + 0.4, 900), t0, 0.45)
      if full:
          m.put('DRY', KK, t0, 0.5); m.put('DRY', KK, t0 + 2.5 * B_, 0.38); m.duck(t0, 0.5, 0.4); m.duck(t0 + 2.5 * B_, 0.4, 0.4)
          m.put('DRY', CL * 0.0 + DOUM[b % len(DOUM)].mean(1), t0 + 2 * B_, 0.6)                  # the backbeat on the darbuka's doum
          m.put('DUB', DOUM[(b + 2) % len(DOUM)].mean(1), t0 + 2 * B_, 0.18)
          for s in range(8):
              sw = 0.06 if s % 2 else 0.0         # the heavy swing
              m.put('DRY', TAK[(b * 8 + s) % len(TAK)].mean(1), t0 + s * B_ / 2 + sw, 0.5 if s % 2 else 0.32, 0.35 if s % 2 else -0.35)
          for k, bt, ln in DUBL:
              m.put('PAD', bass(D3 / 4 * 2 ** (k / 12), ln * B_, 'dub'), t0 + bt * B_, 0.2)
      if b in (2, 6, 10, 13):
          a = {2: 3, 6: 14, 10: 25, 13: 36}[b]
          m.put('DUB', duduk[int(a * SR):int((a + 4.5) * SR)], t0 + 0.5 * B_, 1.3, 0.2); m.put('VERB', duduk[int(a * SR):int((a + 4.5) * SR)], t0 + 0.5 * B_, 0.3)
      if b in (4, 11):
          m.put('DUB', chant[int(5 * SR):int(10 * SR)], t0, 0.9, -0.3)
      if b in (0, 9): m.put('VERB', tam[: int(5 * SR)], t0, 0.25)
  save(m.render(0.75 * B_, 0.55, 0.7, hiss=1.2, dust=1.4, warm=11000), 'MK_v16_music_C_opium_dub')

# ---------------- D  SMOKE NOIR: A made darker (her ear on A's film sample, 11 Dec: "too joyful ... make it darker, more
#                  atmospheric"). The same deep-house body at 118, but nothing bright: no Rhodes bell, no ninth chords, no
#                  claps, no shuffle. A D-minor / E-flat Phrygian shadow, the cello floor under everything, a ghost of low keys
#                  only inside the reverb, the cathedral humming cut into slow chops in the echo, metal far away, long dark tail.
if 'D' in STYLES:
  m = Mix(); BPM = 118; B_ = 60 / BPM; BAR = 4 * B_; KK = kick('house'); OFF = OFF % BAR if OFF else 0.0; NB = int((LEN - OFF) / BAR)
  PROGD = [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]]                     # Dm  Eb  Dm  Bbm/C: the flat second = unease
  BASSD = [[0, None, 0, 1], [1, None, 1, 0], [0, None, 0, 3], [-2, None, -2, 0]]
  CHD = [murmur([humc, hum, chant, wails], 700 + k) for k in range(64)]   # v16: murmured phrases, never the same twice
  fl = lowpass(np.concatenate([cellos] * (int(np.ceil(N / len(cellos))) + 1))[:N], 1300); m.put('PAD', fl, 0, 0.3)   # the floor; low-passed: the cello recording's own hiss read as rain (her ear, 11 Dec)
  for b in range(NB):
      t0 = OFF + b * BAR; ch = (b // 2) % 4; brk = 12 <= b % 16 < 14; calm = any(x <= t0 + 0.05 < y for x, y in CALM); full = 4 <= b < NB - 4 and not brk and not calm
      m.put('PAD', pad(PROGD[ch], BAR + 0.3, 650), t0, 0.5)
      if b >= 2 and b % 2 == 0: m.put('VERB', chord([k - 12 for k in PROGD[ch]], BAR * 1.8, 0.10, 0.0), t0 + 0.5 * B_, 1.6)
      for q in range(4):
          tb = t0 + q * B_
          if 4 <= b < NB - 3 and not brk and not calm: m.put('DRY', KK, tb, 0.5); m.duck(tb, 0.7, 0.34)
          if b >= 2 and not calm: m.put('DRY', HAT_C, tb + B_ / 2, 0.28 if full else 0.12, 0.3)
          for s in (1, 3):
              if full: m.put('DRY', SHAK, tb + s * B_ / 4, 0.06, -0.4)
          if full and q == 3 and b % 2: m.put('DRY', TAK[b % len(TAK)].mean(1), tb, 0.3, 0.2); m.put('VERB', TAK[b % len(TAK)].mean(1), tb, 0.3)
          if b >= 4 and not brk and not calm:
              k = BASSD[ch][q]
              if k is not None: m.put('PAD', bass(D3 / 4 * 2 ** (k / 12), B_ * 0.45, 'deep'), tb + B_ / 2, 0.24)
      if full and b % 4 == 0: m.put('DUB', CHD[(b // 4) % len(CHD)], t0 + 1.5 * B_, 0.42, 0.3 - 0.6 * ((b // 4) % 2)); m.put('VERB', CHD[(b // 4) % len(CHD)], t0 + 1.5 * B_, 0.35)
      if full and b % 4 == 2: m.put('DUB', metal[: int(1.5 * SR)], t0 + 3.5 * B_, 0.25, -0.5)
      if brk and b % 16 == 12: m.put('PAD', scrape[int(4 * SR):int(4 * SR + 2 * BAR * SR)], t0, 0.6); m.put('VERB', tam[: int(5 * SR)], t0, 0.3)
      if b % 16 == 8: m.put('DUB', chant[int(5 * SR):int(10 * SR)], t0, 0.45, -0.3)
      if calm and b % 4 == 1: m.put('VERB', CHD[(b // 4 + 32) % len(CHD)], t0, 0.38, 0.3); m.put('DUB', CHD[(b // 4 + 40) % len(CHD)], t0 + 2 * B_, 0.28, -0.3)   # the humming, far away
  for th, kind in HITS: m.put('DRY', (tam if kind == 'tam' else metal)[: int(5 * SR)] * np.linspace(1, 0, int(5 * SR))[:, None] ** 2, th, 0.5); m.put('VERB', (tam if kind == 'tam' else metal)[: int(3 * SR)], th, 0.3)
  save(m.render(0.75 * B_, 0.6, 0.95, hiss=0.25, dust=0.3, warm=7500), 'MK_v16_music_D_smoke_noir' + TAG)   # her ear: the hiss + dust "rain" was too loud (1.3 / 1.2)

# ---------------- E  VELVET CONFESSION (19 Dec 2026, the poem #082 INTRO; her words: "seductive striptease underground aesthetic",
#                  a mid-90s orchestral trip-hop confession; a style, never another song's melody). 96 BPM, D Hijaz (D Eb F# G A Bb C:
#                  the eastern minor with the augmented second), a laid-back broken beat (kick on 1, the "a" of 2 and the "and" of 3,
#                  a dry snare with a darbuka doum on 2 and 4, swung hats), a slinky syncopated bass, a bowed string section that
#                  swells and sings a slow eastern hook, the duduk and the women's humming as breath. Laid on the INTRO's own clock
#                  (MS_INTRO = the part boundaries in seconds): the doll opens on strings and breath, the groove grows under the
#                  pole dance, full on the staircase, a heartbeat under the museum kiss, soft at the window, heaviest on the hooks,
#                  breath and sea in the salon, the groove tape-stuttered on the A glitch, the last hit on the couples, a long tail.
def strings_note(f, d, g=1.0, att=0.35, vib=5.4):     # a bowed section: 7 detuned voices, delayed vibrato, soft bow attack
    n = int(d * SR); t = np.arange(n) / SR; y = np.zeros(n)
    vd = np.minimum(1, t / 0.6) * 0.0045 * f
    for j, det in enumerate((-0.11, -0.06, -0.02, 0.0, 0.03, 0.07, 0.12)):
        ff_ = f * 2 ** (det / 12); ph = 2 * np.pi * np.cumsum(ff_ + vd * np.sin(2 * np.pi * (vib + 0.17 * j) * t + j)) / SR
        y += sum(np.sin(h * ph + j * h) / h / np.sqrt(1 + (h * ff_ / 2400) ** 4) for h in range(1, 16))
    e = np.minimum(1, t / att) ** 1.5 * np.minimum(1, (d - t) / 0.35)
    return y * e / 7 * 0.32 * g
def snare():
    n = int(0.35 * SR); t = np.arange(n) / SR
    y = 0.8 * bandnoise(n, 180, 7000, 21) * np.exp(-t * 16) + 0.6 * np.sin(2 * np.pi * 186 * t) * np.exp(-t * 28)
    return np.tanh(1.6 * y) / 1.2
if 'E' in STYLES:
  BPM = 96; B_ = 60 / BPM; BAR = 4 * B_
  TB = [float(x) for x in os.environ.get('MS_INTRO', '0,19.583,59.333,70.167,81.792,97.792,101.792,105.792,108.792').split(',')]
  LEN = TB[-1] + 3.5; N = int(LEN * SR)
  sec = lambda t: max(i for i in range(len(TB) - 1) if TB[i] <= t + 1e-6) if t < TB[-1] else len(TB) - 2
  m = Mix(); KK = kick('dub'); SN = snare(); A4 = D3 * 2
  CHE = [[0, 4, 7], [1, 5, 8], [-7, -4, 0], [0, 4, 7]]                 # D  Eb  Gm  D : the Hijaz colour
  HOOK = [[(7, 1.5), (8, .5), (7, 1), (4, 1), (5, 1.5), (4, .5), (1, 2), (4, 1), (5, 1), (7, 1), (8, 1), (7, 3), (None, 1)],
          [(12, 1.5), (10, .5), (8, 1), (7, 1), (8, 1.5), (7, .5), (4, 2), (5, 1), (4, 1), (1, 1), (4, 1), (0, 4)]]
  BASSE = [(0, 0, .7), (0, 1.5, .35), (12, 2, .3), (0, 2.5, .4), (1, 3, .4), (-2, 3.5, .45)]   # (semitone, beat, beats)
  MUR = [murmur([humc, hum, chant], 900 + k) for k in range(40)]
  # the level of each element per part: 0 doll, 1 staircase, 2 museum, 3 window, 4 hooks, 5 salon, 6 glitch, 7 couples
  DRUM = [0.0, 1.0, 0.0, 0.55, 1.0, 0.0, 1.0, 1.0]; BASSG = [0.5, 1.0, 0.35, 0.7, 1.0, 0.0, 1.0, 1.0]; STR = [0.8, 0.85, 1.0, 0.7, 1.15, 1.0, 0.6, 1.1]
  if len(TB) > 9:                    # 19 Dec, the finale added (her word): 8 = the run (full), 9 = the closing pole dance (full, strings up)
      n_ = len(TB) - 10                # v5 (her order, 19 Dec): 8 = the closing dance, 9 = the run, 10 = the last still (drums out)
      # v6 (20 Dec): 11 = her Apocalipsed full screen, the film's last image: no drums, no bass, the strings alone ring it out
      DRUM += [0.85, 1.0, 0.0, 0.0][:n_ + 1] if n_ >= 2 else [1.0, 0.85]; BASSG += [1.0, 1.0, 0.3, 0.0][:n_ + 1] if n_ >= 2 else [1.0, 1.0]
      STR += [1.2, 1.1, 1.3, 0.9][:n_ + 1] if n_ >= 2 else [1.1, 1.2]
  NB = int(LEN / BAR) + 1
  for b in range(NB):
      t0 = b * BAR; s = sec(t0); ch = (b // 2) % 4
      if t0 >= TB[-1]: break
      m.put('PAD', strings_note(D3 * 2 ** (CHE[ch][0] / 12) / 2, BAR + 0.4, 0.7 * STR[s]), t0, 1.0, -0.2)      # the low section
      for k in CHE[ch][1:]: m.put('PAD', strings_note(D3 * 2 ** (k / 12), BAR + 0.4, 0.45 * STR[s]), t0, 1.0, 0.25)
      m.put('VERB', strings_note(D3 * 2 ** (CHE[ch][1] / 12), BAR, 0.4 * STR[s]), t0, 0.6)
      if b % 4 == 0 and (s in (1, 3, 4, 7, 8, 9) or (s == 0 and b >= 4)):                                   # the hook, 4 bars long
          tt = t0
          for k, d in HOOK[(b // 4) % 2]:
              if k is not None:
                  x = strings_note(A4 * 2 ** (k / 12), d * B_ + 0.25, 0.55 * STR[s], att=0.18)
                  m.put('DRY', x, tt, 0.9, 0.1); m.put('VERB', x, tt, 0.45)
              tt += d * B_
      ba = BASSG[s] if not (s == 0 and t0 < 5.0) else 0.0
      for k, bt, ln in BASSE:
          if ba: m.put('PAD', bass(D3 / 4 * 2 ** ((k + CHE[ch][0]) / 12), ln * B_, 'deep'), t0 + bt * B_ + (0.025 if bt % 1 else 0), 0.26 * ba)
      for q in range(4):
          tb = t0 + q * B_; sq = sec(tb); dg = DRUM[sq] if not (sq == 0 and tb >= 9.8) else 0.55
          if sq == 2: m.put('DRY', KK, tb, 0.42) if q in (0, 2) else None; m.put('DRY', KK, tb + 0.22, 0.25) if q in (0, 2) else None   # the heartbeat
          if not dg: continue
          if q == 0: m.put('DRY', KK, tb, 0.55 * dg); m.duck(tb, 0.35, 0.3)
          if q == 1: m.put('DRY', KK, tb + 0.75 * B_, 0.42 * dg)
          if q == 2: m.put('DRY', KK, tb + 0.5 * B_, 0.48 * dg); m.duck(tb + 0.5 * B_, 0.3, 0.3)
          if q in (1, 3) and dg > 0.6: m.put('DRY', SN, tb, 0.42 * dg); m.put('VERB', SN, tb, 0.22 * dg); m.put('DRY', DOUM[q % len(DOUM)].mean(1), tb, 0.35 * dg)
          for st in range(4):
              sw = 0.045 if st % 2 else 0.0
              m.put('DRY', HAT_C, tb + st * B_ / 4 + sw, (0.22 if st == 2 else 0.11) * dg, 0.3)
          if q == 3 and b % 2: m.put('DRY', TAK[b % len(TAK)].mean(1), tb + 0.5 * B_, 0.3 * dg, -0.3)
      if s in (0, 2, 5) and b % 2 == 0: m.put('DUB', MUR[b % len(MUR)], t0 + 1.5 * B_, 0.45, 0.3 - 0.6 * (b % 4 == 0)); m.put('VERB', MUR[b % len(MUR)], t0 + 1.5 * B_, 0.4)
      if s in (1, 3) and b % 6 == 3:
          a = [3, 14, 25, 36][(b // 6) % 4]; m.put('DUB', duduk[int(a * SR):int((a + 4.0) * SR)], t0 + 0.5 * B_, 1.1, 0.2); m.put('VERB', duduk[int(a * SR):int((a + 4.0) * SR)], t0 + 0.5 * B_, 0.3)
  for th in (TB[4], TB[7]) + tuple(TB[9:len(TB) - 1]): m.put('DRY', tam[: int(5 * SR)] * np.linspace(1, 0, int(5 * SR))[:, None] ** 2, th, 0.5); m.put('VERB', tam[: int(4 * SR)], th, 0.35)
  for th in (TB[1], TB[2], TB[6]): m.put('DRY', metal[: int(2 * SR)], th, 0.3); m.put('VERB', metal[: int(2 * SR)], th, 0.25)
  sea = lowpass(np.stack([bandnoise(int(5 * SR), 60, 3000, 31), bandnoise(int(5 * SR), 60, 3000, 32)], 1), 900) * np.sin(np.pi * np.linspace(0, 1, int(5 * SR)))[:, None] ** 2
  m.put('PAD', sea, TB[5] - 0.5, 0.35)
  FIN = TB[8] if len(TB) > 9 else TB[7]
  m.put('DRY', strings_note(D3, LEN - FIN, 0.9, att=0.05 if FIN == TB[7] else 0.8), FIN, 1.0); m.put('VERB', strings_note(D3 * 2, LEN - FIN, 0.6, att=0.05 if FIN == TB[7] else 0.8), FIN, 0.8)   # the last chord rings out
  M = m.render(0.75 * B_, 0.45, 0.8, hiss=0.3, dust=0.5, warm=11000)
  # the A glitch: the groove tape-stuttered on the glitch's own bursts (its energy curve), clean in its first 0.25 s and last 0.6 s
  g0, g1 = TB[6], TB[7]; src = M[int((g0 - BAR / 2) * SR):int(g0 * SR)].copy(); r = np.random.default_rng(82); t = g0 + 0.25
  while t < g1 - 0.6:
      u = t - g0; en = max(a * np.exp(-((u - c) / w) ** 2) for c, w, a in [(0.45, .1, .7), (0.95, .12, .9), (1.65, .35, 1.), (2.35, .1, .8), (2.85, .14, .95), (3.2, .12, 1.)])
      L = int(SR * (B_ / 8 if en > 0.6 else B_ / 4)); i = int(t * SR)
      if en > 0.3:
          a = int(r.integers(0, len(src) - L)); piece = src[a:a + L] * np.linspace(1, 0.85, L)[:, None]
          if r.random() < 0.3 * en: piece = piece[::2].repeat(2, 0)[:L]           # an octave-down tape drop
          M[i:i + L] = M[i:i + L] * (1 - en) + piece * en
      t += L / SR
  save(M, 'ATUONA_082_INTRO_music_E_velvet_confession' + TAG)


# ---------------- F  AFTER HOURS ON THE STAIRCASE and G  HEARTBEAT AND HAMMER (19 Dec 2026, the #082 INTRO; her words: "we also should
#                  create a couple more soundtracks so that music is not the same all over the film"). Same key as E (D Hijaz) so the
#                  three tracks cross-fade into each other; each is rendered on the INTRO's whole clock (MS_INTRO) and the mix takes
#                  its own window: E the doll + the salon to the end, F the staircase / fire / moon dance, G the museum / window / hooks.
#   F  dark electro-house, 112 BPM: a four-on-the-floor kick that pumps everything, an off-beat octave bass, a Hijaz 16th arpeggio in
#      the dub echo, ticking hats; the women's murmur in the echo, the chant over the moon dance, the arpeggio an octave up there.
#   G  slow ritual, 72 BPM = a resting heart: under the museum kiss only the heartbeat, a clock tick, the cello floor and the humming;
#      at the window the frame drums and the duduk; on the hooks the drums double, a metal hammer on 2 and 4, the strings rise.
if 'F' in STYLES or 'G' in STYLES:
  TB = [float(x) for x in os.environ.get('MS_INTRO', '0,19.583,59.333,70.167,81.792,97.792,101.792,105.792,108.792').split(',')]
  LEN = TB[-1] + 3.5; N = int(LEN * SR)
  CHE = [[0, 4, 7], [1, 5, 8], [-7, -4, 0], [0, 4, 7]]
if 'F' in STYLES:
  m = Mix(); BPM = 112; B_ = 60 / BPM; BAR = 4 * B_; KK = kick('house'); CL = clap()
  ARP = [0, 4, 7, 8, 12, 8, 7, 4]; MURF = [murmur([humc, hum, chant], 1300 + k) for k in range(24)]
  cel = lowpass(np.concatenate([cellos] * (int(np.ceil(N / len(cellos))) + 1))[:N], 1100); m.put('PAD', cel, 0, 0.25)
  for b in range(int(LEN / BAR) + 1):
      t0 = b * BAR; ch = (b // 2) % 4; moon = t0 >= 39.2; r0 = CHE[ch][0]
      if t0 >= LEN: break
      m.put('PAD', strings_note(D3 * 2 ** (r0 / 12) / 2, BAR + 0.3, 0.5), t0, 1.0, -0.2)
      for q in range(4):
          tb = t0 + q * B_
          m.put('DRY', KK, tb, 0.52); m.duck(tb, 0.75, 0.3)
          m.put('PAD', bass(D3 / 4 * 2 ** (r0 / 12) * (2 if q % 2 else 1), B_ * 0.4, 'deep'), tb + B_ / 2, 0.26)
          if q in (1, 3): m.put('DRY', CL, tb, 0.22); m.put('VERB', CL, tb, 0.15)
          for st in range(4): m.put('DRY', HAT_C, tb + st * B_ / 4 + (0.02 if st % 2 else 0), 0.24 if st == 2 else 0.12, 0.3)
          if q % 2: m.put('DRY', HAT_O, tb + B_ / 2, 0.12, -0.3)
      if b % 8 >= 2:
          for st in range(16):
              k = ARP[st % 8] + r0 + (12 if moon else 0)
              x = keys_note(D3 * 2 * 2 ** (k / 12), B_ / 4 * 1.6, 1.6) * 0.12
              m.put('DUB', x, t0 + st * B_ / 4, 0.55 if st % 4 == 0 else 0.32, 0.25 if st % 2 else -0.25)
      if b % 4 == 1: m.put('DUB', MURF[b % len(MURF)], t0 + 1.5 * B_, 0.4, 0.3); m.put('VERB', MURF[b % len(MURF)], t0 + 1.5 * B_, 0.35)
      if moon and b % 8 == 0: m.put('DUB', chant[int(5 * SR):int(11 * SR)], t0, 0.5, -0.3); m.put('VERB', chant[int(5 * SR):int(11 * SR)], t0, 0.3)
  m.put('DRY', metal[: int(2 * SR)], 39.2, 0.3); m.put('VERB', tam[: int(4 * SR)], 39.2, 0.3)
  save(m.render(0.75 * B_, 0.5, 0.7, hiss=0.3, dust=0.3, warm=12000), 'ATUONA_082_INTRO_music_F_after_hours' + TAG)
if 'G' in STYLES:
  m = Mix(); BPM = 72; B_ = 60 / BPM; BAR = 4 * B_; KK = kick('dub')
  MURG = [murmur([humc, hum, wails], 1700 + k) for k in range(24)]
  cel = lowpass(np.concatenate([cellos] * (int(np.ceil(N / len(cellos))) + 1))[:N], 1300); m.put('PAD', cel, 0, 0.4)
  for b in range(int(LEN / BAR) + 1):
      t0 = b * BAR; ch = (b // 2) % 4; r0 = CHE[ch][0]
      if t0 >= LEN: break
      kiss, window, hooks = t0 < TB[3], TB[3] <= t0 < TB[4], t0 >= TB[4]
      grow = min(1, max(0, (t0 - TB[4]) / (TB[5] - TB[4]))) if hooks else 0
      for k in CHE[ch]: m.put('PAD', strings_note(D3 * 2 ** (k / 12) / (2 if k == r0 else 1), BAR + 0.4, (0.35 if kiss else 0.45) + 0.5 * grow), t0, 1.0, 0.2 if k != r0 else -0.2)
      for q in range(4):
          tb = t0 + q * B_
          m.put('DRY', KK, tb, 0.5); m.put('DRY', KK, tb + 0.24, 0.3)                       # the heart: lub-dub on every beat
          m.put('DRY', TAK[q % len(TAK)].mean(1), tb + B_ / 2, 0.14 if kiss else 0.0)      # the clock's tick
          if window or hooks:
              for e8 in range(2):
                  m.put('DRY', TAK[(b * 8 + q * 2 + e8) % len(TAK)].mean(1), tb + e8 * B_ / 2 + (0.05 if e8 else 0), (0.35 if e8 else 0.22) * (1 + grow), 0.3 if e8 else -0.3)
              if q in (0, 2): m.put('DRY', DOUM[q % len(DOUM)].mean(1), tb, 0.45 * (1 + 0.6 * grow))
              m.put('PAD', bass(D3 / 4 * 2 ** (r0 / 12), B_ * 0.9, 'dub'), tb, 0.2) if q == 0 else None
          if hooks and q in (1, 3):
              m.put('DRY', metal[: int(1.2 * SR)] * np.linspace(1, 0, int(1.2 * SR))[:, None], tb, 0.25 + 0.4 * grow, 0.2)
              m.put('VERB', metal[: int(1.2 * SR)], tb, 0.2 + 0.2 * grow)
          if hooks and grow > 0.5:
              for st in (1, 3): m.put('DRY', TAK[(b + st) % len(TAK)].mean(1), tb + st * B_ / 4, 0.25 * grow, 0.4)
      if kiss and b % 2 == 0: m.put('DUB', MURG[b % len(MURG)], t0 + B_, 0.4, 0.3); m.put('VERB', MURG[b % len(MURG)], t0 + B_, 0.4)
      if window and b % 3 == 0:
          a_ = [3, 14, 25, 36][(b // 3) % 4]; m.put('DUB', duduk[int(a_ * SR):int((a_ + 4.5) * SR)], t0 + 0.5 * B_, 1.1, 0.2); m.put('VERB', duduk[int(a_ * SR):int((a_ + 4.5) * SR)], t0 + 0.5 * B_, 0.3)
  m.put('PAD', scrape[int(4 * SR):int(4 * SR + 6 * SR)], TB[3], 0.5)
  for th in (TB[2], TB[4]): m.put('DRY', tam[: int(5 * SR)] * np.linspace(1, 0, int(5 * SR))[:, None] ** 2, th, 0.5); m.put('VERB', tam[: int(4 * SR)], th, 0.35)
  save(m.render(0.75 * B_, 0.45, 0.9, hiss=0.3, dust=0.4, warm=10000), 'ATUONA_082_INTRO_music_G_heartbeat_hammer' + TAG)


# ---------------- H  SALT TIDE (20 Dec 2026, the #082 INTRO, DOLLS' POSTMORTEMS; her words: "create one more little soundtrack for the
#                  last space of the movie ... 3 proportional parts, 3 harmonical parts ... super art house, trendy, deep house ... explore
#                  the latest trends"). The film's third part, from the fin to the last image (the mix takes it from b3; E keeps only the doll).
#                  The sound of 2026 is Afro / organic house (the Splice-MIDiA "Sounds of 2026" report names Afro house the sound of the
#                  year): 120 BPM, four on the floor, a LOG DRUM bass (a pitched wooden thump that slides down: the signature of the style),
#                  hand drums in three-against-four, a 16th shaker, a kalimba-like pluck ostinato in the dub echo, the chant as the soul
#                  vocal. Same key as E/F/G (D Hijaz), so the cross-fade is seamless. A bar starts exactly on the fin (TB[5]) and the
#                  drop lands exactly on the couples (TB[7], 4 bars later). The fin: sea, pads, the pluck only inside the reverb; the A
#                  glitch: the drop stutters in ahead of itself; the couples: the drop; the closing dance: the full groove, the pluck in
#                  front where no stanza is read; the run: the peak, strings swell; Apocalipsed: drums and bass out, strings alone.
def kalimba(f, d):                          # a tine pluck: body + the inharmonic tine partials, quick decay
    n = int(d * SR); t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t) * np.exp(-t * 3.5) + 0.3 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t * 12) + 0.1 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t * 25)
    return y * np.minimum(1, t / 0.002) * np.minimum(1, (d - t) / 0.03)
def logdrum(f, d):                          # the Afro-house log drum: a wooden thump whose pitch slides down into the note
    n = int(d * SR); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f * (1 + 0.6 * np.exp(-t * 35))) / SR
    return np.tanh(1.6 * (np.sin(ph) + 0.2 * np.sin(2 * ph))) * np.exp(-t * 5.5) * np.minimum(1, t / 0.002) * np.minimum(1, (d - t) / 0.02)
if 'H' in STYLES:
  TB = [float(x) for x in os.environ.get('MS_INTRO', '0,19.583,55.0,67.333,78.958,94.958,98.958,102.958,105.958,123.166,132.124,139.124').split(',')]
  LEN = TB[-1] + 3.5; N = int(LEN * SR)
  CHE = [[0, 4, 7], [1, 5, 8], [-7, -4, 0], [0, 4, 7]]
  ARPH = [[7, 12, 16, 12, 19, 16], [8, 13, 17, 13, 20, 17], [5, 8, 12, 8, 17, 12], [7, 12, 16, 12, 19, 16]]
  VOICE = [(95.5, 99.5), (100.1, 107.1), (107.7, 114.4), (124.1, 130.7), (132.7, 137.4)]   # the onyx stanzas: the pluck steps back
  speak = lambda t: any(a - 0.3 <= t <= b + 0.3 for a, b in VOICE)
  m = Mix(); BPM = 120; B_ = 60 / BPM; BAR = 4 * B_; KK = kick('house'); CL = clap(); O = TB[5]
  sec = lambda t: 5 if t < TB[6] else 6 if t < TB[7] else 7 if t < TB[8] else 8 if t < TB[9] else 9 if t < TB[10] else 10
  DR = {5: 0.0, 6: 0.55, 7: 0.85, 8: 1.0, 9: 1.0, 10: 0.0}; PL = {5: 0.0, 6: 0.0, 7: 0.7, 8: 1.0, 9: 1.0, 10: 0.0}
  MURH = [murmur([humc, hum, chant], 2100 + k) for k in range(16)]
  LB = [(0, 0.0, .5), (0, 0.75, .5), (12, 1.5, .4), (0, 2.5, .5), (-2, 3.25, .5)]
  for b in range(-2, int((TB[-1] - O) / BAR) + 1):
      t0 = O + b * BAR; s = sec(t0); ch = (b // 2) % 4; r0 = CHE[ch][0]
      if t0 >= TB[-1]: break
      grow = 1.0 if s != 5 else max(0.2, (t0 - O) / (TB[6] - O) + 0.25)
      for k in CHE[ch]: m.put('PAD', strings_note(D3 * 2 ** (k / 12) / (2 if k == r0 else 1), BAR + 0.4, (0.4 + 0.25 * (s == 9)) * grow), t0, 1.0, -0.2 if k == r0 else 0.25)
      dr = DR[s]
      for st in range(16):
          tb = t0 + st * B_ / 4 + (0.018 if st % 2 else 0.0)
          if st % 4 == 0 and dr: m.put('DRY', KK, tb, 0.55 * dr); m.duck(tb, 0.6, 0.3)
          if s == 5 and st % 4 == 0 and b >= 0: m.put('DRY', lowpass(KK, 180), tb, 0.25 * grow)             # the heartbeat under the fin
          if not dr: continue
          m.put('DRY', SHAK, tb, (0.17 if st % 4 == 2 else 0.08) * dr, 0.35)
          if st % 4 == 2: m.put('DRY', HAT_O, tb, 0.1 * dr, -0.3)
          if st % 3 == 0 and st < 15: m.put('DRY', TAK[(b * 5 + st) % len(TAK)].mean(1), tb, 0.3 * dr, 0.4 if (st // 3) % 2 else -0.4)
          if st in (6, 14): m.put('DRY', DOUM[st % len(DOUM)].mean(1), tb, 0.4 * dr)
          if st in (4, 12) and s in (8, 9): m.put('DRY', CL, tb, 0.16); m.put('VERB', CL, tb, 0.12)
      if dr:
          for k, bt, ln in LB: m.put('PAD', logdrum(D3 / 2 * 2 ** ((k + r0) / 12), ln * B_ + 0.05), t0 + bt * B_, 0.3 * dr)
      for j, st in enumerate((0, 3, 6, 8, 11, 14)):                                   # the pluck ostinato, 3-3-2 against the kick
          tt = t0 + st * B_ / 4; x = kalimba(D3 * 2 * 2 ** (ARPH[ch][j] / 12), 0.9) * 0.16
          pl = PL[s] * (0.45 if speak(tt) else 1.0)
          if s == 5 and b >= 0: m.put('VERB', x, tt, 0.5 * grow)                         # the fin: the pluck only as a shimmer in the room
          if pl: m.put('DUB', x, tt, 0.5 * pl, 0.25 if j % 2 else -0.25)
      if s in (5, 10) and b % 2 == 0: m.put('DUB', MURH[b % len(MURH)], t0 + 1.5 * B_, 0.4, 0.3); m.put('VERB', MURH[b % len(MURH)], t0 + 1.5 * B_, 0.4)
  for a, z in ((114.6, 123.0), (130.9, 132.1)):                                        # the chant, as the soul vocal, only where no stanza is read
      ph = chant[int(5 * SR):int((5 + z - a) * SR)] * np.minimum(1, np.minimum(np.arange(int((z - a) * SR)) / SR / 0.8, (z - a - np.arange(int((z - a) * SR)) / SR) / 1.0))[:, None]
      m.put('DUB', ph, a, 0.45, -0.3); m.put('VERB', ph, a, 0.35)
  sea = lowpass(np.stack([bandnoise(int(6 * SR), 60, 3000, 41), bandnoise(int(6 * SR), 60, 3000, 42)], 1), 900) * np.sin(np.pi * np.linspace(0, 1, int(6 * SR)))[:, None] ** 2
  m.put('PAD', sea, O - 1.0, 0.4); m.put('PAD', sea, TB[9] + 1.0, 0.3)                    # the sea under the fin, and again as they run in
  m.put('DRY', metal[: int(2 * SR)], TB[6], 0.3); m.put('VERB', metal[: int(2 * SR)], TB[6], 0.25)
  for th in (TB[7], TB[10]): m.put('DRY', tam[: int(5 * SR)] * np.linspace(1, 0, int(5 * SR))[:, None] ** 2, th, 0.5); m.put('VERB', tam[: int(4 * SR)], th, 0.35)
  for k, g in ((0, 0.9), (4, 0.5), (7, 0.5), (12, 0.45)):                               # Apocalipsed: the D chord alone rings out
      m.put('DRY', strings_note(D3 * 2 ** (k / 12) / (2 if k == 0 else 1), LEN - TB[10], g, att=0.9), TB[10], 1.0); m.put('VERB', strings_note(D3 * 2 ** (k / 12), LEN - TB[10], g * 0.5, att=0.9), TB[10], 0.6)
  M = m.render(0.75 * B_, 0.45, 0.8, hiss=0.25, dust=0.3, warm=13000)
  g0, g1 = TB[6], TB[7]; src = M[int(g1 * SR):int((g1 + BAR / 2) * SR)].copy(); r = np.random.default_rng(83); t = g0 + 0.25
  while t < g1 - 0.4:                                                                 # the drop stutters in ahead of itself on the A glitch
      u = t - g0; en = max(a * np.exp(-((u - c) / w) ** 2) for c, w, a in [(0.45, .1, .7), (0.95, .12, .9), (1.65, .35, 1.), (2.35, .1, .8), (2.85, .14, .95), (3.2, .12, 1.)])
      L = int(SR * (B_ / 8 if en > 0.6 else B_ / 4)); i = int(t * SR)
      if en > 0.3:
          a = int(r.integers(0, len(src) - L)); piece = src[a:a + L] * np.linspace(1, 0.85, L)[:, None]
          if r.random() < 0.3 * en: piece = piece[::2].repeat(2, 0)[:L]
          M[i:i + L] = M[i:i + L] * (1 - 0.8 * en) + piece * 0.8 * en
      t += L / SR
  save(M, 'ATUONA_082_INTRO_music_H_salt_tide' + TAG)
