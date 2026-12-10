"""10 Dec 2026, MORTAL KOMBAT 8b: the underground dance, shoes put on the right feet (plan 10.112).
Her words, between 19:48 and 19:51 UTC, on mk8b10: "сейчас Кира находится в разных туфлях. Вот именно такая золотая туфля должна
быть на Миле. А Кирины черные туфли вполне подходящие" [Kira now wears two different shoes; exactly this gold shoe must be on
Mila; Kira's black shoes are right].
  `mk8b11`  mk8b10 with: both of Mila's feet in the gold crystal T-strap stilettos, both of Kira's in the black platform
            stilettos. Image 1 = mk8b10, 2 = mila. About $0.114, Venice seedream-v5-pro-edit, one take."""
import json, shutil, sys, time
PROMPT = ("Keep image 1 exactly: the raw concrete underground club, the red and cyan haze, the crowd, the light, both women, "
          "their faces (the blonde exactly as image 2), their gowns and their pose. Fix only the shoes, so that each woman wears "
          "one matching pair: the platinum-blonde woman in the liquid-gold gown wears the gold crystal-covered T-strap "
          "stilettos with fine ankle straps on BOTH of her feet; the dark-haired woman in the sheer black lace gown wears the "
          "black patent platform stilettos on BOTH of her feet. Count four feet: the two gold crystal shoes belong to the blonde, "
          "the two black platform shoes belong to the dark-haired woman, no mixed pairs. Both women seen whole, head to heels, "
          "the shoes clear on the wet concrete. A real film still, 35mm grain, photoreal, wide 16:9 frame, no text.")
IMAGES = {'mk8b11': {'refs': ['mk8b10', 'mila'], 'prompt': PROMPT,
                     'note': "10 Dec 2026 MORTAL KOMBAT 8b underground dance: Mila both gold crystal T-straps, Kira both black platforms"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b11-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
