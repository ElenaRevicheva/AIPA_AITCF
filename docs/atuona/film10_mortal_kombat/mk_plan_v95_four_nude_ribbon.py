"""10 Dec 2026, MORTAL KOMBAT 8a: the four together, more nudity, a wider ribbon, real people (plan 10.115).
Her words, between 20:16 and 20:19 UTC: "As for bodies, we need to make another remake because still not enough nudity. Я понимаю,
это не порно ... Я не хочу порно, я не хочу дешевый секс. Я хочу красивое, эротичное видео, где будет ясно показано, что они
занимаются любовью все вместе. Но это должны быть реалистичные люди, не нарисованные. Сейчас они выглядят нарисованно. И все в
одежде ... одежды должен быть минимум ... откровенная сцена с этой красной лентой ... лента должна быть более ощутимой. Сейчас она
слишком тонкая ... должна быть более видимой."
  `mk8a26`  Image 1 = ule, 2 = jean, 3 = kira, 4 = mila (portraits), 5 = mk8a23 (the suite, bones, ash, katana). On
            nano-banana-pro-edit ($0.23), which gave real skin and faces where seedream looked painted. Artful nudity, lovemaking
            implied, no genitals shown. If Venice refuses, that is final for this prompt."""
import json, shutil, sys, time
PROMPT = ("A real photograph from an arthouse film, real people with natural skin texture, pores, freckles, sweat and real hair, "
          "not painted, not CGI, not illustration. Keep the room of image 5: the grand penthouse suite at night, the crystal "
          "chandelier, the windows over the rainy city, black marble, the vast bed with black silk sheets, broken bones and grey "
          "ash on the floor, the katana in the foreground. On the bed EXACTLY FOUR adult lovers, no one else, making love together, "
          "their nude bodies intertwined skin to skin: ONE man with the face of image 1, ONE man with the face of image 2, ONE "
          "dark-haired woman with the face of image 3, ONE platinum-blonde woman with the face of image 4. Minimal clothing: the "
          "dark-haired woman wears only black lace-top stockings; the blonde wears only her gold collar and gold bangles; the "
          "men are naked. Bare backs, bare shoulders, bare legs wrapped around each other, hands gripping hips and hair, mouths "
          "on necks and shoulders, eyes closed in pleasure, bodies moving together. Their breasts are partly hidden by arms, "
          "hair and each other's bodies; genitals are hidden by bodies, thighs and the silk. A wide red satin ribbon, a hand's "
          "width wide, bold and clearly visible, winds around all four bodies, over waists, thighs, wrists and shoulders, "
          "binding them as one. Sensual, beautiful, artful erotic cinema, not pornographic. Deep shadow, warm low light "
          "glistening on skin, 35mm film grain, wide 16:9 frame, no text.")
IMAGES = {'mk8a26': {'refs': ['ule', 'jean', 'kira', 'mila', 'mk8a23'], 'prompt': PROMPT, 'vmodel': 'nano-banana-pro-edit',
                     'note': "10 Dec 2026 MORTAL KOMBAT 8a: the four making love, artful nudity, a wide red ribbon, real skin"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a26-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
