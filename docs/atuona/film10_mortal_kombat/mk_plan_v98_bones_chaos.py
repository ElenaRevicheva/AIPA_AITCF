"""10 Dec 2026, MORTAL KOMBAT 8a: the bones still remade, chaos (plan 10.121).
Her words on mkbones1 (between 20:38 and 20:41 UTC): "Нет, это скелет лежит очень аккуратно. Это должны быть кости, хаотично
разбросанные по кровати. Кости должны быть вперемешку, все разбросанные по кровати, чтобы там не разобрать, сколько там тел. А
сейчас вот аккуратно уложенный скелет. Нет, так не пойдет."
  `mkbones2`  Image 1 = mk8a23 (the room). seedream-v5-pro-edit, $0.11, one take. No whole skeleton: a chaos of bones."""
import json, shutil, sys, time
PROMPT = ("Keep the room of image 1 exactly: the grand penthouse suite at night, the crystal chandelier, the tall windows over "
          "the rainy city, the black marble, the vast bed with black silk sheets. The room is empty: no people. NO whole "
          "skeleton, nothing laid out in order: the bed is a chaos of broken human bones from many bodies, thrown and mixed "
          "together in a wild heap across the whole bed and spilling over its edges onto the marble: several skulls lying at "
          "different angles, one half buried, jaw bones, tangled ribs, snapped arm and leg bones, vertebrae, finger bones, "
          "pelvis bones, all jumbled so that no one could count how many bodies there were, dusted with grey ash, the black "
          "silk torn and crumpled under them. A long wide red satin ribbon is knotted and tangled through the heap of bones, "
          "wound around them, its ends trailing to the floor. A real katana with a black hilt lies across the sheet among the "
          "bones, its blade catching the cold light. Silent, ominous, frightening, after the night. A real photograph from a "
          "dark arthouse film, real textures, deep shadow, one low cold light, 35mm film grain, no gore, no blood, not "
          "cartoon, not CGI, wide 16:9 frame, no text.")
IMAGES = {'mkbones2': {'refs': ['mk8a23'], 'prompt': PROMPT, 'vmodel': 'seedream-v5-pro-edit',
                       'note': "10 Dec 2026 MORTAL KOMBAT 8a: a chaos of bones on the bed, the red ribbon, the katana (for the glitch)"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-bones2-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
