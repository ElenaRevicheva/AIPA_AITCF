"""8 Dec 2026, MORTAL KOMBAT, step 2: ONE still of Ule in his new wardrobe, inside his own line of the poem.

Elena, 8 Dec about 17:50 UTC, on the new key still of Kira: "this style of Kira is much better. And what about Ule and Mila
and John? They should be staffed with stylish clothes as well. Best possible sexy, best possible trendy, stylish, super
juicy, fitting my underground aesthetic, luxurious art house adult style."

One piece at a time (her rule of the same day): this file adds Ule only. Mila and Jean-Marc follow, each after her answer.

The line (12b): "И суть не в том, насколько ты, Парень, не безупречен. / А откуда на встречке ты весь такой взялся, пьяный и
набожный?"  Facts put on screen: the oncoming lane, his Lotus (12a), drunk, devout, Panama's embankment.
Wardrobe from the 2026 men's runways (plan doc section 10.4): velvet, slim cut, a tie worn loose, silk, gold on skin.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v4_ule_still.py   (adds the id only; the still is `node gen.mjs image mk12b2`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

ULE2 = ("Ule (the man from the ule reference image, exactly the same face: about 47, tall, broad-shouldered, athletic, tanned; "
        "light ash-blond hair with silver at the temples, soaked and pushed back; golden stubble; pale blue eyes)")

WEAR_ULE = ("a midnight-blue silk-velvet dinner jacket with black satin lapels, cut slim and worn open, dark with rain; under "
            "it an ivory silk shirt unbuttoned to the waist and soaked transparent against his chest; a narrow black silk tie "
            "pulled loose and hanging; slim high-waisted black trousers; a small gold cross on a fine gold chain on his bare "
            "chest; a heavy gold signet ring")

LOTUS2 = ("a gloss-black Lotus Esprit, the low wedge-shaped 1980s sports car with pop-up headlights and a thin gold pinstripe "
          "along its flank, its wet black body a mirror")

STILL = (f"Three-quarter shot from mid-thigh up, eye level, night, the wide seaside avenue of Panama City's embankment in a "
         f"violent tropical downpour: a row of tall royal palms on the central strip, the glass towers of the city close behind "
         f"them, the black bay beyond the sea wall. {LOTUS2} stands slewed across the wrong lane, its door open, its headlights "
         f"blazing, and the headlights of oncoming cars burn white through the rain behind it. {ULE2} has just climbed out and "
         f"walks toward the camera on the wet asphalt, unsteady and magnificent, drunk and devout: he lifts the small gold cross "
         f"to his lips with two fingers while his pale eyes stay locked on the lens with a slow, guilty, dangerous smile; his "
         f"other arm swings wide for balance. He wears {WEAR_ULE}. "
         f"The effect, in front of the camera: the white beams of the oncoming headlights and the crimson of the Lotus's "
         f"tail-lights cut through the rain and break in every drop, white and crimson streaks sliding over his wet face, the "
         f"velvet and the flooded asphalt. Two burning colours, crimson and white-gold, against deep black. "
         f"Reference image: image 1 = ule.{LOOK2}").replace('A photograph of a real woman', 'A photograph of a real man')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk12b2' in plan['images']: sys.exit('mk12b2 is already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-ule-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk12b2'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['ule'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT Ule, new wardrobe, line 12b'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk12b2;', len(STILL), 'characters')
