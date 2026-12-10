"""10 Dec 2026, MORTAL KOMBAT: Ule's jet, the girl's photo clearly seen (plan 10.114).
Her words, between 20:13 and 20:15 UTC: "Yes, Ule is super cool now, but his legs, his sneakers, they cover the photo of the
girl. So the photo of the girl with the red ribbon should be clearly visible. Clearly visible." (on mkjet6, where his black
sneakers on the coffee table hide the box).
  `mkjet7`  Image 1 = mkjet6 (keep him exactly), 2 = girl018 (the photo), 3 = ule. nano-banana-pro-edit, $0.23, one take."""
import json, shutil, sys, time
PROMPT = ("Keep image 1 exactly: the same man with the same face (exactly as image 3), the same black silk tracksuit, black "
          "overcoat over the shoulders, white T-shirt, gold watch, the same sprawled vulgar pose on the long cream leather sofa, "
          "the red diamond on its thin chain dangling from his raised hand, his eyes on it, the jet cabin, the windows, the "
          "light. Change only the table and his feet: his crossed legs and black sneakers rest on the far end of the black "
          "coffee table, away from the box; the open black auction-house box stands in the near corner of the table, turned "
          "toward the camera, and the printed photograph of the young woman of image 2 (her face exactly as image 2, wet dark "
          "hair, the red ribbon) stands upright in its lid, large, fully visible, nothing covering it. A real photograph, 35mm "
          "film grain, photoreal, wide 16:9 frame, no text.")
IMAGES = {'mkjet7': {'refs': ['mkjet6', 'girl018', 'ule'], 'prompt': PROMPT, 'vmodel': 'nano-banana-pro-edit',
                     'note': "10 Dec 2026 MORTAL KOMBAT: Ule's jet (mkjet6) with the girl's photo clearly seen, his feet away from it"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet7-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
