"""9 Dec 2026, MORTAL KOMBAT, stanza 11a told as a short sequence: the Lotus on the bridge, a sudden meeting, the run.

Her words, 9 Dec about 14:21 UTC, on the fourth take (`vmk11a5`):
  "No, still not good. They are still jumping on one place. They are not running towards each other. They should run.
   Maybe it should be a scene with a lotus first. When Ule is sexy and drunk, full of this euphoria emotions, are driving
   Lotus, crashing this highway, um, the bridge. He's driving on the bridge. Finally, he stops, seeing Kira on the
   opposite side, and she sees him, and they are ... like lovers from the past that see each other suddenly by occasion.
   It's a sudden occasion, and they start slowly running towards each other, but this is a night street, night highway
   ... with other cars. So they are just looking at each other and trying to find the way how to run towards each other,
   and they start running ... and suddenly other cars, they stop to avoid accident. They stop, they see how two people run
   towards each other ... and they run towards each other, gradually, slowly motion, and they gradually, slowly turn
   stones."

Why four takes "jumped on one place" (my reading): one five- or ten-second clip from a still where they already stand
two steps apart has no room to run; the video model fills the time by bouncing in place. A real film shows a run by
CUTTING: the distance, the run, the arrival are separate shots. So her scene is four short pieces, one at a time:

  1. `mk11a7` -> `vmk11a6`: inside the Lotus on the sea viaduct of the coastal highway, Ule drunk and euphoric at the
     wheel, weaving through traffic; he sees someone at the far side of the road, his face changes, he brakes hard.
  2. Kira on the opposite side of the highway, the lanes of traffic between them; she sees him: lovers from the past,
     meeting by chance.
  3. Wide: they start to run toward each other across the lanes; the cars brake hard and stop; the drivers watch.
  4. Close: slow motion, almost together, the plain stone rises, joy -> not understanding -> fear (10.39).
Each piece about $0.12 (still) + $0.77 (5 s), about $3.56 for the four.

Her earlier rule "each stanza only its own words" (9 Dec 00:23 UTC): the Lotus is named in 12a ("твоим Лотусом"); she
herself now puts it in 11a, and her word as the author is the newer one.

This file makes piece 1's still only; its action is written and NOT filmed.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v30_shot11a_lotus.py   (adds the ids; still `node gen.mjs image mk11a7`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v4_ule_still import ULE2, WEAR_ULE
from mk_plan_v11_film_1a_2 import END

CAR = ("a Lotus Evija, the present-day Lotus hypercar, gloss black with fine gold pinstripes: a glass teardrop cabin, black "
       "leather and carbon inside with gold stitching, the instruments glowing amber")

STILL = (f"Night, a violent tropical downpour. Inside {CAR}, speeding along the sea viaduct of Panama City's coastal "
         f"highway, a long concrete bridge over the black bay. The camera sits on the dashboard facing the driver: "
         f"{ULE2}, in {WEAR_ULE}, alone at the wheel, drunk and euphoric: his head tipped a little back, laughing aloud with "
         f"his mouth open, eyes shining and a little glassy, one hand loose on the wheel with the heavy gold signet ring, "
         f"the other arm thrown up against the roof, the shirt open and soaked. He is sexy, careless and alive. Through the "
         f"side window behind him the glass skyscrapers of Panama City with the twisting spiral tower among them, their "
         f"lights streaking with speed; rain streams across the glass; red tail-lights and white headlights of other cars "
         f"on the viaduct. The amber glow of the instruments lights his face from below. His face is exactly the face of "
         f"image 2, large in the frame and sharp. Everything real, like a still from a real film, nothing of fantasy. "
         f"Reference images: image 1 = mk12b3 (his clothes, the car), image 2 = ule.{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real man'
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the city lights and the rain outside, the face sharp'
         ).replace('light from the street lamp and the city only', 'light from the instruments and the city only')

FILM = {'start': 'mk11a7', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 1: Ule drunk and euphoric in the Lotus on the viaduct; he sees her and brakes',
        'motion': ("Real life, filmed like a real film: nothing of fantasy or of a game. Inside the speeding Lotus at "
                   "night in the rain, the camera on the dashboard facing him. Seconds 0 to 3: he drives fast and "
                   "drunk, laughing, euphoric, swinging the car between the other cars on the viaduct, the city lights "
                   "streaking past the side window. Seconds 3 to 5: something at the far side of the road catches his "
                   "eye; the laugh slowly leaves his face; he stares, not believing it; he brakes hard, his body pitches "
                   "forward against the belt and back, and the car stops; the wipers sweep; he keeps staring ahead "
                   "through the windscreen. His face stays in full view and turned to the lens the whole time; small, "
                   "real expressions." + END.replace('The same woman from the first frame to the last: the same face, '
                                                     'the same hair, the same dress, the same gold.',
                                                     'The same man from the first frame to the last: the same face, '
                                                     'the same hair, the same clothes, the same gold.'))}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a7' in plan['images'] or 'vmk11a6' in plan['shots']: sys.exit('mk11a7 / vmk11a6 already in plan.json, nothing written')
    assert 'the instruments and the city only' in STILL and 'real man' in STILL and 'The same man from' in FILM['motion']
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a7-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a7'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk12b3', 'ule'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 1: Ule drunk and euphoric driving the Lotus on the viaduct'}
    plan['shots']['vmk11a6'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk11a7 and shot vmk11a6 (text only, not filmed);', len(STILL), 'characters')
