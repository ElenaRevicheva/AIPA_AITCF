"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4: almost together, the plain stone rises, joy -> not understanding -> fear.

Her words, 9 Dec about 16:50 UTC, on piece 3 (the cross-cut, Kira from mk11a23): "Yeah go on moving towards where they
become stonish". So piece 3 is APPROVED and piece 4 is made (10.40: close, slow motion: almost together, the plain stone
rises, joy -> not understanding -> fear; her meaning, 10.39: the wish to hold each other against the fear from the past;
never a fight, heads up, never looking down; real slow human movement, never jumping in place).

`mk11a24`: both cast portraits ONLY (any earlier frame among the references is copied, 10.46), image 1 = kira, image 2 =
ule, each face named feature by feature. Close two-shot in the middle of the stopped lane, an arm's length apart, both
faces turned three-quarters toward the lens, framed from the heads to the knees so the stone shows: plain dull grey stone,
cracked, has already covered both up to the knees (no shells, no glow). Kira as in mk11a23 after the coat fell: the
silver mesh dress, the long grapevine diamond earrings, the red ribbon on her arm, a bare face with clear gloss only. Ule
as in pieces 1 and 3. Their hands reach and nearly touch. `vmk11a12` (5 s, slow motion: the stone climbs to their chests;
joy -> not understanding -> fear; the fingertips cannot meet) is written; NOT filmed until her word on the still.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v43_shot11a_stone.py   (adds the ids; still `node gen.mjs image mk11a24`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v4_ule_still import WEAR_ULE
from mk_plan_v41_shot11a_run_cut import PLACE, ULE_FACE
from mk_plan_v42_shot11a_kira_run2 import FACE

KIRA = FACE.replace(', flying behind her', ', falling over her shoulders')
ULE = ULE_FACE.replace('the man of image 1, exactly his face', 'the man of image 2, exactly his face')
WEAR_K = ("a very short silver metal-mesh dress with thin straps and a dense curtain of fine silver chain cords hanging from "
          "her hips; long grapevine earrings of high jewellery, clusters of round diamonds hanging from a fine diamond vine "
          "down to her collarbones; a diamond cocktail watch; a long ribbon of bright red satin knotted around her bare upper "
          "arm, its ends lifting in the wind; her burgundy coat lies behind her on the wet road")
STONE = ("Below the knees both of them are already turned to plain dull grey stone, cracked, rough and real like an old "
         "statue, no shells, no glow; the stone has just reached their knees and is creeping up")

STILL = (f"{PLACE}. In the middle of the wet lane, between cars that have braked and stopped with their headlights blazing, "
         f"they have just reached each other and stand an arm's length apart, about to embrace: on the left, {KIRA}, "
         f"wearing {WEAR_K}; on the right, {ULE}, wearing {WEAR_ULE}. They face each other, both faces turned three-quarters "
         f"toward the lens, both faces fully visible, large and sharp, never hidden by hair. Their arms reach out to each "
         f"other, the fingertips almost touching. {STONE}. Their faces: the joy of meeting is still there, and the first "
         f"moment of not understanding, the eyes wide, the breath caught; heads up, looking into each other's eyes. Framed "
         f"from their heads to their knees, the camera at waist height a few steps away, a long lens, the background soft. "
         f"Slow-motion feeling: rain drops hang in the headlights. Her face is exactly the face of image 1; his face is "
         f"exactly the face of image 2. Everything real, like a still from a real film, nothing of fantasy, nothing of a "
         f"game. Reference images: image 1 = kira, image 2 = ule.{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real woman and a real man'
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the rain and the ribbon, both faces sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

FILM = {'start': 'mk11a24', 'engine': 'venice', 'duration': 5,
        'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4: almost together, the plain stone rises, joy -> not understanding -> fear',
        'motion': ("Real life, filmed like a real film with a high-speed camera: true slow motion, every movement slowed down. "
                   "Night, heavy rain, the highway bridge; the camera moves slowly closer to the two of them. Seconds 0 to 2: "
                   "they lean toward each other to embrace, smiling, eyes locked, the fingertips nearly touching. Seconds 2 to "
                   "4: the plain grey stone climbs slowly from their knees up over the thighs and hips to the waist; they feel "
                   "it, the smiles fade, they do not understand. Seconds 4 to 5: the stone reaches their chests and arms; "
                   "their hands stop a finger's width apart and cannot meet; quiet real fear in both faces, the eyes wide, the "
                   "breath caught, lips parted; no tears, no grimace. Heads up the whole time, never looking down, faces never "
                   "hidden by hair. The same two people from the first frame to the last: the same faces, her bare face with "
                   "only clear gloss on her lips, her curls, the long earrings, the red ribbon, his face, hair and clothes. "
                   "Real people, real rain; the drops hang in the headlights. No text.")}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a24' in plan['images'] or 'vmk11a12' in plan['shots']: sys.exit('mk11a24 / vmk11a12 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a24-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a24'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira', 'ule'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4 still: almost together, the stone at the knees; both portraits only'}
    plan['shots']['vmk11a12'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a24 and vmk11a12 (not filmed);', len(STILL), 'characters')
