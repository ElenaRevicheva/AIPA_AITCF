"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4c: her approved stone statues filmed with live rain, nothing on them moving.

Her words, 9 Dec between 21:27 and 21:28 UTC (the clock bounds it), while piece 4 v6 rendered with the statues as a free
push-in on the still: "But I want statues with a leaf [live] rain, sure. So film with a leaf rain. Everything should be
leaf [live]. Human, realistic." (Option (b) of 10.64, $0.77.)

`vmk11a44` from mk11a36, Kling O3 Pro on Venice, 5 s: $0.77. The v51b motion moved the jacket and tie (vmk11a38): wind was
in it ("flutters in the wind"), and the camera moved. Here: no wind at all, the rain falls straight down, the camera fixed
on a tripod; the wet ribbon only sways a little.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v53b_shot11a_statues_live_rain.py"""
import json, shutil, sys, time
from mk_plan_v51b_shot11a_stone_real_lotus import STONE_MOTION as S51B

SWAPS = [
    ("Real life, a real night street.", "Real life, a real night street, filmed with a camera fixed on a tripod. There is no "
     "wind at all: the heavy rain falls straight down."),
    ("the one real red silk ribbon on her stone arm flutters in the wind, the only soft thing.",
     "the one real red silk ribbon on her stone arm, heavy with rain, sways only a little and drips, the only soft thing; "
     "the statues are carved from one solid block each, the tie and the jacket fused to the stone body."),
    ("The camera moves very slowly closer.", "The camera never moves."),
]
MOTION = S51B
for a, b in SWAPS:
    assert MOTION.count(a) == 1, a[:60]
    MOTION = MOTION.replace(a, b)

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk11a44' in plan['shots']: sys.exit('vmk11a44 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a44v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a44'] = {'start': 'mk11a36', 'engine': 'venice', 'duration': 5, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c: her approved stone statues, live rain, no wind, fixed camera'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a44 (not filmed)')
