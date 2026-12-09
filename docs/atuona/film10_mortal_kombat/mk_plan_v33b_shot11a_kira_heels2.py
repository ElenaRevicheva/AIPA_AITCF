"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: second try at two of her four corrections (14:47 UTC, see mk_plan_v33).

`mk11a10` removed the bangles and made the earrings thinner, but the heels came out almost unchanged and the earrings no
longer. So `mk11a11`: image 1 = mk11a10 kept, image 2 = kira; two changes only, worded with sizes: the shoes and the
earrings' length. The action `vmk11a7` starts from `mk11a11` (not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v33b_shot11a_kira_heels2.py   (adds mk11a11; still `node gen.mjs image mk11a11`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

STILL = (f"Keep image 1 exactly as it is, the same woman with the same face (exactly the face of image 2), the same "
         f"dress, cords, cuff, watch, pose, place and light. Change two things only. First, her shoes, made far more "
         f"extreme: mirror-silver sandals with very high, needle-thin stiletto heels, about eighteen centimetres, as thin "
         f"as a pencil lead at the tip, and under the front of the foot a tall slim platform about five centimetres high, "
         f"so she stands almost on the tips of her toes, her arches steep; the foot almost bare, held only by fine silver "
         f"chain straps with tiny diamonds. Second, her earrings: much longer, the same fine single strands of tiny "
         f"diamonds now falling from her ears all the way down past her collarbones to the top of her chest, thin and "
         f"delicate like threads of rain. Nothing else changes. "
         f"Reference images: image 1 = mk11a10 (the frame to keep), image 2 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a11' in plan['images']: sys.exit('mk11a11 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a10'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a11-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a11'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a10', 'kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, second try: 18 cm needle heels, 5 cm platform, longer earrings'}
    plan['shots']['vmk11a7']['start'] = 'mk11a11'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a11; vmk11a7 now starts from it;', len(STILL), 'characters')
