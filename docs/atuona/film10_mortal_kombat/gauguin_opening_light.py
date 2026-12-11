"""11 Dec 2026, MORTAL KOMBAT: Gauguin in torchlight, the opening and the ending (plans 10.142, 10.144).
Her words on take 3 of the opening: "I do not like the Gauguin opening. Make it super stylish. Now you just put quadratic parts of
the painting ... Play with it. Be creative", then "Please avoid this quadratic approach. Like it's looking like a cut from the
paper." And before: "I do not want to even touch Gauguin's talent." For the ending she chose Nevermore (1897): "put special accent
on this red spot near the leg of a painted woman on bed".

So: no rectangle ever. The camera never leaves the canvas (its edges are never seen), and only LIGHT moves: a soft torch in a
closed museum at night, dust drifting in its beam, glitch flashes (the whole canvas, the signal shaking in a sine wave, colour
channels split, no slices), and a breath of light that spreads over the canvas with smoky, never straight edges. The paint is
never recoloured: every pixel is the painting times a light level; the one addition on Nevermore is LIGHT from the red spot
itself (its own red, blurred, laid over in screen mode, breathing), the accent she asked for. Free, on the laptop.
    python gauguin_opening_light.py <painting.jpg> <out.mp4> [manao|nevermore]"""
import sys, os, subprocess, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
SCENE = sys.argv[3] if len(sys.argv) > 3 else 'manao'
if os.path.exists(out): sys.exit(f'{out} exists, nothing written')
P = cv2.imread(src).astype(np.float32); ph, pw = P.shape[:2]
W, H, FPS = 1920, 1080, 24
ZMIN = max(1.0, (W / H) * ph / pw) * 1.02          # the closest the camera may pull back and still never show a canvas edge
ALL = (0.50, 0.50)
if SCENE == 'manao':                                 # Manao tupapau (1892): the opening (take 4, plan 10.142)
    SECS = 11.5
    SPIRIT, EYES, FLOWERS = (0.20, 0.25), (0.875, 0.36), (0.50, 0.11)
    # camera keyframes: (time, centre in painting fractions, zoom); light keyframes: (time, centre, radius px on screen, spread 0..1)
    CAM = [(0.0, SPIRIT, 2.35), (3.4, SPIRIT, 2.15), (3.6, EYES, 2.5), (5.1, EYES, 2.3), (6.2, FLOWERS, 2.0), (6.4, SPIRIT, 2.2),
           (10.3, ALL, ZMIN), (11.5, ALL, ZMIN * 1.04)]
    LIGHT = [(0.0, SPIRIT, 0, 0), (0.7, SPIRIT, 30, 0), (2.0, SPIRIT, 330, 0), (3.4, SPIRIT, 360, 0),
             (3.6, EYES, 0, 0), (3.9, EYES, 300, 0), (5.1, EYES, 320, 0), (6.2, FLOWERS, 380, 0),
             (6.4, SPIRIT, 120, 0), (9.6, SPIRIT, 300, 1), (10.4, SPIRIT, 300, 1), (11.2, SPIRIT, 150, 0), (11.5, SPIRIT, 0, 0)]
    FLASH = [(3.45, 3), (6.25, 3)]                   # (time, frames): the whole canvas lit, the signal shaking
    BLOOM = [(0.0, 0.0), (99, 0.0)]
else:                                                # Nevermore (1897): the ending (plan 10.144)
    SECS = 32.0
    RED, EYES, RAVEN, WORD = (0.16, 0.635), (0.83, 0.57), (0.30, 0.12), (0.10, 0.05)
    CAM = [(0.0, RED, 3.3), (5.0, RED, 3.0), (5.2, EYES, 2.7), (7.6, EYES, 2.5), (9.6, RAVEN, 2.5), (9.8, WORD, 2.8), (11.6, WORD, 2.6),
           (15.0, ALL, ZMIN), (29.5, RED, ZMIN * 1.22), (32.0, RED, ZMIN * 1.3)]
    LIGHT = [(0.0, RED, 0, 0), (0.6, RED, 30, 0), (2.2, RED, 340, 0), (5.0, RED, 380, 0),
             (5.2, EYES, 0, 0), (5.6, EYES, 300, 0), (7.6, EYES, 320, 0), (9.6, RAVEN, 360, 0),
             (9.8, WORD, 0, 0), (10.2, WORD, 300, 0), (11.6, WORD, 320, 0), (11.8, RED, 140, 0),
             (14.6, RED, 300, 1), (29.6, RED, 300, 1), (31.2, RED, 220, 0), (32.0, RED, 0, 0)]
    FLASH = [(5.05, 3), (9.65, 3)]
    BLOOM = [(0.0, 0.0), (1.2, 0.0), (3.0, 1.0), (5.0, 1.0), (5.2, 0.0), (14.0, 0.0), (16.0, 0.35), (28.0, 0.35), (30.5, 1.0), (32.0, 1.0)]
def ease(t): return t * t * (3 - 2 * t)
def interp(keys, t):
    for (t0, *a), (t1, *b) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            e = ease((t - t0) / (t1 - t0) if t1 > t0 else 1)
            return [tuple(x0 + (x1 - x0) * e for x0, x1 in zip(u, v)) if isinstance(u, tuple) else u + (v - u) * e for u, v in zip(a, b)]
    return list(keys[-1][1:])
