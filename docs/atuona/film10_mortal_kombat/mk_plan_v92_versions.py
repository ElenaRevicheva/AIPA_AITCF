"""10 Dec 2026, MORTAL KOMBAT: more versions on her notes (plan 10.113).
Her words, between 19:56 and 20:06 UTC: on mk8a23 "This one is better, but Mila is not erotically beautiful, and make some more
versions. But the concept is right"; on mkjet4 "Ule is much better now, but still a little table, and ... the chair ... is not
in the right part ... the table is little. And is his costume fitting the latest trends ... sports luxury may be better ... we
should have another version"; on mk8b12 "again, it's not right shoes. I've pointed you to the right shoes. One shoe was on
Kira's leg" (the gold crystal-covered peep-toe pump with a thin ankle strap on Kira's foot in mk8b10; cut out free as
img/shoe_crystal.jpg = 01_STILLS/shoe_crystal_from_mk8b10.jpg).
  `mk8b13`  mk8b12 with Mila in exactly that shoe on both feet; Kira's black platforms kept. seedream, $0.117.
  `mk8a24`, `mk8a25`  two versions of the four with Mila the erotic centre. seedream, $0.124 each.
  `mkjet5`, `mkjet6`  two versions of the jet: a big table, the seat placed right, sports luxury. nano-banana-pro-edit, $0.23 each.
Run on Oracle in ~/atuona-film9: python3 mk_plan_v92_versions.py, then node gen.mjs image <id>"""
import json, shutil, sys, time
SHOES = ("Keep image 1 exactly: the raw concrete underground club, the red and cyan haze, the crowd, the light, both women, their "
         "faces (the blonde exactly as image 3), their gowns, their pose, and the dark-haired woman's black patent platform "
         "stilettos on both her feet, unchanged. Change only the platinum-blonde woman's shoes: on BOTH of her feet exactly the "
         "shoe of image 2: a very high stiletto peep-toe pump completely covered in sparkling gold crystals, with a thin gold "
         "ankle strap. No sandals, no T-straps, no rope. Each woman in one matching pair. Both seen whole, head to heels, the "
         "shoes clear on the wet concrete. A real film still, 35mm grain, photoreal, wide 16:9 frame, no text.")
FOUR_BASE = ("Keep the room of image 5: the grand penthouse suite at night, the crystal chandelier, the windows over the rainy "
             "city, black marble, the vast bed with black silk sheets, broken bones and grey ash on the floor, the katana in "
             "the foreground, the long thin red silk ribbon winding over their skin and binding all four. EXACTLY FOUR people, "
             "no one else: ONE man with the face of image 1, ONE man with the face of image 2, ONE dark-haired woman with the "
             "face of image 3, ONE platinum-blonde woman with the face of image 4. ")
FOUR_END = (" Nipples and genitals stay covered by lace, silk, hands, hair and the ribbon. Natural real faces and real bodies, "
            "not painted, not CGI. Hot, sensual, artful erotic underground arthouse, not pornographic. Deep shadow, warm low "
            "light glistening on skin, 35mm grain, photoreal, wide 16:9 frame, no text.")
FOUR_A = FOUR_BASE + ("The platinum-blonde is the erotic centre and breathtakingly beautiful: she kneels upright in the middle "
          "of the bed, her back arched, head thrown back, eyes half closed, lips parted, her sheer champagne silk slip slipped "
          "down to her waist, her bare back and shoulders glowing, her long platinum hair falling, her gold collar and gold "
          "bangles; the dark man kneels behind her, his lips on her neck, his hands on her waist; the dark-haired woman in "
          "black lace lingerie and stockings lies at her knees, caressing her long thigh; the blond man reclines against the "
          "pillows, watching, his hand in the dark-haired woman's hair.") + FOUR_END
