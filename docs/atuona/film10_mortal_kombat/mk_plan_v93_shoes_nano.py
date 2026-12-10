"""10 Dec 2026, MORTAL KOMBAT 8b: Mila's shoes on the engine that follows edits (plan 10.113).
mk8b13 (seedream) still gave Mila T-strap sandals, not the crystal peep-toe pump she pointed at (checked on a crop, not sent).
seedream keeps the shoes it is given; nano-banana-pro-edit held Ule's face where seedream drifted, so the shoes go there.
  `mk8b14`  Image 1 = mk8b12, 2 = shoe_crystal (the pump on Kira's foot in mk8b10), 3 = mila. $0.23, one take."""
import json, shutil, sys, time
from mk_plan_v92_versions import SHOES
IMAGES = {'mk8b14': {'refs': ['mk8b12', 'shoe_crystal', 'mila'], 'prompt': SHOES, 'vmodel': 'nano-banana-pro-edit',
                     'note': "10 Dec 2026 MORTAL KOMBAT 8b underground dance: Mila in the gold crystal peep-toe pump (nano)"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b14-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
