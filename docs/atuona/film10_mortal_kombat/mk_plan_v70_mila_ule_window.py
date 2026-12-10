"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: mk8a11 remade on her notes (plan 10.93).

Her words, 10 Dec between 14:10 and 14:16 UTC: "no. remake still. Ule and Mila are sitting too close to the bed. Mila's shoes
are not sexy no high heels, no Prada extravagance. Mila's face is not Mila's face. legs are not super model long, Ule should
not open his mouth just lean his lips toward Mila neck with hands on her leg - correct it all". Her yes to the remake.

  `mk8a12`  Kira, Jean-Marc, the skeleton and the room as in mk8a11; Mila and Ule REDRAWN far from the bed, in the armchair
            by the rainy window: Mila (her own face, from her cast portrait) on one of his knees, supermodel legs whole down
            to extravagant very high Prada-style heels; Ule, mouth closed, leans his lips toward her neck, hands on her leg.
Image 1 = mk8a11 (room, Kira, Jean-Marc, skeleton), image 2 = mila (her cast portrait, her face), image 3 = mk12b3 (Ule's
approved face and look). About $0.117, Venice seedream-v5-pro-edit. Adult arthouse, sensual, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v70_mila_ule_window.py"""
import json, shutil, sys, time

PROMPT = ("Keep from image 1 only: the dark luxury hotel suite, its light, the tuxedo skeleton with champagne in the crimson "
          "wardrobe, and Kira and Jean-Marc exactly as they are at the foot of the bed on the right (Kira standing on clear "
          "platform heels, ONE red ribbon on her upper arm, her heel on Jean-Marc lying at the foot of the bed). REDRAW Mila "
          "and Ule completely, FAR from the bed: across the room on the far left, against the tall rainy window with the city "
          "lights, with empty dark floor between them and the bed. Ule (exactly the man of image 3: his face, midnight-blue "
          "silk-velvet jacket, ivory shirt open, loose black tie, gold cross) sits in a deep velvet armchair; his mouth is "
          "CLOSED, he leans his lips slowly toward Mila's neck, almost touching it, eyes half closed, full of desire; both of "
          "his hands rest on her bare thigh and knee. Mila (her face is EXACTLY the face of image 2: long and narrow, high "
          "cheekbones, pale blue eyes, a cool quiet look; long platinum hair; gold silk and lace lingerie, sculpted gold "
          "collar, stacked bangles, chandelier earrings) sits on ONE of his knees, upright, turned toward the camera, her "
          "head tilted to give him her neck, her eyes on Kira; she is a supermodel with extraordinarily long slender legs, "
          "crossed and stretched out long, seen whole from hip to toe; on her feet extravagant runway heels like Prada couture: "
          "very high 12 cm pointed stiletto sandals in gold metallic leather with crystal-embellished straps around the ankle "
          "and a sculpted gold heel. Sensual underground arthouse, not explicit: no sex act. Real skin, silk, velvet and "
          "crystals in the candlelight; a real film still, 35mm, photoreal, wide frame, never a game or a cartoon, no text.")

IMAGES = {
    'mk8a12': {'refs': ['mk8a11', 'mila', 'mk12b3'], 'prompt': PROMPT,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a v9: Mila and Ule by the window far from the bed, Mila's own face, supermodel legs, Prada heels, Ule's lips to her neck"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a12-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
