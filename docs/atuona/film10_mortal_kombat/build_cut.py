"""8 Dec 2026, film #10 MORTAL KOMBAT (fragment #101): writes the cut file for scripts/atuona-film9.mjs (the film #9 / AREAREA
compiler, unchanged). Run from the repo root on the LAPTOP:  python docs/atuona/film10_mortal_kombat/build_cut.py act1|full
One shot of the NEW look, to show Elena a single piece with every effect on it:  ... build_cut.py shot:2
The same without the two glitch effects (Elena, 8 Dec 20:27 UTC: "crimson glitch flash and flowing glitch bursts - they are
too much - show me without them"):  ... build_cut.py shot:2:noglitch   (the look, slow motion and typed stanza stay)
8 Dec 20:33 UTC she approved that ("yes, it is good now"), so NO GLITCH IS THE FILM'S DEFAULT from here: act1, full and
shot:<id> all come without it; `shot:<id>:glitch` brings both glitch effects back for one shot. Same message: "the flow is
too rapid, not natural - can we make it little bit slower?" -> `shot:<id>:slow1.5` sets the slow-motion factor (default 1.2).
corrects: every shot carried `glitchy: 'flow'` (AREAREA's way, my choice for this film) - now none, because of her words.

Text = stanzas_v1.json (her Russian beside my English; the English is typed and spoken). Typed-text design = the AREAREA
master's own block, read from cut_v17_2026-10-12.json (one source). Clip per shot = CLIP below: the take that passed the
full-size check, after its free finishing look (base/clips/<shot>.mp4, made by looks.cjs)."""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ACT1 = ['1a', '1b', '2', '3a', '3b', '4', '5', '6a', '6b', '7a', '7b', '8a', '8b', '8c']
ACT2 = ['9a', '9b', '10a', '10b', '11a', '11b', '12a', '12b', '13a', '13b', '14a', '14b']
# the finishing look of each shot (plan section 3): BL = BROKEN LIGHT, S = SURREAL, F = FEVER COLOUR
LOOK = {'1a': 'BL', '1b': 'BL', '2': 'S', '3a': 'S', '3b': 'F', '4': 'BL', '5': 'F', '6a': 'BL', '6b': 'S', '7a': 'BL', '7b': 'BL',
        '8a': 'F', '8b': 'F', '8c': 'S', '9a': 'BL', '9b': 'BL', '10a': 'S', '10b': 'S', '11a': 'S', '11b': 'BL', '12a': 'BL',
        '12b': 'F', '13a': 'S', '13b': 'F', '14a': 'BL', '14b': 'BL'}
# which generator take is used for a shot (default vmk<shot>); re-takes after the still check of 8 Dec
TAKE = {'1b': 'vmk1b2', '10a': 'vmk10a2', '13b': 'vmk13b2', '14b': 'vmk14b2'}
# the engine that filmed the take. Kling O3 Pro unless Kling's provider refused the shot (8 Dec: 1b2, 7b, 8b refused on its
# content policy, credits refunded); those three were filmed on Wan 3.0 instead (Elena: "let us try both versions").
ENGINE = {'1b': 'wan-3-0', '7b': 'wan-3-0', '8b': 'wan-3-0'}
# THE NEW LOOK (8 Dec from 17:20 UTC, her direction: one piece at a time, each approved before the next). Only shots she
# has approved are here: the filmed take and its still. `shot:<id>` builds a one-shot cut from these; the still is also the
# Crimson glitch flash that opens the shot (the compiler's `glitch_before`, AREAREA's own effect).
NEW_TAKE = {'1a': 'vmk1a3', '2': 'vmk2v5', '3a': 'vmk3a3', '3b': 'vmk3b6', '4': 'vmk4v3', '11a': 'vmk11a6'}   # 11a: now her Lotus scene in four pieces (plan 10.40); this is piece 1 alone (vmk11a6, Ule in the Lotus) for her preview; the fourth take vmk11a5 is kept as base_newlook/clips/11a__vmk11a5.mp4 (earlier: 11a__vmk11a4/3/2.mp4); not yet approved   # 3b: approved 9 Dec about 00:55 UTC as shot:3b:slow1.5:use3.6 ("Super, approved, go on"); 4: vmk4v3 (the shoes thrown away; vmk4v2 refused by her 12:05 UTC, its finished clip kept as base_newlook/clips/4__vmk4v2.mp4), approved 9 Dec about 12:27 UTC as shot:4:slow1.5:use5.0
NEW_STILL = {'1a': 'mk1a3.jpg', '2': 'mk2v5.jpg', '3a': 'mk3a3.jpg', '3b': 'mk3b5.jpg', '4': 'mk4v2.jpg', '11a': 'mk11a7.jpg'}
# 'stills': her stills put INTO the shot as slowly moving pictures (film #7's tool, scripts/atuona-still-motion.py; no
# glitch). Elena on mk3a3, 8 Dec 22:23 UTC: "shot is good but I like this to be integrated there with a pipe as well".
# before/after = (still-motion take in 04_STILL_MOTION, seconds on screen); the compiler dissolves between them (1.3 s).
STILL_MOTION = {'3a': {'before': ('sm_mk3a3', 3.2), 'after': ('sm_mk3a2', 4.6)}}
# 'prevideo': a second filmed take that opens the shot, whole, before everything else of it. Elena, 8 Dec 22:35 UTC: the
# pipe still "was integrated as a photo but I want to make a little video out of this where her face will change and
# water will exploit out of the pipe and then what you previously achieved will be added in combination, without shorting
# or wiping anything". (take, seconds of the clip used = all of it)
PRE_VIDEO = {'3a': ('vmk3a2p', 4.95)}
# per-shot edit notes from the full-size clip check: trim = last clean second, ss = first clean second, slow, lead
QC = {}

