"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 3b: `mk11a22` with her face kept; the extra hand removed, the earrings long.

Her words, 9 Dec about 16:15 UTC: "On the photo she has 2 hands from one. Maybe it will be polished during the video. So
the Kira's face okay. Now it's okay. But the earrings, they are too short. It should be grapevine earrings falling down in
a very sophisticated way, like truly luxurious earrings, but they should be long, you know. Now they are too short, but
everything else it's okay."

Seen on mk11a22: on her left side (the right of the frame) a second hand comes out of one arm; the grape earrings end at
the jaw. So `mk11a23`: image 1 = mk11a22 kept (her face is right now), image 2 = kira; two changes only: exactly two arms
and two hands (the extra hand removed, nothing in its place but the coat and the road), and long grapevine earrings:
clusters of round diamonds hanging like a bunch of grapes on a fine vine, cascading from the ears well below the
collarbones, sophisticated, truly luxurious, high jewellery. `vmk11a11` starts from `mk11a23`; NOT filmed.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v42b_shot11a_kira_earrings.py   (adds mk11a23; still `node gen.mjs image mk11a23`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

STILL = (f"Keep image 1 exactly as it is: the same woman with the same face, the same bare skin and clear-gloss lips, the "
         f"same curls, the same run, the burgundy coat, the silver mesh dress and cords, the red ribbon, the watch, the "
         f"highway, the cars, the tower, the rain, the same light and camera. Change two things only. First, her arms and "
         f"hands: she has exactly two arms and two hands, one hand at the end of each arm; remove the extra hand that comes "
         f"out beside her left arm, leaving only the coat and the road there. Second, her earrings: long grapevine earrings "
         f"of high jewellery, a fine diamond vine from each ear with clusters of round diamonds hanging from it like bunches "
         f"of grapes, cascading down past her jaw and neck to well below her collarbones, about fifteen centimetres long, "
         f"swinging as she runs, sophisticated and truly luxurious. Nothing else changes. "
         f"Reference images: image 1 = mk11a22 (the frame to keep), image 2 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the hair, the coat and the rain, the face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a23' in plan['images']: sys.exit('mk11a23 already in plan.json, nothing written')
    assert plan['shots']['vmk11a11']['start'] == 'mk11a22'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a23-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a23'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a22', 'kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 3b: mk11a22 kept; extra hand removed, long grapevine diamond earrings'}
    plan['shots']['vmk11a11']['start'] = 'mk11a23'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a23; vmk11a11 now starts from it;', len(STILL), 'characters')
