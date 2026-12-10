"""10 Dec 2026, MORTAL KOMBAT 8a: the four together, remade on her notes (plan 10.111).
Her words, between 19:42 and 19:43 UTC: "задумка хорошая, но сейчас это выглядит как отрывки тел, отрывки ног, отрывки рук ...
Мила и Кира похожи, а Жана нет и Ули нет. Что-то нужно переделать и сделать комнату более luxurious. Сейчас это маленькая
комнатенка ... задумка с прахом вокруг и с костями хорошая ... и меч должен присутствовать" [good idea, but now it looks like
fragments of bodies, legs, arms; Mila and Kira look like themselves, Jean and Ule do not; make the room more luxurious, now it is
a small room; the ash and bones around are good; the sword must be there].
  `mk8a21`  Image 1 = ule, 2 = jean, 3 = kira, 4 = mila (their approved portraits: the faces), 5 = mk8a20 (the idea: black silk,
            the red ribbon through them, bone dust). About $0.124, Venice seedream-v5-pro-edit, one take.
Run on Oracle in ~/atuona-film9: python3 mk_plan_v86_four_luxury.py, then node gen.mjs image mk8a21"""
import json, shutil, sys, time
PROMPT = ("A real film still, wide shot. A grand presidential penthouse suite at night: high ceilings, floor-to-ceiling windows "
          "over the rainy city lights, black marble, dark velvet walls, brushed gold, a crystal chandelier dimmed low, a vast "
          "low bed with black silk sheets in the middle. On the bed four lovers lie together as one complete, readable group, "
          "each whole body and each face clearly seen, not cut into fragments: the man of image 1 (his face exactly as image 1, "
          "long dark-blond hair slicked back, stubble, pale eyes), the man of image 2 (his face exactly as image 2, long locks, "
          "dark skin, beard), the dark-haired woman of image 3 (her face exactly as image 3), the platinum-blonde woman of image "
          "4 (her face exactly as image 4). They hold each other close in one embrace, faces near, eyes half closed, intimate and "
          "tender; the black silk sheets drape over their bodies, no nudity shown, no breasts or genitals visible. One long thin "
          "bright red silk ribbon, as in image 5, winds through all four of them like one thread binding them. Around the bed on "
          "the black marble floor lie scattered broken bones and drifts of grey bone ash; a katana lies across the floor in the "
          "foreground, its long blade gleaming. Deep shadow, warm low light, rain on the glass; no sparkles, no glow, no magic. "
          "Sensual underground arthouse, symbolic, not explicit. 35mm grain, photoreal, wide 16:9 frame, no text.")
IMAGES = {'mk8a21': {'refs': ['ule', 'jean', 'kira', 'mila', 'mk8a20'], 'prompt': PROMPT,
                     'note': "10 Dec 2026 MORTAL KOMBAT 8a: the four whole and recognisable on one bed in a grand suite, the ribbon, bones and ash, the katana"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a21-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
