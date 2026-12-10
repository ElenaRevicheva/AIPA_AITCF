"""10 Dec 2026, MORTAL KOMBAT 8b: the underground dance, Mila's shoes corrected (plan 10.110).
Her words, between 19:39 and 19:41 UTC: "веревка на ногах Милы ... туфли неплохие, но веревка должна идти выше, обматывать ногу
до колена. И также должна быть какая-то платформа ... Все остальное вроде бы нормально" [the shoes are not bad, but the rope must
go higher, winding round the leg up to the knee; and there must be a platform; everything else is fine].
  `mk8b9`  mk8b8 with only Mila's shoes changed. Image 1 = mk8b8, 2 = mila. About $0.117, Venice seedream-v5-pro-edit.
Run on Oracle in ~/atuona-film9: python3 mk_plan_v85_dance_rope_platform.py, then node gen.mjs image mk8b9"""
import json, shutil, sys, time
PROMPT = ("Keep image 1 exactly: the raw concrete underground club, the red and cyan haze, the crowd, the light, both women, "
          "their faces (the blonde exactly as image 2), their gowns, their pose and Kira's black platform stilettos. Change only "
          "Mila's shoes: gold high-heeled platform sandals with a thick gold platform sole under the toes and a high slim heel, "
          "and thin gold rope laces that wind around and around her bare leg, crossing again and again from the ankle all the "
          "way up to just below the knee, tied there. Both women seen whole, head to heels, the shoes clear on the wet concrete. "
          "A real film still, 35mm grain, photoreal, wide 16:9 frame, no text.")
IMAGES = {'mk8b9': {'refs': ['mk8b8', 'mila'], 'prompt': PROMPT,
                    'note': "10 Dec 2026 MORTAL KOMBAT 8b underground dance: Mila's platform sandals with rope laces wound to the knee"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b9-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
