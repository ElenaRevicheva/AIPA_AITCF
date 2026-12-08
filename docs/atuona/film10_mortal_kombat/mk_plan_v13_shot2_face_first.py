"""8 Dec 2026, MORTAL KOMBAT, shot 2, one more take before anything is shown: the portrait becomes the FIRST reference.

Why: mk2v3 (mk_plan_v12_shot2_face_shoes.py, made 20:07 UTC after Elena's top-up, $0.114) kept the frame mk2v2 as image 1
and asked to change the face and the shoes. Checked full size against her portrait before sending:
  - the shoes changed (black patent, pointed, needle heel, a crystal drop, gold under the sole) but only ONE shoe is in the
    picture, standing; the second, fallen on its side with the sole to the camera, is missing;
  - the face is still not Kira's: it stayed the face of image 1 (narrow, small eyes, thin lips), only the smile closed.
So it does not answer two of her three notes ("Kiras face is different"; "one shoe should stand, one like fallen on the
side showing this expensive bottom of the shoe"). It is kept on Oracle and on drive D, not sent as the answer.

Lesson (verified on mk12b3, mk14b4, mk2v3): the picture model keeps what is in image 1 and changes objects well, but it
does not replace a face that image 1 already has. A face must come from image 1.

This take: image 1 = kira (her portrait: the face), image 2 = mk2v2 (the scene to follow). The camera one step closer so
her face is larger. Everything else is the approved frame and her three notes.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v13_shot2_face_first.py   (adds the id only; the still is `node gen.mjs image mk2v4`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, WEAR2
from mk_plan_v12_shot2_face_shoes import FACE_KIRA, SHOES3
from mk_plan_v11_film_1a_2 import SHOTS

WEAR_2B = WEAR2.replace('one bare thigh stepping out of the slit', 'one bare leg out of the slit').replace(
    'barefoot, her gold stiletto sandals dangling from two fingers of one hand', 'barefoot')

STILL = (f"Image 1 is the woman: her face is the face in this picture, copy it exactly. Image 2 is the scene: follow its "
         f"place, its composition, her pose, her dress and its light, but give the woman the face of image 1, and bring the "
         f"camera one step closer so that her face is larger. "
         f"Medium shot from the hips up, eye level, night, the terrace of a small bar on a square in the old quarter of "
         f"Panama City, in a violent tropical downpour that has flooded the square knee-deep: cafe chairs floating on the "
         f"brown water, royal palms thrashing, behind them the two white bell towers of the old colonial cathedral, and over "
         f"the tiled roofs the glass towers of Panama City glowing turquoise through the rain. Kira sits alone on the edge of "
         f"a marble cafe table, above the water, on her forty-first birthday, and lifts a heavy crystal glass of whisky toward "
         f"the camera in a toast to herself, the rain overflowing the glass down her wrist, her eyes locked on the lens. "
         f"Her face is {FACE_KIRA}. Her face is large in the frame and sharp. "
         f"She wears {WEAR_2B}. "
         f"On the marble table top beside her, in this order: a small white cup of black coffee; a tiny birthday cake with "
         f"one thin lit candle; and her two shoes, {SHOES3}. There are exactly two shoes on the table, a pair. The first "
         f"shoe stands upright. The second shoe lies fallen on its side next to the first, its whole sole turned toward the "
         f"camera, so that the expensive gold-lacquered sole and the needle heel are plainly seen, rain beading on the "
         f"lacquer. No shoes anywhere else. "
         f"The effect, in front of the camera: the amber lamp of the bar behind her shines through the whisky and the rain, "
         f"the cold turquoise glow of the city towers answers it, and the amber light runs along the gold sole of the fallen "
         f"shoe. Two burning colours, whisky amber and turquoise, against coffee-black darkness. "
         f"Reference images: image 1 = kira (her face, to be matched exactly), image 2 = mk2v2 (the scene to follow).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught in the middle of the movement, motion blur on the falling rain and the spilling whisky, the face sharp'
         ).replace('light from the street lamp and the city only', 'light from the lamp of the bar and the city only')

FILM = dict(SHOTS['vmk2v2'], start='mk2v4', note='8 Dec 2026 MORTAL KOMBAT shot 2, new look, portrait-first take')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk2v4' in plan['images'] or 'vmk2v4' in plan['shots']: sys.exit('mk2v4 / vmk2v4 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-2v4-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk2v4'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira', 'mk2v2'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT shot 2, portrait first, two heels on the table'}
    plan['shots']['vmk2v4'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk2v4 and shot vmk2v4;', len(STILL), 'characters')
