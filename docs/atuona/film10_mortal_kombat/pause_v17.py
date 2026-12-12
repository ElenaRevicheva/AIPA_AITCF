"""12 Dec 2026, MORTAL KOMBAT v17 = the published v15 with exactly two edits (her words: "edit already published version - making my
poem in russian in the end flow all over the screen and also make a pause last a little bit longer between the screen crashed by
the stone and kira walking, but not too long ... do not touch anything else").
Picture: the v16 master (measured bit-identical to v15 outside the poem, and it already has the full-screen poem) + 36 frames:
24 of the broken screen still lit (one whole period of the cursor's blink, so the typing does not jump) and 12 of clean black.
Sound: v15's own approved mix, sample for sample, before the crash tail and from Kira's shot on (moved 1.5 s). Only the pause is
laid again from v15's own parts: the crash rings out, the music stays down, silence, and the music comes back with Kira. (In v15
the music was already climbing during the black, so there was no pause to hear.)
    python pause_v17.py picture | sound"""
import sys, os, subprocess
import numpy as np
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'; M3 = R + '/03_MUSIC/own_track'
SRC, OUT = f'{R}/render_film_v16/MORTAL_KOMBAT_v16_MASTER_picture.mp4', f'{R}/render_film_v17/MORTAL_KOMBAT_v17_MASTER_picture.mp4'
V15, MIX = f'{M3}/MORTAL_KOMBAT_v15_MIX_ONYX_clear.wav', f'{M3}/MORTAL_KOMBAT_v17_MIX_ONYX_clear.wav'
SR, IMP, X = 48000, 77.301667, 1.5

def picture():
    import cv2
    if os.path.exists(OUT): sys.exit(f'{OUT} exists, nothing written')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    LIT, BLACK, ON, OFF = 2044, 2084, 2072, 2064       # master frames: last lit one before the fade; clean black; the cursor on / off
    keep = {}; cap = cv2.VideoCapture(SRC); n = 0
    while n <= BLACK:
        ok, f = cap.read()
        if n in (LIT, BLACK, ON, OFF): keep[n] = f
        n += 1
    cap.release()
    mask = np.abs(keep[ON].astype(int) - keep[OFF].astype(int)).max(2) > 12      # where the cursor is
    ys, xs = np.where(mask); print('cursor box', xs.min(), ys.min(), xs.max(), ys.max(), 'px', mask.sum())
    lit_on = keep[LIT].copy(); lit_on[mask] = keep[ON][mask]
    blink = [keep[LIT]] * 2 + [lit_on] * 12 + [keep[LIT]] * 10                    # goes on with the blink where frame 2044 left it
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '1920x1080', '-r', '24', '-i', '-',
                            '-c:v', 'libx264', '-crf', '10', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
    cap = cv2.VideoCapture(SRC); i = w = 0
    while True:
        ok, f = cap.read()
        if not ok: break
        enc.stdin.write(f.tobytes()); w += 1
        for g in (blink if i == LIT else [keep[BLACK]] * 12 if i == BLACK else []): enc.stdin.write(g.tobytes()); w += 1
        i += 1
    enc.stdin.close(); enc.wait(); print('read', i, 'written', w, 'OK' if w == i + 36 else 'MISMATCH', f'{w / 24:.3f} s')

