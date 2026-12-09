"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: Kira's new look, corrected (three changes she named).

Her words, 9 Dec about 14:42 UTC, on `mk11a8`:
  "earrings should be flowing down like waterfall and also the dress yes it should be short but with waves of long cords
   flowing down and color of shoes should be different now they look like cheap prostitute"

So `mk11a9`: image 1 = mk11a8 (keep her, the place, the pose, the light), image 2 = kira (her face); three changes only:
  1. earrings: long cascading earrings of fine diamond and crystal strands falling to her collarbones like a waterfall;
  2. dress: still short silver metal mesh, but from the hips waves of long fine silver chain cords flow down past her
     knees, swaying and rippling;
  3. shoes: no longer thick gold platforms (they read cheap): mirror-silver sandals matching the mesh, a slender
     sculpted stiletto, a thin refined platform under the toes only, open straps of fine silver chain with small
     diamonds. My pick of colour (silver, to match the dress); her word decides.
The action `vmk11a7` now starts from `mk11a9` (not filmed).

corrects: mk_plan_v31 WEAR_11A "gold stiletto sandals about fifteen centimetres high on a platform" and "heavy gold hoop
earrings" - were gold platforms and hoops; now silver, slender, cascading, because of her words above.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v32_shot11a_kira_cords.py   (adds mk11a9; still `node gen.mjs image mk11a9`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

STILL = (f"Keep image 1 as it is: the same woman with the same face (exactly the face of image 2), the same pose and "
         f"stunned look, her wet hair slicked back, the gold cuff on her upper arm, the gold bangles and the diamond "
         f"watch, the same highway on the bridge, the cars, the rain, the towers with the spiral tower, the same light. "
         f"Change three things only. First, her earrings: long cascading earrings of fine strands of diamonds and clear "
         f"crystals falling from her ears down to her collarbones like a small waterfall, catching the light. Second, her "
         f"dress: still a short dress of liquid silver metal mesh, but from her hips waves of long, fine silver chain "
         f"cords flow down past her knees, swaying and rippling around her legs like water. Third, her shoes: no longer "
         f"gold and no longer chunky: mirror-silver sandals that match the dress, with a slender sculpted stiletto heel "
         f"and only a thin, refined platform under the toes, the foot almost bare, held by a few fine silver chain straps "
         f"set with small diamonds; elegant and expensive, haute couture. Nothing else changes. "
         f"Reference images: image 1 = mk11a8 (the frame to keep), image 2 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a9' in plan['images']: sys.exit('mk11a9 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a8'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a9-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a9'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a8', 'kira'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, her three changes: waterfall earrings, flowing cords, silver shoes'}
    plan['shots']['vmk11a7']['start'] = 'mk11a9'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a9; vmk11a7 now starts from it;', len(STILL), 'characters')
