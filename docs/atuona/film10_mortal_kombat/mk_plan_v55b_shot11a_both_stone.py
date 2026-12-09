"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4: the living turning to stone again, both of them (plan 10.69).

Her words, 9 Dec between 22:58 and 23:00 UTC (the clock bounds it), after "It stopped here but I like it" (vmk11a47):
"Yes, and make the sound like you suggested of that will make this screen crashed like you suggest. Yes, and Kira should
not stay alive all the time, so both of them should gradually cover with stone."

`vmk11a48`: start mk11a49, no end frame, NO reference (the face reference kept Kira human in vmk11a47), Kling O3 Pro on
Venice, 10 s (Replicate has about $1.61): Venice quotes before filming, about $1.54, capped at $1.61.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v55b_shot11a_both_stone.py"""
import json, shutil, sys, time
from mk_plan_v55_shot11a_stone_alive import MOTION as M55

SWAPS = [
    ("While they move, from second 2 a real grey stone surface slowly climbs up their bodies like a rising tide,",
     "While they move, from second 2 a real grey stone surface slowly climbs up BOTH of their bodies at the same pace, the "
     "woman and the man together, like a rising tide,"),
    ("only in the last two seconds are they completely stone and still,",
     "only in the last two seconds are they both completely stone and still, her body, her dress, her face and her hair "
     "as much stone as his,"),
    (" Her face is the face of the reference portrait: her own face and age, her lips bare and natural pale pink, never "
     "red, until the stone covers them.",
     " Her lips bare and natural pale pink, never red, until the stone covers them; no one stays human at the end."),
]
MOTION = M55
for a, b in SWAPS:
    assert MOTION.count(a) == 1, a[:60]
    MOTION = MOTION.replace(a, b)

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk11a48' in plan['shots']: sys.exit('vmk11a48 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a48v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a48'] = {'start': 'mk11a49', 'engine': 'venice', 'duration': 10, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4: both turn to stone while the world moves (Kling O3 Pro, Venice, 10 s)'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a48 (not filmed)')
