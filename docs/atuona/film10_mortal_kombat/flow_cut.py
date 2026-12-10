"""10 Dec 2026, MORTAL KOMBAT: the rough cut as one organic flow. Elena: "each video shot should go to other video shot
without any interruption. It should be the flow, organic flow."

Reads the pieces rough_cut.py wrote (work/list.txt, in film order) and joins them with a soft dissolve (0.6 s) instead of a
hard cut. The one glitch she asked for (the seductive dance -> the hotel room) keeps its hard edges: a dissolve around it would
blur it away. Writes only MORTAL_KOMBAT_ROUGH_CUT_<v>_FLOW.mp4 and its phone copy; reads everything else.

    python docs/atuona/film10_mortal_kombat/flow_cut.py v2
"""
import os, subprocess, sys

V = sys.argv[1]
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
D = f'{R}/render_rough_cut_{V}'
X = 0.6

parts = [l.split("'")[1] for l in open(f'{D}/work/list.txt', encoding='utf-8') if l.strip()]
dur = lambda p: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
lens = [dur(p) for p in parts]
glitch = [i for i, p in enumerate(parts) if 'glitch' in os.path.basename(p)]   # every glitch piece (club->room, the bones, the curly Ule): hard edges

# join in groups: a dissolve chain inside each group, hard cuts only into and out of the glitch
groups, cur = [], []
for i in range(len(parts)):
    if i in glitch:
        if cur: groups.append(cur)
        groups.append([i]); cur = []
    else:
        cur.append(i)
if cur: groups.append(cur)

outs = []
for g, idx in enumerate(groups):
    o = f'{D}/work/flow_{g:02d}.mp4'
    if len(idx) == 1:
        outs.append(parts[idx[0]]); continue
    args, fc, last, off = ['ffmpeg', '-v', 'error', '-y'], [], '[0:v]', 0.0
    for p in (parts[i] for i in idx):
        args += ['-i', p]
    for k in range(1, len(idx)):
        off += lens[idx[k - 1]] - X
        tag = f'[x{k}]'
        fc.append(f'{last}[{k}:v]xfade=transition=fade:duration={X}:offset={off:.3f}{tag}')
        last = tag
    args += ['-filter_complex', ';'.join(fc), '-map', last, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', o]
    subprocess.run(args, check=True)
    outs.append(o)

with open(f'{D}/work/flow_list.txt', 'w', encoding='utf-8') as f:
    f.writelines(f"file '{p}'\n" for p in outs)
final = f'{D}/MORTAL_KOMBAT_ROUGH_CUT_{V}_FLOW.mp4'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{D}/work/flow_list.txt', '-c', 'copy', final], check=True)
phone = f'{R}/00_PLAN/MORTAL_KOMBAT_ROUGH_CUT_{V}_FLOW_phone.mp4'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', final, '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-crf', '24', '-preset', 'fast',
                '-movflags', '+faststart', phone], check=True)
t = dur(final)
print(f'FLOW {len(parts)} pieces, {len(parts) - 1 - 2 * len(glitch)} dissolves, glitch hard cuts {2 * len(glitch)}, length {int(t // 60)}:{t % 60:04.1f} ({t:.1f} s)')
