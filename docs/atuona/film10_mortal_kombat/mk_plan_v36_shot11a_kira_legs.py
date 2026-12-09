"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: her corrections on `mk11a13` (the coat still).

Her words, 9 Dec about 15:07 UTC (Russian, her words): "Да, пальто хорошее, но, лицо у Киры, смотрится не совсем такое,
как лицо у Киры. Более того, грозди на платье должны быть длиннее, гроздей должно быть больше, платье должно быть короче.
Что еще? Туфли хорошие сейчас, но ноги у Киры должны быть длиннее."
  = the coat is good; Kira's face does not look quite like Kira's; the strands on the dress longer and more of them; the
    dress shorter; the shoes are good now; Kira's legs longer.

"грозди на платье" read as the hanging chain cords of the dress (the fringe), not the earrings.

So `mk11a14`: image 1 = mk11a13 kept (coat, shoes, place, pose), image 2 = kira for the face; four changes only:
  1. her face exactly Kira's (image 2);
  2. the dress shorter: the mesh ends high on her thighs;
  3. the chain cords: many more, denser, and longer, flowing from the hips down to her ankles;
  4. her legs longer and slimmer, a tall long-legged woman, real proportions.
Kept on purpose: the burgundy coat and the shoes (her word: good now). The action `vmk11a7` starts from `mk11a14`
(not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v36_shot11a_kira_legs.py   (adds mk11a14; still `node gen.mjs image mk11a14`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

STILL = (f"Keep image 1 as it is: the same burgundy coat slipping off her shoulder with its belt flying, the same "
         f"mirror-silver platform sandals with the needle heels, the same earrings, cuff, watch and clutch, the same pose, "
         f"the same highway on the bridge, the rain, the cars, the towers, the same light. Change four things only. "
         f"First, her face: make it exactly the face of the woman in image 2, the same features, eyes, nose, mouth, "
         f"brows and age, unmistakably her. Second, the silver mesh dress: shorter, ending high on her thighs. Third, "
         f"the silver chain cords hanging from the dress: many more of them, dense like a curtain, and much longer, "
         f"flowing from her hips all the way down to her ankles and swinging. Fourth, her legs: longer and slimmer, a "
         f"tall long-legged woman, still real human proportions. Nothing else changes. "
         f"Reference images: image 1 = mk11a13 (the frame to keep), image 2 = kira (the face).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars, the coat and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a14' in plan['images']: sys.exit('mk11a14 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a13'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a14-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a14'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a13', 'kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, her corrections on the coat still: Kira face, shorter dress, more and longer cords, longer legs'}
    plan['shots']['vmk11a7']['start'] = 'mk11a14'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a14; vmk11a7 now starts from it;', len(STILL), 'characters')
