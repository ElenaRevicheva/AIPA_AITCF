"""9 Dec 2026, MORTAL KOMBAT, stanza 3b: the towers still with ONE change, the splash at her face removed.

Her words, 9 Dec 00:28 UTC, on `mk3b4` (mk_plan_v21, the still among Panama's glass towers), then a screenshot of it:
  "much better but i do not like this splash of water out of her nose - the rest is super cool"

So: image 1 = mk3b4 is the frame to keep; one change. A reference frame keeps its face and lets an object be changed
(plan doc 10.16; done before for the shoes of `mk1a3` and the pipe of `mk3a3`).

The change: the white horizontal jet of water at her face is gone, and the same jet in her reflection in the glass.
The blow of the stanza ("вот так", just like this) is no longer one jet at her face: it is the downpour itself, driven
sideways across the whole street, breaking in small drops on her shoulders, her arms and her hair. Her face is clear of
water bursts; rain runs down it.

corrects: mk_plan_v19, v20, v21 "a white burst of water on her cheekbone" - was my way to show the blow in a still; in
the picture it reads as water coming out of her nose; now no burst at the face in any still or filming text, because of
her words above.

The filming text is written here and NOT run.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v22_shot3b_no_splash.py   (adds the ids only; the still is `node gen.mjs image mk3b5`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v11_film_1a_2 import END

STILL = (f"Keep image 1 exactly as it is: the same woman with the same face and the same calm, grave look into the lens, "
         f"the same wet black curls, the same black satin gown with its slit and mud, the same sheer striped top on her "
         f"arms, the same gold chain, body chain and hoop earrings, the same black patent stiletto shoe with its crystal "
         f"strings in her hand, the same step toward the lens, the same wet street, the same glass towers and the same "
         f"twisting spiral tower behind her, the same lit lobby on the left with the same people in dark suits and evening "
         f"dress walking away, the same dark mirrored glass on the right with her reflection in it, the same red lights "
         f"and red reflections, the same grey rainy sky. "
         f"Change only one thing: the splash of water at her face. Remove the white horizontal jet and cloud of water that "
         f"is at her cheek and nose, completely; and remove the same white jet at the face of her reflection in the glass "
         f"on the right. There is no jet, no burst, no spray and no cloud of water at her face, at her nose, at her mouth "
         f"or beside her head, and none at her reflection. Her whole face is clear, dry of any burst, and seen complete: "
         f"both eyes, her nose, both cheeks, her closed lips; only fine rain runs down her skin in drops. In the place "
         f"where the jet was, there is the same background as around it: the spiral tower, the rain and the dark glass. "
         f"The rain itself stays: a heavy tropical downpour driven sideways across the whole street in thin slanting "
         f"lines, breaking in small drops on her shoulders, her arms and her hair. Nothing else in the picture changes. "
         f"Reference image: image 1 = mk3b4 (the frame to keep).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught mid-step in the driving rain, motion blur on the slanting rain, her face sharp and clear'
         ).replace('light from the street lamp and the city only', 'light from the red lamps of the towers and the city only')

FILM = {'start': 'mk3b5', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 3b among the towers, no splash at her face: gusts of rain hit her many times, the strangers step back',
        'motion': ("One short event. The downpour hits her in gusts, driven sideways down the street between the towers: "
                   "one gust from the left, one from the right, one from the left again, each a wide sheet of fine rain "
                   "that rocks her shoulders and whips her hair back off her face; after each her eyes come straight back "
                   "to the lens. There is never a jet, a burst or a splash of water at her face, her nose or her mouth: "
                   "only rain running down her skin. She does not raise a hand and she does not step back. Her face stays "
                   "turned to the lens, in full view for the whole shot, never covered by her hair, by the water or by a "
                   "hand: the same woman, calm, tired, unafraid, her lips closed; at the very end one corner of her mouth "
                   "lifts. In the dark glass beside her, her reflection is rocked by the same gusts. By the lit lobby the "
                   "strangers step back from her, one after another, deeper into the building. The red light stays. The "
                   "camera stands still and pushes in very slowly toward her face." + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk3b5' in plan['images'] or 'vmk3b5' in plan['shots']: sys.exit('mk3b5 / vmk3b5 already in plan.json, nothing written')
    assert 'Caught mid-step in the driving rain' in STILL and 'red lamps of the towers and the city only' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-3b5-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk3b5'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk3b4'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 3b among the towers, the splash at her face removed'}
    plan['shots']['vmk3b5'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk3b5 and shot vmk3b5 (the shot is text only, not filmed);', len(STILL), 'characters')
