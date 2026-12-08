"""8 Dec 2026, MORTAL KOMBAT, step 4: ONE still of Jean-Marc in his new wardrobe, inside the stanza he belongs to.

Elena, 8 Dec about 19:30 UTC, on Mila's still mk8b2: "Yes, Jean-Marc next". Her brief for the clothes (17:50 UTC): "Best
possible sexy, best possible trendy, stylish, super juicy, fitting my underground aesthetic, luxurious art house adult style."

His stanza (14b): "Ты встаешь, просто молча встаешь, чтобы место освободить / Для других фанатичных любителей Хива-Оа."
He is one of the others who come to take the freed place. Facts put on screen: the rain is over (14a: "Тишина наступает"),
first light, the stone steps down to the water in Panama's old quarter, he is arriving, coming down the steps.
Wardrobe from the 2026 men's runways (plan doc section 10.4): bottle green, silk, slim cut, worn on bare skin, gold.

Learned from mk8b2 (Mila came out full-body, her face too small to judge): this frame is from the waist up.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v7_jean_still.py   (adds the id only; the still is `node gen.mjs image mk14b3`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

JEAN2 = ("Jean-Marc (the man from the jean reference image, exactly the same face: a Black French man of about 45, deep brown "
         "skin, long dark locs half tied up on the crown and falling past his shoulders, wet; a short beard with a little "
         "grey in it; warm dark eyes with laugh lines; a slow, sly, knowing smile)")

WEAR_JEAN = ("a suit of bottle-green silk satin worn on bare skin, no shirt: a slim double-breasted jacket hanging open on his "
             "bare wet chest, its wide lapels dark with rain, the green silk shining like the inside of a wave; slim "
             "high-waisted trousers of the same green silk; a fine gold chain on his chest, two heavy gold rings on one hand, "
             "a thin gold hoop in one ear; barefoot")

STILL = (f"Medium shot from the waist up, eye level, the first minutes of dawn just after a night of tropical rain, the old "
         f"quarter of Panama City: worn wet stone steps going down to the bay between a peeling colonial wall heavy with "
         f"bougainvillea and a row of royal palms, puddles on every step, steam rising off the warm stone, and across the "
         f"still grey-blue water the glass towers of Panama City, their last lights going out. {JEAN2} comes down the steps "
         f"toward the camera, unhurried, loose-limbed after a night of dancing, one hand pushing his wet locs back from his "
         f"face, the other holding his jacket open, his eyes locked on the lens, about to laugh: a man arriving to take his "
         f"place by the water. His face is large in the frame and sharp. He wears {WEAR_JEAN}. "
         f"The effect, in front of the camera: the last amber street lamp still burning behind him against the blue of the "
         f"dawn lights the steam rising off the steps, so that he walks through slow glowing smoke and the wet green silk "
         f"throws emerald light onto his skin. Two burning colours, emerald and amber, against the deep blue-black of the "
         f"leaving night. Reference image: image 1 = jean.{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real man'
         ).replace('rain running over it', 'rainwater still on it'
         ).replace('light from the street lamp and the city only', 'light from the dawn sky and one last street lamp only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk14b3' in plan['images']: sys.exit('mk14b3 is already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jean-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk14b3'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['jean'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT Jean-Marc, new wardrobe, stanza 14'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk14b3;', len(STILL), 'characters')
