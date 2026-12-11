"""11 Dec 2026, MORTAL KOMBAT v15: the finished shots WITHOUT their old typed stanza (plan 10.151).
v13/v14 built the shots "clean" from each render's seg_<shot>.mp4, but the compiler burns the stanza INTO seg_ (its own log:
`...,format=yuv420p,ass=flow_<shot>.ass:fontsdir=../../fonts_term[v]`), so nine shots still carried the old text under the new
typing. This replays the compiler's OWN logged command for each seg_ (ffmpeg-commands.log in the render folder: the same looked
clip, the same scale, crop, slow motion and interpolation), with only the `,ass=...` part taken out, and writes
seg_<shot>_clean.mp4 next to it. Nothing existing is touched. Free, laptop.
    python clean_segs.py <render dir name> [...]"""
import sys, os, re, shlex, subprocess
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
for r in sys.argv[1:]:
    log = f'{R}/{r}/ffmpeg-commands.log'
    for line in open(log, encoding='utf-8', errors='replace'):
        if not line.startswith('ffmpeg ') or 'seg_' not in line or ',ass=' not in line: continue
        a = shlex.split(line.strip().replace('\\', '/'))
        out = a[-1]
        if not re.search(r'/seg_[^/]+\.mp4$', out): continue
        clean = out[:-4] + '_clean.mp4'
        if os.path.exists(clean): print('have', clean); continue
        i = a.index('-filter_complex')
        a[i + 1] = re.sub(r',ass=[^\[\];,]+(:fontsdir=[^\[\];,]+)?', '', a[i + 1])
        assert 'ass=' not in a[i + 1], a[i + 1]
        a[-1] = clean
        subprocess.run(a[:1] + ['-v', 'error'] + a[1:], check=True, cwd=f'{R}/{r}/work')
        print('OK', clean)
