"""10 Dec 2026, MORTAL KOMBAT 8a: the four together, third take (plan 10.111).
Her words, between 19:45 and 19:47 UTC, on mk8a21: "Да, фото лучше ... Я вижу Жана, Киру, Милу, Улю. Но там 2 Ули. Должен быть
1 Жан, 1 Мила, 1 Кира, 1 Уля ... Версия гораздо лучше. Да, вокруг эти кости. Это лента, которая переплетается через них всех.
Давай сделаем по-настоящему бомбу. Это должно быть явно, все это должно быть явно, лица должны быть естественными."
Read as: exactly four people, each clearly seen, natural faces; still symbolic and not explicit (her own words of 19:16 UTC:
"sure not porn, sure avoiding cheap striptease").
  `mk8a22`  Image 1 = ule, 2 = jean, 3 = kira, 4 = mila (portraits), 5 = mk8a21 (the suite, the ribbon, bones, ash, katana).
About $0.124, Venice seedream-v5-pro-edit, one take."""
import json, shutil, sys, time
PROMPT = ("Keep the room of image 5 exactly: the grand penthouse suite at night, the crystal chandelier, the floor-to-ceiling "
          "windows over the rainy city, black marble, the vast bed with black silk sheets, the broken bones and grey bone ash "
          "scattered on the marble floor, the katana lying in the foreground, the one long thin red silk ribbon. On the bed "
          "there are EXACTLY FOUR people and no one else, each one clearly seen and recognisable, the camera closer so their "
          "faces are large and natural: ONE man with the face exactly of image 1 (long dark-blond hair slicked back, stubble, "
          "pale blue eyes), ONE man with the face exactly of image 2 (long locks, dark skin, beard), ONE dark-haired woman with "
          "the face exactly of image 3, ONE platinum-blonde woman with the face exactly of image 4. They lie close together in "
          "one passionate embrace, foreheads and lips almost touching, eyes half closed, hands in each other's hair, bare "
          "shoulders and backs, the black silk sheets draped over their bodies, no nudity shown, no breasts or genitals visible. "
          "The red ribbon winds through all four of them, around wrists, over shoulders, between fingers, binding them as one. "
          "Natural real faces with real skin, pores and hair, not painted, not CGI. Hot, intimate, symbolic underground "
          "arthouse, not explicit. Deep shadow, warm low light, 35mm grain, photoreal, wide 16:9 frame, no text.")
IMAGES = {'mk8a22': {'refs': ['ule', 'jean', 'kira', 'mila', 'mk8a21'], 'prompt': PROMPT,
                     'note': "10 Dec 2026 MORTAL KOMBAT 8a: exactly the four, closer, natural faces, the ribbon, bones, katana"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a22-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
