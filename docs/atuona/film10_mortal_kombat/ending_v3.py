"""11 Dec 2026, MORTAL KOMBAT: the ending, third take (plan 10.147). Her words: "In the end when we describe the art history of
this Nevermore painting, make sure this history is truthful with facts, but iron claf make this story juicy, capturing the
attention and find some parallel with a poem that may appear but cite only facts, no imaginacion. Otherwise the watcher as well
will not understand why this painting is present at all ... After that yeah, my poem in Russian should appear but the same
typing style like stanzas."
The v8 ending streamed six dry lines and the Russian words too fast to read. Now every screen is typed by the film's own
stanza typing (type_stanza.mjs -> termAss), one screen at a time, and held to be read:
  A = the Nevermore torchlight (nevermore_ending_v2_light.mp4, 32 s) with the story's first screens; the narrator's last
      stanza ("... other fanatical lovers of Hiva Oa") ends over its first seconds, then the story begins.
  B = the same canvas at a low light level, drifting slowly (never recoloured, never redrawn: only the light and the camera,
      her Gauguin rule), with the rest of the story and then the whole poem in Russian, two stanzas a screen.
Facts (checked 11 Dec on the Courtauld record, Smarthistory, Wikipedia, Frommer's, Lonely Planet): painted in Tahiti,
February 1897, just after the death of the newborn child of Gauguin and Pahura; his daughter Aline died of pneumonia the
same year; his letter: not Poe's raven but the devil's bird keeping watch; he later swallowed arsenic and it did not kill him;
died 1903 in Atuona on Hiva Oa, buried in its cemetery on the hill; Jacques Brel buried there near him in 1978. Not verified,
so left out: the month and city of Aline's death, the price Delius paid, the exact date of the arsenic.
Free, laptop. Writes 07_GAUGUIN/nevermore_story_A.mp4 and nevermore_poem_ru_B.mp4.
    python ending_v3.py"""
import subprocess, os, sys, json
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
G = f'{R}/07_GAUGUIN'
REPO = 'D:/aideazz/ai-cofounders/cto-aipa'
WORK = f'{G}/ending_v3_work'
OUT_A, OUT_B = f'{G}/nevermore_story_A.mp4', f'{G}/nevermore_poem_ru_B.mp4'
for o in (OUT_A, OUT_B):
    if os.path.exists(o): sys.exit(f'{o} exists, nothing written')
os.makedirs(WORK, exist_ok=True)
STORY = [
    'Paul Gauguin. Nevermore.|Tahiti, February 1897.',
    'Just before, the newborn child|of Gauguin and Pahura had died.',
    'That same year his daughter Aline|died of pneumonia, far away in Europe.',
    'He wrote: not the raven of Edgar Poe,|but the bird of the devil, keeping watch.',
    'Later he swallowed arsenic.|It did not kill him.',
    'He died in 1903 in Atuona, on Hiva Oa,|and lies in its cemetery on the hill.',
    'In 1978 Jacques Brel was buried near him:|another fanatical lover of Hiva Oa.',
    'Atuona.|The name of this gallery.',
]
STORY_AT, STORY_D, IN_A = 8.5, 5.5, 4          # first screen at 8.5 s into A; 5.5 s a screen; 4 screens in A
RU_D = 7.0                                      # a Russian screen: typed in about 2.5 s, then held to be read
st = json.load(open(f'{REPO}/docs/atuona/film10_mortal_kombat/stanzas_v1.json', encoding='utf-8'))
ru = {s['shot']: (s['ru'] if isinstance(s['ru'], list) else [s['ru']]) for s in st}
order = [s['shot'] for s in st]
screens, cur = [], []                           # two stanzas a screen (a with its b), never more than 5 lines
for k in order:
    if cur and (len(cur) + len(ru[k]) > 5 or not (k[:-1] == prev[:-1] and k[-1:] in 'bc')):
        screens.append(cur); cur = []
    cur = cur + ru[k]; prev = k
screens.append(cur)
dur = lambda p: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
A_SRC = f'{G}/nevermore_ending_v2_light.mp4'
A_LEN = dur(A_SRC)

def ass(text, d, shift, name, file_name):
    o = f'{WORK}/{name}.ass'
    if os.path.exists(o): os.remove(o)            # my own work file of this script
    env = dict(os.environ, SHIFT=str(shift), FILE_NAME=file_name)
    subprocess.run(['node', 'docs/atuona/film10_mortal_kombat/type_stanza.mjs', 'text:' + text, str(d), o], cwd=REPO, env=env,
                   check=True, stdout=subprocess.DEVNULL)
    return o

def merge(files, out):                          # one .ass: the first file's header, every file's Dialogue lines
    head, ev = None, []
    for f in files:
        L = open(f, encoding='utf-8').read().split('\n')
        if head is None: head = [l for l in L if not l.startswith('Dialogue:')]
        ev += [l for l in L if l.startswith('Dialogue:')]
    open(out, 'w', encoding='utf-8').write('\n'.join(head).rstrip('\n') + '\n' + '\n'.join(ev) + '\n')
    return out

def burn(src_args, vf, assf, secs, out):
    a = assf.replace('\\', '/').replace(':', '\\:')
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + src_args + ['-vf', f"{vf}subtitles='{a}'", '-t', f'{secs:.3f}', '-r', '24',
                    '-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', out], check=True)

# A: the torchlight with the story's first screens
fa = [ass(STORY[i], STORY_D, STORY_AT + i * STORY_D, f'a{i}', '101.story') for i in range(IN_A)]
burn(['-i', A_SRC], '', merge(fa, f'{WORK}/A.ass'), A_LEN, OUT_A)
print('OK', OUT_A, round(A_LEN, 2))
# B: the canvas at a low light level, drifting; the rest of the story, then the poem in Russian
fb, t = [], 1.5
for i in range(IN_A, len(STORY)):
    fb.append(ass(STORY[i], STORY_D, t, f'b{i}', '101.story')); t += STORY_D
t += 1.0
for j, sc in enumerate(screens):
    fb.append(ass('|'.join(sc), RU_D, t, f'ru{j}', '101.ru')); t += RU_D
B_LEN = t + 2.0
vf = (f"scale=-2:1240,crop=1920:1080:x='(iw-1920)*t/{B_LEN:.2f}':y='(ih-1080)/2',"
      f"colorchannelmixer=rr=0.42:gg=0.42:bb=0.42,fade=in:st=0:d=2,fade=out:st={B_LEN - 2.2:.2f}:d=2.2,setsar=1,format=yuv420p,")
burn(['-loop', '1', '-framerate', '24', '-i', f'{G}/nevermore_courtauld.jpg'], vf, merge(fb, f'{WORK}/B.ass'), B_LEN, OUT_B)
print('OK', OUT_B, round(B_LEN, 2), len(screens), 'Russian screens')
