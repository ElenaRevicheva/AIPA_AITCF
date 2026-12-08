"""8 Dec 2026, MORTAL KOMBAT, step 4 again: the same still of Jean-Marc, the jacket changed for a blouse. ONE still.

Elena, 8 Dec about 19:43 UTC, on mk14b3: "instead of this jacket he should wear semi transparent semi torn blouse latest
luxurious trend Galliano style".

corrects: mk_plan_v7_jean_still.WEAR_JEAN and plan doc section 10.4 (a bottle-green silk suit JACKET on bare skin, my
choice) - now a sheer, half-torn couture blouse, because of her words above. The green silk trousers, the gold, the place
and the light stay: she asked to change the jacket only.

Her "Galliano style" is written here as the cut itself and not as the name (the 7 Dec rule for stills: name no artist; a
name pulls a generic imitation): sheer silk cut on the bias, a romantic poet's blouse taken apart, raw torn edges, lace
set into tulle, one sleeve slashed, the body seen through it.

Image 1 is the frame mk14b3, so the man, the steps, the bay and the light stay; image 2 is his portrait.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v8_jean_blouse.py   (adds the id only; the still is `node gen.mjs image mk14b4`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v7_jean_still import JEAN2

BLOUSE = ("a couture blouse instead of any jacket: a romantic poet's blouse of antique-ivory silk chiffon and fine tulle, cut "
          "on the bias and deliberately taken apart, semi-transparent so that his dark wet skin and the muscles of his chest "
          "and stomach show through it; open down the front to the waist; one shoulder torn away and hanging, the other "
          "sleeve full and billowing with a slashed forearm and a long trailing cuff; raw frayed edges, a strip of black "
          "Chantilly lace set into the tulle across one side of the chest, loose silk threads and a torn ruffle at the collar; "
          "soaked by the rain and clinging to him in places, floating free in others. Hand-made, costly, half destroyed: "
          "the most expensive ruined thing in the city. No jacket, no coat, no lapels anywhere in the picture")

STILL = (f"Keep image 1 as it is: the same man with the same face, the same pose, the same stone steps, wall, street lamp, "
         f"steam, palms, bay and towers, the same light. Change only one thing: what he wears on his upper body. Remove the "
         f"green jacket completely. "
         f"Medium shot from the waist up, eye level, the first minutes of dawn just after a night of tropical rain, the old "
         f"quarter of Panama City: worn wet stone steps by the bay, a peeling colonial wall heavy with bougainvillea, royal "
         f"palms, steam rising off the warm stone, and across the still grey-blue water the glass towers of Panama City. "
         f"{JEAN2} comes along the steps toward the camera, unhurried, loose-limbed after a night of dancing, one hand pushing "
         f"his wet locs back from his face, his eyes locked on the lens, about to laugh. His face is large in the frame and "
         f"sharp. He wears {BLOUSE}; below it the same slim high-waisted trousers of bottle-green silk satin; a fine gold "
         f"chain on his chest, two heavy gold rings on one hand, a thin gold hoop in one ear. "
         f"The effect, in front of the camera: the amber street lamp behind him shines through the sheer torn silk and through "
         f"the steam rising off the steps, so that the blouse glows like smoke around his body and every torn edge is drawn in "
         f"light. Two burning colours, amber and emerald, against the deep blue-black of the leaving night. "
         f"Reference images: image 1 = mk14b3 (the frame to keep), image 2 = jean (his face).{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real man'
         ).replace('rain running over it', 'rainwater still on it'
         ).replace('light from the street lamp and the city only', 'light from the dawn sky and one last street lamp only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk14b4' in plan['images']: sys.exit('mk14b4 is already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jean-blouse-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk14b4'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk14b3', 'jean'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT Jean-Marc, stanza 14, sheer torn blouse'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk14b4;', len(STILL), 'characters')
