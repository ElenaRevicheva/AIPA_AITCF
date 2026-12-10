"""10 Dec 2026, MORTAL KOMBAT: the Arearea-way dance on Seedance 2.5 via Venice (plan 10.138).
Kling refused the dance three times (vmk8b15 on Wan too). Her words (between 22:44 and 22:50 UTC): "Why aren't you trying C dance,
for example?" then "Seedance i mean". Quoted by Venice: 5 s $1.44, 10 s $2.89. One take, 5 s ($1.44): in the film every short
clip runs 2x slower, so 5 s becomes 10 s.
  `vmk8b18` from mk8b17 (the first frame of her approved vmk8b2: Kira in black lace, Mila in the gold gown), the Arearea motion."""
import json, shutil, sys, time
from mk_plan_v104_dance_arearea_way import MOTION
SHOTS = {'vmk8b18': {'engine': 'venice', 'duration': 5, 'start': 'mk8b17', 'motion': MOTION,
                     'note': '10 Dec 2026 MORTAL KOMBAT: the Arearea-way dance in her approved gowns (Seedance 2.5 on Venice)'}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-v8b18-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots'].update(SHOTS)
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS))
