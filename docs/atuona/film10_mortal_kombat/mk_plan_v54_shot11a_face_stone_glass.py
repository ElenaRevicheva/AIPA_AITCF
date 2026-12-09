"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4: the three stills of the approved plan (10.66), shown before any filming.

Her words, 9 Dec between 22:16 and 22:18 UTC (the clock bounds it): "1. The run, cutting between Ule and Kira. 2. Kira's
face, then Ule's reaching hand. 3. The turning to stone. 4. Your statues in live rain. 5. The crash. Yes, I approve it. Do
this, please. Let us make it."

  `mk11a48` Kira's face: a close-up from her approved mk11a46 (+ mk11a37, her approved face). Start of the face take.
  `mk11a49` the two alive in exactly the pose of her approved statues mk11a36 (+ mk11a46 Kira, mk11a20 Ule's approved run).
            Start of the turning to stone; its end frame is mk11a36.
  `mk11a50` shattered screen glass on pure black: the crack layer for the viewer's screen breaking (laptop compositing).
About $0.11 each, Venice.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v54_shot11a_face_stone_glass.py"""
import json, shutil, sys, time

FACE = ("Keep image 1's woman exactly: the same face, the same age, pale grey-green eyes, the same bare natural pale lips with "
        "only clear gloss, no lipstick, the same long wet black curls, the same long grapevine diamond earrings, the same "
        "silver satin bodice, the same red ribbon on her bare left upper arm, the burgundy coat slipped to her elbows; image 2 "
        "is her face. A cinematic close-up from her chest to the top of her head, the camera just in front of her as she runs "
        "toward it in the rain at night, the city lights and headlights soft behind her. Her face is fully alive: lips "
        "softly parted, the breath visible in the cold rain, eyes shining and searching for the man she runs to, longing and "
        "hope, a trace of irony at the corner of her mouth; rain on her skin and lashes. A living woman, real skin with pores, "
        "a real film still, 35mm.")
ALIVE = ("Keep image 1 exactly: the same composition, camera, place, city, bridge, rain, light and the burgundy coat lying on "
         "the road; the same two figures in exactly the same poses, the same lean toward each other, the same arms and hands "
         "reaching, the same running legs, the same hair blown back. Change only this: they are not statues but two living "
         "people of flesh and blood, in full natural colour. The woman is the woman of image 2: her face, her bare pale lips, "
         "her long black curls, her grapevine diamond earrings, her silver satin bodice over the silver mesh skirt with its "
         "silver cords, her bare arms, ONE red ribbon on her bare left upper arm, silver high heels. The man is the man of "
         "image 3: his face, his hair, his dark suit jacket, white shirt and loosened tie. Real wet skin, real cloth, real "
         "rain, a real film still.")
GLASS = ("The shattered glass of a screen after a hard impact, photographed straight on against pure black: one impact point "
         "slightly right of centre, a dense white star of crushed glass there, long sharp radial cracks running out to every "
         "edge, concentric spider-web rings crossing them, a few small chips of glass missing; the cracks are thin bright "
         "white and silver lines catching light; everything else pure black. No phone, no frame, no hands, no reflections, no "
         "text. Photoreal macro photograph.")

IMAGES = {
    'mk11a48': {'refs': ['mk11a46', 'mk11a37'], 'prompt': FACE, 'vmodel': 'seedream-v5-pro-edit',
                'note': "9 Dec 2026 MORTAL KOMBAT shot 11a piece 4: Kira's face close-up, alive (start of the face take)"},
    'mk11a49': {'refs': ['mk11a36', 'mk11a46', 'mk11a20'], 'prompt': ALIVE, 'vmodel': 'seedream-v5-pro-edit',
                'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4: the two alive in the pose of her approved statues (start of the turning to stone)'},
    'mk11a50': {'prompt': GLASS, 'vmodel': 'seedream-v5-pro',
                'note': "9 Dec 2026 MORTAL KOMBAT shot 11a piece 4: shattered screen glass on black (the viewer's screen breaking, laptop compositing)"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a48-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
