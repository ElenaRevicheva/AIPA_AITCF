"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: Mila's strap slipped off her shoulder (plan 10.97).

Her words, 10 Dec between 14:24 and 14:28 UTC: "Одна бретелька должна быть спавшей с плечей Милы, практически открывая ее бюст. И
бюст должен быть максимально прозрачным." Her yes to the next take. mk8a15 (sent with this) already has Kira whole, Mila's
crossed lifted leg, 14 cm gold heels and Ule at her ear; this take changes only Mila's top.

  `mk8a16`  mk8a15 with: one strap of Mila's sheer camisole slipped off her shoulder, the neckline sliding low on that side;
            the tulle as transparent as possible. Nothing else changes.
Image 1 = mk8a15, image 2 = mila (her face). About $0.114, Venice seedream-v5-pro-edit. Adult arthouse, sensual.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v74_mila_strap.py"""
import json, shutil, sys, time

PROMPT = ("Keep image 1 exactly: the room, the light, the skeleton in its plain Tom Ford tuxedo with champagne, Kira and "
          "Jean-Marc on the right exactly as they are (Kira's ONE red ribbon, her clear platform heels, emeralds), Ule in the "
          "armchair with his lips at Mila's neck below her ear, Mila on his knee with her long legs crossed, one lifted, in "
          "her high gold stilettos, Mila's face exactly as image 2. Change only Mila's top: one thin strap of her sheer "
          "champagne-gold tulle camisole has slipped off her shoulder and hangs down her upper arm, the neckline sliding low "
          "on that side; the tulle as transparent as possible, like a breath of mist on her skin. Sensual underground "
          "arthouse; real skin and tulle in the candlelight; a real film still, 35mm, photoreal, wide frame, no text.")

IMAGES = {
    'mk8a16': {'refs': ['mk8a15', 'mila'], 'prompt': PROMPT,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a v13: one strap slipped off Mila's shoulder, the tulle as transparent as possible"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a16-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
