"""10 Dec 2026, MORTAL KOMBAT: the ROUGH CUT of every approved piece, to see the film's length before the music.
Elena: "as for the music - firstly we should compile all video shots to see the length of the film - then pivot to the music".

Picture only, no sound: the music is chosen after this, to its length. On the LAPTOP, free. It changes nothing that exists:
it reads the approved pieces and writes only into D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08/render_rough_cut_v1/.
- the finished pieces (1a, 2, 3a, 3b, 4, 11a pieces 1-4) are their approved renders' body.mp4 (typed stanza inside, no cards);
- the hotel room (8a) is its four approved clips, slowed and graded (misty powder, dark surreal);
- the five 5-second clips of 8b, 8c, 14b get slow x2 (interpolated, like the rest) and the film's look for their stanza;
- one short glitch at the single cut she asked for (the dance -> the hotel room); every other cut is a plain cut;
- her kept pick (page 018, the woman with the red ribbon) closes it, after the flying ribbon.
The final cut (typed stanzas on 8a/8b/8c/14b, the narrator, the music, the ribbon effects, the cards) comes after.

    python docs/atuona/film10_mortal_kombat/rough_cut.py      (run from the repo root)
"""
import json, os, re, subprocess

R = 'D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08'
V = 'v16'   # v16 (11 Dec): her approved v15 with the Russian poem typed over the whole screen (ending_v5.py), like the Gauguin story; v15 below
# V = 'v15'   # v15 (11 Dec): the shots really clean (clean_segs.py: seg_<shot>_clean.mp4, the compiler's own recipe without its burnt-in stanza; v13/v14 still carried it under the new typing); looked clips reused from v12   # v14 v14 (11 Dec, her notes on the v13 sample talk): the jet shot cut to its first 6.5 s ('I do not like this smiling Uli very much. Just cut a little bit'); the ending = ending_v4.py (the whole Gauguin story typed full-screen and left, then the Russian poem)   # v13 v13 (11 Dec, her word on v12: 'the stanzas are not on each video shot ... Voice should be understandable, matching the stanzas, and loud enough') -> NOTEXT: every shot without its own burnt-in stanza; stanza_overlay.py types each stanza over the film when the narrator starts it, so text and voice never part   # v12 v12 (11 Dec, her pick: 'print for people standing and bones, melt for people on the bed') -> 3 more kept stills in the two new glitch languages (still_print.py, still_melt.py); nothing else changed   # v11 v11 (11 Dec, her word on v10: the Nevermore story 'truthful with facts ... juicy', then 'my poem in Russian ... the same typing style like stanzas') -> the ending in two typed pieces (ending_v3.py), nothing else changed   # v9 v9 (11 Dec, her last correction): 'add all those stills with glitches in appropriate places of the film ... do not shorten or wipe other parts' -> 11 kept stills as 1.5 s glitches (still_glitch.py), each by its stanza, nothing taken out   # v8 v8 (11 Dec, her notes on v7): the still at 2:11-2:15 (3a_out, the girl holding her shoe) 'is like a photo' -> cut; the hand wave at 0:16 (11a piece 1) 'a little bit shorter' -> its first 2.5 s cut, the stanza typed again; the sparkling dots (dust) gone from both Gauguin paintings   # v7 v7 (11 Dec): the ribbon girl in BROKEN LIGHT ('should be touched by special effects too') and, after the closing glitch, the Nevermore ending she chose (torchlight on the red spot by the feet, the painting's story and her Russian stanzas streaming in the terminal)   # v6 v6 (11 Dec, her words: 'This video shot in jet should be the last, not the girl with ribbon. And glitch with curly Ule should go straight after gauguin painting. After the last video shot with Jet should again go the glitch with curly Ule'): the curly-Ule glitch opens (after the Gauguin opening, joined later) and closes, the jet last; stanzas re-laid in poem order on the new ending (14b=13b, ribbon=14a, jet=14b)   # v5 v5 (10 Dec, her words: 'compile the new version ... again with the stanzas ... from my real content, properly translated into English'): both new dances in the club, her stanzas typed on the club, the hotel room, the jet and 14b   # v4 v4 (10 Dec, the last shots): the moon dance out (rejected), the Arearea-way dance in if filmed, the four, the bones glitch, the curly-Ule glitch and the jet after the katana   # v3 v3 (10 Dec, her notes on v2): the 3a still out, 11a before the club, the 8a neck shot out for now   # v1 (10 Dec) carried each piece's own title cards at its start and end: v2 takes the pure shots
W = R + f'/render_rough_cut_{V}/work'
W1 = R + '/render_rough_cut_v1/work'
W2 = R + '/render_rough_cut_v2/work'   # pieces v2 already made are read from there, never made again
W3 = R + '/render_rough_cut_v3/work'
W4 = R + '/render_rough_cut_v4/work'
W5 = R + '/render_rough_cut_v5/work'
W6 = R + '/render_rough_cut_v6/work'
W7 = R + '/render_rough_cut_v7/work'
W8 = R + '/render_rough_cut_v8/work'
W9 = R + '/render_rough_cut_v9/work'
W11 = R + '/render_rough_cut_v11/work'
W12 = R + '/render_rough_cut_v12/work'
W13 = R + '/render_rough_cut_v13/work'
W14 = R + '/render_rough_cut_v14/work'
W15 = R + '/render_rough_cut_v15/work'
LOOKED = [d for d in (W1, W12) if all(os.path.exists(f'{d}/looked/{n}') for n in ('8b_vmk8b2_slow2.mp4', '8c_vmk8c2_slow2.mp4', '14b_vmk14b3_slow2.mp4', '14b_vmk14b4_slow2.mp4'))]   # v15
KEEP = {'jet': 6.5}   # v14: a piece's first seconds only
SPEED = {('render_11a_piece4l', 5): 1.4}   # v15: the stone shot (the two reaching for each other, 10 s -> 7.1 s; her ask: 'not cut ... speed it up'); {(render, segment index): factor}, e.g. 1.4 = the shot plays 1.4 x faster, every frame kept
NOTEXT = True   # v13
have = lambda o: o if os.path.exists(o) else next((o.replace(W, x) for x in (W15, W14, W13, W12, W11, W9, W8, W7, W6, W5, W4, W3, W2) if os.path.exists(o.replace(W, x))), None)   # the slowed and looked short clips are reused from v1, not made again
os.makedirs(W, exist_ok=True)