def main(which):
    one = which.split(':')[1] if which.startswith('shot:') else None
    flags = which.split(':')[2:] if one else []
    glitch = 'glitch' in flags
    slow = next((float(f[4:]) for f in flags if f.startswith('slow')), 1.5 if one else 1.2)  # 1.5 = her approved pace for the new look (8 Dec 20:50 UTC)
    order = [one] if one else (ACT1 if which == 'act1' else ACT1 + ACT2)
    st = {x['shot']: x for x in json.load(open(os.path.join(HERE, 'stanzas_v1.json'), encoding='utf-8'))}
    v17 = json.load(open(os.path.join(HERE, '..', 'film9_stanza_work', 'cut_v17_2026-10-12.json'), encoding='utf-8'))
    qc = dict(QC)
    qf = os.path.join(HERE, 'qc_notes.json')
    if os.path.exists(qf): qc.update(json.load(open(qf, encoding='utf-8')))
    items = []
    for k in order:
        # chr(10): one typed line per line of hers (a ' / ' would be typed on screen as a slash)
        it = {'sid': k, 'stanza': chr(10).join(st[k]['en']),
              'stanza_ru': ' / '.join(st[k]['ru']), 'poem': '#101', 'lang': 'en',
              'voice': 'onyx', 'clip': f'{k}.mp4', 'take': NEW_TAKE[k] if one else TAKE.get(k, f'vmk{k}'),
              'engine': 'kling-o3-pro' if one else ENGINE.get(k, 'kling-o3-pro'), 'look': LOOK[k],
              # shot length = the pause before the line + the line at the narrator's measured pace (2.67 words a second,
              # pace_check.py) + the tail; with a recorded voice the compiler stretches to the real file anyway
              'edit': round((0.7 + len(' '.join(st[k]['en']).split()) / 2.67 + 1.9) / 1.2 * slow, 2), 'slow': slow}
        # 'whole': the shot shows the whole ten-second clip, not only the seconds the stanza needs
        # (Elena on the strip of vmk1a3, walk then open arms, 8 Dec 21:05 UTC: "i like this approach - make this one")
        if 'whole' in flags: it['edit'] = round(9.9 * slow, 2)
        # 'use7.3': the shot shows only the first 7.3 seconds of the clip (vmk3a3: at 7.75 s her face comes back from
        # under her hair as another woman's face, so the shot ends before it; plan doc 10.25)
        use = next((float(f[3:]) for f in flags if f.startswith('use')), None)
        if use: it['edit'] = round(use * slow, 2)
        # 'take-vmk11a7': another filmed piece of the same stanza, finished under its own name (11a_vmk11a7.mp4), so the
        # approved piece in <shot>.mp4 is never overwritten (stanza 11a is four pieces, plan 10.40; piece 2 = vmk11a7, 10.49)
        tk = next((f[5:] for f in flags if f.startswith('take-')), None)
        if tk: it.update(take=tk, sid=f'{k}_{tk}', clip=f'{k}_{tk}.mp4')
        if glitch: it.update(glitchy='flow', glitch_before=NEW_STILL[k])
        if not one: it.update(qc.get(k, {}))   # the clip notes belong to the old-look takes
        sm = STILL_MOTION.get(k, {}) if 'stills' in flags else {}
        still = lambda tag, take, d: {'sid': f'{k}_{tag}', 'poem': '#101', 'lang': 'en', 'clip': f'{k}_{tag}.mp4', 'take': take,
                                      'engine': 'still-motion', 'look': LOOK[k], 'edit': d, 'slow': 1.0}
        if 'prevideo' in flags and k in PRE_VIDEO:
            items.append({'sid': f'{k}_pre', 'poem': '#101', 'lang': 'en', 'clip': f'{k}_pre.mp4', 'take': PRE_VIDEO[k][0],
                          'engine': 'kling-o3-pro', 'look': LOOK[k], 'edit': round(PRE_VIDEO[k][1] * slow, 2), 'slow': slow})
        if 'before' in sm: items.append(still('in', *sm['before']))
        items.append(it)
        if 'after' in sm: items.append(still('out', *sm['after']))
    cover = items[-1]['sid'] if one and any(f.startswith('take-') for f in flags) else order[0]
    cut = {'title': 'MORTAL KOMBAT', 'cover': cover, 'music': 'music/film9_v2_noir.mp3',
           'moments': '08.12.2026  ·  atuona.xyz Gallery  ·  Fragments\nfragment #101  ·  ATUONA',
           'poems_atuona': '#101', 'poems_litprom': '', 'items': items,
           '_note': f'{which}: film #10 from fragment #101, whole fragment in English; see docs/atuona/2026-12-08_MORTAL_KOMBAT_FILM_PLAN.md',
           'poem_links': [{'num': '101', 'title': 'Mortal Kombat'}], 'poem_card_dur': 5.0, 'text_style': 'flow',
           'text_design': v17['text_design'], 'poem_card_title': 'the fragment in this film',
           'outro': {'title': 'MORTAL KOMBAT', 'dur': 8,
                     'sign': 'atuona.xyz // Paradise.js · by Kira Velerevich',
                     'note': ['fragment #101', f'shot {one} alone · private preview'] if one else
                             ['fragment #101', 'Panama, the rainy season.'] if which != 'act1' else
                             ['fragment #101', 'act one of two · private preview']}}
    out = os.path.join(HERE, f"cut_{which.replace(':', '_')}.json")
    json.dump(cut, open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print('wrote', out, len(items), 'shots')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'act1')
