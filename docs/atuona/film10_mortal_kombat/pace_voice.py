"""11 Dec 2026, MORTAL KOMBAT: the narrator paced (plan 10.147). Her words: "Make sure voice over is pronouncing the poem
gradually, not rushing so that pausas are present otherwise the watcher will not understand anything." Each line of the poem
was recorded on its own (onyx at 0.85, vo_mk_v11_lines.json); here the lines of a stanza are joined with real silence between
them (PAUSE s), one file per stanza, mk_<stanza>.mp3, which mix_voice.py lays on the film. Free, laptop.
    python pace_voice.py <lines dir> <out dir> [pause s]"""
import subprocess, os, sys, re, glob
LINES, OUT = sys.argv[1], sys.argv[2]
PAUSE = float(sys.argv[3]) if len(sys.argv) > 3 else 0.8
os.makedirs(OUT, exist_ok=True)
by = {}
for f in glob.glob(f'{LINES}/mk_*_L*.mp3'):
    k, n = re.match(r'mk_(.+)_L(\d+)\.mp3', os.path.basename(f)).groups()
    by.setdefault(k, []).append((int(n), f))
tot = 0.0
for k, fs in sorted(by.items()):
    fs = [f for _, f in sorted(fs)]
    out = f'{OUT}/mk_{k}.mp3'
    if os.path.exists(out): sys.exit(f'{out} exists, nothing written')
    ins, fc = [], []
    for i, f in enumerate(fs):
        ins += ['-i', f]
        fc.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=mono[a{i}]')
    seq = ''
    for i in range(len(fs)):
        seq += f'[a{i}]'
        if i < len(fs) - 1:
            fc.append(f'anullsrc=r=48000:cl=mono,atrim=0:{PAUSE}[s{i}]'); seq += f'[s{i}]'
    fc.append(f'{seq}concat=n={2 * len(fs) - 1}:v=0:a=1[o]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + ins + ['-filter_complex', ';'.join(fc), '-map', '[o]', '-c:a', 'libmp3lame',
                    '-b:a', '192k', out], check=True)
    d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).decode())
    tot += d; print(f'{k:>4} {len(fs)} lines {d:5.1f} s')
print(f'total {tot:.1f} s, {len(by)} stanzas')
