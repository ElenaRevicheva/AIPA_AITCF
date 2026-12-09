"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: the start still for a take that ends on her approved still mk11a46.

Her words, 9 Dec between 21:06 and 21:12 UTC (the clock bounds it), on vmk11a40: "Right now it is even worse ... Кира
вообще фактически не бежит на этом видеошоте. Она просто скидывает пальто, и на ее руке появляется просто надетая серая
перчатка из глины. Ну давай все-таки сделаем то, что я прошу. Кира должна бежать в пальто, с нее должно медленно спадать
пальто, открывать ее плечи, появляться вот эта красная ленточка. Бюст должен быть виден. И в принципе он сейчас уже сделан
хорошо. Просто пальто должно спадать, и у нее руки не будут выглядеть спринтерски торчащими. Ну, давай сделаем это
все-таки. Но это же мы должны наконец сделать этот шот, потому что мы должны уже делать шот с Милой и Жаном."

Kling v3 omni (gen.mjs `kling`) takes an end frame. `mk11a47` = mk11a45 (coat on her shoulders, open at the front) with the
ribbon taken off the sleeve and nothing else changed: the start; the end = mk11a46 (her approved still). $0.11. Shown to
her before filming (10.63).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v52d_shot11a_kira_start.py"""
import json, shutil, sys, time

STILL = ("Keep image 1 exactly, pixel for pixel wherever possible: the same woman, the same face, the same age, the same bare "
         "natural pale lips, the same curls, earrings, satin bodice, mesh skirt and cords, the same bust, the same burgundy coat "
         "worn on her shoulders and open at the front, the same arms, hands, legs, heels, run, place, light, rain and camera. "
         "Change only this: remove the red ribbon from the coat sleeve completely; the coat sleeve is plain burgundy wool; no "
         "ribbon is visible anywhere in the picture.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a47' in plan['images']: sys.exit('mk11a47 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a47-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a47'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a45'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: start still, the coat on her shoulders, no ribbon visible'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a47 (not made)')
