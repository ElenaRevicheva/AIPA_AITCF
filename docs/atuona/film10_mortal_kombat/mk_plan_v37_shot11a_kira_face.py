"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: her notes on `mk11a14`, made with Kira's portrait FIRST.

Her words, 9 Dec about 15:12 UTC (Russian, her words): "Клатч, сумка должна быть с ручкой, с длинной веревкой. Или с
несколькими даже длинными веревками, как грозди на платье. Сумка и платье – это одно и то же. ... Опять Кира выглядит не
как Кира. Ноги не такие длинные. У Киры должны быть длинные ноги. Эти ноги короткие."
  = the clutch must have a handle on a long cord, or several long cords like the strands on the dress: the bag and the
    dress are one set; Kira again does not look like Kira; the legs are not long; Kira must have long legs, these are short.

Why the face drifted (seen 15:13 UTC, putting the kira portrait next to mk11a13/14): Kira's own look is long, loose,
curly black hair with a middle parting, pale grey-green eyes, straight dark brows, full lips, high cheekbones. Since
`mk11a8` the stills slicked her hair straight back (my choice, so hair would not hide her face); without her curls and with
a narrower face she stops reading as Kira. So `mk11a15` gives her own hair back (loose curls, pushed behind the ears so
the face stays clear) and names the features.

`mk11a15`: image 1 = kira (the face and hair: first, so it leads), image 2 = mk11a14 (coat, dress, shoes, jewellery,
place). A new photograph, not an edit, because a kept frame holds face and legs (plan 10.43, 10.45). Long legs by real
photography: the camera low, near the road, a tall long-legged woman. Also: the spiral tower written as Panama's real
screw-twisted glass tower (it came out as a DNA-like helix), the cuff smooth polished gold (it showed a pattern like
letters). The action `vmk11a7` starts from `mk11a15` (not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v37_shot11a_kira_face.py   (adds mk11a15; still `node gen.mjs image mk11a15`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

FACE = ("the woman of image 1, exactly her face: pale grey-green eyes, straight dark brows, high cheekbones, a straight "
        "nose, full lips, a strong jaw, olive skin wet with rain; her own long black curly hair, loose and wet, parted in "
        "the middle, pushed behind her ears so her whole face is clear, the curls falling down her back and shoulders; "
        "a tall woman with very long slim legs, real human proportions")

WEAR = ("the oversized burgundy wool coat of image 2, open and slipping off one shoulder, its long belt flying in the wind, "
        "never hiding the dress; a very short dress of liquid silver metal mesh with thin straps, ending high on her "
        "thighs, and from her hips a dense curtain of fine silver chain cords flowing down to her ankles; matching the "
        "dress, a small bag of the same silver mesh and crystals that hangs from her hand on several long silver chain "
        "cords like the cords of the dress, swinging by her knee, the bag and the dress one set; the earrings of image 2, "
        "long clusters of diamonds like bunches of grapes; a smooth polished gold cuff high on her upper arm; a diamond "
        "cocktail watch; the mirror-silver sandals of image 2 exactly, needle-thin heels on a high platform")

STILL = (f"A new photograph. Night, a violent tropical downpour, the sea viaduct of Panama City's coastal highway, a long "
         f"concrete bridge over the black bay; behind her the glass skyscrapers of Panama City, among them the real twisted "
         f"tower: a slim glass skyscraper whose floors turn like a screw as it rises, not a sculpture, not a helix. At the "
         f"far edge of the highway, by the wet concrete barrier, stands {FACE}, wearing {WEAR}. She has just turned and "
         f"seen someone across the lanes, toward the lens: a lover from her past, by pure chance; stunned recognition, the "
         f"lips parted, the eyes wide; one hand half raised. White headlights and red tail-lights of passing cars streak "
         f"between us and her. The camera low, near the wet road, looking slightly up, so her long legs are long in the "
         f"frame; full length, from her hair to the platform heels. Everything real, like a still from a real film, "
         f"nothing of fantasy. Reference images: image 1 = kira (her face and hair), image 2 = mk11a14 (coat, dress, "
         f"shoes, jewellery, place).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars, the coat and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a15' in plan['images']: sys.exit('mk11a15 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a14'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a15-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a15'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira', 'mk11a14'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, portrait first: Kira face and curls, long legs by a low camera, bag on long chain cords matching the dress'}
    plan['shots']['vmk11a7']['start'] = 'mk11a15'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a15; vmk11a7 now starts from it;', len(STILL), 'characters')
