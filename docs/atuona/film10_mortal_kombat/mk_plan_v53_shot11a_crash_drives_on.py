"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4d: the real Lotus smashes the stone statues and drives straight on.

Her words, 9 Dec between 21:20 and 21:24 UTC (the clock bounds it), on the status and the question "Do you approve Kira's
run, and should the statues be the free camera move or filmed for $0.77?": "Yes, I approve. Do that." Her direction of
10.64: "машина должна врезаться и ехать дальше. Абсолютно живая машина марки Lotus. И мы должны видеть абсолютно
естественные куски вот этой каменной статуи на земле"; and "просто безбашенно, просто напрочь разбить эти статуи и
продолжить ехать дальше ... каменные статуи не должны развиваться как пластилин."

`vmk11a43` from mk11a35 (the real black Lotus behind her approved stone statues), Seedance 2.5 on Replicate, 5 s: $1.16.
The statues themselves: the free camera move on mk11a36 (made on the laptop, no generator).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v53_shot11a_crash_drives_on.py"""
import json, shutil, sys, time
from mk_plan_v51b_shot11a_stone_real_lotus import CRASH as C51B

SWAPS = [
    ("Seconds 0 to 1: the empty black Lotus rushes at the two grey stone statues at full speed; the statues are rigid stone, "
     "nothing on them moves.",
     "Seconds 0 to 1: the empty black Lotus races down the highway at full, reckless speed, straight at the two grey stone "
     "statues, never braking; the statues are rigid carved stone, their clothes and hair are carved stone too, nothing on "
     "them moves."),
    ("Seconds 3.5 to 5: the empty Lotus skids on and away down the lane;",
     "Seconds 3.5 to 5: the Lotus never brakes, never turns, never stops: it drives straight on through the dust and away "
     "down the same lane at full speed, its red tail lights going away into the rain; the camera stays on the road where the "
     "statues stood: real broken stone pieces of every size lie scattered on the wet asphalt, rain splashing on them;"),
    ("grey stone fragments scatter and settle on the wet road;", "the last fragments roll and settle;"),
]
CRASH = C51B
for a, b in SWAPS:
    assert CRASH.count(a) == 1, a[:60]
    CRASH = CRASH.replace(a, b)

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk11a43' in plan['shots']: sys.exit('vmk11a43 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a43v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a43'] = {'start': 'mk11a35', 'engine': 'seedance', 'duration': 5, 'motion': CRASH,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4d: the real Lotus smashes her approved stone statues and drives straight on (Seedance 2.5, Replicate)'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a43 (not filmed)')
