"""11 Dec 2026, MORTAL KOMBAT: a second glitch language for her kept stills, "the melt" (plan 10.148). Her words, with mkbones2,
mk9b and mk8a20 picked from the never-filmed stills: "Make these glitch stills glitch in a different way - make them super
stylish, arthouse, surrealistic but not a Cinderella cartoon. Create some other approach so that they look different from other
glitches and show me first for the approval".
The first language (still_glitch.py, after the curly Ule glitch) is a TV signal failing: tear, red/cyan split, flash. This one is
a photograph melting: silver black and white where only RED survives (the red threads, the ribbon), and the picture's own light
runs down the frame like hot wax (pixel sorting: in every column the pixels inside a band of brightness are sorted, so bright
runs drip downward), then it pulls back together for one negative frame and melts into black. No drawing, no colour added:
only the still's own pixels, moved. ~2.2 s, 24 fps. Free, laptop (numpy + ffmpeg).
Writes 02_CLIPS/glitch/glitch_melt_<name>.mp4 ('glitch' in the name gives hard cuts in flow_cut.py).
    python still_melt.py <still.jpg> [...]"""
import subprocess, os, sys
import numpy as np, cv2
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
OUT = f'{R}/02_CLIPS/glitch'
W, H, FPS = 1920, 1080, 24
T = 2.25
rng = np.random.default_rng(101)

def silver_red(img):
    """black and white silver print; only red keeps its colour"""
    f = img.astype(np.float32)
    b, g, r = f[..., 0], f[..., 1], f[..., 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    lum = np.clip((lum - 8) * 1.18, 0, 255)                     # deeper blacks, a little more contrast
    red = np.clip((r - np.maximum(g, b) - 14) / 36, 0, 1)        # how red a pixel is
    red = cv2.GaussianBlur(red, (0, 0), 1.2)[..., None]
    grey = np.repeat(lum[..., None], 3, 2)
    deep = np.stack([b * 0.35, g * 0.25, np.clip(r * 1.15, 0, 255)], 2)   # the red itself, deeper
    return np.clip(grey * (1 - red) + deep * red, 0, 255).astype(np.uint8)

def melt(img, lo, hi):
    """pixel sort down every column inside the brightness band [lo, hi]: bright runs drip downward"""
    lum = img.astype(np.float32) @ np.array([0.114, 0.587, 0.299], np.float32)
    m = (lum >= lo) & (lum <= hi)
    mt = m.T                                                     # columns as rows: (W, H)
    start = mt & ~np.concatenate([np.zeros((mt.shape[0], 1), bool), mt[:, :-1]], 1)
    seg = np.cumsum(start.ravel()).reshape(mt.shape)             # one id per run, increasing in column-major order
    idx = np.flatnonzero(mt.ravel())                             # positions of band pixels, in (column, row) order
    if not len(idx): return img
    pix = img.transpose(1, 0, 2).reshape(-1, 3)
    key_l = lum.T.ravel()[idx]
    order = np.lexsort((key_l, seg.ravel()[idx]))                # inside each run: darker first, brighter falls to the bottom
    out = pix.copy(); out[idx] = pix[idx][order]
    return out.reshape(W, H, 3).transpose(1, 0, 2)

def push(img, z, dx=0.0):
    M = cv2.getRotationMatrix2D((W / 2 + dx, H / 2), 0, z)
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)

def ease(x): x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)

for src in sys.argv[1:]:
    name = os.path.splitext(os.path.basename(src))[0]
    out = f'{OUT}/glitch_melt_{name}.mp4'
    if os.path.exists(out): print('have', out); continue
    base = cv2.imread(src)
    base = cv2.resize(base, (W, H), interpolation=cv2.INTER_AREA) if base.shape[:2] != (H, W) else base
    sil = silver_red(base)
    n = int(T * FPS)
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS),
                          '-i', '-', '-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', out],
                         stdin=subprocess.PIPE)
    for i in range(n):
        t = i / FPS
        z = 1.0 + 0.05 * t / T                                   # the slow push: never a frozen photograph
        fr = push(sil, z)
        # the melt: the band of brightness that runs widens, holds, closes, then opens fully at the end
        if t < 0.35:   a = 0.0
        elif t < 1.15: a = ease((t - 0.35) / 0.8)
        elif t < 1.45: a = 1.0 - ease((t - 1.15) / 0.3) * 0.85
        else:          a = 0.15 + ease((t - 1.6) / 0.6) * 0.85
        if a > 0.01:
            lo, hi = 215 - 175 * a, 255            # take 2: a wide band, so whole runs of the picture drip
            fr = melt(fr, lo, hi)
        if abs(t - 1.46) < 0.5 / FPS:                            # one negative frame as it pulls back together
            fr = 255 - fr
        if t > 1.75:                                             # melts into black
            fr = (fr.astype(np.float32) * (1 - ease((t - 1.75) / 0.5))).astype(np.uint8)
        grain = rng.normal(0, 7, (H // 2, W // 2, 1)).astype(np.float32)
        grain = cv2.resize(grain, (W, H))[..., None]
        fr = np.clip(fr.astype(np.float32) + grain, 0, 255).astype(np.uint8)
        p.stdin.write(fr.tobytes())
    p.stdin.close(); p.wait()
    print('OK', out, n, 'frames')
