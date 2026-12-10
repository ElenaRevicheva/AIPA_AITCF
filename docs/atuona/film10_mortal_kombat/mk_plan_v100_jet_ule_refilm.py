"""10 Dec 2026, MORTAL KOMBAT: Ule's jet refilmed with his portrait as the face reference (plan 10.123).
Her words (between 20:47 and 20:53 UTC): "the video with Ule is fine, I like it. Only it should be slower. He must study this
diamond very closely ... the face is not Ule, it should be more beautiful ... this shot must be philosophically meaningful: how
closely he studies the diamond, how he moves his eyes to the photo of the girl, critically weighing how worthy they are of each
other. She is his new victim ... he must be a handsome man"; then "the jet video must be remade: a beautiful sexy Ule, studying
the diamond very closely, then looking at the photo, weighing critically, a very thoughtful, very ironic, very mature look ... a
handsome man ... the very best super shot."
  `vmkjet6r`  from mkjet6q, Replicate Kling v3 omni pro, refs ule (portrait) + mkjet6q, 5 s, $1.12, one take (as Kira's
              vmk11a35 on 9 Dec). Then 2x slower on the laptop, free."""
import json, shutil, sys, time
MOTION = ("A handsome, mature, magnetic man with exactly the face of the reference portrait: strong jaw, light stubble, swept-back "
          "blond hair, clear eyes. He sprawls at ease on the cream leather sofa of the private jet at night, black silk tracksuit "
          "and overcoat, black sneakers on the table. Very slowly he raises the thin chain and holds the one enormous red diamond "
          "close to his eyes, turning it a little in the soft cabin light, studying it with total, cold attention, as a "
          "connoisseur studies a jewel. Then, very slowly, without moving his head, his eyes leave the diamond and settle on "
          "the photograph of the girl with the red ribbon in the open box; he weighs her coolly, critically, as if deciding "
          "whether she is worthy of the stone; a slow, thoughtful, deeply ironic half smile. Very little movement, every "
          "gesture slow and deliberate. The camera barely moves, a very slow push-in, his face clear and the same from the "
          "first frame to the last. Clouds sliding past the black windows. A real man, real skin, a real 35mm film, never CGI.")
SHOTS = {'vmkjet6r': {'start': 'mkjet6q', 'engine': 'kling', 'mode': 'pro', 'refs': ['ule', 'mkjet6q'], 'duration': 5,
                      'motion': MOTION, 'note': "10 Dec 2026 MORTAL KOMBAT: Ule's jet refilmed, his portrait as reference (Replicate)"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    if 'ule' not in plan['images'] and not __import__('os').path.exists('img/ule.jpg'): sys.exit('no ule portrait')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet6r-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in SHOTS.items(): plan['shots'][k] = v
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
