"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4: `mk11a24` kept, only Kira's face turned to the lens and made hers.

Seen on mk11a24 (my check, before sending): the stone at the knees, the hands almost touching, Ule's face his own and
afraid; but Kira is in profile looking up at him, her face small and rounder, not clearly Kira (her rule: "Kira's face
must be Kira's, to the maximum"). One small change on a frame works with that frame as the reference (10.47), so
`mk11a25`: image 1 = mk11a24 kept, image 2 = kira; ONE change: her head turned three-quarters toward the lens, her face
exactly the face of image 2. `vmk11a12` starts from `mk11a25` if she picks it; NOT filmed.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v43b_shot11a_stone_face.py   (adds mk11a25; still `node gen.mjs image mk11a25`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

STILL = (f"Keep image 1 exactly as it is: the same man with the same face and clothes, the same pose of both, the same "
         f"reaching hands, the grey stone at their knees, the silver dress, the red ribbon, the earrings, the watch, the "
         f"burgundy coat behind her, the highway, the cars, the tower, the rain, the same light and camera. Change one thing "
         f"only: the woman's head and face. Her head turns three-quarters toward the lens, so her whole face is seen, large "
         f"and sharp, her eyes going from his face toward him and the lens, wide with the first fear. Her face is exactly "
         f"the face of image 2, unmistakably her: the same pale grey-green eyes, the same straight dark brows, the same high "
         f"cheekbones, the same straight nose, the same full mouth, the same strong jaw, the same age as in image 2; bare, no "
         f"lipstick, no visible make-up, only clear gloss on natural lips, wet with rain; her own long black curls, loose and "
         f"wet, never hiding her face. Nothing else changes. Reference images: image 1 = mk11a24 (the frame to keep), "
         f"image 2 = kira.{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real woman and a real man'
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the rain and the ribbon, both faces sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a25' in plan['images']: sys.exit('mk11a25 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a25-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a25'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a24', 'kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4 still: mk11a24 kept, Kira turned to the lens with her face'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a25;', len(STILL), 'characters')
