"""11 Dec 2026, MORTAL KOMBAT: our own soundtrack, produced from human-recorded public-domain sounds (plan 10.144).
Her verdicts on every generated track: "joyful, generic", "fits cruise ships lounge bars", "they are all too sweet",
"we need darker stuff", "we need to find a good way to produce our own track"; she wants a dark track like a human DJ opens
for an adult arthouse club, in the world of Angetenar / Ignis (a style, never their melody). Her pick (11 Dec): option 1,
build it ourselves from human-recorded sounds.

So nothing pretty goes in. The voices, drums, metal, cellos and duduk are 14 CC0 recordings by real musicians from Freesound
(stems/SOURCES.txt); the kick and the growling bass are synthesized here, the way a drum machine makes them. 118 BPM, D Phrygian
(the eastern minor with the flat second: D Eb F G A Bb C), cut to the film's own clock: the tam-tam on the Gauguin flashes,
the groove in on the glitch, the club at full force, the hotel room heavier, a breakdown to the lament, the jet at full
force, silence on the closing glitch, the lament and a heartbeat on Nevermore's red spot. Free, laptop, numpy + ffmpeg.
    python own_track.py <stems dir> <out.wav> [film seconds] [cut version: reads the film's own clock, v9+]"""
import sys, os, subprocess, numpy as np
STEMS, OUT = sys.argv[1], sys.argv[2]
FILM = float(sys.argv[3]) if len(sys.argv) > 3 else 291.66
if os.path.exists(OUT): sys.exit(f'{OUT} exists, nothing written')
SR, BPM = 48000, 118.0
BEAT = 60 / BPM; BAR = 4 * BEAT
N = int((FILM + 1.0) * SR)
rng = np.random.default_rng(101)

# the film's clock (v8): opening, glitches, pieces (seconds)
C = dict(flash1=3.45, flash2=6.25, glitch1=11.5, car=12.67, stanzas=82.58, club=139.69, glitch2=177.84, room=178.64,
         katana=197.35, bones=219.13, after=220.29, jet=248.49, glitch3=258.49, never=259.66)
STILLS = []
if len(sys.argv) > 4:                # v9: the clock read from the cut itself (as mix_voice.py does), so every cue follows the film
    import re as _r
    RR = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
    _d = lambda p: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
    _parts = [l.split("'")[1] for l in open(f'{RR}/render_rough_cut_{sys.argv[4]}/work/list.txt', encoding='utf-8') if l.strip()]
    _t, _pg, ST = 11.5, True, []
    for _p in _parts:
        _g = 'glitch' in os.path.basename(_p)
        if not _pg and not _g: _t -= 0.6
        ST.append((os.path.basename(_p), _t)); _t += _d(_p); _pg = _g
    at = lambda k: next((t for b, t in ST if k in b), None) or next(t for b, t in ST if k.replace('t_', 'p_', 1) in b)   # v13+: clean pieces are p_
    C.update(car=at('lotus1'), stanzas=at('shot1a'), club=at('t_8b_dance'), glitch2=at('p_glitch.mp4'), room=at('8a_heel'),
             katana=at('t_8a_katana'), bones=at('8a_bones_glitch'), after=at('t_14b.mp4'), jet=at('t_jet'),
             glitch3=at('curly_ule_glitch_closing'), never=at('nevermore'))
    STILLS = [t for b, t in ST if any(k in b for k in ('still_glitch', 'melt_glitch', 'print_glitch'))]
    FILM = _t; N = int((FILM + 1.0) * SR)
    print('clock', {k: round(v, 2) for k, v in C.items()}, 'stills', [round(t, 1) for t in STILLS], 'film', round(FILM, 2))
NV = lambda s: C['never'] + s        # Nevermore's own clock: bloom 1.2-5, flashes 5.05 / 9.65, breath 14.6-29.6, last bloom 30.5

