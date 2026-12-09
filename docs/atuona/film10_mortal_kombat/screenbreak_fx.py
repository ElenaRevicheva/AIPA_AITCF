"""9 Dec 2026, MORTAL KOMBAT piece 4: the viewer's screen breaks, frame by frame on the laptop (free).

Her words (after 22:51 UTC): "Is it possible to make the best special effects ever than when the statue pieces like is
falling into the screen? Like you should feel it with the skin that your screen is broken. So this is this dangerous, this
special effect."  v1 (vmk11a43_screenbreak__fx.mp4) was a push, a flash and the crack laid over.  v2: the shard rushes at
the lens; white flash, one black frame, a hard decaying jolt, colour split; the cracks race out from the impact in 0.15 s
and the picture refracts behind them; then a real broken-display look: a black ink stain spreading from the hit, coloured
dead lines, glitching rows.

python screenbreak_fx.py <in.mp4> <crack.jpg> <out.mp4>   (needs ffmpeg on PATH, numpy, opencv)"""
import subprocess, sys
import numpy as np, cv2

SRC, CRACK, OUT = sys.argv[1:4]
W, H, FPS, T0 = 1280, 720, 24, 1.70
PX, PY = 0.60, 0.58                      # impact point (a big shard flies at it in vmk11a43)
rng = np.random.default_rng(101)         # poem #101: a fixed seed, the same film every render

crack = cv2.imread(CRACK, cv2.IMREAD_GRAYSCALE)
crack = cv2.resize(crack, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
cy, cx = np.unravel_index(np.argmax(cv2.GaussianBlur(crack, (0, 0), 25)), crack.shape)   # the crushed star of the crack
M = np.float32([[1, 0, PX * W - cx], [0, 1, PY * H - cy]])
crack = cv2.warpAffine(crack, M, (W, H))
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dist = np.hypot(xx - PX * W, yy - PY * H)
soft = cv2.GaussianBlur(crack, (0, 0), 3)
gx, gy = cv2.Sobel(soft, cv2.CV_32F, 1, 0, ksize=5), cv2.Sobel(soft, cv2.CV_32F, 0, 1, ksize=5)
ink_noise = cv2.GaussianBlur(rng.random((H, W)).astype(np.float32), (0, 0), 9)
ink_noise = (ink_noise - ink_noise.min()) / (ink_noise.max() - ink_noise.min())
lines = [(int(rng.integers(80, W - 80)), c, int(rng.integers(2, 4)), T0 + 0.2 + 0.25 * i)
         for i, c in enumerate([(255, 0, 255), (0, 255, 80), (255, 255, 255), (255, 0, 255), (0, 255, 255)])]

dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', SRC, '-vf', f'fps={FPS},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'],
                       stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                        '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p', OUT], stdin=subprocess.PIPE)
n = 0
while True:
    buf = dec.stdout.read(W * H * 3)
    if len(buf) < W * H * 3: break
    f = np.frombuffer(buf, np.uint8).reshape(H, W, 3).astype(np.float32)
    t = n / FPS; n += 1
    if 1.25 <= t:                        # the shard rushes at the lens: push in toward the impact point, then hold
        k = min(1.0, (t - 1.25) / 0.45); z = 1 + 0.55 * k * k
        A = np.float32([[z, 0, PX * W * (1 - z)], [0, z, PY * H * (1 - z)]])
        f = cv2.warpAffine(f, A, (W, H), borderMode=cv2.BORDER_REFLECT)
    if t >= T0:
        d = t - T0
        amp = 34 * np.exp(-d * 5)        # the jolt
        f = cv2.warpAffine(f, np.float32([[1, 0, rng.uniform(-amp, amp)], [0, 1, rng.uniform(-amp, amp)]]), (W, H), borderMode=cv2.BORDER_REFLECT)
        grow = np.clip((d * 9000 - dist) / 60 + 1, 0, 1)                      # the cracks race out from the hit
        c = crack * grow
        f = cv2.remap(f, xx + gx * 0.9 * grow, yy + gy * 0.9 * grow, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)  # refraction
        s = int(round(12 * np.exp(-d * 4) + 2))                              # colour split
        f[:, :, 2] = np.roll(f[:, :, 2], -s, axis=1); f[:, :, 0] = np.roll(f[:, :, 0], s, axis=1)
        f = f * (1 - 0.35 * c[..., None]) + 255 * 0.95 * c[..., None]       # bright glass edges over a darker seam
        if d > 0.15:                                                         # the display bleeds: black ink from the hit
            r = 40 + 160 * min(1, (d - 0.15) / 1.2)
            edge = dist / r + (ink_noise - 0.5) * 0.9
            ink = np.clip((1.0 - edge) * 6, 0, 1)
            fringe = np.clip(1 - np.abs(edge - 1.0) * 8, 0, 1)
            f = f * (1 - ink[..., None]) + np.array([255, 40, 200], np.float32) * (fringe * 0.5)[..., None]
        for x, col, w, ts in lines:                                          # dead lines, flickering
            if t >= ts and rng.random() < 0.85:
                f[:, x:x + w] = col
        if rng.random() < 0.18:                                              # a row of the picture jumps
            y0 = int(rng.integers(0, H - 60)); hh = int(rng.integers(12, 60))
            f[y0:y0 + hh] = np.roll(f[y0:y0 + hh], int(rng.integers(-90, 90)), axis=1)
        if d < 3 / FPS: f = f * 0.25 + 255 * 0.75                            # white flash, two frames
        elif d < 4 / FPS: f = f * 0.15                                       # then one dark frame
    enc.stdin.write(np.clip(f, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait(); dec.wait()
print('OK', OUT, n, 'frames')