def run(*a):
    subprocess.run(a, check=True)

def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode().strip())

NORM = 'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=24,format=yuv420p,setsar=1'

def norm(src, out):
    if not os.path.exists(out):
        run('ffmpeg', '-v', 'error', '-y', '-i', src, '-an', '-vf', NORM, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', out)
    return out

# 1. the five short clips: slow x2, then the look of their stanza (build_cut.py LOOK: 8b F, 8c S, 14b BL)
SHORT = [('8b', 'vmk8b2', 'venice-kling-o3-pro', 'F'), ('8c', 'vmk8c2', 'venice-kling-o3-pro', 'S'),
         ('14b', 'vmk14b3', 'venice-kling-o3-pro', 'BL'),
         ('14b', 'vmk14b4', 'venice-kling-o3-pro', 'BL')]
DANCE = os.path.exists(f'{R}/02_CLIPS/vmk8b18__venice-seedance-2-5.mp4')   # the Arearea-way dance (Seedance 2.5 on Venice, 10 Dec)
if DANCE: SHORT.insert(2, ('8b', 'vmk8b18', 'venice-seedance-2-5', 'F'))
os.makedirs(W + '/slow', exist_ok=True)
items = []
for st, t, eng, look in SHORT:
    s = f'{W}/slow/{t}_slow2.0.mp4'
    if os.path.exists(f'{W1}/slow/{t}_slow2.0.mp4'): s = f'{W1}/slow/{t}_slow2.0.mp4'
    if not os.path.exists(s):
        run('ffmpeg', '-v', 'error', '-y', '-i', f'{R}/02_CLIPS/{t}__{eng}.mp4', '-an', '-vf',
            'minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,setpts=2.0*PTS', '-r', '24',
            '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', s)
    items.append({'sid': f'{st}_{t}_slow2', 'take': t, 'look': look, 'file': os.path.relpath(s, W).replace(os.sep, '/')})
cutf = W + '/cut_rough_short.json'
os.makedirs(W + '/slow', exist_ok=True)
json.dump({'title': 'MORTAL KOMBAT', 'items': items}, open(cutf, 'w', encoding='utf-8'), indent=1)
os.makedirs(W + '/looked', exist_ok=True)
if not any(all(os.path.exists(f"{d}/looked/{it['sid']}.mp4") for it in items) for d in (W1, W12)):   # v15: v12's looked clips count
    run('node', 'docs/atuona/film10_mortal_kombat/looks.cjs', cutf, W, W + '/looked')
L = lambda t, st: next((f'{d}/looked/{st}_{t}_slow2.mp4' for d in (W1, W12) if os.path.exists(f'{d}/looked/{st}_{t}_slow2.mp4')), f'{W}/looked/{st}_{t}_slow2.mp4')

def piece(r):
    # a finished render = its timeline's shot segments in order, each with its typed stanza (flow_<shot>.ass) burnt in
    w = f'{R}/{r}/work'
    out = []
    for i, x in enumerate(json.load(open(w + '/timeline.json', encoding='utf-8'))):
        if (r, x['shot']) in SKIP:
            continue
        seg, ass, o = f"seg_{x['shot']}.mp4", f"flow_{x['shot']}.ass", f'{W}/{r}__{i}.mp4'
        if NOTEXT:   # v13: the shot alone; its stanza is typed later over the film, in time with the voice
            if os.path.exists(f"{w}/{seg[:-4]}_clean.mp4"): seg = f'{seg[:-4]}_clean.mp4'   # v15: without the burnt-in stanza
            cut = TRIM[(r, x['shot'])][0] if (r, x['shot']) in TRIM else None
            sp = SPEED.get((r, i))   # v15: a shot played faster, nothing cut (her ask on the stone shot)
            o = f'{W}/{r}__{i}' + (f'_trim{cut}' if cut else '') + (f'_x{sp}' if sp else '') + '_nt.mp4'
            if not os.path.exists(o):
                subprocess.run(['ffmpeg', '-v', 'error', '-y'] + (['-ss', str(cut)] if cut else []) + ['-i', seg, '-an', '-vf', (f'setpts=PTS/{sp},' if sp else '') + NORM,
                                '-c:v', 'libx264', '-crf', '16', o], check=True, cwd=w)
            out.append(o); continue
        if (r, x['shot']) in TRIM:
            cut, txt = TRIM[(r, x['shot'])]
            o = f'{W}/{r}__{i}_trim{cut}.mp4'
            if not os.path.exists(o):
                raw, tass = f'{W}/{r}__{i}_trim{cut}_raw.mp4', f'{W}/{r}__{i}_trim{cut}.ass'
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(cut), '-i', seg, '-an', '-vf', NORM, '-c:v', 'libx264', '-crf', '16', raw], check=True, cwd=w)
                run('node', 'docs/atuona/film10_mortal_kombat/type_stanza.mjs', f'text:{txt}', f'{dur(raw):.2f}', tass)
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-an', '-vf', f'subtitles={os.path.basename(tass)}:fontsdir=../../fonts_term,' + NORM,
                                '-c:v', 'libx264', '-crf', '16', o], check=True, cwd=W)
            out.append(o); continue
        if have(o):
            out.append(have(o)); continue
        if not os.path.exists(o):
            vf = (f"subtitles={ass}:fontsdir=../../fonts_term," if os.path.exists(f'{w}/{ass}') else '') + NORM
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', seg, '-an', '-vf', vf, '-c:v', 'libx264', '-crf', '16', o], check=True, cwd=w)
        out.append(o)
    return out

