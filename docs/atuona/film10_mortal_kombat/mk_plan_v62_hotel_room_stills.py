"""10 Dec 2026, MORTAL KOMBAT, stanza 8a as her new scene: the hotel room, the lingerie, death in the wardrobe (plan 10.84).

Her words, 10 Dec between 13:09 and 13:12 UTC: after the dance, a little glitch; Kira and Mila in a luxurious hotel room in
beautiful lingerie, one in stockings and one without; dark, beautiful light, beautiful sheets; "не порно", seduction, no sex
scene; in the room the presence of death, the spirit of death, for her line "Я ломаю скелеты в шкафу, / Достаю их и снова
ломаю, / Ломаю, ломаю". Then, between 13:12 and 13:13 UTC: "Да, и в этой красивой комнате отеля должен присутствовать Уля и
Жан. Обязательно. Как наблюдатель за этой красивой сценой." So her yes to the two stills, with Ule and Jean-Marc as watchers.

  `mk8a1`  the seduction, death watching; Ule and Jean-Marc watch from the dark.
  `mk8a2`  "достаю их и снова ломаю": Kira breaks the skeleton into bone and dust over the sheets; the watchers react.
Image 1 = mk8b7 (Kira in look A and Mila, her approved faces), image 2 = mk12b3 (Ule's approved look and face),
image 3 = mk14b7 (Jean-Marc's approved look and face). About $0.117 each, Venice seedream-v5-pro-edit.
Adult arthouse, never explicit: lingerie, light, faces, hands, sheets; no nudity, no sex.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v62_hotel_room_stills.py"""
import json, shutil, sys, time

ROOM = ("A dark luxury hotel suite high above Panama City at night: floor-to-ceiling windows streaming with rain, the city "
        "towers blurred gold and turquoise behind the glass; a wide low bed with crumpled ivory silk sheets; one warm amber "
        "lamp and a few candles; deep shadows. Against the wall a tall antique wardrobe of dark wood stands half open, "
        "crimson light glowing inside it among hanging evening dresses")
KIRA = ("Kira (the dark-haired woman of image 1): her own face, age, pale grey-green eyes, bare natural pale lips, long "
        "black curls; luxurious black lace lingerie (a black lace balconette bra and high-waisted black lace briefs), black "
        "silk stockings with wide lace tops and a lace garter belt, a thin red silk ribbon tied on her bare upper arm")
MILA = ("Mila (the tall pale woman of image 1 with long platinum hair): her own long narrow face, pale blue eyes; very long "
        "bare legs, no stockings; luxurious champagne-gold silk and lace lingerie (a gold silk slip-camisole edged in lace "
        "and matching briefs), her sculpted gold collar, stacked gold bangles, chandelier earrings")
WATCH = ("In the shadows of the room two men watch the women, still and silent: Ule (exactly the man of image 2: his face, "
         "his midnight-blue silk-velvet dinner jacket, ivory shirt open, black tie pulled loose, gold cross) sits deep in a "
         "velvet armchair by the rainy window, a glass of whisky in his hand, half in darkness; Jean-Marc (exactly the man of "
         "image 3: his face, locs, sheer half-torn antique-ivory silk blouse with black lace, bottle-green silk trousers, gold "
         "chain and hoop) leans in the doorway, his face lit by a candle")
TAIL = (" Seductive, not explicit: no nudity, no sex; the tension is in the looks, the light, the hands and the silk. Real "
        "skin, real lace, real silk catching the candlelight; a real film still, 35mm, photoreal, dark and beautiful, never a "
        "game or a cartoon, no text.")

S1 = (f"{ROOM}. Inside the wardrobe, among the dresses, a real human skeleton in a black evening suit leans in the dark and "
      "watches the bed; its huge shadow falls across the wall and the ceiling, larger than the room. Mila lies back on the "
      "ivory silk sheets, propped on one elbow, looking up; Kira stands at the foot of the bed looking down at her, one "
      f"knee on the sheets. {KIRA}. {MILA}. {WATCH}." + TAIL)
S2 = (f"{ROOM}, its doors now flung wide open. Kira stands before the wardrobe and has just pulled the skeleton in the black "
      "evening suit out by its lapels: it breaks apart in her hands, pale bones and grey dust bursting and falling slowly "
      "like snow over the ivory silk sheets; her face fierce and alive. On the bed behind her Mila kneels in the falling "
      f"dust and laughs, her head thrown back. {KIRA}. {MILA}. {WATCH}; Ule leans forward in the armchair, Jean-Marc's "
      "eyes are wide." + TAIL)

IMAGES = {
    'mk8a1': {'refs': ['mk8b7', 'mk12b3', 'mk14b7'], 'prompt': S1,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a her new scene: hotel room seduction, death in the wardrobe, Ule and Jean-Marc watch"},
    'mk8a2': {'refs': ['mk8b7', 'mk12b3', 'mk14b7'], 'prompt': S2,
              'note': "10 Dec 2026 MORTAL KOMBAT 8a: Kira breaks the skeleton into bone and dust; the watchers react"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a1-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
