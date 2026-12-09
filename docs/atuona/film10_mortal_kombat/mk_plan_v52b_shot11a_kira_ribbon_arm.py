"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: mk11a45 with the ribbon on her bare arm; the coat slipping off her shoulders.

Her words, 9 Dec after 20:50 UTC, on mk11a45: "Red ribbon should not be tied on the coat sleeve. When the coat should fall
from her shoulders while she's running, the coat is falling from her shoulders a little bit. This red ribbon should be
visible, but the ribbon should not be on the coat sleeve." Then: "Sure, the ribbon should not be on the sleeve. The ribbon
should be on the hand. Everything else is good."

`mk11a46` = mk11a45 with one change: the coat slid a little down off her shoulders to her elbows, her shoulders and upper
arms bare; ONE red ribbon knotted on the bare skin of her own left upper arm; none on the coat. $0.11, made on her direction.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v52b_shot11a_kira_ribbon_arm.py"""
import json, shutil, sys, time

STILL = ("Keep image 1 exactly: the same woman, the same face, the same age, the same bare natural pale lips with only clear "
         "gloss, the same black curls, the same earrings, the same silver satin bodice and silver mesh skirt with cords, her "
         "bust exactly as in image 1, the same legs, heels, run, place, light, rain and camera, the same burgundy coat. "
         "Change only this: the coat has slipped a little down off her shoulders as she runs, it now hangs from her elbows, "
         "open and flowing behind her, so her shoulders and upper arms are bare; ONE red satin ribbon is knotted directly on "
         "the bare skin of her own left upper arm (the arm on the right side of the picture), its ends streaming; there is "
         "no ribbon on the coat at all and no other ribbon anywhere. A living woman, real skin, real rain, a real film still.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a46' in plan['images']: sys.exit('mk11a46 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a46-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a46'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a45'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: the coat slipping off her shoulders, the ribbon on her bare left arm'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a46 (not made)')
