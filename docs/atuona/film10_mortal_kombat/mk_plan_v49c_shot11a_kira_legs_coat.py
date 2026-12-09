"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: Kira's whole figure, high heels, the coat falling.

Her words, 9 Dec between 19:11 and 19:13 UTC (the clock bounds it), on mk11a37: "Yes, this still is better, but this still
should show her legs, on high heels, her beautiful legs. She has beautiful long legs, and her breasts should be more
shaped, more beautifully shaped. Uh, but in general, it's good, and we should see like her coat. Her coat is falling,
so she's running. Coat is falling."

`mk11a38` = mk11a37 kept (her face, earrings, dress, ONE ribbon), the camera pulled back to her whole figure, high heels,
the burgundy coat of mk11a23 sliding off her shoulders behind her; `vmk11a26` films it with Kira's energy (v49b): wide
at first, the coat falls to the road, the camera pushes in to her face for the fear and the stone. vmk11a25 (filmed from
mk11a37 meanwhile) is kept.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v49c_shot11a_kira_legs_coat.py"""
import json, shutil, sys, time
from mk_plan_v49b_shot11a_kira_energy import MOTION as M49B

STILL = ("Keep the woman of image 1 exactly: exactly the same face, the same age, the same pale grey-green eyes, brows, nose, "
         "mouth and jaw, the same bare lips with only clear gloss and no lipstick, the same long black curls, the same long "
         "grapevine diamond earrings, the same silver mesh dress with its long silver cords, the same bracelets, ONE red satin "
         "ribbon only, knotted around her left upper arm; the same place, light, rain and city. Change these things: the "
         "camera is pulled back and lower so that her whole figure is in the picture, from her head to her feet, running "
         "toward the lens with a long elegant stride; her beautiful long bare legs, slim and toned, wet with rain; on her feet "
         "elegant silver high-heeled strappy sandals; the fitted mesh dress shapes her bust beautifully, elegant, never "
         "vulgar; and the burgundy wool coat of image 2 is sliding off her bare shoulders, caught in the air behind her, "
         "falling, its sleeves already off her arms; no ribbon on the coat. Reference images: image 1 = mk11a37 (the woman), "
         "image 2 = mk11a23 (the coat).")
A = "The camera slowly pushes in to her face. Seconds 0 to 2:"
assert M49B.count(A) == 1
MOTION = M49B.replace(A, "At first we see her whole figure, from her head to her silver high heels, her long legs striding over the "
                         "wet road; in the first second the burgundy coat slides off her shoulders and falls behind her onto "
                         "the road, and she does not look back. Then the camera slowly pushes in to her face. Seconds 0 to 2:"
                     ).replace("no coat. Heavy rain.", "no coat after it falls. Heavy rain.")
assert 'coat after it falls' in MOTION

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a38' in plan['images'] or 'vmk11a26' in plan['shots']: sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a38-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a38'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a37', 'mk11a23'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: Kira head to heels, the coat falling, one ribbon'}
    plan['shots']['vmk11a26'] = {'start': 'mk11a38', 'engine': 'venice', 'duration': 5, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b again: Kira head to heels, the coat falls, her energy from the poem, push-in to fear and the stone'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a38, vmk11a26 (not filmed)')