# 2. the film in the poem's order, stanza by stanza (her words, 10 Dec: 'each video shot that I approved should correspond
#    to each poem part ... in the chain, how poem part goes'): 1a 2 3a 3b 4 8a 8b 8c 11a 14b, then her kept pick.
#    One exception, her word right after: "Dance should be before hotel room sure" -> the club (8b dance, 8c, 8b seductive
#    dance), then her one glitch, then the hotel room (8a), as she first asked ("after that dance ... a little glitch").
# Her notes on v2 (10 Dec, between 17:10 and 19:13 UTC), on three screenshots:
#  - 0:36 "we should exclude this still from one of video shots - it is integrated like a photography and looks unnatural"
#    -> 3a_in (still sm_mk3a3 with a camera move) left out; 3a's typed stanza sits on seg 3a, so no words are lost
#  - "then before dancing should go the clip about stone crushing", then "sorry - put the shot with stone the first one.
#    all my other corrections are valid" -> all of 11a (pieces 1-4: the Lotus, the run, the stone, the crash) opens the film
#  - 1:30 the moon dance: shoes too simple, flowers too romantic -> a remake waits for her yes; it stays in the cut until then
#  - 1:43 "this shot let us exclude it temporarily - i need to think about it" -> 8a neck (vmk8a13) left out, kept on drive D
SKIP = {('render_newlook_shot3a_pipevideo', '3a_in'),
        ('render_newlook_shot3a_pipevideo', '3a_out')}   # v8, 11 Dec: 'we should cut one more still from it - it is like a photo' (2:14, the girl holding her shoe)
