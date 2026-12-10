"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: mk8a7 remade on her notes (plan 10.90).

Her words, 10 Dec between 13:59 and 14:05 UTC: "Super but Mila should sit on Ule like lie on him sitting in the chair and they
should stare at this scene of Kira and Jean and Kira should weak [wear] just one ribbon". Her yes to remaking this one still.

  `mk8a8`  mk8a7 kept (Kira's sheer leather look, platform heels, Kira and Jean-Marc, the tuxedo skeleton), but Mila lies back
           on Ule's lap in his armchair and both stare at Kira and Jean-Marc; Kira wears ONE red ribbon only, on her upper arm.
Image 1 = mk8a7, image 2 = mk11a46 (Kira's approved face and the one long ribbon). About $0.114, Venice seedream-v5-pro-edit.
Adult arthouse, sensual, never explicit and never a sex act.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v66_hotel_room_lap.py"""
import json, shutil, sys, time

PROMPT = ("Keep image 1 exactly: the same dark luxury hotel suite above rainy Panama City at night, the ivory silk sheets, the "
          "lamp and candles, the tuxedo skeleton with its champagne flute watching from the open crimson wardrobe; Kira and "
          "Jean-Marc exactly as they are, the same faces, clothes, pose and light: Jean-Marc lying back at the foot of the bed, "
          "Kira above him with one arm in her hair, her clear platform heel resting on his thigh, her sheer black-and-green "
          "leather corset, sheer briefs, stockings, emeralds. Two changes only. First: Kira wears ONE red ribbon only, the "
          "one of image 2, a thin bright red silk ribbon tied once on her upper arm with its two long ends hanging past her "
          "knee; remove every other red ribbon or red band from her shoulder, strap and arm. Second: by the rainy window Ule "
          "(his face, midnight-blue velvet jacket, loose black tie, whisky glass) sits deep in the velvet armchair and Mila "
          "(her face, long platinum hair, gold silk and lace lingerie, gold collar, bangles, earrings, bare long legs) sits "
          "across his lap and lies back against his chest, her legs over the armrest, his arm around her waist; both of them "
          "stare across the room at Kira and Jean-Marc, still, fascinated. Sensual underground arthouse, dark and beautiful, "
          "not explicit: no sex act; the tension is in the looks and the light. Real skin, real leather, real silk catching "
          "the candlelight; a real film still, 35mm, photoreal, wide frame, never a game or a cartoon, no text.")

IMAGES = {
    'mk8a8': {'refs': ['mk8a7', 'mk11a46'], 'prompt': PROMPT,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a v5: Mila on Ule's lap, both stare at Kira and Jean-Marc; one ribbon only"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a8-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
