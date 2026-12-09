"""9 Dec 2026, MORTAL KOMBAT, stanza 3b in the new look: a SECOND option of the one still, a different event.

Her word, 9 Dec about 00:18 UTC, on the first option `mk3b2` (the seafood stalls, plan doc 10.28):
"make another option of still fitting the poem content". She did not say what was wrong with the first one, so the
first one is kept as it is (her rule: nothing is wiped) and this is a second reading of the same two lines, for her to
choose between.

Stanza 3b:
    "Много раз вот так били паскуды - / Как свою, аж чужие боялись."
    -> "Many a time the bastards hit just like this, / the way you beat your own, till even strangers were afraid."

What option one did with the lines: a crowd at the stalls backs away, hands up, mouths covered: the fear is ACTED by
extras beside her. My reading of what that leaves out (my interpretation, not her words):
  - "как свою" (as their own): she is the one who is at home in the blow. The strangers are the ones who cannot bear it.
    So the fear should be on THEIR side of something, and the calm on hers.
  - "аж чужие боялись": strangers are people passing, who have a way to leave. The event is that they LEAVE her there.
The event here: a painted city bus of Panama (a "diablo rojo", the old school buses painted by hand, red lamps along the
roof, coloured light inside: recognisably Panama, and the red is its own, so FEVER COLOUR has a real source) has braked
hard in the downpour a few steps behind her. The rain hits her as in 3a. Inside, a busload of strangers has pulled back
from the windows on her side; the driver has let go of the wheel. Nobody gets off. The filmed action: the bus backs away
from her and leaves her alone in the road.
The bastards are never shown: the rain stands for their hands. Implied, never explicit; nobody touches her.

Not the same as stanza 9 ("the machine spits out a ticket"): no ticket, no door opening, nobody boards.
Her face: the cast portrait is the only reference (plan doc 10.16); large in the frame, to the lens (10.25, 10.27).
The rain comes from the LEFT here (from the right in `mk3b2`), so the two options do not look like one picture.

The filming text is written here and NOT run.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v20_shot3b_bus.py   (adds the ids only; the still is `node gen.mjs image mk3b3`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2
from mk_plan_v13_shot2_face_first import WEAR_2B
from mk_plan_v15_shot1a_heels import HEELS_IN_HAND
from mk_plan_v11_film_1a_2 import END

STILL = (f"Medium shot from the waist up, eye level, night, the middle of a flooded avenue in Panama City in a violent "
         f"tropical downpour, royal palms and the dark colonial fronts of the old quarter along one side, and far behind, "
         f"across the black bay, the glass towers of Panama City, small and turquoise. {KIRA2} stands in the middle of the "
         f"road, in the open rain, facing the lens. The rain hits her across the face from the left like the flat of a "
         f"hand: a white burst of water on her cheekbone, her head turned a little by it, her wet curls thrown back off her "
         f"face so that her whole face is seen. Her eyes are on the lens: calm, tired, knowing, unafraid, the look of a "
         f"woman who has been hit like this many times and is at home in it; her lips closed, no smile, no teeth. Her face "
         f"is the face of the reference image, with its broad cheekbones, large wide-set eyes and full mouth; it is large "
         f"in the frame and sharp. She wears {WEAR_2B}, the gown streaked with black mud to the knee, the striped top on "
         f"both her arms. In her hand, held low, she carries {HEELS_IN_HAND}: the pair, two shoes. "
         f"Close behind her, filling the background, stopped at an angle across the road where it has just braked hard, "
         f"stands an old Panama City bus, a 'diablo rojo': a long-nosed former school bus painted by hand in red, with "
         f"flames and bright ornaments and no words on it, a row of red lamps along its roof, chrome pipes, and hot red "
         f"light inside; its front wheels have thrown up a wave of water that hangs in the air. The bus is full of "
         f"strangers, all adults, and they are afraid of what they see: behind the wet side windows they have pulled back "
         f"to the far side, one woman turns her face away, one man has his palm flat on the glass, another has shut his "
         f"eyes; behind the windscreen the driver has taken both hands off the wheel. Nobody gets off, the door is shut. "
         f"Nobody touches her and nobody stands near her. "
         f"The effect, in front of the camera: the whole scene is relit in one burning hue, the hot crimson red of the "
         f"bus, its roof lamps and the light inside it, wet and saturated, on her wet skin and hair, on the flying rain, on "
         f"the flooded road and on the faces behind the glass, with deep black shadow between; only the far towers stay "
         f"cold turquoise. One burning colour against deep black. Reference image: image 1 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught at the moment of the blow, motion blur on the flying rain and on the thrown water, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the red lamps of the bus and the city only')

FILM = {'start': 'mk3b3', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 3b, second option: the rain hits her, the bus of strangers backs away and leaves her in the road',
        'motion': ("One short event. The rain hits her across the face from the left, then from the right, then from the "
                   "left again: three hard slaps of water, each one turning her head a little, and after each her eyes come "
                   "straight back to the lens. She does not raise a hand and she does not step back. Her face stays turned "
                   "to the lens, in full view for the whole shot, never covered by her hair, by the water or by a hand: the "
                   "same woman, calm, tired, unafraid, her lips closed; at the very end one corner of her mouth lifts. "
                   "Behind her the bus of strangers cannot bear to watch: the people inside draw back from the windows, the "
                   "driver takes the wheel again and the bus rolls slowly backward, away from her, through the flooded road, "
                   "its red lamps getting smaller and their red light draining off her, until she stands alone in the road "
                   "in the rain. The camera stands still and pushes in very slowly toward her face."
                   + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk3b3' in plan['images'] or 'vmk3b3' in plan['shots']: sys.exit('mk3b3 / vmk3b3 already in plan.json, nothing written')
    assert 'Caught at the moment of the blow' in STILL and 'red lamps of the bus and the city only' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-3b3-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk3b3'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 3b, second option, portrait only, the painted bus, the strangers behind glass'}
    plan['shots']['vmk3b3'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk3b3 and shot vmk3b3 (the shot is text only, not filmed);', len(STILL), 'characters')
