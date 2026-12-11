"""10 Dec 2026, MORTAL KOMBAT: the Gauguin opening, take 3 (plan 10.141). Her words: "we should make this glitching, making it far
away, making it closer. Look at the experience of Arearea, how it was made ... without destroying any Gauguin's ... I do not want
to even touch Gauguin's talent". So the painting itself is never changed, recoloured or redrawn (take 2's cold glow on the spirit
is gone): only the CAMERA moves and the SIGNAL glitches. The camera is far away (the painting small at the end of a dark hall),
then a glitch throws it close on the spirit, back far, near again, and at last it pulls slowly away into the dark. The glitches
are 3-frame signal tears between distances (colour channels split, slices slip), the way the film's other glitches cut. The
Arearea post recipe (ghost.sh, 11 Oct) on top: a light halation, the underground grade, vignette. Its afterimage (lagfun) is left out: it smeared the painting into streaks (take 3a). Free, laptop.
    python gauguin_opening_glitch.py <painting.jpg> <out.mp4>"""
import sys, os, subprocess, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
if os.path.exists(out): sys.exit(f'{out} exists, nothing written')
P = cv2.imread(src); ph, pw = P.shape[:2]
W, H, FPS = 1920, 1080, 24
ALL = (pw / 2, ph / 2); SPIRIT = (0.20 * pw, 0.27 * ph)
# (seconds, zoom from, zoom to, centre from, centre to); zoom 1 = the painting fills the height; a glitch sits between shots
SHOTS = [(1.9, 0.52, 0.60, ALL, ALL),            # far away, out of the dark
         (1.5, 2.50, 2.75, SPIRIT, SPIRIT),      # close: the spirit watching
         (1.1, 0.60, 0.66, ALL, ALL),            # far again
         (1.3, 1.30, 1.45, ALL, ALL),            # nearer, the whole bed
         (2.0, 2.30, 2.70, SPIRIT, SPIRIT),      # close on the spirit, the longest look
         (2.8, 2.70, 0.38, SPIRIT, ALL)]         # pulled slowly away into the dark
GL = 3                                            # glitch frames between shots
def view(z, c):
    s = H / ph * z; vw, vh = W / s, H / s
    cx = min(max(c[0], vw / 2), pw - vw / 2) if vw < pw else pw / 2
    cy = min(max(c[1], vh / 2), ph - vh / 2) if vh < ph else ph / 2
    M = np.float32([[s, 0, W / 2 - cx * s], [0, s, H / 2 - cy * s]])
    return cv2.warpAffine(P, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
rng = np.random.default_rng(101)
def tear(f, k):
    g = f.copy(); d = int(rng.integers(14, 34))
    g[..., 0] = np.roll(f[..., 0], -d, 1); g[..., 2] = np.roll(f[..., 2], d, 1)
    for _ in range(int(rng.integers(5, 10))):
        y = int(rng.integers(0, H - 40)); h = int(rng.integers(8, 90))
        g[y:y + h] = np.roll(g[y:y + h], int(rng.integers(-140, 140)), 1)
    return np.clip(g.astype(np.float32) * (1.25 if k == 1 else 0.85), 0, 255).astype(np.uint8)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
    '-vf', "split[a][b];[b]curves=all='0/0 0.62/0 1/1',gblur=sigma=18[bloom];[a][bloom]blend=all_mode=screen:all_opacity=0.22,"
           "colorbalance=rs=0.07:gs=-0.02:bs=0.02:rm=0.02:rh=0.03:bh=-0.03,curves=all='0/0 0.12/0.06 0.5/0.47 1/0.97',"
           "vignette=angle=PI/4.2,noise=alls=7:allf=t,format=yuv420p",
    '-c:v', 'libx264', '-crf', '14', out], stdin=subprocess.PIPE)
total = 0
for si, (sec, z0, z1, c0, c1) in enumerate(SHOTS):
    n = int(sec * FPS)
    if si > 0:
        nxt = view(z0, c0)
        for k in range(GL): enc.stdin.write(tear(nxt, k).tobytes()); total += 1
    for i in range(n):
        t = i / max(1, n - 1); e = t * t * (3 - 2 * t)
        z = z0 * (z1 / z0) ** e; c = (c0[0] + (c1[0] - c0[0]) * e, c0[1] + (c1[1] - c0[1]) * e)
        f = view(z, c).astype(np.float32)
        if si == 0: f *= min(1.0, i / (0.9 * FPS))                      # out of black
        if si == len(SHOTS) - 1: f *= min(1.0, (n - 1 - i) / (1.2 * FPS)) if i > n - 1.2 * FPS else 1.0   # into the dark
        enc.stdin.write(np.clip(f, 0, 255).astype(np.uint8).tobytes()); total += 1
enc.stdin.close(); enc.wait()
print('OK', out, total, 'frames', round(total / FPS, 2), 's')
