"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: `mk11a16` APPROVED, one change: a red ribbon instead of the gold cuff.

Her words, 9 Dec about 15:19 UTC: "Yeah, now it is what I want. Yeah, that's a really good job, and yeah, I like it. But
uh, keep it. But I like instead of this golden bracelet, it should be должна быть красная ленточка. Вот помнишь, я вчера
тебе сказала сохранить ... один из видеошотов с совершенно другой женщиной с красной ленточкой. Вот такая вот красная
ленточка должна как бы струиться вместо вот этого золотого браслета. Это должен быть символ ..."
  = keep mk11a16; instead of the gold arm cuff, a red ribbon streaming, like the red ribbon in the shot she asked to keep
    yesterday (page 018, Venice Wan 3.0, a different woman; saved as
    D:/ATUONA_FILM10_MORTAL_KOMBAT_2026-12-08/03_TO_WIRE_LATER/venice-018-1796741332343.mp4). It is a symbol.

That ribbon, seen in its frames (15:21 UTC): a long, flat, bright red satin ribbon, a few centimetres wide, looping and
streaming through the air. Its frame is NOT a reference here (any frame among the references is copied, plan 10.46: a
different woman would leak in); it is written in words.

So `mk11a17`: image 1 = mk11a16 kept (approved), image 2 = kira; one change only: the gold cuff removed, a long bright red
satin ribbon tied around the same upper arm, its long ends streaming and looping in the wind and rain. The action
`vmk11a7` starts from `mk11a17` (not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v38_shot11a_kira_ribbon.py   (adds mk11a17; still `node gen.mjs image mk11a17`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

STILL = (f"Keep image 1 exactly as it is: the same woman with the same face (exactly the face of image 2), her loose black "
         f"curls, the same pose, the burgundy coat, the short silver mesh dress with its chain cords, the bag on its chain "
         f"cords, the earrings, the watch, the silver platform heels, the same highway, the twisted tower, the rain, the "
         f"cars, the same light and camera. Change one thing only: remove the gold cuff from her upper arm, and in its "
         f"place tie a long ribbon of bright red satin, flat and a few centimetres wide, knotted around the same upper "
         f"arm, its two long ends streaming and looping in the wind and rain, far longer than her arm, curling through "
         f"the air beside her, the only red in her outfit besides the coat. Nothing else changes. "
         f"Reference images: image 1 = mk11a16 (the frame to keep), image 2 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars, the coat, the ribbon and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a17' in plan['images']: sys.exit('mk11a17 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a16'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a17-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a17'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a16', 'kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, mk11a16 approved; red satin ribbon streaming from the upper arm instead of the gold cuff (her symbol, like page 018)'}
    plan['shots']['vmk11a7']['start'] = 'mk11a17'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a17; vmk11a7 now starts from it;', len(STILL), 'characters')
