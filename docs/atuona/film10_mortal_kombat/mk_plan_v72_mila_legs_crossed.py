"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: Mila's heels higher, one leg lifted over the other, Ule at her ear (plan 10.95).

Her words, 10 Dec between 14:20 and 14:23 UTC: "Mila is better now but heels should be higher and one leg should be like little
bit lifted over another and Ule should be touching her neack [neck] close to the ear". Her yes to the next take.

  `mk8a14`  mk8a13 (skeleton in a plain Tom Ford tuxedo, Kira and Jean-Marc) with: Mila's heels much higher; her legs crossed,
            one leg lifted over the other knee; Ule's lips touching her neck just below the ear.
Image 1 = mk8a13, image 2 = mila (her face). About $0.114, Venice seedream-v5-pro-edit. Adult arthouse, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v72_mila_legs_crossed.py"""
import json, shutil, sys, time

PROMPT = ("Keep image 1: the same room and light, Kira and Jean-Marc exactly as they are, the skeleton in its plain black "
          "Tom Ford tuxedo with one champagne glass in the crimson wardrobe, Ule in the velvet armchair and Mila sitting on "
          "his knee, Mila's face exactly as image 2. Change only Mila's legs and Ule's lips. Mila's legs: one long leg crossed "
          "and lifted over the other knee, the upper leg raised a little in the air, the foot pointed, the very long slender "
          "supermodel legs seen whole to the toe; on her feet extravagant gold Prada runway stilettos, MUCH higher than "
          "before, about 14 cm, a needle-thin sculpted gold heel, crystal straps around the ankle, the arch of her foot "
          "steep. Ule: his closed lips touch her neck just below her ear, his eyes closed, full of desire; his hand on her "
          "lifted thigh. Real skin, silk and velvet in the candlelight; a real film still, 35mm, photoreal, wide frame, no "
          "text.")

IMAGES = {
    'mk8a14': {'refs': ['mk8a13', 'mila'], 'prompt': PROMPT,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a v11: Mila's heels higher, legs crossed one lifted, Ule's lips below her ear"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a14-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
