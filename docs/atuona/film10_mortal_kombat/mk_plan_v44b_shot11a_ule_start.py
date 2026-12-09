"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4a: Ule's run starts from mk11a20 (no stone), not mk11a26.

Seen on mk11a26 (my check, before filming): the stone already covers his trousers to the hips, so his run would start
nearly stone and nothing could rise "slowly, gradually, on the go" (her words, about 17:15 UTC). The framing did not move
back either. So `vmk11a13` starts from mk11a20, his approved run frame without stone, and the stone appears from below
the frame and climbs to his thighs. mk11a26 is kept on D, not used.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v44b_shot11a_ule_start.py"""
import json, shutil, sys, time
from mk_plan_v44_shot11a_stone_run import SLOW, END

MOTION = (f"{SLOW} He keeps running toward the lens between the stopped cars, a real running gait covering real ground, "
          f"never jumping, never in place. As he runs, plain dull grey cracked stone, like an old statue, appears on his legs "
          f"at the bottom of the frame and climbs slowly and gradually up over his knees to the middle of his thighs, "
          f"spreading like a slow tide over the black trousers while his legs keep moving; his steps grow heavier and slower. "
          f"Seconds 0 to 2: joy and passion; seconds 2 to 4: he feels it and does not understand; seconds 4 to 5: the first "
          f"quiet fear in his eyes, still running to her. The same man from the first frame to the last: the same face, hair "
          f"and clothes. {END}")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    s = plan['shots']['vmk11a13']
    if s['start'] != 'mk11a26': sys.exit('vmk11a13 no longer starts from mk11a26, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-v44b-{time.strftime("%Y%m%d-%H%M%S")}')
    s['start'] = 'mk11a20'; s['motion'] = MOTION
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('vmk11a13 now starts from mk11a20;', len(MOTION), 'characters')
