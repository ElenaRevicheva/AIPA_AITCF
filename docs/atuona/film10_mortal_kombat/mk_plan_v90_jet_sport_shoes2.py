"""10 Dec 2026, MORTAL KOMBAT: Ule's jet (fourth take) and the dance shoes (again), on her notes (plan 10.112).
Her words, between 19:48 and 19:52 UTC. On mk8b10: "Кира находится в разных туфлях. Вот именно такая золотая туфля должна быть на
Миле. А Кирины черные туфли вполне подходящие". mk8b11 still left one gold shoe on Kira's foot (checked, not sent): the edit
keeps what it is given, so this take starts again from mk8b8 (Kira's black platforms right on both feet) and changes only Mila's.
On mkjet3: "может быть, на Уле лучше одеть спортивную классику [sporty classic] ... Посмотри последние тренды ... Уля опять смотрит
не на бриллиант, а куда-то в сторону. Он должен смотреть на бриллианты, на фотографию этой девочки. А это опять не Уля ... некрасивый
мужчина. И он должен сидеть расслабленно, вульгарно". FW26 (searched 10 Dec): sporty tailoring - a technical tracksuit worn with
a structured overcoat (Harrods), the luxury technical tracksuit as the new casual uniform (The Impression).
  `mkjet4`  on nano-banana-pro-edit ($0.23): the faces of seedream kept drifting from his portrait three times; this engine
            holds a face from its references better. Image 1 = ule, 2 = mk12b3, 3 = girl018, 4 = mkjet2 (cabin, diamond).
  `mk8b12`  seedream ($0.117): image 1 = mk8b8, 2 = mk8b10 (the gold crystal T-strap design), 3 = mila.
Run on Oracle in ~/atuona-film9: python3 mk_plan_v90_jet_sport_shoes2.py, then node gen.mjs image <id>"""
import json, shutil, sys, time
JET = ("A real photograph from a film of a living man, natural skin, not painted, not CGI. The man is EXACTLY the man of images "
       "1 and 2: his own handsome face, piercing pale blue eyes, lean rugged face, sharp cheekbones, light stubble, long "
       "dark-blond hair slicked back, his age. He sits alone at night in the wide luxury private-jet lounge of image 4 (walnut, "
       "gold, cream leather, the black night windows). He wears sporty classic luxury of this season: a black silk-trimmed "
       "technical tracksuit jacket open over a white T-shirt, a camel cashmere overcoat thrown over the armchair, expensive "
       "white sneakers, a heavy gold watch. He sprawls in the cream leather armchair, relaxed and vulgar: legs wide apart, one "
       "sneaker up on the walnut table, slouched low. On the table the open black auction-house box with the printed lot "
       "photograph of the young woman of image 3 inside the lid. He dangles the thin platinum chain with the one enormous "
       "blood-red diamond of image 4 from his fingers and looks down at the diamond and at the girl's photograph, his eyes on "
       "them, not at the camera; his face full of extreme cold irony, a bitter half smile. Warm low cabin light, deep shadows, "
       "35mm film grain, photoreal, wide 16:9 frame, no text.")
SHOES = ("Keep image 1 exactly: the raw concrete underground club, the red and cyan haze, the crowd, the light, both women, their "
         "faces (the blonde exactly as image 3), their gowns, their pose, and the dark-haired woman's black patent platform "
         "stilettos on both of her feet, unchanged. Change only the platinum-blonde woman's shoes: on both of her feet the gold "
         "crystal-covered T-strap stilettos with fine ankle straps exactly as worn in image 2; no rope, no laces. Each woman in "
         "one matching pair. Both seen whole, head to heels, the shoes clear on the wet concrete. A real film still, 35mm grain, "
         "photoreal, wide 16:9 frame, no text.")
IMAGES = {
    'mkjet4': {'refs': ['ule', 'mk12b3', 'girl018', 'mkjet2'], 'prompt': JET, 'vmodel': 'nano-banana-pro-edit',
               'note': "10 Dec 2026 MORTAL KOMBAT: Ule (own face) sprawled in his jet in sporty luxury, eyes on the red diamond and the girl's photo"},
    'mk8b12': {'refs': ['mk8b8', 'mk8b10', 'mila'], 'prompt': SHOES, 'vmodel': 'seedream-v5-pro-edit',
               'note': "10 Dec 2026 MORTAL KOMBAT 8b underground dance: Mila gold crystal T-straps both feet, Kira black platforms both feet"},
}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet4-8b12-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
