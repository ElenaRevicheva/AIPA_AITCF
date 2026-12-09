"""9 Dec 2026, MORTAL KOMBAT, stanza 3b in the new look: the still among Panama's skyscrapers, from her words only.

Her words, 9 Dec:
  00:18 UTC, on `mk3b2` (the seafood stalls): "make another option of still fitting the poem content".
  00:23 UTC, while `mk3b3` (a painted bus, mk_plan_v20) was being sent: "stop. made a stanza in Panama skyscrapers but
  fitting my true poem words - go with each stanza fitting each part of my poem".

My reading (mine, to be told to her): (1) this stanza is set among the glass towers of Panama City; (2) the rule for every
stanza from now on: the picture holds what THAT part of the poem says, in her words, and nothing I add from myself.
The stalls, the cook and the overturned chair of `mk3b2` and the bus of `mk3b3` are not in her lines. Both stills are
kept (nothing is wiped); `vmk3b2` and `vmk3b3` are not to be filmed unless she says so.

corrects: plan doc 10.24, "an EVENT from the poem" - was read by me as licence to invent a place and props for the event
(stalls, a bus); now the event is only what the lines themselves say, because of her words above.

Stanza 3b, word by word:
    "Много раз вот так били паскуды - / Как свою, аж чужие боялись."
    -> "Many a time the bastards hit just like this, / the way you beat your own, till even strangers were afraid."
  - "вот так" (just like this): the blow of 3a, the downpour's backhand. So: the rain hits her across the face.
  - "много раз" (many a time): the same blow many times. In the picture: the mirrored glass of the towers repeats her and
    the burst of water again and again. In the film: the blow comes again and again.
  - "как свою" (as their own): she takes it as one who knows it; she does not step back.
  - "аж чужие боялись" (even strangers were afraid): strangers, behind the glass of a tower, have stepped back.
  - "паскуды": not shown. The rain is their hand ("вот так"). Implied, never explicit; nobody touches her.
Panama: the towers of the banking district, the twisting spiral tower among them.
Look: FEVER COLOUR, one burning hue (red), deep shadow.

The filming text is written here and NOT run.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v21_shot3b_towers.py   (adds the ids only; the still is `node gen.mjs image mk3b4`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2
from mk_plan_v13_shot2_face_first import WEAR_2B
from mk_plan_v15_shot1a_heels import HEELS_IN_HAND
from mk_plan_v11_film_1a_2 import END

STILL = (f"Medium shot from the waist up, eye level, night, a flooded street at the foot of the glass skyscrapers of Panama "
         f"City in a violent tropical downpour: towers of dark mirrored glass rise on both sides and close the sky, among "
         f"them the twisting spiral glass tower of Panama City, their tops lost in the rain. {KIRA2} stands in the middle "
         f"of the street, in the open rain, facing the lens. The rain hits her across the face from the left like the flat "
         f"of a hand: a white burst of water on her cheekbone, her head turned a little by it, her wet curls thrown back "
         f"off her face so that her whole face is seen. Her eyes are on the lens: calm, tired, knowing, unafraid, the look "
         f"of a woman who has been hit like this many times; her lips closed, no smile, no teeth. Her face is the face of "
         f"the reference image, with its broad cheekbones, large wide-set eyes and full mouth; it is large in the frame and "
         f"sharp. She wears {WEAR_2B}, the gown streaked with black mud to the knee. In her hand, held low, she carries "
         f"{HEELS_IN_HAND}: the pair, two shoes. "
         f"Many times: the wet mirrored glass of the towers behind her and beside her repeats her figure and the same white "
         f"burst of water again and again, a row of the same blow going back into the dark, smaller and smaller. "
         f"The strangers are afraid: behind the tall glass wall of a lit tower lobby at one side, a few strangers, all "
         f"adults, in evening clothes and office suits, who were sheltering from the rain, have stepped back from the "
         f"glass, away from her; one has turned his face aside. They are small and far. Nobody comes out, nobody touches "
         f"her and nobody stands near her. The street is empty: no cars, no bus, no stalls. "
         f"The effect, in front of the camera: the whole scene is relit in one burning hue, a hot crimson red, as from the "
         f"red warning lamps of the towers and red neon without letters, wet and saturated, on her wet skin and hair, on "
         f"the flying rain, on the flooded street and in the mirrored glass, with deep black shadow between; only the "
         f"highest glass of the towers stays cold turquoise. One burning colour against deep black. "
         f"Reference image: image 1 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught at the moment of the blow, motion blur on the flying rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the red lamps of the towers and the city only')

FILM = {'start': 'mk3b4', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 3b among the towers: the rain hits her many times, the strangers behind the glass step back',
        'motion': ("One short event. The rain hits her across the face from the left, then from the right, then from the "
                   "left again: three hard slaps of water, each one turning her head a little, and after each her eyes come "
                   "straight back to the lens. She does not raise a hand and she does not step back. Her face stays turned "
                   "to the lens, in full view for the whole shot, never covered by her hair, by the water or by a hand: the "
                   "same woman, calm, tired, unafraid, her lips closed; at the very end one corner of her mouth lifts. "
                   "In the mirrored glass of the towers her reflections take the same blow each time. Behind the glass of "
                   "the lobby the strangers step back from her, one after another, deeper into the building. Everything is "
                   "lit hot crimson red. The camera stands still and pushes in very slowly toward her face."
                   + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk3b4' in plan['images'] or 'vmk3b4' in plan['shots']: sys.exit('mk3b4 / vmk3b4 already in plan.json, nothing written')
    assert 'Caught at the moment of the blow' in STILL and 'red lamps of the towers and the city only' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-3b4-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk3b4'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 3b among the skyscrapers, her words only, portrait only'}
    plan['shots']['vmk3b4'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk3b4 and shot vmk3b4 (the shot is text only, not filmed);', len(STILL), 'characters')
