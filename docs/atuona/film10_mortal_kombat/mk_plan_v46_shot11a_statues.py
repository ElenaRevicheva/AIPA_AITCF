"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4 by CUTTING, not morphing: a test still of the two as real stone statues.

Her words, 9 Dec about 17:55 UTC, on piece 4 v2: "No, it's not good. You made the first video shot. That was looking
okay. I approved it. When they just run ... That was good. Then you moved forward, making them full of stones. And that
is not good because they move like in cartoons. They are like heroes of artificial intelligence generated movie ... We
need true people that are covering with stones, and now it's artificial, but the beginning is good when they run."

Piece 3 (the runs) stays approved. My reading of why the stone fails: a body changing material on screen is exactly where
a video model shows it is a model (the grey creeps like paint, the legs go rubbery). Real cinema shows a transformation by
CUTTING: the living face in fear, then the next shot shows the result. So the proposal is: real people only (faces, slow,
fear, nothing changing on their bodies), then a cut to two real life-size statues of them, standing where they stood,
in the rain and the headlights, the camera barely moving. This file makes only the test still of the statues, $0.11:
`mk11a29`, image 1 = mk11a28 (the meeting: their pose an arm's length apart, reaching), image 2 = kira, image 3 = ule.
Nothing filmed.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v46_shot11a_statues.py   (adds mk11a29; then `node gen.mjs image mk11a29`)"""
import json, shutil, sys, time

STILL = ("Keep the place, the composition and the camera of image 1: the highway bridge of Panama City at night in heavy "
         "rain, the stopped cars with their headlights, the glass towers and the twisted tower behind, the burgundy coat "
         "lying on the wet road. Where the woman and the man stood, now stand two life-size statues of them, carved from "
         "one block of old weathered grey limestone, in exactly their pose: an arm's length apart, reaching for each other, "
         "the hands a finger's width apart, never touching, the heads up, looking into each other's eyes. Every part of "
         "them is stone, real stone like a real monument in a real city: grey, matte, porous, cracked, darker where the rain "
         "soaks it, rain streaming down the stone faces and running off the stone fingers, small chips at the edges, moss in "
         "one crack. The stone faces are carved portraits of the woman of image 2 (her long curls carved in stone, her "
         "straight brows, high cheekbones, full mouth, the long grape-cluster earrings and the cords of her short dress carved "
         "in stone) and the man of image 3 (his hair pulled back to the shoulders, his short beard, the dinner jacket and "
         "open shirt carved in stone); the carved faces keep the first moment of fear, the lips parted. The only colour "
         "left on them is the bright red satin ribbon, real silk, still tied around the stone arm of the woman and moving "
         "in the wind and rain. A real photograph, 35mm film still, heavy grain, light from the headlights and the city only, "
         "true black shadows; nothing of fantasy, of a cartoon or of a game; no glow, no magic, no particles. No text, no "
         "letters, no watermark, no logo. Reference images: image 1 = mk11a28 (the place and the pose), image 2 = kira, "
         "image 3 = ule.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a29' in plan['images']: sys.exit('mk11a29 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a29-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a29'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a28', 'kira', 'ule'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4 by cutting: test still, the two as real limestone statues, the red ribbon still silk'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a29;', len(STILL), 'characters')
