"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: Kira running in her burgundy coat, worn open, flowing; the still only.

Her words, 9 Dec after 20:48 UTC: "And yes, in your last shot, the bust is much better, but everything else is not. So
sure, code [coat] should open the bust. We should see the bust. But it will be more natural because her hands will not
look like a sprinter." (Plan item 1 of 10.64; the still is shown to her before any filming, 10.63.)

`mk11a45` = mk11a41 (the satin top and the bust she likes, her face) with her burgundy coat of mk11a23 worn on her
shoulders, open at the front, flowing behind; soft arms; ONE red ribbon tied on the left coat sleeve. $0.11.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v52_shot11a_kira_coat_open.py"""
import json, shutil, sys, time

STILL = ("Keep image 1 exactly: the same woman, exactly the same face, the same age, the same bare lips, natural pale pink with "
         "only clear gloss, no lipstick; the same long black curls, the same long grapevine diamond earrings, the same "
         "silver satin bodice over the silver mesh skirt with its long silver cords, her bust exactly as in image 1; the "
         "same long legs and silver high heels, the same place, light, rain and camera, running toward the lens. Change "
         "these things only: she wears the burgundy wool coat of image 2 ON her shoulders, both arms in its sleeves, worn "
         "wide open at the front so her satin bodice and her bust are fully seen, the coat flowing and billowing behind her "
         "as she runs; her arms soft and graceful inside the sleeves, her hands open and relaxed, never a fist, never a "
         "sprinter; ONE red satin ribbon only, knotted around the left sleeve of the coat at the upper arm, its ends "
         "streaming; no other ribbon anywhere. A living woman, real skin, real rain, a real film still. Reference images: "
         "image 1 = mk11a41 (the woman, the dress), image 2 = mk11a23 (the coat).")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a45' in plan['images']: sys.exit('mk11a45 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a45-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a45'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a41', 'mk11a23'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: the satin Kira in her open flowing coat, one ribbon on the sleeve'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a45 (not made)')
