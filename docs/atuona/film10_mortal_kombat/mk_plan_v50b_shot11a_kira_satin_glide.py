"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: the satin Kira again, her bust moving softly, never bouncing.

Her words, 9 Dec between 19:50 and 19:55 UTC (the clock bounds it), on vmk11a29: "Yes, it feels like satin bust is better,
but the bust is like jumping too much. Um, so yes, it looks better in satin, definitely, but when they are running, it
jumps too much and it doesn't look very beautiful. So can we make it look better while she runs? Yes, she should move.
It's a natural woman, but not jump just so like a balloon back and forth. That's not attractive. It should move sexy,
attractive, juicy, but not jumping, like falling apart."

`vmk11a34` from mk11a41 (the satin top, her choice) with the v49h motion and two changes: a smooth gliding stride (the
heel strikes of a hard run are what throw the bust), and her bust held by the fitted satin bodice, moving only softly.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v50b_shot11a_kira_satin_glide.py"""
import json, shutil, sys, time
from mk_plan_v49h_shot11a_kira_satin import MOTION as M49H

A = "a long sensual stride in high heels, her hips swaying,"
B = "her bust as in the first frame, never changing size;"
assert M49H.count(A) == 1 and M49H.count(B) == 1
MOTION = M49H.replace(A, "a long, smooth, gliding stride in high heels, like a woman crossing a runway in slow motion, her upper "
                         "body calm and level, her hips swaying,"
                ).replace(B, "her bust held by the fitted satin bodice, natural, moving only softly and subtly with her stride, "
                             "never bouncing, never jumping, never shaking, never changing size;")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk11a34' in plan['shots']: sys.exit('vmk11a34 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a34v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a34'] = {'start': 'mk11a41', 'engine': 'venice', 'duration': 5, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: the satin Kira, a gliding stride, her bust moving softly, never bouncing'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a34 (not filmed)')
