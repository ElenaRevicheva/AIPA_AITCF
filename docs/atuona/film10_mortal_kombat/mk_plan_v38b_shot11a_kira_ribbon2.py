"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: the red ribbon, lighter (her notes on `mk11a17`).

Her words, 9 Dec about 15:23 UTC: "Yes, the concept is right, but the ribbon should be not so huge. It should be lighter.
It should be bright red and lighter. Now it's too rough, and it should flow on the go. It should serve like a symbol."

So `mk11a18`: image 1 = mk11a16 (her approved still, WITHOUT the heavy ribbon, so the old ribbon cannot be copied:
any frame among the references is copied, plan 10.46), image 2 = kira; one change only: the gold cuff removed, a thin
light ribbon of bright red silk, narrow (about a finger wide), tied in a small simple knot on the upper arm, two long
fine ends flowing behind her in the wind, delicate, a symbol, not a bow. The action `vmk11a7` starts from `mk11a18`
(not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v38b_shot11a_kira_ribbon2.py   (adds mk11a18; still `node gen.mjs image mk11a18`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

STILL = (f"Keep image 1 exactly as it is: the same woman with the same face (exactly the face of image 2), her loose black "
         f"curls, the same pose, the burgundy coat, the short silver mesh dress with its chain cords, the bag on its chain "
         f"cords, the earrings, the watch, the silver platform heels, the same highway, the twisted tower, the rain, the "
         f"cars, the same light and camera. Change one thing only: remove the gold cuff from her upper arm, and in its "
         f"place tie a thin, light ribbon of bright red silk, narrow, about a finger wide, in a small simple knot, no bow; "
         f"its two long fine ends float and flow behind her in the wind as she moves, light as a thread of silk, rippling "
         f"in the rain, delicate and graceful, a small bright red line against the night, a symbol. Nothing else changes. "
         f"Reference images: image 1 = mk11a16 (the frame to keep), image 2 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars, the coat and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a18' in plan['images']: sys.exit('mk11a18 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a17'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a18-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a18'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a16', 'kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, her notes on mk11a17: a thin light bright red silk ribbon flowing, a symbol'}
    plan['shots']['vmk11a7']['start'] = 'mk11a18'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a18; vmk11a7 now starts from it;', len(STILL), 'characters')
