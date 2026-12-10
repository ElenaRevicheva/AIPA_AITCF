"""10 Dec 2026, MORTAL KOMBAT: the moon dance made dark (plan 10.139). Her words: "We will make this video short with dance under
the moon. Looks realistic. Can we just make the flowers dark and something devilish inside of this shot? But we will keep what we
have." Free, on the laptop, frame by frame: the pink petals turn to falling ash (dark, colourless); the full moon turns to a blood
moon; a slow dark pulse. Skin, the gold gown and the red light stay. Reads the looked take, writes a new file only.
    python moon_devil.py <in.mp4> <out.mp4> [--frame t]  (--frame writes a test png next to out)"""
import sys, subprocess, numpy as np, cv2, os
src, out = sys.argv[1], sys.argv[2]
if os.path.exists(out): sys.exit(f'{out} exists, nothing written')

def devil(bgr, i):
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    h, s, v = hsv[..., 0] * 2, hsv[..., 1] / 255, hsv[..., 2] / 255
    H, W = bgr.shape[:2]
    # petals: small pink/red specks only (large red areas are the stage light and skin, kept)
    skin = (((h < 40) | (h > 320)) & (s > 0.12) & (s < 0.70) & (v > 0.25)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(skin, 8)
    big = np.zeros(n, bool); big[1:] = st[1:, cv2.CC_STAT_AREA] > 4000
    body = cv2.dilate(big[lab].astype(np.uint8), np.ones((25, 25), np.uint8)).astype(bool)   # skin, gowns and their edges
    cand = ((((h > 300) | (h < 12)) & (s > 0.50) & (v > 0.30)) & ~body).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(cand, 8)
    keep = np.zeros(n, bool); keep[1:] = (st[1:, cv2.CC_STAT_AREA] < 1400)
    m = cv2.GaussianBlur(cv2.dilate(keep[lab].astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.0)
    ash = cv2.cvtColor(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR).astype(np.float32) * 0.30
    img = bgr.astype(np.float32) * (1 - m[..., None]) + ash * m[..., None]
    # the moon: the largest round bright blob in the top 40% of the frame, filled, tinted to blood keeping its texture
    top = int(H * 0.40)
    br = np.zeros((H, W), np.uint8); br[:top] = ((v > 0.78) & (s < 0.30))[:top]
    n, lab, st, _ = cv2.connectedComponentsWithStats(br, 8)
    moon = np.zeros((H, W), np.float32)
    if n > 1:
        k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        x, y, w, hh, area = st[k]
        if area > 1500 and 0.6 < w / max(hh, 1) < 1.7:
            cv2.ellipse(moon, (int(x + w / 2), int(y + hh / 2)), (int(w / 2) + 2, int(hh / 2) + 2), 0, 0, 360, 1.0, -1)
            moon = cv2.GaussianBlur(moon, (0, 0), 2.5)
    lum = img.mean(axis=2)
    blood = np.stack([lum * 0.07, lum * 0.10, lum * 0.78], axis=2)   # BGR: a deep blood moon with its craters
    img = img * (1 - moon[..., None]) + blood * moon[..., None]
    img *= 0.93 + 0.05 * np.sin(i / 24 * 2 * np.pi / 3)   # a slow dark pulse, every 3 s
    return np.clip(img, 0, 255).astype(np.uint8)

if '--frame' in sys.argv:
    t = sys.argv[sys.argv.index('--frame') + 1]
    png = subprocess.check_output(['ffmpeg', '-v', 'error', '-ss', t, '-i', src, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-'])
    f = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)
    cv2.imwrite(out, np.hstack([f, devil(f, 0)])); print('test', out); sys.exit()
w, h = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
                                        '-of', 'csv=p=0', src]).decode().strip().split(','))
dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', src, '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-'], stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', '24', '-i', '-',
                        '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
i = 0
while True:
    b = dec.stdout.read(w * h * 3)
    if len(b) < w * h * 3: break
    enc.stdin.write(devil(np.frombuffer(b, np.uint8).reshape(h, w, 3), i).tobytes()); i += 1
enc.stdin.close(); enc.wait(); dec.wait()
print('OK', out, i, 'frames')
