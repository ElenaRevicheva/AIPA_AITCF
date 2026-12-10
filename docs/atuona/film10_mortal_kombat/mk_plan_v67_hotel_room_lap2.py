"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: her notes on mk8a7 again, built so the people can move (plan 10.91).

Her words: "Super but Mila should sit on Ule like lie on him sitting in the chair and they should stare at this scene of Kira
and Jean and Kira should weak [wear] just one ribbon" (between 13:59 and 14:01 UTC); then, after mk8a8 failed (the edit copied
mk8a7), between 14:03 and 14:06 UTC: "Not two red ribbons". Taken as her yes to the next take on the cheaper way ($0.11, her rule:
the cheapest engine that works).

  `mk8a9`  a NEW composition, every position described: Kira (sheer black-and-green leather, clear platform heels) over
           Jean-Marc at the foot of the bed; Mila across Ule's lap in the armchair, both staring at them; ONE red ribbon.
Image 1 = mk8a7 (faces, clothes, room only), image 2 = mk11a46 (Kira's approved face). Lesson of 10.90: never "keep image 1
exactly" when people must move. About $0.114, Venice seedream-v5-pro-edit. Adult arthouse, sensual, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v67_hotel_room_lap2.py"""
import json, shutil, sys, time

PROMPT = ("Image 1 gives only the room, the faces and the clothes; compose a NEW picture with everyone in new places. The dark "
          "luxury hotel suite above rainy Panama City at night: rain on the tall windows, ivory silk sheets on a wide bed, a "
          "lamp and candles, the antique wardrobe open and glowing crimson, where the skeleton in its tuxedo, bow tie, gold "
          "chain and gold watch stands holding a champagne flute, watching. "
          "LEFT, by the rainy window: Ule (his face from image 1, midnight-blue velvet jacket, ivory shirt open, loose black "
          "tie) sits deep in the velvet armchair, a whisky glass in one hand; Mila (her face from image 1, long platinum hair, "
          "gold silk and lace lingerie, gold collar, bangles, chandelier earrings, bare long legs) sits ACROSS HIS LAP, lying "
          "back against his chest, her bare legs draped over the armrest, his other arm around her waist. Mila and Ule both "
          "turn their heads and stare across the room at Kira and Jean-Marc, fascinated, still. "
          "RIGHT, at the foot of the bed: Jean-Marc (his face and locs from image 1, sheer half-torn ivory silk blouse open on "
          "his chest, bottle-green silk trousers, gold chain, hoop) lies back across the ivory sheets propped on his elbows, "
          "looking up at Kira; Kira (her face from image 2 and image 1: pale grey-green eyes, bare natural pale lips, long "
          "black curls) stands over him on very high clear open platform stiletto heels, one heel resting on the edge of the "
          "bed beside him, one hand in her hair; her sheer black tulle corset and sheer briefs in a sculpted black-and-green "
          "leather frame, green leather garter straps, sheer black stockings with green leather tops, an emerald and gold "
          "collar, emerald bracelets on both wrists. "
          "THE RIBBON: Kira wears exactly ONE red silk ribbon, tied in a single knot around her bare left upper arm, its two "
          "long ends hanging down past her knee. There is NO other red ribbon, band, strap or bow anywhere on her: nothing red "
          "on her shoulders, straps, corset or right arm. "
          "Sensual underground arthouse, dark and beautiful, not explicit: no sex act; the tension is in the looks and the "
          "light. Real skin, real leather, real silk catching the candlelight; a real film still, 35mm, photoreal, wide frame, "
          "never a game or a cartoon, no text.")

IMAGES = {
    'mk8a9': {'refs': ['mk8a7', 'mk11a46'], 'prompt': PROMPT,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a v6: new composition, Mila on Ule's lap staring, Kira over Jean-Marc, ONE ribbon"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a9-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
