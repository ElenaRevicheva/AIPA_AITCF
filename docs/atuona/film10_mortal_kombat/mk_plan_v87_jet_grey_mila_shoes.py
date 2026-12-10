"""10 Dec 2026, MORTAL KOMBAT: Ule's jet (third take) and Mila's shoes (third take), on her notes (plan 10.111).
Her words, between 19:43 and 19:46 UTC, on mkjet2: "Опять не то. Это опять не Уля, и Уля должен не показывать нам бриллиант, а
должен сам смотреть на этот бриллиант ... Бриллиант уже значительно лучше. Но лицо Ули должно быть лицо Ули. Костюм давай сделаем
какого-то серого цвета ... Посмотри последние тренды моды. И он должен смотреть на бриллиант. И он должен быть живым человеком, а
не нарисованным". On mk8b9: "Опять веревка недостаточно длинная ... может быть, стоит сделать без веревки, но красивые туфли ...
последняя коллекция сексуальных туфель ... Они не должны быть одинаковыми с Кирой ... очень красивыми, вызывающими, сексуальными".
FW26 runways (searched 10 Dec): the suit is back, sharp, strong shoulders, a grey-on-grey palette (Armani showed a pristine grey
suit); evening shoes: crystal-embellished heels (Prada), Art Deco T-strap pumps, high-vamp pumps.
  `mkjet3`  Image 1 = ule (portrait), 2 = mk12b3, 3 = mk12b2 (his approved stills), 4 = girl018 (the lot photo), 5 = mkjet2
            (the cabin and the one red diamond she liked). Grey suit; he looks at the diamond himself; a living man.
  `mk8b10`  mk8b9 with only Mila's shoes changed: no rope; very high gold crystal-covered T-strap stilettos, Art Deco, not like
            Kira's black platforms. Image 1 = mk8b9, 2 = mila.
About $0.12 each, Venice seedream-v5-pro-edit, one take each.
Run on Oracle in ~/atuona-film9: python3 mk_plan_v87_jet_grey_mila_shoes.py, then node gen.mjs image <id>"""
import json, shutil, sys, time
JET = ("A real photograph from a film, a living man, not a painting, not CGI, not illustration: natural skin with pores, fine "
       "lines and stubble, real hair, real eyes. The man is EXACTLY the same man as in images 1, 2 and 3: his own face, his "
       "piercing pale blue eyes, his lean rugged face and sharp cheekbones, his light stubble, his long dark-blond hair slicked "
       "back, his age. Keep the setting of image 5: the wide luxury private-jet lounge at night, walnut and gold, cream leather, "
       "the open black auction-house box on the table with the lot photograph of the young woman of image 4 tucked in the lid. "
       "He wears a sharp pristine grey suit of this season, grey on grey: a soft dove-grey double-breasted suit with strong "
       "shoulders, a grey silk shirt open at the collar, no tie, a slim watch. He sits in the leather armchair and holds up, "
       "between his fingers, a very thin platinum chain with one single enormous blood-red diamond, exactly like the diamond of "
       "image 5, and he looks at the diamond himself, his eyes fixed on it, not at the camera, in profile three-quarters; his "
       "face full of extreme cold irony, a faint bitter half smile. Warm low cabin light on his face, deep shadows, 35mm film "
       "grain, photoreal, wide 16:9 frame, no text.")
SHOES = ("Keep image 1 exactly: the raw concrete underground club, the red and cyan haze, the crowd, the light, both women, "
         "their faces (the blonde exactly as image 2), their gowns, their pose, and Kira's black platform stilettos. Change only "
         "Mila's shoes, with no rope and no laces at all: very high thin-heeled gold stilettos covered in sparkling crystals, a "
         "slim Art Deco T-strap over the bare foot and a fine ankle strap, provocative, sexy, couture of this season, nothing "
         "like Kira's black platforms. Both women seen whole, head to heels, the shoes clear on the wet concrete. A real film "
         "still, 35mm grain, photoreal, wide 16:9 frame, no text.")
IMAGES = {
    'mkjet3': {'refs': ['ule', 'mk12b3', 'mk12b2', 'girl018', 'mkjet2'], 'prompt': JET,
               'note': "10 Dec 2026 MORTAL KOMBAT: Ule (his own face) in a grey FW26 suit looking at the one red diamond, the lot photo"},
    'mk8b10': {'refs': ['mk8b9', 'mila'], 'prompt': SHOES,
               'note': "10 Dec 2026 MORTAL KOMBAT 8b underground dance: Mila in gold crystal T-strap stilettos, no rope"},
}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet3-8b10-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