# v8, 11 Dec: 'make this part of waving hand a little bit shorter' (0:16): the segment starts later, its stanza typed again over the new length
TRIM = {('render_newlook_shot11a_lotus1_slow2', '11a'): (2.5, 'We are such funny antagonisms,|fossils on the run.')}
B = lambda r: ('PIECE', r)
C = lambda f: f'{R}/02_CLIPS/slow/{f}'
SG = lambda n: (f'still glitch {n}', f'{R}/02_CLIPS/glitch/glitch_still_{n}.mp4')   # v9: her kept stills, as glitches
XG = lambda kind, n: (f'{kind} glitch {n}', f'{R}/02_CLIPS/glitch/glitch_{kind}_{n}.mp4')   # v12: melt / print
SEQ = [
       ('curly Ule glitch, opening', f'{R}/02_CLIPS/glitch/glitch_mkjet13.mp4'),
       ('11a piece 1', B('render_newlook_shot11a_lotus1_slow2')), ('11a piece 2', B('render_newlook_shot11a_piece2')),
       ('11a piece 3', B('render_newlook_shot11a_piece3b_crosscut')), ('11a piece 4', B('render_11a_piece4l')),
       ('black glitch after the crash', f'{R}/02_CLIPS/glitch/glitch_black_after_crash.mp4'),   # v15: her word 'the sound of crash is partly eaten by the next shot ... they should be visibly separated': the broken screen flickers and dies to black, 2.2 s, hard cuts both sides; the crash sound ends in the dark
       ('1a', B('render_newlook_shot1a_whole')), ('2', B('render_newlook_shot2_slow15')), SG('mk2'),   # 2: 'In Panama you swim' - she floats in the rain
       ('3a', B('render_newlook_shot3a_pipevideo')), ('3b', B('render_newlook_shot3b_wave')),
       ('4', B('render_newlook_shot4_throw')),
       ('8b dance', L('vmk8b2', '8b')), SG('mk8b'), ('8c', L('vmk8c2', '8c')), SG('mk8c')] + ([('8b arearea dance', L('vmk8b18', '8b'))] if DANCE else []) + [('8b moon dance dark', C('8b_vmk8b4_devil.mp4')),
       ('GLITCH', None),
       ('8a heel', C('8a_vmk8a7_mist_S.mp4')), SG('mk8a3'),
       ('8a powder', C('8a_vmk8a19_mist_S.mp4')), SG('mk8a6'), ('8a katana', C('8a_vmk8a18_slow2.5_S.mp4')), SG('mk8a14'), SG('mk8a21'),   # the katana among the bones
       ('8a the four', C('8a_vmk8a23_mist_S.mp4')), SG('mk8a24'), SG('mk8a25'), XG('melt', 'mk8a20'),   # the four; v12 the four on the bed, melting
       ('8a bones glitch', f'{R}/02_CLIPS/glitch/glitch_mkbones3.mp4'), SG('mk10a2'),   # 10a: 'towards morning I switch off this hissing receiver'
       ('14b', L('vmk14b3', '14b')), SG('mk13b'), ('14b ribbon', L('vmk14b4', '14b')),
       ('kept pick 018 broken light', C('14b_018_BL.mp4')),   # 11 Dec, her words 'video shot with ribbon girl should be touched by special effects too':
       # venice-018 in the BROKEN LIGHT look of the 14b ribbon shots (cut_018_mist.json); it keeps her ribbon red
       ('jet', C('8a_vmkjet6q_mist_S.mp4')), XG('print', 'mk9b'), XG('print', 'mkbones2'),   # v12: the people standing in the rain, the bones, printed
       ('curly Ule glitch, closing', f'{R}/02_CLIPS/glitch/glitch_mkjet13.mp4'),
       ('Nevermore story v4', f'{R}/07_GAUGUIN/nevermore_story_full_A.mp4'), ('Nevermore poem ru fullscreen v5', f'{R}/07_GAUGUIN/nevermore_poem_ru_fullscreen_B.mp4')]   # v16: her poem full-screen   # v15: new names, or have() takes v11's old p_nevermore_*.mp4 (caught 11 Dec: 131.5 s, the old font)   # v14 (ending_v4.py); v11-v13 nevermore_story_A / nevermore_poem_ru_B   # v11 (ending_v3.py); v9 had ('Nevermore ending v2', nevermore_ending_v2_titled.mp4)   # v2: no dust dots (her note on v7)   # her pick (11 Dec): 'Nevermore - i choose it - put special accent on this red spot near the leg'

