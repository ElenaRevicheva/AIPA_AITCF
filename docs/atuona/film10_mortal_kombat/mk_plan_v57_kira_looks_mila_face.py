"""10 Dec 2026, MORTAL KOMBAT: Kira's three new looks shown in scene 8b, and Mila's own face in 14b (plan 10.73).

Her words, 10 Dec between 00:47 and 00:50 UTC (the clock bounds it): "show me another options that I ask for. But if they
will be worse, we will come back to what we have." Her notes before (10.73): Mila's face in 14b is different; Mila needs
a supermodel's longer legs; Kira should wear something else, "super hot, super sexy, super high trendy".

  `mk8b4`  8b with Kira in A, black waxed lace (Saint Laurent FW26)    } image 1 = mk8b3 (her liked scene), image 2 = Mila's
  `mk8b5`  8b with Kira in B, scarlet silk-velvet corset gown            } cast portrait, image 3 = Kira's approved face
  `mk8b6`  8b with Kira in C, black latex corset and sheer lace skirt    } mk11a37; Mila's legs longer in all three
  `mk14b6` 14b with Mila's own face from her portrait and longer legs; Kira and Jean-Marc unchanged (image 1 = mk14b5)
About $0.11-0.12 each, Venice seedream-v5-pro-edit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v57_kira_looks_mila_face.py"""
import json, shutil, sys, time

KEEP8B = ("Keep image 1 exactly: the same place (the roofless colonial ruin club in the rain at night, the strangler fig, "
          "the red and gold lights, the dancing crowd), the same camera, the same two women in the same sparring dance "
          "poses, Mila's same couture gold beaded dress with its sculpted gold collar, bangles, cuff and chandelier "
          "earrings. Mila's face is exactly the face of image 2. Kira's face is exactly the face of image 3: her own age, "
          "pale grey-green eyes, bare natural pale lips with only clear gloss, never red, long wet black curls. Change: "
          "Mila is a supermodel with very long slender legs, the slit of her dress showing one long leg from the hip; ")
TAIL = " Real wet skin, real cloth catching the light, rain in the air. A real film still, 35mm, photoreal, no text."
LOOKS = {
    'A': ("and Kira now wears a second-skin floor-length gown of glossy black waxed lace, almost sheer, over a black satin "
          "corset, a high dramatic lace collar at her throat, long black lace gloves to above the elbow, the back bare to "
          "the waist, her long legs showing through the lace, black high heels."),
    'B': ("and Kira now wears a scarlet silk-velvet corset gown, the corset tight and boned, a deep plunging neckline, the "
          "skirt slit to the hip showing her long bare leg, one long black lace opera glove on her left arm, black high "
          "heels; the scarlet velvet dark and wet in the rain."),
    'C': ("and Kira now wears a glossy black latex corset bodice, laced, with a long sheer black lace skirt slit to the hip "
          "showing her long bare leg, sheer black gloves to the elbow, black high heels; the latex shining wet in the "
          "red and gold light."),
}
S14B = ("Keep image 1 exactly: the same dawn on the old stone steps above the bay, the same camera, light, steam and "
        "city; Kira on the left and Jean-Marc on the right exactly as they are, the same clothes, the same faces. Change "
        "only Mila, in the middle: her face is exactly the face of image 2 (her own face, the same woman as in image 3), "
        "laughing; she is a supermodel with very long slender legs, the slit of her gold beaded dress showing one long "
        "leg; her dress, gold collar, bangles, cuff and chandelier earrings as in image 1." + TAIL)

IMAGES = {
    'mk8b4': {'refs': ['mk8b3', 'mila', 'mk11a37'], 'prompt': KEEP8B + LOOKS['A'] + TAIL,
              'note': '10 Dec 2026 MORTAL KOMBAT 8b: Kira look A, black waxed lace; Mila longer legs'},
    'mk8b5': {'refs': ['mk8b3', 'mila', 'mk11a37'], 'prompt': KEEP8B + LOOKS['B'] + TAIL,
              'note': '10 Dec 2026 MORTAL KOMBAT 8b: Kira look B, scarlet silk-velvet corset gown; Mila longer legs'},
    'mk8b6': {'refs': ['mk8b3', 'mila', 'mk11a37'], 'prompt': KEEP8B + LOOKS['C'] + TAIL,
              'note': '10 Dec 2026 MORTAL KOMBAT 8b: Kira look C, black latex corset and sheer lace skirt; Mila longer legs'},
    'mk14b6': {'refs': ['mk14b5', 'mila', 'mk8b2'], 'prompt': S14B,
               'note': "10 Dec 2026 MORTAL KOMBAT 14b: Mila's own face and longer legs; Kira and Jean-Marc as in mk14b5"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b4-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
