"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: a natural bust and thin lingerie, one change on mk11a38.

Her words, 9 Dec between 19:17 and 19:20 UTC (the clock bounds it), on mk11a39: "Now, it looks like after the plastic
surgery, or like in a promotion of plastic surgeons' busts. So in reality, it doesn't look like that. And she should wear
a lingerie, I think, a very thin, sexy lingerie. Um, м, Что-то нужно сделать такое, чтобы грудь выглядела естественно, но
красиво, чтобы она не была ни маленькая, ни большая, чтобы она была среднего размера, подходящая под это платье. И,
возможно, какой-то бюстгальтер должен быть, либо без бюстгальтера, но она должна быть аккуратной и естественной."

`mk11a40` = mk11a38 (before the bust change) kept whole; one change only (10.46): a natural medium bust, neat, in a very
thin black lace bra seen through the mesh. `vmk11a28` films it with the v49c motion (the coat falls, push-in, fear, the
stone): that motion worked in vmk11a26/27. vmk11a27 (from mk11a39) is kept.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v49e_shot11a_kira_natural.py"""
import json, shutil, sys, time
from mk_plan_v49c_shot11a_kira_legs_coat import MOTION

STILL = ("Keep image 1 exactly: the same woman, exactly the same face, the same age, the same bare lips with only clear gloss, "
         "the same curls, the same long grapevine diamond earrings, the same silver mesh dress with its long silver cords, "
         "the same long legs and silver high heels, the same burgundy coat falling behind her, ONE red ribbon only on her "
         "left upper arm, the same pose, place, light, rain and camera. Change one thing only: under the silver mesh she "
         "wears a very thin, delicate black lace bra, fine and luxurious, its fine lace edge seen through the mesh and at "
         "the neckline; her bust natural and real, medium size, neither small nor large, neat and softly rounded, exactly "
         "right for this dress, like a real woman's body, nothing surgical, nothing exaggerated. Reference image: "
         "image 1 = mk11a38.")
MOTION = MOTION.replace("the same earrings and dress;", "the same earrings, dress and thin black lace bra; her bust natural, never changing;")
assert 'thin black lace bra' in MOTION

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a40' in plan['images'] or 'vmk11a28' in plan['shots']: sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a40-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a40'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a38'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: mk11a38 with a natural medium bust and a thin black lace bra'}
    plan['shots']['vmk11a28'] = {'start': 'mk11a40', 'engine': 'venice', 'duration': 5, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b again: from mk11a40, Kira head to heels, the coat falls, push-in to fear and the stone'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a40, vmk11a28 (not filmed)')
