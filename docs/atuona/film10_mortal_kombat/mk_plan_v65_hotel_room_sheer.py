"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: the showing still remade on her notes (plan 10.89).

Her words, 10 Dec between 13:46 and 13:55 UTC, with three screenshots (mk8a1, mk8a1, mk8a5): "i like all these but on last
still bust should be maximum transparent and pants also maximum transparent and shoes should be different, maxim open, high
platform heels like from a striptease and this time Kira should stand near Jean in a seductive position and he should lie on
the bed and Mila should stay on her knees near sitting Ule (remake just this one still)". Her yes to one still.

  `mk8a7`  the room of mk8a5; Kira's black-and-green leather look with the cups and briefs in sheer tulle; clear open
           platform stilettos; Kira stands by the bed over Jean-Marc, who lies on it; Mila kneels beside Ule's armchair;
           the luxury skeleton in its tuxedo watches from the open wardrobe.
Image 1 = mk8a5 (the room, everyone, her look), image 2 = mk11a46 (Kira's approved face and the long ribbon).
About $0.114, Venice seedream-v5-pro-edit. Adult arthouse, sensual, never explicit and never a sex act.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v65_hotel_room_sheer.py"""
import json, shutil, sys, time

KIRA = ("Kira (the dark-haired woman of images 1 and 2): her own face, age, pale grey-green eyes, bare natural pale lips, long "
        "black curls; her couture look of image 1 in black and bottle-green leather, but the corset's cups are now sheer black "
        "tulle, as transparent as possible, held only by the sculpted black-and-green leather frame, and the briefs are sheer "
        "black tulle, as transparent as possible, edged in thin green leather; bottle-green leather garter straps with gold "
        "buckles; sheer black stockings with green leather tops; new shoes: very high clear platform stiletto heels, fully "
        "open, transparent straps, like a dancer's from an underground striptease club; the emerald and gold collar, stacked "
        "emerald and gold bracelets on both wrists; the red ribbon exactly as in image 2, tied on her upper arm, its two long "
        "ends hanging past her knee. Very long legs seen whole, from her head down to the platform heels")
SCENE = ("Keep image 1: the same dark luxury hotel suite above rainy Panama City at night, the ivory silk sheets, the lamp and "
         "candles, the tall antique wardrobe open and glowing crimson inside, where the skeleton in its tuxedo, bow tie, gold "
         "chain and gold watch now stands among the hanging dresses holding its champagne flute, watching. New positions: "
         "Jean-Marc (his face, locs, sheer half-torn ivory silk blouse open on his chest, bottle-green silk trousers, gold "
         "chain and hoop) lies back on the ivory silk sheets propped on his elbows, looking up at Kira; Kira stands on the "
         "floor at the edge of the bed right beside him in a slow seductive pose, one platform heel up on the edge of the "
         "bed, one hand in her hair, looking down at him; across the room Ule sits in the velvet armchair by the rainy window "
         "with his whisky (his face, midnight-blue velvet jacket, loose black tie) and Mila (exactly as in image 1: her face, "
         "gold silk and lace lingerie, gold collar, bangles, earrings, bare long legs) kneels on the floor beside his chair, "
         "her arm resting on its armrest, looking up at him")
TAIL = (" Sensual underground arthouse, dark and beautiful, not explicit: no sex act; the tension is in the looks, the light, "
        "the leather, the tulle and the silk. Real skin, real leather and crystals catching the candlelight; a real film "
        "still, 35mm, photoreal, wide frame, never a game or a cartoon, no text.")

IMAGES = {
    'mk8a7': {'refs': ['mk8a5', 'mk11a46'], 'prompt': f"{SCENE}. {KIRA}." + TAIL,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a v4: sheer cups and briefs, clear platform heels; Kira by Jean-Marc on the bed, Mila kneels by Ule"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a7-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
