"""11 Dec 2026, MORTAL KOMBAT: join the Gauguin opening to the cut frame by frame (plan 10.142). Three ffmpeg joins of the opening
and cut v5 (xfade in one graph; trim + concat; three rendered parts + concat) all came out 973 frames (40 s) short, because the
filters re-time cut v5's frames. Here no timestamps are used at all: every frame is read in order, the dissolve is blended by
hand, and the frames go straight to the encoder; the frame count is checked against the sum. Writes one new file only.
    python join_frames.py <first.mp4> <second.mp4> <dissolve frames> <out.mp4>"""
import sys, os, subprocess, cv2, numpy as np
a, b, nd, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
if os.path.exists(out): sys.exit(f'{out} exists, nothing written')
W, H = 1920, 1080
def frames(p):
    cap = cv2.VideoCapture(p)
    while True:
        ok, f = cap.read()
        if not ok: break
        yield f if f.shape[:2] == (H, W) else cv2.resize(f, (W, H), interpolation=cv2.INTER_AREA)
A = list(frames(a))
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                        '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
n = 0
for f in A[:len(A) - nd]: enc.stdin.write(f.tobytes()); n += 1
nb = 0
for k, f in enumerate(frames(b)):
    nb += 1
    if k < nd:
        w = (k + 1) / (nd + 1); f = cv2.addWeighted(A[len(A) - nd + k], 1 - w, f, w, 0)
    enc.stdin.write(f.tobytes()); n += 1
enc.stdin.close(); enc.wait()
expect = len(A) + nb - nd
print('first', len(A), 'second', nb, 'written', n, 'expected', expect, 'OK' if n == expect else 'MISMATCH', f'{n / 24:.2f} s')
