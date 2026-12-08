"""8 Dec 2026, MORTAL KOMBAT, stanza 3b in the new look: ONE still (the first frame of an event), shown before it is filmed.

Elena, 8 Dec 22:44 UTC, on shot 3a with the pipe video in front: "Move on. We are doing good job". In the same message:
"Not Elena anywhere, just Kira Velerevich!" (the film's cards already sign it "by Kira Velerevich"; nothing on screen and
no file tag of the film carries any other name; checked 22:45 UTC).

Stanza 3b, the second half of the poem's third stanza:
    "Много раз вот так били паскуды - / Как свою, аж чужие боялись."
    -> "Many a time the bastards hit just like this, / the way you beat your own, till even strangers were afraid."

Her rule for every shot (plan doc 10.24): an EVENT from the poem, never a podium. The event in these two lines:
  - "вот так" (just like this): the same blow as in 3a, so the rain goes on hitting her; it does it again and again
    ("много раз", many a time), like hands that know her ("как свою", as one of their own);
  - "аж чужие боялись" (even strangers were afraid): there are strangers, and they are afraid. They are the ones who move.
The bastards themselves are never shown: the rain stands for their hands. Implied, never explicit; nobody touches her.

Place (my choice, held against "Panama must be Panama"): she has come up from the mud flat of 3a to the seafood stalls on
the waterfront at the foot of the old quarter, a real place of Panama City: a tin awning, bare bulbs, night people.
Finishing look of this shot: FEVER COLOUR (build_cut.py LOOK['3b']); yesterday's rule for it (src/atuona-creative-ai.ts):
"relit in hot saturated coloured light and deep shadow with one burning hue, as from gels, neon or fire". Here: the red
bulbs of the stalls.

corrects: mk3b (mk_plan_v1.py: a colonial arcade, old wardrobe, she stands with fists loose, the people already pressed to
the wall, "nobody touches anybody") - a pose; now the first frame of an event, in the new look, her portrait the only
reference (plan doc 10.16).

The filming text is written here and NOT run. Five seconds, her face to the lens the whole time (plan doc 10.25, 10.27).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v19_shot3b_still.py   (adds the ids only; the still is `node gen.mjs image mk3b2`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2
from mk_plan_v13_shot2_face_first import WEAR_2B
from mk_plan_v15_shot1a_heels import HEELS_IN_HAND
from mk_plan_v11_film_1a_2 import END

STILL = (f"Medium shot from the waist up, eye level, night, the open ground in front of the seafood stalls on the waterfront "
         f"of Panama City, at the foot of the old quarter, in a violent tropical downpour: behind her a long tin awning hung "
         f"with bare red bulbs and red neon tubes without letters, plastic tables, crates of ice and fish, steam rising from "
         f"a pot; beyond the awning, across the black bay, the glass towers of Panama City, small and turquoise. {KIRA2} "
         f"stands in the open rain three steps in front of the awning, turned three-quarters toward the lens. The rain hits "
         f"her across the face from the right like the flat of a hand: a white burst of water on her cheekbone, her head "
         f"turned a little by it, her wet curls thrown back off her face so that her whole face is seen. Her eyes are on the "
         f"lens: tired, knowing, unafraid, the look of a woman who has been hit like this many times; her lips closed, no "
         f"smile, no teeth. Her face is the face of the reference image, with its broad cheekbones, large wide-set eyes and "
         f"full mouth; it is large in the frame and sharp. She wears {WEAR_2B}, the gown streaked with black mud to the "
         f"knee. In her hand, held low, she carries {HEELS_IN_HAND}: the pair, two shoes. "
         f"Behind her, under the awning, the strangers are afraid: six or seven night people, all adults, fishermen in "
         f"rubber boots and wet shirts, a cook in an apron, two women in bright dresses, are backing away from her toward "
         f"the back wall; one man holds his open hand up in front of his own face, one woman covers her mouth, a plastic "
         f"chair lies overturned, a bottle is rolling off a table. Nobody touches her and nobody stands near her. "
         f"The effect, in front of the camera: the whole scene is relit in one burning hue, the hot crimson red of the "
         f"bulbs and the neon, wet and saturated, on her skin, on the flying rain, on the puddles and on the frightened "
         f"faces, with deep black shadow between; only the far towers stay cold turquoise. One burning colour against deep "
         f"black. Reference image: image 1 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught at the moment of the blow, motion blur on the flying rain and on the people behind her, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the red bulbs of the stalls and the city only')

FILM = {'start': 'mk3b2', 'engine': 'venice', 'duration': 5, 'note': '8 Dec 2026 MORTAL KOMBAT shot 3b, new look: the rain hits her again and again, the strangers back away',
        'motion': ("One short event. The rain hits her across the face from the right, then from the left, then from the "
                   "right again: three hard slaps of water, each one turning her head a little, and after each her eyes come "
                   "straight back to the lens. She does not raise a hand and she does not step back. Her face stays turned "
                   "to the lens, in full view for the whole shot, never covered by her hair, by the water or by a hand: the "
                   "same woman, tired, knowing, unafraid, her lips closed; at the very end one corner of her mouth lifts. "
                   "Behind her the strangers under the awning back away step by step, pressing to the wall; a chair goes "
                   "over, the red bulbs swing on their wires, the cook drags the metal shutter of his stall halfway down. "
                   "Everything is lit hot crimson red. The camera stands still and pushes in very slowly toward her face."
                   + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk3b2' in plan['images'] or 'vmk3b2' in plan['shots']: sys.exit('mk3b2 / vmk3b2 already in plan.json, nothing written')
    assert 'Caught at the moment of the blow' in STILL and 'red bulbs of the stalls and the city only' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-3b2-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk3b2'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT shot 3b, new look, portrait only, the seafood stalls, the strangers afraid'}
    plan['shots']['vmk3b2'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk3b2 and shot vmk3b2 (the shot is text only, not filmed);', len(STILL), 'characters')
