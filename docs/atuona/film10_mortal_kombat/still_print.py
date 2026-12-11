"""11 Dec 2026, MORTAL KOMBAT: a third glitch language for her kept stills, "the print" (plan 10.148), to compare with the melt
(still_melt.py). Her words: "make another version of melt, another super arthouse trendy approach to compare and i will choose
the best".
The still becomes a two-ink risograph, the printing of art-magazine posters: a black halftone screen at 45 degrees and a
fluorescent red-pink screen at 15 degrees on warm paper. A scan bar prints the black, the pink lands out of register and slides
in, the two inks drift apart and back while the camera pushes in, they split hard for a frame, and the ink floods the paper to
black. Only the still's own light and its reds decide where the dots fall; nothing is drawn. ~2.25 s, 24 fps. Free, laptop.
Writes 02_CLIPS/glitch/glitch_print_<name>.mp4 ('glitch' in the name gives hard cuts in flow_cut.py).
    python still_print.py <still.jpg> [...]"""
import subprocess, os, sys
import numpy as np, cv2
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
OUT = f'{R}/02_CLIPS/glitch'
W, H, FPS, T = 1920, 1080, 24, 2.25
PAPER = np.array([214, 226, 236], np.float32)          # warm off-white (BGR)
BLACK = np.array([34, 28, 26], np.float32)             # riso black
PINK = np.array([168, 72, 255], np.float32)            # riso fluorescent pink (BGR)
rng = np.random.default_rng(87)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
paper_tex = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 1.4) * 6

def screen(tone, angle, cell, grow=1.0):
    """halftone: 1 where ink lands. tone 0..1 = how much ink"""
    a = np.deg2rad(angle)
    u = (xx * np.cos(a) + yy * np.sin(a)) / cell
    v = (-xx * np.sin(a) + yy * np.cos(a)) / cell
    du, dv = u - np.floor(u) - 0.5, v - np.floor(v) - 0.5
    d = np.sqrt(du * du + dv * dv)
    return (d < np.sqrt(np.clip(tone * grow, 0, 1.3)) * 0.56).astype(np.float32)

def inks(img):
    f = img.astype(np.float32)
    b, g, r = f[..., 0], f[..., 1], f[..., 2]
    lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
    lum = np.clip((lum - 0.03) * 1.6, 0, 1) ** 0.8            # night stills: lift the light so the paper speaks
    dark = 1 - lum
    red = np.clip((r - np.maximum(g, b) - 12) / 50, 0, 1)
    pink = np.clip(red * 1.0 + (lum * (1 - lum)) * 1.1, 0, 1)  # the reds, and the skin and the light's edges
    return cv2.GaussianBlur(dark, (0, 0), 1.0), cv2.GaussianBlur(pink, (0, 0), 1.0)

def shift(m, dx, dy):
    M = np.float32([[1, 0, dx], [0, 1, dy]])
    return cv2.warpAffine(m, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

def push(img, z):
    M = cv2.getRotationMatrix2D((W / 2, H / 2), 0, z)
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)

def ease(x): x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)

for src in sys.argv[1:]:
    name = os.path.splitext(os.path.basename(src))[0]
    out = f'{OUT}/glitch_print_{name}.mp4'
    if os.path.exists(out): print('have', out); continue
    base = cv2.imread(src)
    base = cv2.resize(base, (W, H), interpolation=cv2.INTER_AREA) if base.shape[:2] != (H, W) else base
    n = int(T * FPS)
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS),
                          '-i', '-', '-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', out],
                         stdin=subprocess.PIPE)
    for i in range(n):
        t = i / FPS
        dark, pink = inks(push(base, 1.0 + 0.06 * t / T))
        grow = 1.0 + 2.2 * ease((t - 1.7) / 0.55)               # the flood: dots swell until the paper is black
        kb = screen(dark, 45, 7.0, grow)
        kp = screen(pink, 15, 7.0, grow if t > 1.7 else 1.0)
        bar = H * ease(t / 0.3)                                  # the scan bar prints the black
        kb = kb * (yy < bar)
        if t < 0.25: kp = kp * 0
        mis = 44 * (1 - ease((t - 0.25) / 0.45)) if t < 0.7 else 9 * np.sin(t * 9.0)   # the pink lands, then breathes
        if 1.42 <= t < 1.55: mis = 70                             # the hard split
        kp = shift(kp, mis, -mis * 0.35)
        if abs(t - 1.5) < 0.5 / FPS: kb = kb * 0                  # one frame of the pink alone
        fr = PAPER[None, None, :] + paper_tex[..., None]
        fr = fr * (1 - kp[..., None]) + (fr * PINK / 255) * kp[..., None]          # inks multiply, as on paper
        fr = fr * (1 - kb[..., None] * 0.92) + (fr * BLACK / 255) * kb[..., None] * 0.92
        p.stdin.write(np.clip(fr, 0, 255).astype(np.uint8).tobytes())
    p.stdin.close(); p.wait()
    print('OK', out, n, 'frames')
