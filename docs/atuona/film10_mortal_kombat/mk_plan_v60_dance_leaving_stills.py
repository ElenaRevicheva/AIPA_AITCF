"""10 Dec 2026, MORTAL KOMBAT: the two extra shots she asked for, stills first (plan 10.78).

Her words, 10 Dec between 02:25 and 10:44 UTC (the clock bounds it), answering "make both stills for $0.24?":
"Yes. And their full bodies should be shown. Surrealistic stuff around them. Do that".
Earlier: "we should add the dance video shot more seductive one more sexy" and "one more with Jean and mila and we
should show where Kira goes turning her head as she goes and looking at them".

  `mk8b7`  8b, the seductive dance: Kira (look A) and Mila (gold) body to body, FULL figures head to heels, in the
           roofless ruin club; surreal world: rain drops hanging still in the air, a huge low moon through the broken
           roof, bougainvillea growing in mid-air. Image 1 = mk8b4 (her pick), image 2 = Mila's cast portrait.
  `mk14b8` 14b, where Kira goes: full figures; Kira walks away along the old sea wall below the steps and turns her
           head back; Mila and Jean-Marc close together on her step; surreal dawn: moon and sun in one sky, the bay a
           mirror holding the city upside down. Image 1 = mk14b7 (place, all three), image 2 = Mila's cast portrait.
About $0.12 each, Venice seedream-v5-pro-edit. Adult arthouse, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v60_dance_leaving_stills.py"""
import json, shutil, sys, time

KIRA_A = ("Kira (the dark-haired woman): exactly the woman of image 1 in her look: the second-skin floor-length gown of "
          "glossy black waxed lace, almost sheer, over a black satin corset, the high lace collar, long black lace gloves, "
          "a gold cuff, the back bare to the waist; her face, age, pale grey-green eyes, bare natural pale lips with only "
          "clear gloss, long wet black curls")
MILA = ("Mila (the tall pale woman with the long wet platinum hair): her face is exactly the face of image 2, long and "
        "narrow with high cheekbones, pale blue eyes; a supermodel with very long slender legs; her champagne-gold "
        "liquid-metal dress embroidered with gold beads and crystals, sculpted gold leaves at the straps, the slit showing "
        "one long leg, the sculpted gold collar, stacked bangles, a wide cuff, chandelier earrings")
TAIL = (" Both full figures seen whole, head to heels, wide frame. Real wet skin, real lace and metal catching the light; "
        "the surreal things are real too, photographed, never a game or a cartoon. A real film still, 35mm, photoreal, "
        "no text.")

S8B = ("Keep image 1: the same roofless colonial ruin club in the rain at night. Kira and Mila dance body to body, "
       "slow and seductive: hips pressed together, Mila's hand sliding down Kira's waist, Kira's gloved arm around Mila's "
       "neck, their faces almost touching, eyes half closed, rain running down their skin. Surreal around them: the "
       "raindrops hang still in the air around the two like thousands of glass beads, a huge pale moon sits low in the "
       "broken roof, bougainvillea grows out of the empty air and drifts, the crowd behind them soft and dark, red "
       f"light and darkness. {KIRA_A}. {MILA}." + TAIL)
S14B = ("Keep image 1: the same place and Jean-Marc (his face, locs, sheer half-torn antique-ivory silk blouse with "
        "black lace, bottle-green silk trousers, gold chain, ring and hoop), the old stone steps of Panama's old quarter "
        "above the bay at dawn after the rain. Kira walks away from us along the old sea wall below the steps, toward the "
        "bay, her lace train trailing on the wet stone, and turns her head back over her bare shoulder to look up at "
        "them. On her step above, Mila and Jean-Marc sit close, his arm around her, laughing into each other. Surreal "
        "dawn: the setting moon and the rising sun in one grey-rose sky, the bay a still mirror holding the towers of the "
        f"city upside down, mist walking on the water. {KIRA_A}. {MILA}." + TAIL)

IMAGES = {
    'mk8b7': {'refs': ['mk8b4', 'mila'], 'prompt': S8B,
              'note': "10 Dec 2026 MORTAL KOMBAT 8b extra: seductive dance, full figures, surreal (hanging rain, moon)"},
    'mk14b8': {'refs': ['mk14b7', 'mila'], 'prompt': S14B,
               'note': "10 Dec 2026 MORTAL KOMBAT 14b extra: Kira leaves along the sea wall, looks back; surreal dawn"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b7-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
