"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: one change on mk11a38, the shape of her bust.

Her words, 9 Dec between 19:15 and 19:17 UTC (the clock bounds it), on mk11a38: "Yes, I see her running, but the bust is
not looking good. It's still the same."

`mk11a39` = mk11a38 kept whole (face, legs, heels, the falling coat, ONE ribbon); one change only (10.46): a fuller,
beautifully shaped bust, the dress lined so nothing shows through; elegant, never vulgar. `vmk11a27` films it with
vmk11a26's motion (v49c). vmk11a26 (filmed from mk11a38 meanwhile) is kept.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v49d_shot11a_kira_bust.py"""
import json, shutil, sys, time
from mk_plan_v49c_shot11a_kira_legs_coat import MOTION

STILL = ("Keep image 1 exactly: the same woman, exactly the same face, the same age, the same bare lips with only clear gloss, "
         "the same curls, the same long grapevine diamond earrings, the same silver mesh dress with its long silver cords, "
         "the same long legs and silver high heels, the same burgundy coat falling behind her, ONE red ribbon only on her "
         "left upper arm, the same pose, place, light, rain and camera. Change one thing only: her bust is fuller and "
         "beautifully shaped, round and lifted, a graceful feminine neckline, the fitted dress lined underneath so nothing "
         "shows through; elegant and alluring, never vulgar. Reference image: image 1 = mk11a38.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a39' in plan['images'] or 'vmk11a27' in plan['shots']: sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a39-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a39'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a38'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: mk11a38 with a fuller, beautifully shaped bust'}
    plan['shots']['vmk11a27'] = {'start': 'mk11a39', 'engine': 'venice', 'duration': 5, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b again: from mk11a39, Kira head to heels, the coat falls, push-in to fear and the stone'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a39, vmk11a27 (not filmed)')
