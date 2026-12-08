"""8 Dec 2026, MORTAL KOMBAT, step 2 again: the same still of Ule, the car changed. ONE still.

Elena, 8 Dec about 18:00 UTC: "Yes, Ule fits. That's cool. But I don't like the car. The car is like old-fashioned. It is
Lotus. Super speedy car. Super fashionable."

corrects: mk_plan_v1.LOTUS and mk_plan_v4 (a 1980s Lotus Esprit, my choice) - now the Lotus of today: the Evija, Lotus's
hypercar, in black with gold (the colours Lotus itself raced in; she said on 8 Dec 16:00 UTC "not red"). Because of her
words above.

Also fixed: mk12b2 showed two crosses (one at his lips, one on his chest). Now one.
Image 1 is the approved frame mk12b2, so the man, his clothes and the avenue stay; image 2 is his portrait.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v5_ule_modern_lotus.py   (adds the id only; the still is `node gen.mjs image mk12b3`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v4_ule_still import ULE2, WEAR_ULE

LOTUS3 = ("a Lotus Evija, the present-day Lotus hypercar, in gloss black with fine gold pinstripes and satin gold wheels: an "
          "extremely low, wide, sculpted carbon body like a blade, a short pointed nose with slim vertical LED headlights, a "
          "glass teardrop cabin, its butterfly door raised open toward the sky, two huge open air tunnels carved through the "
          "rear haunches with thin crimson ribbon tail-lights glowing around their exits; rain beading on the black carbon "
          "like on a mirror. A car of today, nothing retro, nothing boxy, no pop-up headlights")

STILL = (f"Keep image 1 as it is: the same man in the same place, pose, clothes, rain and light. Change only two things: the car, "
         f"and the cross. "
         f"Three-quarter shot from mid-thigh up, eye level, night, the wide seaside avenue of Panama City's embankment in a "
         f"violent tropical downpour: tall royal palms on the central strip, the glass towers of the city close behind them, "
         f"the black bay beyond the sea wall. Behind him, slewed across the wrong lane, stands {LOTUS3}; the headlights of an "
         f"oncoming car burn white through the rain behind it. {ULE2} has just climbed out and walks toward the camera on the "
         f"wet asphalt, unsteady and magnificent, drunk and devout: with two fingers he lifts to his lips the one small gold "
         f"cross that hangs on the fine gold chain round his neck, his pale eyes locked on the lens with a slow, guilty, "
         f"dangerous smile; his other arm swings wide for balance. There is only one cross and one chain in the picture. "
         f"He wears {WEAR_ULE.replace('a small gold cross on a fine gold chain on his bare chest; ', '')}. "
         f"The effect, in front of the camera: the white beams of the oncoming headlights and the crimson ribbon of the "
         f"Lotus's tail-lights cut through the rain and break in every drop, white and crimson streaks sliding over his wet "
         f"face, the velvet, the black carbon of the car and the flooded asphalt. Two burning colours, crimson and white-gold, "
         f"against deep black. Reference images: image 1 = mk12b2 (the approved frame), image 2 = ule (his face)."
         f"{LOOK2}").replace('A photograph of a real woman', 'A photograph of a real man')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk12b3' in plan['images']: sys.exit('mk12b3 is already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-ule-lotus-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk12b3'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk12b2', 'ule'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT Ule, line 12b, modern Lotus'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk12b3;', len(STILL), 'characters')
