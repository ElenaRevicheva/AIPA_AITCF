"""10 Dec 2026, MORTAL KOMBAT, Mila and Jean-Marc: the three stills of the approved plan (10.71), shown before any filming.

Her words, between 23:40 (9 Dec) and 00:10 UTC (10 Dec) (the clock bounds it): "Yes, I totally approve Mila, the gold
liquid metal dress in the ruined club in the rain, Jean-Marc, the sheer torn ivory blues and green silk trousers on the
steps above the bay. Yes, I like it. But Mila should wear bracelets, necklaces, also earrings, something too. And this
golden middle dress as well should be decorated, not just, it should be decorated. So dive into the latest trends as
well, 2026 most luxurious night dresses."

The trends read (10 Dec): gold is the season's defining metallic, head to toe, beyond hardware (Apparel Resources, gold
rush AW26); sculptural, three-dimensional embellishment returns in couture (TheWed, Paris haute couture spring 2026);
liquid metallics are the evening look of 2026; jewellery = ONE big chunky statement necklace or collar (Who What Wear,
fall 2026 jewellery: Chanel, Chloe, Saint Laurent), stacked cuffs. So Mila's approved dress keeps its cut and gains a
couture embroidery of gold beads and crystals, sculpted gold leaves at the straps; a sculpted gold collar, stacked
bangles and a wide cuff, long chandelier earrings, chains down her bare back.

  `mk8b3`  8b "in this unhinged review": Kira and Mila spar-dance in Mila's ruin club in the rain (refs mk8b2, mk1a3, mk11a37)
  `mk8c2`  8c "they drive their bones like pikes": Kira in the crowd's raised arms, Mila among them (refs mk8b3, mk11a37)
  `mk14b5` 14b "for other fanatical lovers of Hiva Oa": dawn on Jean-Marc's steps; Kira rising, Mila and Jean-Marc coming
           down hand in hand (refs mk14b4, mk8b3, mk11a37)
About $0.11 each, Venice seedream-v5-pro-edit; made one after another (8c and 14b take Mila from mk8b3).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v56_mila_jean_stills.py"""
import json, shutil, sys, time

MILA = ("Mila (the tall pale woman with the long wet platinum hair): her floor-length champagne-gold liquid-metal dress, "
        "open back, thigh slit, now couture: a dense hand embroidery of tiny gold beads and clear crystals pouring down "
        "from the neckline over the bodice like drops of molten gold, thinning toward the hem, and small sculpted gold "
        "leaves rising at the shoulder straps; around her throat ONE big sculpted gold collar necklace; stacked gold bangles "
        "and a wide hammered gold cuff on both wrists; long gold chandelier earrings with crystal drops; fine gold chains "
        "falling down her bare back; barefoot")
KIRA = ("Kira (the dark-haired woman): her own face and age from the face image, pale grey-green eyes, bare natural pale "
        "lips with only clear gloss, never red; long wet black curls; her floor-length liquid black satin gown slit to the "
        "hip, the sheer silk sailor's striped top over it, gold chains and hoops; barefoot")

S8B = ("Image 1 is the place and Mila; image 2 is Kira's dress; image 3 is Kira's face. Keep image 1's place: the roofless "
       "colonial ruin in Panama's old quarter used as an underground club at night, the strangler fig on the old stone wall, "
       "the downpour falling in through the open roof, red and gold lights cutting the rain, the dancing crowd behind. "
       "In front, full figures, two women dance against each other like two fighters sparring: close, almost touching, "
       "one hand on the other's shoulder, the other hand raised, wet hair flying, eyes locked, fierce and laughing. "
       f"{MILA}. {KIRA}. Real wet skin, real silk and metal catching the light, rain in the air. A real film still, 35mm, "
       "photoreal, no text.")
S8C = ("Image 1 is the place, Mila and Kira's look; image 2 is Kira's face. The same roofless colonial ruin club in the "
       "rain at night. Seen from just above her shoulders: Kira in the middle of the crowd, head thrown back, eyes "
       "closed, wet; around her the dancers' raised arms and sharp elbows close in from every side like a ring of pikes; "
       "one warm honey-gold light pours down from above onto her throat and shoulders, the rest in red and darkness; "
       "Mila among the raised arms, close behind her, her gold collar and bangles flashing. "
       f"{KIRA}. {MILA}. Real wet skin, rain in the light. A real film still, 35mm, photoreal, no text.")
S14B = ("Image 1 is the place and Jean-Marc; image 2 is Mila; image 3 is Kira's face. Keep image 1's place: the old stone "
        "steps of Panama's old quarter above the bay, peeling wall with bougainvillea, royal palms, the towers of the city "
        "across the water. Dawn after the rain: grey-blue first light, wet stone, steam rising. Kira, in the foreground at "
        "the side, rising from the step where she sat, calm, not looking at them. Coming down the steps toward her, "
        "hand in hand, wet and laughing with each other: Mila and Jean-Marc. Jean-Marc as in image 1: his face and "
        "locs, the sheer half-torn antique-ivory silk blouse with black lace, bottle-green silk trousers, gold chain, ring "
        f"and hoop. {MILA}. {KIRA}. Full figures, real skin, real cloth, a real film still, 35mm, photoreal, no text.")

IMAGES = {
    'mk8b3': {'refs': ['mk8b2', 'mk1a3', 'mk11a37'], 'prompt': S8B,
              'note': '10 Dec 2026 MORTAL KOMBAT 8b: Kira and Mila spar-dance in the ruin club; Mila decorated (2026 couture gold)'},
    'mk8c2': {'refs': ['mk8b3', 'mk11a37'], 'prompt': S8C,
              'note': '10 Dec 2026 MORTAL KOMBAT 8c: Kira inside the ring of raised arms, Mila among them'},
    'mk14b5': {'refs': ['mk14b4', 'mk8b3', 'mk11a37'], 'prompt': S14B,
               'note': '10 Dec 2026 MORTAL KOMBAT 14b: dawn on the steps; Kira rising, Mila and Jean-Marc coming down hand in hand'},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b3-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
