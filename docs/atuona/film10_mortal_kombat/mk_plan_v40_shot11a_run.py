"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 3: the wide shot, they run toward each other across the highway, the cars stop.

Her word, 9 Dec about 15:43 UTC, on piece 2 (`vmk11a7`, Kira sees him): "approved. move on". Piece 3 of her four
(plan 10.40, her words of 14:21 UTC): "they start slowly running towards each other, but this is a night street, night
highway ... with other cars ... and suddenly other cars, they stop to avoid accident. They stop, they see how two people
run towards each other ... gradually, slowly motion".

Stanza 11a: "We are such funny antagonisms, / fossils on the run." Here: the run itself (the stone comes in piece 4).

What carries over (verified lessons, plan 10.39 and 10.46): a frame among the references is copied, so the still is made
from the two cast PORTRAITS only (kira, ule), both looks written in words: Kira as she approved her (mk11a16 + the wide
red satin ribbon of mk11a17, her pick 15:33 UTC); Ule as in piece 1 (WEAR_ULE). The stills keep collapsing the distance
between them, so the distance is said three ways (far apart, lanes between, small in the frame). Upright, real gait,
heads up, faces toward each other (looking down hides Kira's face). Joy and passion here, no fear yet.

`mk11a19` (refs kira, ule) and the action `vmk11a8` (5 s, written, NOT filmed until her word).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v40_shot11a_run.py   (adds the ids; still `node gen.mjs image mk11a19`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v4_ule_still import ULE2, WEAR_ULE

KIRA = ("Kira (the woman of image 1, exactly her face: pale grey-green eyes, straight dark brows, high cheekbones, full lips; "
        "her own long black curly hair, loose and wet, flying behind her; a tall woman with very long slim legs)")
WEAR_K = ("an oversized deep burgundy wool coat, open, flying back off her shoulders; a very short silver metal-mesh dress "
          "with a dense curtain of fine silver chain cords from her hips swinging as she runs; a small crystal bag on long "
          "silver chain cords; long diamond earrings like bunches of grapes; a diamond cocktail watch; a long ribbon of "
          "bright red satin, a few centimetres wide, knotted around her upper arm, its long ends streaming behind her; "
          "mirror-silver sandals with needle heels on a high platform")
CAR = "his gloss-black Lotus hypercar stopped across the lane behind him, its door open, headlights on"

STILL = (f"A wide shot from the side of the road, at the height of a person, a real 35 mm film frame. Night, a violent "
         f"tropical downpour, the sea viaduct of Panama City's coastal highway, a long concrete bridge over the black bay, "
         f"the glass skyscrapers of Panama City behind with the slim twisted tower whose floors turn like a screw. Four "
         f"lanes of wet road lie between two people who are still far apart, about twenty metres, each small in the frame "
         f"and seen whole from head to heels. On the left, {ULE2}, in {WEAR_ULE}, has just left {CAR} and runs toward her. "
         f"On the right, {KIRA}, wearing {WEAR_K}, runs toward him from the far edge of the road. Both run upright, a real "
         f"human running gait in mid-stride, heads up, their faces turned toward each other, lit by headlights: joy, "
         f"passion, longing, their arms beginning to open. Between and around them the other cars have braked hard and "
         f"stopped at angles across the lanes, headlights blazing through the rain, red brake lights, a driver staring "
         f"through his windscreen. Slow-motion feeling: rain drops hang in the light. Their faces exactly the faces of "
         f"image 1 (her) and image 2 (him). Everything real, like a still from a real film, nothing of fantasy, nothing "
         f"of a game. Reference images: image 1 = kira, image 2 = ule.{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real man and a real woman'
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught mid-stride, motion blur on hair, coat, ribbon and rain, the faces sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

FILM = {'start': 'mk11a19', 'engine': 'venice', 'duration': 5,
        'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 3: wide, they run toward each other across the highway, the cars stop',
        'motion': ("Real life, filmed like a real film: nothing of fantasy or of a game. A wide shot from the side of the "
                   "road, the camera still. Night, heavy rain on the highway bridge. The man on the left and the woman on "
                   "the right run toward each other across the lanes, in slow motion, a real running gait, never jumping, "
                   "never in place: each covers real distance, and by the end of the shot they are much closer but not "
                   "yet together. Their heads stay up and their faces toward each other the whole time: joy, passion, "
                   "longing; their arms open. Around them the other cars brake hard and stop, headlights blazing through "
                   "the rain, tyres hissing on the wet road. Her curls, the burgundy coat, the silver cords and the long "
                   "red ribbon fly behind her; his open jacket flies behind him. The same man and woman from the first "
                   "frame to the last: the same faces, hair and clothes. Real people, real rain, real water; heavy rain "
                   "falls the whole time and the light breaks in the drops. No text.")}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a19' in plan['images'] or 'vmk11a8' in plan['shots']: sys.exit('mk11a19 / vmk11a8 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a19-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a19'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira', 'ule'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 3 still: wide, the run across the highway, the cars stop; from the two portraits only'}
    plan['shots']['vmk11a8'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk11a19 and shot vmk11a8 (text only, not filmed);', len(STILL), 'characters')
