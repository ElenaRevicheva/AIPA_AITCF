"""8 Dec 2026, MORTAL KOMBAT, shot 1a: the approved key still with Kira's new heels in her hand, and its filming text.

Elena, 8 Dec about 20:52 UTC, on the slower shot 2: "yes, it is good now - motion slow enough, no glitch. move forward".
The next piece in the poem's order is 1a. Its still mk1a2 is approved ("this style of Kira is much better"), but in it she
carries the earlier gold sandals, and since then she has said (20:03 UTC): "her shoes - they should be latest trendy 2026
super sexy high heels", "like Prada", and approved those heels in mk2v5 ("Yes, film it"). Shots 1a and 2 are the same
night, so the shoes must be the same pair.

Method (plan doc 10.16, verified): a reference frame keeps its face and lets OBJECTS be changed. Here that is exactly what
is wanted: image 1 = mk1a2, keep everything, change only the shoes in her hand. One reference.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v15_shot1a_heels.py   (adds the ids only)
Still:  node gen.mjs image mk1a3      Film:  node gen.mjs video vmk1a3 venice  (Kling O3 Pro, see mk_plan_v11)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v11_film_1a_2 import SHOTS

HEELS_IN_HAND = ("a pair of sky-high stiletto slingback pumps of this season: glossy black patent leather, a sharply elongated "
                 "pointed toe, a thin slingback strap, a needle-thin heel twelve centimetres high with a short string of "
                 "crystals hanging off the back of each heel like drops of rain, and soles of mirror-polished dark-gold "
                 "lacquer")

STILL = (f"Keep image 1 exactly as it is: the same woman with the same face, the same wet black curls, the same black satin "
         f"gown and sheer striped top, the same gold jewellery, the same pose and stride, the same sea wall, palms, bay and "
         f"towers of Panama City, the same rain and light. Change only one thing: the shoes she carries. Remove the gold "
         f"sandals. From two fingers of the same hand now dangle {HEELS_IN_HAND}; the two shoes hang by their slingback "
         f"straps, swinging, one of them turned so that its gold sole catches the amber street lamp. She is still barefoot. "
         f"Nothing else in the picture changes. Reference image: image 1 = mk1a2 (the frame to keep).{LOOK2}")

FILM = dict(SHOTS['vmk1a2'], start='mk1a3', note='8 Dec 2026 MORTAL KOMBAT shot 1a, new look, the new heels in her hand, she strolls',
            motion=SHOTS['vmk1a2']['motion'].replace('her gold sandals swinging from her fingers',
                                                     'her black stiletto heels with their gold soles swinging from her fingers'))

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk1a3' in plan['images'] or 'vmk1a3' in plan['shots']: sys.exit('mk1a3 / vmk1a3 already in plan.json, nothing written')
    assert 'black stiletto heels' in FILM['motion']
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-1a3-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk1a3'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk1a2'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT key still, the new heels in her hand'}
    plan['shots']['vmk1a3'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk1a3 and shot vmk1a3;', len(STILL), 'characters')
