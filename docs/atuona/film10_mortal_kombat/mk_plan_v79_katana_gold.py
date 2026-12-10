"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: two remakes, stills first (plan 10.99).

Her words, 10 Dec between 14:50 and 14:56 UTC: "remake the skeleton shot with a real katana and in clip with Kira and Mila red
ribbon of Kira should be long, now it is torn and she should touch the inner part of Mila's leg making a line with a golden
powder gloss, both clips should be slower in motion and full of surrealistic special effects". Kling drew no katana in vmk8a5
(the motion asked for one, the still had none), so the katana goes into the still this time.

  `mk8a18`  mk8a5 with a real Japanese katana raised in Kira's hands over the tuxedo skeleton.
  `mk8a19`  mk8a1 with Kira's ONE long red ribbon (ends past her knee) and gold shimmer powder on her fingertips.
Refs: the still, and mk11a46 (Kira's face). About $0.114 each, Venice seedream-v5-pro-edit. Adult arthouse, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v79_katana_gold.py"""
import json, shutil, sys, time

KATANA = ("Keep image 1 exactly: the room, the light, the bed, Mila, Ule in the armchair, Jean-Marc stepping in, the skeleton "
          "in its tuxedo with the champagne glass standing on the bed in front of Kira, and Kira exactly as she is (her face "
          "as image 2, her black-and-green leather corset, stockings, heels, emeralds, ONE long red ribbon on her upper arm). "
          "Change one thing: Kira now holds a REAL Japanese katana in both hands, raised high above her right shoulder, ready "
          "to strike the skeleton: a long, slightly curved, mirror-polished steel blade with a visible wavy temper line, a "
          "round black tsuba guard and a black silk-wrapped hilt; the candlelight runs along the edge of the blade. Her eyes "
          "on the skeleton, a fierce smile. Real metal, real weight; a real film still, 35mm, photoreal, wide frame, no text.")
GOLD = ("Keep image 1 exactly: the room, the light, the wardrobe with the skeleton, Ule in the armchair, Jean-Marc in the "
        "doorway, Mila lying back on the ivory silk sheets in her gold lingerie, and Kira kneeling at the foot of the bed in "
        "her black lace lingerie and stockings (her face as image 2). Change two things. FIRST, Kira wears ONE red silk "
        "ribbon only, knotted on her upper arm, its two long ends falling down past her knee onto the sheets, whole and "
        "smooth, never torn or short. SECOND, Kira's fingertips glitter with fine gold shimmer powder, and she touches the "
        "inside of Mila's knee, beginning to draw a thin shining line of gold powder along the inside of her leg; a few "
        "specks of gold dust float in the candlelight. Mila watches her, lips parted. Sensual underground arthouse, not "
        "explicit. Real skin and silk; a real film still, 35mm, photoreal, wide frame, no text.")

IMAGES = {
    'mk8a18': {'refs': ['mk8a5', 'mk11a46'], 'prompt': KATANA,
               'note': '10 Dec 2026 MORTAL KOMBAT 8a: Kira raises a real katana over the tuxedo skeleton'},
    'mk8a19': {'refs': ['mk8a1', 'mk11a46'], 'prompt': GOLD,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a: Kira's long ribbon, gold powder line on Mila's leg"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a18-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
