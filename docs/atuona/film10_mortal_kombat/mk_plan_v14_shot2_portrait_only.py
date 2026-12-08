"""8 Dec 2026, MORTAL KOMBAT, shot 2, third take before anything is shown: her portrait is the ONLY reference.

Why: mk2v4 (mk_plan_v13_shot2_face_first.py, portrait first + the frame mk2v2 second, $0.114) got the two shoes right (one
standing, one fallen with a gold sole to the camera) but the birthday cake vanished, and the face, held beside her portrait
(00_PLAN/qc/kira_portrait_LEFT_stanza2_before_MIDDLE_now_RIGHT.jpg), is still a narrower, longer, older face with thinner
lips: the frame mk2v2 used as a reference carries its own wrong face into every take.

What worked on 8 Dec: mk1a2, the key still she called "much better", had her portrait as the ONLY reference and the whole
scene in words. So this take does the same: refs = ['kira'], the square, the table, the toast, the dress, the cake and
the heels all written out. The camera is a little closer than mk2v2.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v14_shot2_portrait_only.py   (adds the ids only; the still is `node gen.mjs image mk2v5`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2
from mk_plan_v12_shot2_face_shoes import SHOES3
from mk_plan_v13_shot2_face_first import WEAR_2B
from mk_plan_v11_film_1a_2 import SHOTS

STILL = (f"Medium shot from the knees up, eye level, night, the terrace of a small bar on a square in the old quarter of "
         f"Panama City, in a violent tropical downpour that has flooded the square knee-deep: cafe chairs floating on the "
         f"brown water, royal palms thrashing, behind them the two white bell towers of the old colonial cathedral, and over "
         f"the tiled roofs the glass towers of Panama City glowing turquoise through the rain. {KIRA2} sits alone on the edge "
         f"of a marble cafe table, above the water, on her forty-first birthday, and lifts a heavy crystal glass of whisky "
         f"toward the camera in a toast to herself, the rain overflowing the glass down her wrist. Her head is level, her "
         f"eyes locked on the lens: grave, dangerous, magnificent, her full lips closed with only the beginning of a "
         f"half-smile at one corner, no wide smile, no teeth. Her face is the face of the reference image, with its broad "
         f"cheekbones, large wide-set eyes and full mouth; it is large in the frame and sharp. She wears {WEAR_2B}. "
         f"On the marble table top beside her hip stand four things, all plainly seen: a small white cup of black coffee; a "
         f"tiny round birthday cake on a plate with one thin lit candle in it; and her two shoes, {SHOES3}. Exactly two "
         f"shoes, a pair: the first shoe stands upright; the second lies fallen on its side next to it, its whole sole turned "
         f"toward the camera, so that the gold-lacquered sole and the needle heel are plainly seen, rain beading on the "
         f"lacquer. No shoes anywhere else. "
         f"The effect, in front of the camera: the amber lamp of the bar behind her shines through the whisky and the rain, "
         f"the cold turquoise glow of the city towers answers it, and the amber light runs along the gold sole of the fallen "
         f"shoe. Two burning colours, whisky amber and turquoise, against coffee-black darkness. "
         f"Reference image: image 1 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught in the middle of the movement, motion blur on the falling rain and the spilling whisky, the face sharp'
         ).replace('light from the street lamp and the city only', 'light from the lamp of the bar and the city only')

FILM = dict(SHOTS['vmk2v2'], start='mk2v5', note='8 Dec 2026 MORTAL KOMBAT shot 2, new look, portrait-only take')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk2v5' in plan['images'] or 'vmk2v5' in plan['shots']: sys.exit('mk2v5 / vmk2v5 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-2v5-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk2v5'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT shot 2, portrait only, cake and two heels on the table'}
    plan['shots']['vmk2v5'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk2v5 and shot vmk2v5;', len(STILL), 'characters')