def ld(p, af=None):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p] + (['-af', af] if af else []) + ['-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)

def sound():
    if os.path.exists(MIX): sys.exit(f'{MIX} exists, nothing written')
    v15, duck, track = ld(V15), ld(V15 + '.music_ducked.wav'), ld(f'{M3}/MORTAL_KOMBAT_own_track_v15clock.wav')
    duck, track = duck[: len(v15)], track[: len(v15)]
    d = int((IMP - 1.2) * 1000)                         # the crash through the mixer's own chain
    sfx = ld(f'{R}/03_MUSIC/sfx/crash_screen_v1.wav', f'aresample=48000,aformat=channel_layouts=stereo,adelay={d}|{d},volume=3.2,alimiter=limit=0.95:attack=1:release=60:level=false')
    sfx = np.concatenate([sfx, np.zeros((len(v15), 2))])[: len(v15)]
    # v15's last loudness step rides the volume (x1.9 before the crash, x0.75 under it, x1.5 after), so one gain does not rebuild it:
    # the gain is solved in 0.25 s windows through the crash tail (no voice there) and followed
    tc, gc, er = [], [], []
    for q in np.arange(77.4, 81.9, .25):
        i, j = int(q * SR), int((q + .25) * SR); m = (sfx + duck)[i:j].ravel(); y = v15[i:j].ravel()
        g = (m @ y) / (m @ m); tc.append(q + .125); gc.append(g); er.append(10 * np.log10(((y - g * m) ** 2).mean() / (y ** 2).mean()))
    i, j = int(82.0 * SR), int(82.45 * SR); g2 = (duck[i:j].ravel() @ v15[i:j].ravel()) / (duck[i:j] ** 2).sum()
    print('v15 rebuilt from its parts: gain', np.round(gc, 2), 'error dB', np.round(er), f'music after x{g2:.3f}')
    if np.median(er) > -30: sys.exit('STOP: the rebuild is not v15')
    n = len(v15) + int(X * SR); t = np.arange(n) / SR; s = int(X * SR)
    pad = lambda x: np.concatenate([x, np.zeros((n, 2))])[:n]
    late = lambda x: np.concatenate([np.zeros((s, 2)), x])[:n] if len(x) >= n - s else pad(np.concatenate([np.zeros((s, 2)), x]))
    old = 10 ** (np.interp(t, [IMP - 0.3, IMP + 1.5, 81.9], [-30, -30, -60]) / 20)                   # under the glass: down, then gone
    back = np.interp(t, [83.3, 83.95], [0, 1]) ** 2                                                  # back with Kira (84.04)
    G = np.interp(t, tc, gc)[:, None]
    mid = G * pad(sfx) + G * pad(track) * (old * (t < 82.2))[:, None] + g2 * late(duck) * back[:, None]
    w1 = np.interp(t, [77.45, 77.55], [1, 0])[:, None]; w3 = np.interp(t, [83.95, 83.96], [0, 1])[:, None]
    out = pad(v15) * w1 + mid * (1 - w1) * (1 - w3) + late(v15) * w3
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', 'pipe:0', '-c:a', 'pcm_s24le', MIX], input=out.astype(np.float32).tobytes(), check=True)
    z = ld(MIX); k1, k2 = int(77.4 * SR), int(84.0 * SR)
    print(f'same as v15 before the pause: max diff {np.abs(z[:k1] - v15[:k1]).max():.1e}; after it, 1.5 s later: {np.abs(z[k2:] - v15[k2 - s:]).max():.1e}')
    lv = lambda x, q: round(float(20 * np.log10(np.sqrt((x[int(q * SR):int((q + .25) * SR)] ** 2).mean()) + 1e-9)))
    print('v15 ', [(round(float(q), 2), lv(v15, q)) for q in np.arange(77, 83.5, .5)]); print('v17 ', [(round(float(q), 2), lv(z, q)) for q in np.arange(77, 85.5, .5)], f'{len(z) / SR:.2f} s')

def ending():
    """for her ear: the same v17 sound, and after the last spoken line the music own_track.py composed for Nevermore plays on (in
    v8-v15 it was lost: the mixer stopped with the voice). Level: the same gain as the Gauguin opening of v15 (x1.55 measured)."""
    out_ = MIX.replace('_clear.wav', '_clear_MUSIC_TO_END.wav')
    if os.path.exists(out_): sys.exit(f'{out_} exists, nothing written')
    z, duck, T = ld(MIX), ld(V15 + '.music_ducked.wav'), ld(f'{M3}/MORTAL_KOMBAT_own_track_v17clock.wav')
    n = len(T); t = np.arange(n) / SR; s = int(X * SR); end = len(z) / SR; never = 285.04
    pad = lambda x: np.concatenate([x, np.zeros((max(0, n - len(x)), 2))])[:n]
    jet = pad(np.concatenate([np.zeros((s, 2)), duck]))                                     # v15's music, 1.5 s later, to Nevermore
    c = np.interp(t, [never - .3, never + .3], [0, 1])[:, None]; on = np.interp(t, [end - .02, end], [0, 1])[:, None]
    tail = 1.55 * (jet * (1 - c) + T * c) * on * np.interp(t, [n / SR - 3, n / SR], [1, 0])[:, None]
    out = pad(z) + tail
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', 'pipe:0', '-c:a', 'pcm_f32le', out_], input=out.astype(np.float32).tobytes(), check=True)
    lv = lambda q: round(float(20 * np.log10(np.sqrt((out[int(q * SR):int((q + 10) * SR)] ** 2).mean()) + 1e-9)), 1)
    print(f'OK {out_} {n / SR:.2f} s, peak {np.abs(tail).max():.2f}, dB per 10 s from 265 s', [lv(q) for q in range(265, 428, 10)])

def closing():
    """Elena, 12 Dec: the ending stays silent, but the last glitch (Ule and the diamond) must say "the film is over": "something
    spectacular, maybe the strong sound within this glitch ... and then starts this silent Gauguin and my poem". Sound only:
      280.79-284.00  the 3 s of jet music the old mixer cut off (it died before the glitch, so the glitch had no sound at all)
      284.00         the glitch: music stops dead, the film's own metal strike, short stutters on the glitch's own flickers
      284.2-285.17   the tam-tam played backwards, sucking into the cut
      285.17         the cut to black: tam-tam + metal + stone thump + a falling sub, ringing out ~7 s, then real silence"""
    out_ = MIX.replace('_clear.wav', '_clear_FINAL_STRIKE.wav')
    if os.path.exists(out_): sys.exit(f'{out_} exists, nothing written')
    G, B, TAIL = 284.0, 285.167, 7.5
    z, duck = ld(MIX), ld(V15 + '.music_ducked.wav'); s = int(X * SR); e = len(z); n = int((B + TAIL) * SR); t = np.arange(n) / SR
    jet = np.concatenate([np.zeros((s, 2)), duck])[:n]
    i = e - int(.25 * SR); g0 = float((jet[i:e] * z[i:e]).sum() / (jet[i:e] ** 2).sum()); print(f'music gain where it was cut: x{g0:.2f}')
    out = np.zeros((n, 2)); out[:e] = z
    g = np.interp(t, [e / SR, e / SR + 1.2], [g0, 1.0]); out[e:] += (jet * (g * (t < G + .004))[:, None])[e:]
    stem = lambda k: (lambda x: x / np.abs(x).max())(ld(f'{M3}/stems/{k}.mp3'))
    tam, met = stem('metal_tamtam_423475'), stem('metal_hit_echo_413503')
    def put(x, at, gain):
        k = int(at * SR); m = min(len(x), n - k); out[k:k + m] += gain * x[:m]
    onset = lambda x: x[max(0, int(np.argmax(np.abs(x).max(1) > .25)) - 48):]
    tam, met = onset(tam), onset(met)
    ring = lambda x, d: x[: int(d * SR)] * (np.linspace(1, 0, min(len(x), int(d * SR))) ** 1.6)[:, None]
    put(np.tanh(3 * ring(met, 1.1)), G, .8); put(ring(tam, 1.1), G, .6)
    for q in (284.292, 284.375, 284.458, 284.583, 284.792, 284.875): put(np.tanh(3 * ring(met, .09)), q, .7)     # the flickers seen in the picture
    k = int((B - 284.2) * SR); rev = tam[:k][::-1] * (np.linspace(0, 1, k) ** 2)[:, None]; put(np.tanh(2.5 * rev), 284.2, .75)
    out[int((B - .035) * SR): int(B * SR)] *= .1                                                    # a breath of nothing: the hit sounds bigger
    m = int(TAIL * SR); u = np.arange(m) / SR; rng = np.random.default_rng(1011)
    sub = np.minimum(u / .004, 1) * np.exp(-u / 1.5) * np.sin(2 * np.pi * np.cumsum(27 + 45 * np.exp(-u / .22)) / SR)
    body = np.tanh(4 * np.exp(-u / .16) * np.sin(2 * np.pi * 66 * u)) * .8
    w = np.fft.rfft(rng.standard_normal((m, 2)), axis=0); f = np.fft.rfftfreq(m, 1 / SR); w[(f < 180) | (f > 2600)] = 0
    st = np.fft.irfft(w, m, axis=0); st = st / np.abs(st).max() * np.exp(-u / .28)[:, None]          # stone, no glass: not the crash again
    hit = (1.0 * sub + .7 * body)[:, None] + .8 * st
    for x, gg in ((ring(tam, TAIL), 1.1), (ring(met, 5.0), .7)): hit[: len(x)] += gg * x[:m]
    hit = np.tanh(1.5 * hit) * .9 * np.interp(u, [0, TAIL - 2.5, TAIL], [1, 1, 0])[:, None]
    put(hit, B, 1.0)
    assert np.array_equal(out[:e], np.r_[z])
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', 'pipe:0', '-c:a', 'pcm_f32le', out_], input=out.astype(np.float32).tobytes(), check=True)
    lv = lambda q: round(float(20 * np.log10(np.sqrt((out[int(q * SR):int((q + .5) * SR)] ** 2).mean()) + 1e-9)))
    print('OK', out_, f'{n / SR:.2f} s', [(round(float(q), 1), lv(q)) for q in np.arange(279.5, B + TAIL - .5, .5)])

{'picture': picture, 'sound': sound, 'ending': ending, 'closing': closing}[sys.argv[1]]()
