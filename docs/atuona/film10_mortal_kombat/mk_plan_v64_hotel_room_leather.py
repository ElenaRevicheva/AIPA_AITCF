"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: Kira in black-and-green leather couture; the skeleton = the luxurious life to be
crashed (plan 10.88).

Her words, 10 Dec between 13:34 and 13:40 UTC: "no. lingerie of Kira should be changed. look again at latest couture 2026
super sexy - this time something with leather color black and green and legs of Kira should be longer and she should stand on
higher heels on near the bed showcasing the skeleton to guys as the symbol of luxurious lifestyle that has to be crashed".
Then, between 13:39 and 13:42 UTC: "Both stills, $0.24".

  `mk8a5`  the showing: Kira on the floor beside the bed on very high heels holds the luxury skeleton up to Ule and Jean-Marc.
  `mk8a6`  the seduction in the same look: Kira by the bed above Mila; the luxury skeleton watches from the wardrobe.
Image 1 = mk8a4 (the room, Mila, Ule, Jean-Marc, Kira's face, the long ribbon), image 2 = mk11a46 (Kira's approved face and
the long ribbon). About $0.114 each, Venice seedream-v5-pro-edit. Adult arthouse, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v64_hotel_room_leather.py"""
import json, shutil, sys, time

KIRA = ("Kira (the dark-haired woman of images 1 and 2): her own face, age, pale grey-green eyes, bare natural pale lips, long "
        "black curls; a 2026 couture look in leather, black and bottle green: a sculpted black leather corset bodice moulded "
        "to her body like couture armour, inlaid with bottle-green leather panels and edged with fine green crystals; "
        "high-cut black leather briefs; bottle-green leather garter straps with small gold buckles; sheer black stockings; "
        "very high black patent stiletto heels, about 14 cm, with green lacquered soles; an emerald and gold collar "
        "necklace; stacked emerald and gold bracelets on both wrists; the red ribbon exactly as in image 2: a thin bright "
        "red silk ribbon tied on her bare upper arm, its two long ends hanging past her knee. A tall woman with very long "
        "legs, seen whole from her head down to the high heels, standing on the floor")
SKEL = ("a real human skeleton dressed as the luxurious life: a midnight-black tuxedo with satin lapels, a crisp white shirt, a "
        "black bow tie, diamond cufflinks, a heavy gold watch on its wrist bone, a gold chain, a crystal champagne flute in "
        "its bony fingers")
KEEP = ("Keep image 1: the same dark luxury hotel suite above rainy Panama City at night, ivory silk sheets, lamp and "
        "candles, the tall antique wardrobe glowing crimson inside; Mila exactly as she is (her face, gold silk and lace "
        "lingerie, gold collar, bangles, earrings, bare legs); Ule in the velvet armchair with his whisky (his face, "
        "midnight-blue velvet jacket, loose black tie); Jean-Marc in the doorway (his face, locs, sheer torn ivory blouse, "
        "bottle-green trousers)")
TAIL = (" Seductive, not explicit: no nudity, no sex; the tension is in the looks, the light, the leather and the silk. Real "
        "skin, real leather and crystals catching the candlelight; a real film still, 35mm, photoreal, dark and beautiful, "
        "wide frame, never a game or a cartoon, no text.")

S5 = (f"{KEEP}. Kira stands on the floor beside the bed on her very high heels and holds up {SKEL}, holding it by the lapels at "
      "arm's length like a trophy, presenting it to Ule and Jean-Marc; her chin raised, a cold mocking smile that says this "
      "has to be crashed. Ule leans forward with his whisky, Jean-Marc steps in from the doorway, Mila laughs on the bed. "
      f"{KIRA}." + TAIL)
S6 = (f"{KEEP}. In the open wardrobe, in the crimson light, stands {SKEL}, watching the bed. Mila lies back on the ivory sheets "
      "looking up; Kira stands on the floor beside the bed on her very high heels, one hand on the bedpost, looking down at "
      f"her, the long red ribbon lifting. {KIRA}." + TAIL)

IMAGES = {
    'mk8a5': {'refs': ['mk8a4', 'mk11a46'], 'prompt': S5,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a v3: Kira in black-green leather couture shows the luxury skeleton to Ule and Jean-Marc"},
    'mk8a6': {'refs': ['mk8a4', 'mk11a46'], 'prompt': S6,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a v3: the seduction in black-green leather; the luxury skeleton watches"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a5-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