# her stanzas (stanzas_v1.json, her Russian, my English) typed on the clips that do not carry one yet, in the compiler's own
# terminal typing (type_stanza.mjs reads termAss from scripts/atuona-film9.mjs). Piece -> stanza:
TYPE = {'8b dance': '8b', '8c': '8c', '8a katana': '8a', '8a the four': '10b', '14b': '13b', '14b ribbon': '14a', 'jet': '14b'}
def typed(name, src):
    if NOTEXT: return src   # v13: typed later, over the film
    o = f"{W}/t_{re.sub(r'[^a-z0-9]+', '_', name.lower())}.mp4"
    if os.path.exists(o): return o
    ass = f"{W}/t_{re.sub(r'[^a-z0-9]+', '_', name.lower())}.ass"
    if not os.path.exists(ass):
        run('node', 'docs/atuona/film10_mortal_kombat/type_stanza.mjs', TYPE[name], f'{dur(src):.2f}', ass)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-an', '-vf', f"subtitles={os.path.basename(ass)}:fontsdir=../../fonts_term," + NORM,
                    '-c:v', 'libx264', '-crf', '16', o], check=True, cwd=W)
    return o

parts, table, t0 = [], [], 0.0
for i, (name, src) in enumerate(SEQ):
    out = f"{W}/p_{re.sub(r'[^a-z0-9]+', '_', name.lower())}.mp4"   # named by piece, so a new order never reuses a wrong file
    if name == 'GLITCH':
        # 0.8 s: the last 0.8 s of the piece before (the seductive dance), torn into red and cyan, flickering, grain (her one glitch, dance -> room)
        prev = parts[-1]
        if not os.path.exists(out):
            run('ffmpeg', '-v', 'error', '-y', '-sseof', '-0.8', '-i', prev, '-an', '-vf',
                "rgbashift=rh=-18:bh=18:gv=6,noise=alls=40:allf=t+u,eq=contrast=1.4:brightness='0.12*sin(40*t)',"
                "crop=iw:ih-8*mod(n\\,3):0:0," + NORM, '-c:v', 'libx264', '-crf', '16', out)
    elif isinstance(src, tuple):
        segs = piece(src[1])
        d = sum(dur(x) for x in segs)
        table.append((name, round(t0, 1), round(d, 1)))
        t0 += d
        parts.extend(segs)
        continue
    elif have(out):
        out = have(out)
    else:
        norm(src, out)
    if name in KEEP:   # v14
        k = f"{W}/p_{re.sub(r'[^a-z0-9]+', '_', name.lower())}_keep{KEEP[name]}.mp4"
        if not os.path.exists(k):
            run('ffmpeg', '-v', 'error', '-y', '-i', out, '-t', str(KEEP[name]), '-an', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', k)
        out = k
    if name in TYPE:
        out = typed(name, out)
    d = dur(out)
    table.append((name, round(t0, 1), round(d, 1)))
    t0 += d
    parts.append(out)

with open(W + '/list.txt', 'w', encoding='utf-8') as f:
    f.writelines(f"file '{p}'\n" for p in parts)
final = R + '/render_rough_cut_' + V + '/MORTAL_KOMBAT_ROUGH_CUT_' + V + '.mp4'
run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', W + '/list.txt', '-c', 'copy', final)
phone = R + '/00_PLAN/MORTAL_KOMBAT_ROUGH_CUT_' + V + '_phone.mp4'
run('ffmpeg', '-v', 'error', '-y', '-i', final, '-vf', 'scale=1280:-2', '-c:v', 'libx264', '-crf', '24', '-preset', 'fast',
    '-movflags', '+faststart', phone)
json.dump({'pieces': table, 'total_seconds': round(t0, 1)}, open(R + f'/render_rough_cut_{V}/timeline.json', 'w', encoding='utf-8'), indent=1)
for n, s, d in table:
    print(f'{int(s // 60)}:{s % 60:04.1f}  {d:5.1f} s  {n}')
print(f'TOTAL {int(t0 // 60)}:{t0 % 60:04.1f}  ({t0:.1f} s)')
