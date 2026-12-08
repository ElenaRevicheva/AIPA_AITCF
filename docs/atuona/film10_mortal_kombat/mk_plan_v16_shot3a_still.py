"""8 Dec 2026, MORTAL KOMBAT, shot 3a in the new look: ONE still, shown to Elena before it is filmed.

Elena, 8 Dec 21:10 UTC, on shot 1a from the whole clip: "good. next piece". The next piece in the poem's order after 1a
and 2 (1b waits for her decision, plan doc 10.13) is 3a:
    "Ливень наотмашь, из ниоткуда, / Хлещет в самую топь, / Не стесняясь."
    -> "The downpour, a backhand out of nowhere, / whips into the very swamp, / unashamed."

The poem's facts (plan doc 10.3, stanza 3): the rain hits backhand, from nowhere, into the mire; must be seen: the rain as
a blow; she takes it standing.

How each fact is put in the picture:
  - "топь" (the mire): the Bay of Panama goes far out at low tide and leaves a plain of black mud under the old sea wall
    of Casco Viejo, with the fishing boats lying on it. A real place of Panama City, and it is a mire. (My choice of place;
    the first take mk3a had "open flooded ground", which could be anywhere.)
  - "наотмашь" (backhand): the rain flies level from one side and bursts on her cheek; her hair is thrown across by it.
  - "из ниоткуда" (out of nowhere): the finishing look of this shot is SURREAL (build_cut.py LOOK['3a']); yesterday's
    Director's Cut rule for it (src/atuona-creative-ai.ts): "one impossible thing happens to the place, the light or an
    object that is already in the picture ... while the person stays real and untouched by it". Here: the sky is clear,
    with stars, and the rain still comes, sideways, out of the empty dark.
  - she takes it standing: feet planted, she does not step back; her eyes are already back on the lens.

corrects: mk3a (mk_plan_v1.py: old wardrobe, mid-recoil with one foot off the ground, references mk1a + kira) - now she
stands, in the new look, with her portrait as the ONLY reference, because of her words "It is a scenario inside the poem.
Try to stick to it", "more looking like Kira", and the lesson of plan doc 10.16 (a reference frame carries its own face).

Her shoes are the heels she approved in mk2v5, carried in her hand as in mk1a3.
The filming text is written here too but NOT run: one piece at a time, the still first. It asks for one movement only and
says in words that her face does not change (lesson of vmk1a3, plan doc 10.21: on a ten-second walk the face got younger).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v16_shot3a_still.py   (adds the ids only; the still is `node gen.mjs image mk3a2`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2
from mk_plan_v13_shot2_face_first import WEAR_2B
from mk_plan_v15_shot1a_heels import HEELS_IN_HAND
from mk_plan_v11_film_1a_2 import END

STILL = (f"Three-quarter shot from the knees up, eye level, night, the tidal mud flat under the old stone sea wall of Casco "
         f"Viejo in Panama City at low tide: the bay has gone far out and left a wide plain of black glistening mud and "
         f"shallow pools; two wooden fishing boats in peeling paint lie tilted on the mud; above the sea wall royal palms "
         f"bend in the wind; and far across the flat the glass towers of Panama City glow turquoise. {KIRA2} stands alone in "
         f"the mud up to her ankles, her feet planted wide. A downpour strikes her from the left side like a backhand blow: "
         f"the rain flies level with the ground, one white sheet, and bursts on her cheek, her bare shoulder and her hip; "
         f"her heavy wet curls are thrown across to the right by it; her head has turned a little with the blow, and her "
         f"eyes are already back on the lens: grave, unbroken, her jaw set, her full lips closed, no smile, no teeth. She "
         f"does not step back. Her face is the face of the reference image, with its broad cheekbones, large wide-set eyes "
         f"and full mouth; it is large in the frame and sharp. She wears {WEAR_2B}, the hem of the gown heavy and black "
         f"with mud. In her right hand, held low at her side, she carries {HEELS_IN_HAND}. "
         f"The effect, in front of the camera, one impossible thing filmed as if it truly happened: the rain comes out of "
         f"nowhere. The sky above her is clear, deep black and full of stars, without a single cloud, and still the rain "
         f"flies sideways out of the empty dark at the left and whips the mud around her feet into hundreds of small crowns "
         f"of water. One amber sodium lamp on the sea wall lights the sheet of rain from behind; the cold turquoise glow of "
         f"the towers answers it on the wet mud. Two burning colours, amber and turquoise, against deep black. "
         f"Reference image: image 1 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught at the moment of the blow, motion blur on the flying rain and her hair, the face sharp')

FILM = {'start': 'mk3a2', 'engine': 'venice', 'duration': 10, 'note': '8 Dec 2026 MORTAL KOMBAT shot 3a, new look, the rain hits, she stands',
        'motion': ("One movement, slow: the level sheet of rain slams into her from the left; her head turns with the blow and "
                   "her wet curls fly across her face; she does not step back. Then she slowly brings her face back to the "
                   "lens, lifts her chin and stands, the rain still beating on her cheek, the mud running at her ankles, the "
                   "heels hanging from her hand. Her face does not change at any moment: the same woman, the same grave face, "
                   "lips closed, no smile, no laugh. The sky stays clear and full of stars while the rain flies sideways out "
                   "of the dark. The camera stands still and pushes in very slowly toward her face." + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk3a2' in plan['images'] or 'vmk3a2' in plan['shots']: sys.exit('mk3a2 / vmk3a2 already in plan.json, nothing written')
    assert 'Caught at the moment of the blow' in STILL and 'barefoot' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-3a2-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk3a2'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT shot 3a, new look, portrait only, the mud flat at low tide'}
    plan['shots']['vmk3a2'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk3a2 and shot vmk3a2 (the shot is text only, not filmed);', len(STILL), 'characters')
