"""10 Dec 2026, MORTAL KOMBAT: Mila and Jean-Marc filmed, three clips from her stills (plan 10.76).

Her words, 10 Dec between 00:57 and 01:16 UTC (the clock bounds it): "Yes film". Stills: 8b `mk8b4` (her pick, Kira in
look A), 8c `mk8c3`, 14b `mk14b7`. Kling O3 Pro on Venice, 5 s each, $0.77 each (Venice quotes before filming), one take
per shot. If Kling's provider refuses one (it refused 8b in act one), that shot goes to Wan on Venice only after her word.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v59_mila_jean_film.py"""
import json, shutil, sys, time

ALIVE = (" Both women stay exactly themselves the whole time: the same faces, the same clothes (Kira's black waxed lace "
         "gown with the high lace collar and long lace gloves; Mila's gold beaded dress with the gold collar, bangles and "
         "cuff), real bodies, real weight, real wet skin, real rain; a real film, never a game or a cartoon.")
M8B = ("The two women dance against each other like two fighters sparring, in the rain inside the roofless ruin: they "
       "close in, Mila's hand on Kira's shoulder, Kira pushes her off, they break apart and circle each other, wet hair "
       "flying, eyes locked, fierce and laughing; Mila's long leg flashes through the slit of her gold dress as she turns. "
       "The crowd behind surges and dances, the red and gold lights cut through the falling rain. Handheld camera "
       "circling slowly around them." + ALIVE)
M8C = ("On the beat the dancers' raised arms and sharp elbows rise and fall all around Kira, closing in like a ring of "
       "pikes, then opening; in the middle Kira turns slowly on the spot, her head falls back, her eyes close, the "
       "honey-gold light pours down over her throat and shoulders; Mila dances close behind her, gold flashing at her "
       "wrists. Rain falls through the light. The camera holds just above their shoulders, moving with the crowd." + ALIVE)
M14B = ("Dawn on the old stone steps above the bay, steam rising from the wet stone, the city across the water. Kira, "
        "sitting in the foreground, slowly rises to her feet without a word, turns, and walks away out of the frame, her "
        "black lace gown trailing on the wet steps. Mila and Jean-Marc keep coming up the steps hand in hand, laughing "
        "with each other, reach the step where she sat and sink down onto it together, her head on his shoulder. The "
        "camera stays with them, still and calm. Jean-Marc stays exactly himself: his face, locs, sheer torn ivory "
        "blouse, bottle-green silk trousers." + ALIVE)

SHOTS = {
    'vmk8b2': {'start': 'mk8b4', 'motion': M8B, 'note': '10 Dec 2026 MORTAL KOMBAT 8b: Kira (look A) and Mila spar-dance in the ruin club'},
    'vmk8c2': {'start': 'mk8c3', 'motion': M8C, 'note': '10 Dec 2026 MORTAL KOMBAT 8c: the ring of raised arms around Kira, Mila behind her'},
    'vmk14b3': {'start': 'mk14b7', 'motion': M14B, 'note': '10 Dec 2026 MORTAL KOMBAT 14b: Kira rises and leaves; Mila and Jean-Marc take her place'},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b2v-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in SHOTS.items():
        plan['shots'][k] = {'engine': 'venice', 'duration': 5, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
