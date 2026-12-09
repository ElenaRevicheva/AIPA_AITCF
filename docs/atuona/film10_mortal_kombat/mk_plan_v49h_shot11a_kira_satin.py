"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: Kira in the satin top (mk11a41), filmed with the art-house run.

Her words, 9 Dec about 19:29 UTC (her screenshot shows 2:29 PM Panama) on mk11a41: "this is good as well"; then, between
19:33 and 19:35 UTC (the clock bounds it): "And to be honest, the satin top looks much better. It put an accent on her
bust, um, and it makes the dress not so regular, not so ordinary. It makes the dress a combination of different
textures."

`vmk11a29` (set up by v49f from mk11a41, not filmed) gets the v49g art-house motion, with the dress named as it is in
mk11a41: a silver satin bodice over the silver mesh skirt and its cords.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v49h_shot11a_kira_satin.py"""
import json, os, shutil, sys, time
from mk_plan_v49g_shot11a_kira_arthouse import MOTION as M49G

A = "the same earrings and silver mesh dress; her bust natural and modest, never changing size;"
assert M49G.count(A) == 1
MOTION = M49G.replace(A, "the same earrings and the same dress: the silver satin bodice over the silver mesh skirt and its "
                         "long cords; her bust as in the first frame, never changing size;"
                     ).replace("the wet silver cords swing around her thighs", "the wet silver satin bodice catches the light, the wet silver cords swing around her thighs")
assert 'satin bodice catches the light' in MOTION

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if os.path.exists('clips/vmk11a29__venice-kling-o3-pro.mp4'): sys.exit('vmk11a29 already filmed, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-v49h-{time.strftime("%Y%m%d-%H%M%S")}')
    s = plan['shots']['vmk11a29']; assert s['start'] == 'mk11a41'
    s['motion'] = MOTION
    s['note'] = '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: Kira in the satin top (mk11a41, her choice), the art-house run, the coat falls, push-in to fear and the stone'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('vmk11a29 motion: the art-house run in the satin top')
