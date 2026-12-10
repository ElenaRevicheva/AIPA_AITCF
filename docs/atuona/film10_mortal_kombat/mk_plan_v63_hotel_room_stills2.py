"""10 Dec 2026, MORTAL KOMBAT, stanza 8a, the hotel room again on her notes (plan 10.86).

Her words, 10 Dec between 13:16 and 13:27 UTC: "Mila is fine. lingerie of Kira should be more luxurious, more sexy, more
extravagant and also she should wear bracelets, necklace and high heels"; the skeleton like Halloween, death in a business suit
in the wardrobe; Kira takes it out, shows it to Ule and to Jean, then breaks the bones. "красная ленточка на Кире должна быть
длиннее. Посмотри на предыдущие шоты." Then, between 13:28 and 13:30 UTC: "remember - we should show Kira long legs on high
heels go". So her yes to the two stills.

  `mk8a3`  the seduction: Kira extravagant, long legs on high heels, the long ribbon; the suited skeleton watches.
  `mk8a4`  the showing: Kira holds the suited skeleton up and shows it to Ule and Jean-Marc (the clip ends with the breaking).
Image 1 = mk8a1 (the room, Mila unchanged, Ule, Jean-Marc, Kira's face), image 2 = mk11a46 (Kira's face and the long ribbon
on her arm, approved 9 Dec). About $0.114 each, Venice seedream-v5-pro-edit. Adult arthouse, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v63_hotel_room_stills2.py"""
import json, shutil, sys, time

KIRA = ("Kira (the dark-haired woman of image 1 and image 2): her own face, age, pale grey-green eyes, bare natural pale lips, "
        "long black curls; extravagant luxurious black lingerie: a black lace corset embroidered with black crystals over sheer "
        "tulle, high-cut black lace briefs, a garter belt with jewelled clasps, sheer black silk stockings with wide lace tops, a "
        "long sheer black lace robe slipping off her shoulders and trailing to the floor; very high black patent stiletto heels "
        "with ankle straps; a diamond and gold collar necklace, layered fine gold chains, stacked gold and diamond bracelets on "
        "both wrists; and the red ribbon exactly as in image 2: a thin bright red silk ribbon tied on her bare upper arm, its two "
        "long ends hanging down past her knee and lifting in the air, never a short bow. Her long legs on the high heels are "
        "seen whole, from her head down to the heels")
KEEP = ("Keep image 1: the same dark luxury hotel suite above rainy Panama City at night, the ivory silk sheets, the lamp and "
        "candles, the tall antique wardrobe glowing crimson inside; keep Mila exactly as she is (her face, gold silk and lace "
        "lingerie, gold collar, bangles, earrings, bare legs); keep Ule in the velvet armchair by the window with his whisky "
        "(his face, midnight-blue velvet jacket, loose black tie) and Jean-Marc in the doorway (his face, locs, sheer torn "
        "ivory blouse, bottle-green trousers)")
SKEL = ("a real human skeleton dressed in a sharp dark grey business suit, crisp white shirt and a dark tie, like a banker at "
        "a Halloween party")
TAIL = (" Seductive, not explicit: no nudity, no sex; the tension is in the looks, the light, the silk and the lace. Real skin, "
        "real lace and crystals catching the candlelight; a real film still, 35mm, photoreal, dark and beautiful, wide frame, "
        "never a game or a cartoon, no text.")

S3 = (f"{KEEP}. In the half-open wardrobe, in the crimson light among the hanging dresses, stands {SKEL}, its hands in its "
      "trouser pockets, watching the bed. Mila lies back on the sheets looking up; Kira stands tall at the foot of the bed on "
      f"her high heels, one hand on the bedpost, looking down at her. {KIRA}." + TAIL)
S4 = (f"{KEEP}; Ule leans forward in the armchair, Jean-Marc steps in from the doorway. The wardrobe doors are flung wide. Kira "
      f"has pulled out {SKEL} and holds it up before her by its lapels like a dance partner, its skull at her shoulder, turning "
      "it toward Ule and Jean-Marc to show it to them, a mocking smile on her lips; one small bone already falling from its "
      f"sleeve. Mila laughs on the bed behind her. {KIRA}." + TAIL)

IMAGES = {
    'mk8a3': {'refs': ['mk8a1', 'mk11a46'], 'prompt': S3,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a v2: Kira extravagant lingerie, heels, long ribbon; suited skeleton watches"},
    'mk8a4': {'refs': ['mk8a1', 'mk11a46'], 'prompt': S4,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a v2: Kira shows the suited skeleton to Ule and Jean-Marc"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a3-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
