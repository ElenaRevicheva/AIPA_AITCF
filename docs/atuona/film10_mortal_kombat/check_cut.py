"""10 Dec 2026, MORTAL KOMBAT: proof that nothing she approved was lost on the way into the cut. Elena: "make ironclad you
did not lose anything down the road. All that I approved should be there."

Read-only. Lists every approved filmed take (her approved list in 05_APPROVED_FOR_THE_FILM, built from the plan, plus her
later words), then every take the rough cut actually shows (the timelines of the finished pieces it uses + the clips it
joins), and prints any approved take missing from the cut. Stills are not shots: each lives inside its filmed take.

    python docs/atuona/film10_mortal_kombat/check_cut.py v2
"""
import glob, json, os, re, sys

V = sys.argv[1]
R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
A = R + '/05_APPROVED_FOR_THE_FILM'
take = lambda name: (re.search(r'(vmk\d+[a-z]?\d*p?|sm_mk\d+[a-z]?\d*|venice-018)', name) or [None])[0]

# approved filmed takes: every video in the approved stanza folders (not the replaced ones, not the screenbreak fx copies' sources)
approved = set()
for f in glob.glob(A + '/[01]*/*.mp4') + glob.glob(A + '/90_her_kept_picks/*.mp4'):
    if 'render_' in os.path.basename(f) or '_phone' in f:
        continue   # finished renders and phone copies are made of the takes counted here
    t = take(os.path.basename(f))
    if t: approved.add(t)

# what the cut shows
shown = set()
parts = [l.split("'")[1] for l in open(f'{R}/render_rough_cut_{V}/work/list.txt', encoding='utf-8') if l.strip()]
for p in parts:
    b = os.path.basename(p)
    if '__' in b and b.startswith('render_'):
        r, i = b.rsplit('__', 1)
        tl = json.load(open(f'{R}/{r}/work/timeline.json', encoding='utf-8'))[int(re.match(r'\d+', i).group())]   # '0.mp4' or '0_trim2.5.mp4' (v8: a trimmed segment)
        clip = tl.get('clip', '')
        t = take(clip) or take(tl.get('shot', ''))
        if not t:   # a piece named by its stanza (e.g. '4.mp4'): the take is in build_cut.py NEW_TAKE / PRE_VIDEO / STILL_MOTION
            t = {'1a': 'vmk1a3', '2': 'vmk2v5', '3a': 'vmk3a3', '3b': 'vmk3b6', '4': 'vmk4v3', '11a': 'vmk11a6',
                 '3a_pre': 'vmk3a2p', '3a_in': 'sm_mk3a3', '3a_out': 'sm_mk3a2'}.get(tl.get('shot'), tl.get('shot'))
        shown.add(t)
        if 'glass2' in tl.get('shot', ''): shown.add('vmk11a43')
    else:
        src = open(f'{R}/render_rough_cut_{V}/timeline.json', encoding='utf-8').read()
print('approved takes:', len(approved)); print('takes in the cut:', len(shown))
for n, _, _ in json.load(open(f'{R}/render_rough_cut_{V}/timeline.json', encoding='utf-8'))['pieces']:
    pass
# the joined clips (8a, 8b, 8c, 14b, the kept pick) are named in rough_cut.py SEQ; read their takes from its source
seq = open('docs/atuona/film10_mortal_kombat/rough_cut.py', encoding='utf-8').read()
for m in re.findall(r"[LC]\('([^']+)'", seq) + re.findall(r'venice-018', seq):
    t = take(m)
    if t: shown.add(t)
# left out on her word, kept on drive D (10 Dec, her notes on v2)
LEFT_OUT = {'sm_mk3a3': '3a still with a camera move, "looks unnatural"', 'vmk8a13': '8a neck shot, "exclude it temporarily"',
            'sm_mk3a2': '3a_out, the girl holding her shoe, "we should cut one more still from it - it is like a photo" (11 Dec, v7)'}
for t, why in LEFT_OUT.items():
    if t in approved and t not in shown: print('left out on her word:', t, '-', why)
missing = sorted(approved - shown - set(LEFT_OUT))
extra = sorted(shown - approved)
print('MISSING from the cut (approved, not shown):', missing or 'none')
print('in the cut but not in the approved folder:', extra or 'none')