FOUR_B = FOUR_BASE + ("The platinum-blonde is the erotic centre and breathtakingly beautiful: she lies back across the black "
          "silk in a sheer champagne lace bodysuit, one strap fallen, her long legs stretched, one knee raised, her gold collar "
          "and bangles, her arms above her head tangled in the red ribbon, her face turned to the camera, lips parted, a "
          "languid dangerous gaze; the dark-haired woman in black lace lingerie and stockings leans over her, their lips almost "
          "touching; the two shirtless men lie on either side, one kissing the blonde's wrist, the other kissing the "
          "dark-haired woman's shoulder.") + FOUR_END
JET_BASE = ("A real photograph from a film of a living man, natural skin, not painted, not CGI. The man is EXACTLY the man of "
            "images 1 and 2: his own handsome face, piercing pale blue eyes, lean rugged face, sharp cheekbones, light stubble, "
            "long dark-blond hair slicked back. On the table in front of him: the open black auction-house box with the printed "
            "lot photograph of the young woman of image 3 inside the lid. He dangles a very thin platinum chain with one "
            "enormous blood-red diamond from his fingers and looks down at the diamond and at the girl's photograph, eyes on "
            "them, not at the camera; his face full of extreme cold irony, a bitter half smile. Warm low light, deep shadows, "
            "35mm film grain, photoreal, wide 16:9 frame, no text. ")
JET_A = JET_BASE + ("The setting: the main salon of an ultra-luxury wide-body private jet at night, like a penthouse: a long "
          "heavy dark-walnut table with brass inlay, big enough for eight; he sits at the head of it in a deep wide cream "
          "leather club chair facing the camera along the table, the black oval windows on both sides, soft gold light. He "
          "wears this season's sport-luxury: a cream cashmere tracksuit (zip jacket open over a bare chest, wide trousers), a "
          "fine gold chain, an heavy gold watch, white leather sneakers; he sprawls low and vulgar, one leg thrown over the "
          "chair's arm.")
JET_B = JET_BASE + ("The setting: the lounge of an ultra-luxury wide-body private jet at night: a long low cream leather sofa "
          "along the cabin wall, a big square black-lacquer coffee table, a crystal decanter, the black oval windows behind "
          "him. He wears this season's sport-luxury: a black technical silk tracksuit with a structured black cashmere overcoat "
          "worn over the shoulders, a white T-shirt, a heavy gold watch, black leather sneakers; he lies back sprawled across "
          "the sofa, legs wide, one sneaker up on the coffee table, vulgar and bored.")
IMAGES = {
    'mk8b13': {'refs': ['mk8b12', 'shoe_crystal', 'mila'], 'prompt': SHOES, 'vmodel': 'seedream-v5-pro-edit',
               'note': "10 Dec 2026 MORTAL KOMBAT 8b underground dance: Mila in the gold crystal peep-toe pump she pointed at"},
    'mk8a24': {'refs': ['ule', 'jean', 'kira', 'mila', 'mk8a23'], 'prompt': FOUR_A, 'vmodel': 'seedream-v5-pro-edit',
               'note': "10 Dec 2026 MORTAL KOMBAT 8a: the four, version A, Mila the erotic centre kneeling"},
    'mk8a25': {'refs': ['ule', 'jean', 'kira', 'mila', 'mk8a23'], 'prompt': FOUR_B, 'vmodel': 'seedream-v5-pro-edit',
               'note': "10 Dec 2026 MORTAL KOMBAT 8a: the four, version B, Mila the erotic centre lying back"},
    'mkjet5': {'refs': ['ule', 'mkjet4', 'girl018'], 'prompt': JET_A, 'vmodel': 'nano-banana-pro-edit',
               'note': "10 Dec 2026 MORTAL KOMBAT: Ule's jet, version A, long walnut table, cream cashmere tracksuit"},
    'mkjet6': {'refs': ['ule', 'mkjet4', 'girl018'], 'prompt': JET_B, 'vmodel': 'nano-banana-pro-edit',
               'note': "10 Dec 2026 MORTAL KOMBAT: Ule's jet, version B, sofa lounge, black tracksuit and overcoat"},
}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-versions-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
