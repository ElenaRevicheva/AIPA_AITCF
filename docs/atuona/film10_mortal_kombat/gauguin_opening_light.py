"""11 Dec 2026, MORTAL KOMBAT: the Gauguin opening, take 4 (plan 10.142). Her words on take 3: "I do not like the Gauguin opening.
Make it super stylish. Now you just put quadratic parts of the painting ... Play with it. Be creative", then "Please avoid this
quadratic approach. Like it's looking like a cut from the paper." And before: "I do not want to even touch Gauguin's talent."

So: no rectangle ever. The camera never leaves the canvas (its edges are never seen), and only LIGHT moves: a soft torch in a
closed museum at night, dust drifting in its beam, finds the spirit's face; a glitch flash; the light finds the girl's eyes looking
back at us and drifts up to the flowers; a second flash; then the light spreads like breath across the whole painting, with
smoky, never straight edges, while the camera pulls back; at the end it breathes out, the spirit's eyes the last thing lit.
The paint is never recoloured: every pixel is the painting times a light level (0..1), nothing else. Free, on the laptop.
    python gauguin_opening_light.py <painting.jpg> <out.mp4>"""
import sys, os, subprocess, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
if os.path.exists(out): sys.exit(f'{out} exists, nothing written')
P = cv2.imread(src).astype(np.float32); ph, pw = P.shape[:2]
W, H, FPS, SECS = 1920, 1080, 24, 11.5
ZMIN = (W / H) * ph / pw * 1.02            # the closest the camera may pull back and still never show a canvas edge
SPIRIT, EYES, FLOWERS, ALL = (0.20, 0.25), (0.875, 0.36), (0.50, 0.11), (0.50, 0.50)
# camera keyframes: (time, centre in painting fractions, zoom); light keyframes: (time, centre, radius px on screen, spread 0..1)
CAM = [(0.0, SPIRIT, 2.35), (3.4, SPIRIT, 2.15), (3.6, EYES, 2.5), (5.1, EYES, 2.3), (6.2, FLOWERS, 2.0), (6.4, SPIRIT, 2.2),
       (10.3, ALL, ZMIN), (11.5, ALL, ZMIN * 1.04)]
LIGHT = [(0.0, SPIRIT, 0, 0), (0.7, SPIRIT, 30, 0), (2.0, SPIRIT, 330, 0), (3.4, SPIRIT, 360, 0),
         (3.6, EYES, 0, 0), (3.9, EYES, 300, 0), (5.1, EYES, 320, 0), (6.2, FLOWERS, 380, 0),
         (6.4, SPIRIT, 120, 0), (9.6, SPIRIT, 300, 1), (10.4, SPIRIT, 300, 1), (11.2, SPIRIT, 150, 0), (11.5, SPIRIT, 0, 0)]
FLASH = [(3.45, 3), (6.25, 3)]                       # (time, frames): the whole canvas lit, the signal shaking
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
    if fl is None and r > 20:                         # dust drifting in the beam
        for k, (dx, dy, sp, sz) in enumerate(dust):
            px = (lx + (dx - 0.5) * r * 2.2 + np.sin(t * (0.4 + sp) + k) * 30) % W
            py = (ly + (dy - 0.5) * r * 2.2 - t * (12 + 30 * sp)) % H
            if (px - lx) ** 2 + (py - ly) ** 2 < r * r:
                cv2.circle(f, (int(px), int(py)), 1 + int(sz * 2), (190, 205, 215), -1, cv2.LINE_AA)
    enc.stdin.write(np.clip(f, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait()
print('OK', out, n, 'frames')