def warp(c, z):
    s = H / ph * z; vw, vh = W / s, H / s
    cx = min(max(c[0] * pw, vw / 2), pw - vw / 2); cy = min(max(c[1] * ph, vh / 2), ph - vh / 2)
    return np.float32([[s, 0, W / 2 - cx * s], [0, s, H / 2 - cy * s]])
rng = np.random.default_rng(1892)
def smoke(scale, seed):                               # a soft, smoky field (never straight lines), screen size
    r = np.random.default_rng(seed).random((H // scale + 2, W // scale + 2)).astype(np.float32)
    return cv2.GaussianBlur(cv2.resize(r, (W, H), interpolation=cv2.INTER_CUBIC), (0, 0), scale / 2)
SM = [smoke(90, 1), smoke(40, 2)]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dust = rng.random((90, 4)).astype(np.float32)        # x, y, speed, size
# the red spot's own light (Nevermore): the painting's strongly red pixels near the feet, as a glow source
b_, g_, r_ = P[..., 0], P[..., 1], P[..., 2]
redmask = ((r_ > 150) & (g_ < 110) & (b_ < 100) & (r_ - g_ > 80)).astype(np.float32)
yy0, xx0 = np.mgrid[0:ph, 0:pw]
redmask *= ((xx0 < 0.32 * pw) & (yy0 > 0.5 * ph) & (yy0 < 0.78 * ph)).astype(np.float32) if SCENE != 'manao' else 0
REDGLOW = cv2.merge([cv2.GaussianBlur(redmask, (0, 0), pw * 0.006) * c for c in (40, 50, 255)]) if redmask.any() else None
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
    '-vf', "split[a][b];[b]curves=all='0/0 0.7/0 1/1',gblur=sigma=16[bloom];[a][bloom]blend=all_mode=screen:all_opacity=0.18,"
           "vignette=angle=PI/4.5,noise=alls=6:allf=t,format=yuv420p", '-c:v', 'libx264', '-crf', '14', out], stdin=subprocess.PIPE)
n = int(SECS * FPS)
for i in range(n):
    t = i / FPS
    c, z = interp(CAM, t); M = warp(c, z)
    view = cv2.warpAffine(P, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    lc, r, spread = interp(LIGHT, t)
    lx, ly = M[0, 0] * lc[0] * pw + M[0, 2], M[1, 1] * lc[1] * ph + M[1, 2]
    d = np.sqrt((xx - lx) ** 2 + (yy - ly) ** 2)
    drift = np.roll(SM[0], int(t * 14), 1) * 0.7 + np.roll(SM[1], -int(t * 22), 0) * 0.3
    beam = np.clip((r + 140 * (drift - 0.5) - d) / max(60.0, r * 0.45), 0, 1)
    beam = beam * beam * (3 - 2 * beam)
    big = max(W, H) * 1.3 * spread                    # the breath: the light spreads to the whole canvas with smoky edges
    breath = np.clip((big + 380 * (drift - 0.5) - d) / 420, 0, 1) if spread > 0 else 0
    halo = 0.10 * np.exp(-(d / (r * 2.2 + 1)) ** 2)
    L = np.clip(np.maximum(beam, breath) + halo, 0, 1) * (0.94 + 0.06 * np.sin(t * 23) * np.sin(t * 7))   # a living torch
    L = np.maximum(L, 0.025)
    fl = next((k for k, (ft, fn) in enumerate(FLASH) if ft <= t < ft + fn / FPS), None)
    if fl is not None:                                # a glitch flash: the whole canvas, the signal shaking (no rectangles)
        L = np.ones_like(L) * 1.05
        sh = (np.sin(yy[:, :1] / 23 + i) * 18).astype(np.float32)
        mx = (xx + sh).astype(np.float32); my = yy
        view = cv2.merge([cv2.remap(view[..., 0], mx + 16, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE),
                          cv2.remap(view[..., 1], mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE),
                          cv2.remap(view[..., 2], mx - 16, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)])
    f = view * L[..., None]
    bloom = interp(BLOOM, t)[0] * (0.75 + 0.25 * np.sin(t * 2 * np.pi / 2.4)) if REDGLOW is not None and fl is None else 0
    if bloom > 0.01:                                  # the red spot breathes its own light (screen blend: light added, paint kept)
        g = cv2.warpAffine(REDGLOW, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0)) * bloom * np.clip(L * 1.6, 0, 1)[..., None]
        f = 255 - (255 - f) * (255 - np.clip(g, 0, 255)) / 255
    if os.environ.get('DUST') == '1' and fl is None and r > 20:   # dust drifting in the beam: OFF since 11 Dec, her word on v7
        # ('delete these sparkling dots from the painting show'); DUST=1 brings it back
        for k, (dx, dy, sp, sz) in enumerate(dust):
            px = (lx + (dx - 0.5) * r * 2.2 + np.sin(t * (0.4 + sp) + k) * 30) % W
            py = (ly + (dy - 0.5) * r * 2.2 - t * (12 + 30 * sp)) % H
            if (px - lx) ** 2 + (py - ly) ** 2 < r * r:
                cv2.circle(f, (int(px), int(py)), 1 + int(sz * 2), (190, 205, 215), -1, cv2.LINE_AA)
    enc.stdin.write(np.clip(f, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait()
print('OK', SCENE, out, n, 'frames')
