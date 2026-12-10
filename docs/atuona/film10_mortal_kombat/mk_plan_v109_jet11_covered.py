"""10 Dec 2026, MORTAL KOMBAT: her jet pick with the lower print covered, filmed again (plan 10.134).
Both jet takes were blocked by content moderation (refunded). Her yes (between 22:10 and 22:13 UTC): "Yes, filmed the jet again."
  `mkjet11c`  mkjet11 with the lower print in the auction box covered by the box's cream lining (PIL on the laptop, free);
              the girl's photo with the red ribbon untouched.
  `vmkjet11c` from mkjet11c, Kling O3 Pro on Venice, 5 s, $0.77, one take, the same motion as vmkjet11."""
import json, shutil, sys, time
from mk_plan_v108_jet11_film import MOTION
IMAGES = {'mkjet11c': {'engine': 'laptop', 'look': False,
                       'note': '10 Dec 2026 mkjet11 with the lower print in the box covered by the lining, PIL, free'}}
SHOTS = {'vmkjet11c': {'engine': 'venice', 'duration': 5, 'start': 'mkjet11c', 'motion': MOTION,
                       'note': "10 Dec 2026 MORTAL KOMBAT: Ule Glensdagen, the diamond then the photo (Kling), print covered"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES) or any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet11c-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images'].update(IMAGES); plan['shots'].update(SHOTS)
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), list(SHOTS))
