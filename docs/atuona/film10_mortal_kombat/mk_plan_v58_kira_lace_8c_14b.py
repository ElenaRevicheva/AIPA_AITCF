"""10 Dec 2026, MORTAL KOMBAT: Kira's new look A (black waxed lace) chosen; 8c and 14b made again in it (plan 10.75).

Her words, 10 Dec between 00:54 and 00:55 UTC (the clock bounds it), with a screenshot of `mk8b4` (look A): "This one".
So Kira's look for the revue and the dawn is A: a second-skin gown of glossy black waxed lace over a black satin corset,
a high lace collar, long black lace gloves, bare back. 8b = `mk8b4` (her pick).

  `mk8c3`  8c in look A: image 1 = mk8c2 (the scene), image 2 = mk8b4 (Kira's look A, Mila's dress), image 3 = Mila's
           cast portrait (her face); Mila's long legs.
  `mk14b7` 14b built fresh from Jean-Marc's approved still mk14b4 (the place, him), Mila's cast portrait as her face
           (`mk14b6`, which kept mk14b5 as image 1, held the wrong face), mk8b4 for Kira's look A and Mila's dress.
About $0.12 each, Venice seedream-v5-pro-edit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v58_kira_lace_8c_14b.py"""
import json, shutil, sys, time

KIRA_A = ("Kira (the dark-haired woman): exactly the woman of image 2 in her look: the second-skin floor-length gown of "
          "glossy black waxed lace, almost sheer, over a black satin corset, the high lace collar at her throat, long black "
          "lace gloves above the elbow, a gold cuff, the back bare to the waist; her face, age, pale grey-green eyes, bare "
          "natural pale lips with only clear gloss, long wet black curls")
MILA = ("Mila (the tall pale woman with the long wet platinum hair): her face is exactly the face of image 3, long and "
        "narrow with high cheekbones, pale blue eyes, a closed quiet smile; a supermodel with very long slender legs; her "
        "champagne-gold liquid-metal dress embroidered with gold beads and crystals, sculpted gold leaves at the straps, "
        "the slit showing one long leg, the sculpted gold collar, stacked bangles, a wide cuff, chandelier earrings, as "
        "in image 2")
TAIL = " Real wet skin, real lace and metal catching the light. A real film still, 35mm, photoreal, no text."

S8C = ("Keep image 1: the same roofless colonial ruin club in the rain at night, the same camera from just above her "
       "shoulders, Kira in the middle of the crowd, head thrown back, eyes closed, the dancers' raised arms and sharp "
       "elbows closing in around her from every side like a ring of pikes, one warm honey-gold light pouring down onto "
       f"her throat and shoulders, red and darkness around; Mila close behind her among the raised arms. {KIRA_A}. "
       f"{MILA}." + TAIL)
S14B = ("Image 1 is the place and Jean-Marc: keep his face, locs, sheer half-torn antique-ivory silk blouse with black "
        "lace, bottle-green silk trousers, gold chain, ring and hoop, and the place: the old stone steps of Panama's old "
        "quarter above the bay, the peeling wall with bougainvillea, royal palms, the towers of the city across the water. "
        "Dawn after the rain: grey-blue first light, wet stone, steam rising. Full figures: at the side in the foreground "
        "Kira rises from the step where she sat, calm, not looking at them; coming down the steps toward her, hand in "
        f"hand, wet and laughing with each other, Mila and Jean-Marc. {KIRA_A}. {MILA}." + TAIL)

IMAGES = {
    'mk8c3': {'refs': ['mk8c2', 'mk8b4', 'mila'], 'prompt': S8C,
              'note': "10 Dec 2026 MORTAL KOMBAT 8c: Kira in look A (black waxed lace) in the ring of raised arms; Mila's face"},
    'mk14b7': {'refs': ['mk14b4', 'mk8b4', 'mila'], 'prompt': S14B,
               'note': "10 Dec 2026 MORTAL KOMBAT 14b: from Jean-Marc's mk14b4; Mila's own face; Kira in look A"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8c3-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
