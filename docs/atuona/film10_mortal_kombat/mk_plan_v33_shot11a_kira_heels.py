"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: Kira's look, her next corrections on `mk11a9`.

Her words, 9 Dec about 14:47 UTC: "better now - make heels and platform higher, heels also thinner, remove bracelet from
the right hand and earrings should be longer and thinner"

So `mk11a10`: image 1 = mk11a9 kept, image 2 = kira for the face; four changes only:
  1. heels: higher (about 17 cm) and thinner, a needle-thin stiletto;
  2. platform: higher under the toes, still slim and mirror-silver (not chunky);
  3. the stack of gold bangles on the wrist of the hand reaching out (her right hand) is removed; the diamond watch on
     that wrist and the gold cuff high on the other arm stay;
  4. earrings: longer and thinner, a few fine single strands of tiny diamonds falling past the collarbones.
"remove bracelet from the right hand" read as: the bangle stack, the one bracelet on that hand; the watch stays.
The action `vmk11a7` now starts from `mk11a10` (not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v33_shot11a_kira_heels.py   (adds mk11a10; still `node gen.mjs image mk11a10`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

STILL = (f"Keep image 1 as it is: the same woman with the same face (exactly the face of image 2), the same pose and "
         f"stunned look, her wet hair slicked back, the short silver mesh dress with the long silver chain cords flowing "
         f"from her hips past her knees, the gold cuff high on her upper arm, the diamond watch, the same highway on the "
         f"bridge, the cars, the rain, the towers with the spiral tower, the same light. Change four things only. First, "
         f"her heels: higher, about seventeen centimetres, and thinner, a needle-thin mirror-silver stiletto. Second, the "
         f"platform under her toes: higher, still slim and mirror-silver, not chunky, the foot held only by fine silver "
         f"chain straps with small diamonds. Third, remove the stack of gold bangles from the wrist of her hand that "
         f"reaches out; the diamond watch on that wrist stays. Fourth, her earrings: longer and thinner, a few fine single "
         f"strands of tiny diamonds falling from her ears past her collarbones, light and delicate. Nothing else changes. "
         f"Reference images: image 1 = mk11a9 (the frame to keep), image 2 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a10' in plan['images']: sys.exit('mk11a10 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a9'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a10-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a10'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a9', 'kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, her corrections: higher thinner heels, higher platform, no bangles, longer thinner earrings'}
    plan['shots']['vmk11a7']['start'] = 'mk11a10'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a10; vmk11a7 now starts from it;', len(STILL), 'characters')
