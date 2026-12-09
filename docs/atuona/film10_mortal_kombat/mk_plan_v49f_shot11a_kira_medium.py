"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: no lingerie, a natural medium bust, one change on mk11a38.

Her words, 9 Dec between 19:21 and 19:23 UTC (the clock bounds it), on mk11a40: "No, it is ugly, ugly lingerie. No, we
should avoid lingerie, but we should make bust medium-sized, natural-looking, not looking ugly when she's running. Um,
Not too little, but sure not too big. Not like after the plastic surgery with this, like a balloon. No."

`mk11a41` = mk11a38 kept whole; one change only: a natural medium bust (a little fuller than mk11a38, far less than
mk11a39), no lingerie, the mesh lined with thin silver silk so nothing shows through. `vmk11a29` films it with the v49c
motion. vmk11a28 (from mk11a40, the lace) is kept.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v49f_shot11a_kira_medium.py"""
import json, shutil, sys, time
from mk_plan_v49c_shot11a_kira_legs_coat import MOTION

STILL = ("Keep image 1 exactly: the same woman, exactly the same face, the same age, the same bare lips with only clear gloss, "
         "the same curls, the same long grapevine diamond earrings, the same silver mesh dress with its long silver cords, "
         "the same long legs and silver high heels, the same burgundy coat falling behind her, ONE red ribbon only on her "
         "left upper arm, the same pose, place, light, rain and camera. Change one thing only: her bust a little fuller than "
         "in image 1, a natural medium size, neither small nor big, soft, real and natural like a real woman's body, nothing "
         "surgical, nothing round like a balloon, no deep cleavage; the silver mesh dress lined with thin silver silk so "
         "nothing shows through; no lingerie, no bra, no lace, nothing black. Reference image: image 1 = mk11a38.")
MOTION = MOTION.replace("the same earrings and dress;", "the same earrings and dress, lined in silver silk; her bust natural and medium, moving softly and naturally with her stride, never changing size;")
assert 'never changing size' in MOTION

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a41' in plan['images'] or 'vmk11a29' in plan['shots']: sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a41-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a41'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a38'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: mk11a38 with a natural medium bust, no lingerie'}
    plan['shots']['vmk11a29'] = {'start': 'mk11a41', 'engine': 'venice', 'duration': 5, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b again: from mk11a41, Kira head to heels, the coat falls, push-in to fear and the stone'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a41, vmk11a29 (not filmed)')