def ff(name, extra='', peak=False):
    p = next(os.path.join(STEMS, f) for f in os.listdir(STEMS) if f.startswith(name) and f.endswith('.mp3'))
    af = ['-af', extra] if extra else []
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p] + af + ['-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'])
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
    if peak: return x / (np.max(np.abs(x)) + 1e-9)
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.1      # beds by loudness (-20 dB RMS), so a gain means the same on every stem

def semis(k): return f'rubberband=pitch={2 ** (k / 12):.6f}'

DRY = np.zeros((N, 2)); VERB = np.zeros((N, 2)); PAD = np.zeros((N, 2)); KENV = np.zeros(N)
def put(bus, x, t, g=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i + len(x) <= 0: return
    x = x[: N - i] if x.ndim == 2 else np.repeat(x[: N - i, None], 2, 1)
    L, R = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    bus[i:i + len(x)] += g * x * np.array([L, R]) * np.sqrt(2)

def bed(x, src, t, d, g, fin=2.0, fout=3.0, pan=0.0, bus=None, verb=0.0):
    a = int(src * SR); seg = x[a:a + int(d * SR)].copy()
    if len(seg) < int(d * SR):           # loop the stem if the bed is longer, with a soft seam
        reps = int(np.ceil(d * SR / max(1, len(x) - a)))
        seg = np.concatenate([x[a:]] * (reps + 1))[: int(d * SR)]
    n = len(seg); e = np.ones(n)
    fi, fo = int(fin * SR), int(fout * SR)
    if fi: e[:fi] = np.linspace(0, 1, fi) ** 2
    if fo: e[-fo:] = np.minimum(e[-fo:], np.linspace(1, 0, fo) ** 2)
    seg = seg * e[:, None]
    put(PAD if bus is None else bus, seg, t, g, pan)
    if verb: put(VERB, seg, t, g * verb, pan)

def hits(x, low=True, k=6):
    # human drum hits sliced at their onsets; low = the doum (body), else the tak (rim)
    m = x.mean(1); h = 240
    e = np.sqrt(np.convolve(m ** 2, np.ones(h) / h, 'same')[::h] + 1e-12)
    d = np.diff(e, prepend=e[0]); thr = np.median(e) * 3 + 0.02
    on = [i for i in range(1, len(e)) if e[i] > thr and d[i] > 0 and e[i - 1] <= thr]
    out = []
    for o in on:
        a = max(0, o * h - 96); b = a + int(0.32 * SR); s = x[a:b].copy()
        if len(s) < b - a: continue
        s *= np.linspace(1, 0, len(s))[:, None] ** 1.5
        sp = np.abs(np.fft.rfft(s.mean(1))); fr = np.fft.rfftfreq(len(s), 1 / SR)
        cen = (sp * fr).sum() / (sp.sum() + 1e-9)
        out.append((np.max(np.abs(s)), cen, s / (np.max(np.abs(s)) + 1e-9)))
    out = [o for o in out if (o[1] < 900) == low] or out
    out.sort(key=lambda o: -o[0])
    return [o[2] for o in out[:k]]

# ---- the human recordings
cellos = ff('drone_cellos')                       # A, the fifth of D: the floor under everything
scrape = ff('drone_cello_scrapes')
hum_c = ff('voice_humming_cathedral')             # D: the lament
hum = ff('voice_humming')
vdrone = ff('voice_drone', semis(-3))             # F -> D
chant = ff('voice_chant', semis(3))               # B -> D
wails = ff('voice_wails')                         # G: the fourth, far away
duduk = ff('duduk')
tamtam = ff('metal_tamtam', peak=True); metal = ff('metal_hit_echo', peak=True)
DOUM = hits(ff('drum_darbuka'), True) + hits(ff('drum_arabic_24'), True)
TAK = hits(ff('drum_arabic_24'), False) + hits(ff('drum_frame_18inch'), False)
BENDIR = hits(ff('drum_bass_bendir'), True, 4)

# ---- the machines: kick and the growling Phrygian bass
t = np.arange(int(0.42 * SR)) / SR
KICK = np.tanh(1.9 * (np.sin(2 * np.pi * np.cumsum(46 + 120 * np.exp(-t * 30)) / SR) * np.exp(-t * 7.5)
                      + 0.25 * rng.standard_normal(len(t)) * np.exp(-t * 320)))
KICK /= np.max(np.abs(KICK))
def bass_note(f, d, drive=2.4, bright=1.0):
    n = int(d * SR); tt = np.arange(n) / SR
    fc = 180 + 900 * bright * np.exp(-tt * 18)          # the filter opens on the hit and closes: the growl
    y = np.zeros(n)
    for k in range(1, 16):
        y += np.sin(2 * np.pi * k * f * tt) / k / np.sqrt(1 + (k * f / fc) ** 4)
    y += 0.8 * np.sin(np.pi * f * tt)                    # the sub an octave down
    env = np.minimum(1, tt / 0.004) * np.exp(-tt * 9)
    return np.tanh(drive * y * env) / np.tanh(drive)
D2 = 73.42; PH = {'D': 0, 'Eb': 1, 'F': 3, 'G': 5, 'A': 7, 'Bb': 8, 'C': -2}
RIFF = [['D', 'D', 'Eb', 'D'], ['D', 'C', 'D', 'Eb'], ['D', 'D', 'Eb', 'F'], ['Eb', 'D', 'C', 'D']]   # obsession, four bars
BN = {nm: bass_note(D2 * 2 ** (s / 12), BEAT / 4 * 0.95) for nm, s in PH.items()}
BNH = {nm: bass_note(D2 * 2 ** (s / 12), BEAT / 4 * 0.95, 3.6, 1.6) for nm, s in PH.items()}   # heavier, for the room and the jet

def groove(a, b, kick=1.0, bass=0.0, doum=0.0, tak=0.0, heavy=False, bendir=0.0):
    t0 = C['car']                                       # the grid is anchored on the first groove, so every section shares it
    i = int(np.ceil((a - t0) / BEAT - 1e-6))
    while True:
        tb = t0 + i * BEAT
        if tb >= b - 1e-6: break
        beat = i % 4; bar = (i // 4) % 4
        if kick:
            put(DRY, KICK, tb, 0.9 * kick); KENV[int(tb * SR):int((tb + 0.28) * SR)] = np.maximum(KENV[int(tb * SR):int((tb + 0.28) * SR)], np.linspace(1, 0, len(KENV[int(tb * SR):int((tb + 0.28) * SR)])))
        if bass:
            nm = RIFF[bar][beat]
            for s in (1, 2, 3):                         # rolling: the three sixteenths after the kick
                put(DRY, (BNH if heavy else BN)[nm], tb + s * BEAT / 4, 0.5 * bass * (0.85 if s == 1 else 0.7), 0.0)   # -6 dB (v3): in v2 the bass was a wall over the drums
        if doum and beat in (0, 2):
            put(DRY, DOUM[(i // 2) % len(DOUM)], tb + BEAT / 2 * (beat == 2), 0.55 * doum, -0.25)
        if tak:
            for s, gg in ((0.75, 0.55), (1.5, 0.4), (1.75, 0.6)):   # a maqsum-like ring around the kick
                if beat % 2 == 0:
                    put(DRY, TAK[(i + int(s * 4)) % len(TAK)], tb + s * BEAT, tak * gg, 0.35 if s != 1.5 else -0.35)
        if bendir and beat == 3:
            put(DRY, BENDIR[i % len(BENDIR)], tb + BEAT / 2, 0.8 * bendir, 0.0)
        i += 1

def boom(t, g=1.0, m=False):
    put(DRY, (metal if m else tamtam)[: int(7 * SR)] * np.linspace(1, 0, int(7 * SR))[:, None] ** 2, t, g)
    put(VERB, (metal if m else tamtam)[: int(4 * SR)], t, 0.35 * g)

# ---- 0 - 11.5: the Gauguin opening: darkness, the floor, the lament with the torch, metal on the flashes
bed(cellos, 20, 0.0, C['glitch1'] + 1.5, 0.55, 3.0, 1.2)
bed(hum_c, 2, 0.7, 10.5, 0.55, 2.0, 1.5, -0.2, verb=0.6)
boom(C['flash1'], 0.9); boom(C['flash2'], 0.9)
# ---- the curly Ule glitch: the metal, and the floor drops into the groove
boom(C['glitch1'], 1.0, m=True)
# ---- 12.7 - 82.6: the car, the run, the stone, the crash (11a): the groove builds bar by bar
groove(C['car'], C['car'] + 8 * BAR, kick=1, bass=0.0, doum=0.6)
groove(C['car'] + 8 * BAR, C['car'] + 16 * BAR, kick=1, bass=0.7, doum=0.7)
groove(C['car'] + 16 * BAR, C['stanzas'], kick=1, bass=0.85, doum=0.8, tak=0.6, bendir=0.6)
bed(cellos, 0, C['car'], C['stanzas'] - C['car'] + 2, 0.32, 4, 3)
bed(vdrone, 0, C['car'] + 16 * BAR, 40, 0.30, 6, 6, 0.3, verb=0.5)
# ---- 82.6 - 139.7: the stanzas (1a 2 3a 3b 4): the groove keeps going, the chant and the duduk lament over it
groove(C['stanzas'], C['club'], kick=1, bass=0.85, doum=0.8, tak=0.7, bendir=0.5)
bed(cellos, 40, C['stanzas'], C['club'] - C['stanzas'], 0.30, 3, 3)
bed(chant, 0, C['stanzas'] + 4 * BAR, 22.5, 0.42, 2, 3, -0.35, verb=0.7)
bed(duduk, 30, C['stanzas'] + 16 * BAR, 26, 0.38, 3, 4, 0.3, verb=0.6)
# ---- 139.7 - 177.8: the club (8b 8c the Arearea dance, the moon dance): full force, the wails far away
groove(C['club'], C['glitch2'], kick=1.1, bass=1.0, doum=1.0, tak=0.9, bendir=0.8)
bed(cellos, 70, C['club'], C['glitch2'] - C['club'], 0.34, 2, 0.3)
bed(wails, 0, C['club'] + 8 * BAR, 24, 0.33, 3, 4, 0.45, verb=0.8)
bed(hum, 0, C['club'] + 4 * BAR, 30, 0.30, 4, 4, -0.45, verb=0.6)
# ---- the club -> room glitch: a cut to silence and the metal
boom(C['glitch2'], 1.1, m=True)
# ---- 178.6 - 219.1: the hotel room (8a): heavier, darker, the scrapes, no voice; the tam-tam on the katana
groove(C['room'], C['bones'], kick=1.15, bass=1.0, doum=0.7, tak=0.5, heavy=True)
bed(scrape, 0, C['room'], C['bones'] - C['room'], 0.9, 2, 0.5, 0.2)
bed(cellos, 100, C['room'], C['bones'] - C['room'], 0.30, 2, 0.5)
boom(C['katana'], 1.0)
# ---- the bones glitch, then 220.3 - 248.5: the breakdown (14b, the ribbon, the ribbon girl): the lament and the floor alone,
#      the heartbeat of the bendir, the kick creeping back for the jet
boom(C['bones'], 1.0, m=True)
bed(cellos, 10, C['after'], C['jet'] - C['after'] + 1, 0.45, 2, 1)
bed(hum_c, 14, C['after'] + 1, 27, 0.6, 3, 2, 0.0, verb=0.8)
groove(C['after'], C['jet'] - 4 * BAR, kick=0, bendir=0.9)
groove(C['jet'] - 4 * BAR, C['jet'], kick=0.7, bass=0.5, bendir=0.9)
# ---- 248.5 - 258.5: the jet: full force, heavy
groove(C['jet'], C['glitch3'], kick=1.2, bass=1.05, doum=1.0, tak=0.9, heavy=True, bendir=0.8)
bed(vdrone, 0, C['jet'], 10, 0.35, 1, 0.3, -0.3, verb=0.5)
# ---- the closing glitch: everything stops
boom(C['glitch3'], 1.2, m=True)
# ---- 259.7 - end: Nevermore: the floor, the lament, the duduk, the heartbeat on the red spot, metal on its flashes
bed(cellos, 50, C['never'], FILM - C['never'] + 1, 0.5, 2, 5)
bed(hum, 4, NV(0.6), 13, 0.5, 2, 3, -0.25, verb=0.8)
bed(duduk, 120, NV(12), 18, 0.42, 3, 5, 0.25, verb=0.7)
bed(hum_c, 30, NV(24), FILM - NV(24), 0.5, 3, 4, 0.0, verb=0.9)
for k in range(8):                                     # the red spot's heartbeat (its bloom breathes 2.4 s): doum-doum
    put(DRY, BENDIR[0], NV(1.2 + k * 2.4 * 0.5), 0.55 if k % 2 == 0 else 0.4)
boom(NV(5.05), 0.8); boom(NV(9.65), 0.8)
for t in STILLS:                                       # v9: each still glitch struck by the metal
    boom(t, 0.75, m=True)

# ---- mix: the pads duck under the kick (the club pump), a long dark reverb, glue, out
PAD *= (1 - 0.45 * KENV)[:, None]
L = int(3.8 * SR); tt = np.arange(L) / SR
IR = rng.standard_normal((L, 2)) * np.exp(-tt * 1.6)[:, None]
IR[:, 0] = np.convolve(IR[:, 0], np.ones(6) / 6, 'same'); IR[:, 1] = np.convolve(IR[:, 1], np.ones(9) / 9, 'same')   # darker tail
IR /= np.sqrt((IR ** 2).sum(0))
VERB += PAD * 0.25
nf = 1 << int(np.ceil(np.log2(N + L)))
WET = np.stack([np.fft.irfft(np.fft.rfft(VERB[:, c], nf) * np.fft.rfft(IR[:, c], nf), nf)[:N] for c in range(2)], 1)
MIX = DRY + PAD + 0.55 * WET
end = int(FILM * SR); fo = int(4 * SR)
MIX[end - fo:end] *= np.linspace(1, 0, fo)[:, None] ** 2; MIX[end:] = 0
MIX = MIX[:end] / (np.max(np.abs(MIX)) + 1e-9) * 0.7
tmp = OUT + '.raw.f32'
MIX.astype(np.float32).tofile(tmp)
# loudness to -14 LUFS in two passes, LINEAR: one gain for the whole track, so the quiet opening and Nevermore stay quiet
# (v1's one-pass loudnorm lifted them into the same wall as the club)
IN = ['ffmpeg', '-v', 'info', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', tmp]
GLUE = 'acompressor=threshold=0.25:ratio=2:attack=20:release=250:makeup=1.3'
import json, re as _re
meas = subprocess.run(IN + ['-af', GLUE + ',loudnorm=I=-14:TP=-1.0:LRA=20:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
m = json.loads(_re.search(r'\{[^{}]*"input_i"[^{}]*\}', meas).group(0))
ln = (f"loudnorm=I=-14:TP=-1.0:LRA=20:linear=true:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
      f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}")
subprocess.run(['ffmpeg', '-v', 'error', '-y'] + IN[4:] + ['-af', GLUE + ',' + ln, '-ar', str(SR), '-c:a', 'pcm_s24le', OUT], check=True)
os.remove(tmp)
print('OK', OUT, f'{FILM:.2f} s')
