"""10 Dec 2026, MORTAL KOMBAT: the opening on Gauguin's Manao tupapau (Spirit of the Dead Watching, 1892), the way AREAREA opened
on its painting (plan 10.140). Her pick: "I think a spirit of the dead watching fits"; then "It should start with this picture of
Paul Gauguin ... like we made Arearea." The painting is shown as itself, unchanged (the museum's own image, public domain): it
fades in from black, whole, then the camera pushes very slowly away from the bed toward the spirit at the back, and the spirit
alone takes a faint cold glow, as if death is watching. Free, on the laptop. Writes one new file only.
    python gauguin_opening.py <painting.jpg> <out.mp4> [seconds=9]"""
import sys, os, subprocess, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
secs = float(sys.argv[3]) if len(sys.argv) > 3 else 9.0
if os.path.exists(out): sys.exit(f'{out} exists, nothing written')
P = cv2.imread(src).astype(np.float32)
ph, pw = P.shape[:2]
W, H, FPS = 1920, 1080, 24
SX, SY = 0.20 * pw, 0.20 * ph          # the spirit's face (from the painting itself, top left)
glow = np.zeros((ph, pw), np.float32)
cv2.ellipse(glow, (int(SX), int(SY + 0.06 * ph)), (int(0.08 * pw), int(0.17 * ph)), 0, 0, 360, 1.0, -1)
glow = cv2.GaussianBlur(glow, (0, 0), 0.04 * pw)
cold = np.array([255, 230, 200], np.float32)   # BGR: a cold blue-white
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                        '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
n = int(secs * FPS); rng = np.random.default_rng(7)
for i in range(n):
    t = i / (n - 1)
    e = t * t * (3 - 2 * t)                                    # ease in and out
    hold = min(1.0, max(0.0, (t - 0.18) / 0.82))                # the whole painting first, then the push
    z = 1.0 + 1.25 * (hold * hold * (3 - 2 * hold))
    g = 0.55 * min(1.0, max(0.0, (t - 0.35) / 0.5))             # the spirit's glow rises in the second half
    img = P * (1 - g * glow[..., None]) + (P * 0.6 + cold * 0.4) * (g * glow[..., None])
    s = H / ph * z                                              # one continuous scale: the whole painting framed on black at
    vw, vh = W / s, H / s                                       # the start, the spirit filling the left third at the end
    cx = pw / 2 + (SX - pw / 2) * hold; cy = ph / 2 + (SY + 0.08 * ph - ph / 2) * hold
    cx = min(max(cx, vw / 2), pw - vw / 2) if vw < pw else pw / 2   # never show past the canvas edge once it fills the screen
    cy = min(max(cy, vh / 2), ph - vh / 2) if vh < ph else ph / 2
    M = np.float32([[s, 0, W / 2 - cx * s], [0, s, H / 2 - cy * s]])
    frame = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
    fade = min(1.0, t / 0.16)                                   # in from black
    frame = frame * fade * (0.96 + 0.04 * np.sin(i / FPS * 2 * np.pi / 2.5))
    frame += rng.normal(0, 4.0, frame.shape[:2])[..., None]     # film grain
    enc.stdin.write(np.clip(frame, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait()
print('OK', out, n, 'frames')
