"""10 Dec 2026, MORTAL KOMBAT 8a: the four together, fourth take, more erotic (plan 10.112).
Her words, between 19:51 and 19:53 UTC, on mk8a21 (her screenshot): "эта фотография с телами все-таки лучше, но она недостаточно
сексуальная. Красивая сама атмосфера, но в ней мало эротики. Нам нужно больше эротики ... это не порнография, но это должна быть
красивая, более эротичная фотография с красивыми телами, пусть не обнаженными, но частично обнаженными ... Но сам концепт интересен."
Earlier (19:45-19:47): exactly four, one each; natural faces. Kept artful: partly undressed, no genitals, nipples covered.
  `mk8a23`  Image 1 = ule, 2 = jean, 3 = kira, 4 = mila (portraits), 5 = mk8a21 (her liked wide suite, bones, ash, katana,
            ribbon). About $0.124, Venice seedream-v5-pro-edit, one take."""
import json, shutil, sys, time
PROMPT = ("Keep the whole wide scene of image 5: the grand penthouse suite at night, the crystal chandelier, the windows over the "
          "rainy city, black marble, the vast bed with black silk sheets, the broken bones and grey ash scattered on the floor, "
          "the katana in the foreground, the long thin red silk ribbon. On the bed there are EXACTLY FOUR beautiful people, no "
          "one else: ONE man with the face exactly of image 1, ONE man with the face exactly of image 2, ONE dark-haired woman "
          "with the face exactly of image 3, ONE platinum-blonde woman with the face exactly of image 4. Make it truly erotic "
          "and sensual, partly undressed, beautiful bodies: the dark-haired woman in torn black lace lingerie and black stockings, "
          "arched back, kneeling astride on the silk, her lips at the blond man's neck; the blonde in a sheer champagne silk slip "
          "slipping off her shoulders, lying back across the dark man's lap, her bare legs long, his hand on her thigh; both men "
          "shirtless, muscular, in dark trousers, one kissing the blonde's shoulder; skin against skin, hands in hair, half-closed "
          "eyes, parted lips, glistening skin in the warm low light. The red ribbon winds over their skin and between their "
          "fingers, binding all four as one. Nipples and genitals stay covered by lace, silk, hands, hair and the ribbon. Natural "
          "real faces and real bodies, not painted, not CGI. Hot, sensual, artful erotic underground arthouse, not pornographic. "
          "Deep shadow, warm low light, 35mm grain, photoreal, wide 16:9 frame, no text.")
IMAGES = {'mk8a23': {'refs': ['ule', 'jean', 'kira', 'mila', 'mk8a21'], 'prompt': PROMPT,
                     'note': "10 Dec 2026 MORTAL KOMBAT 8a: the four, more erotic, partly undressed, in her liked wide suite"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a23-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
