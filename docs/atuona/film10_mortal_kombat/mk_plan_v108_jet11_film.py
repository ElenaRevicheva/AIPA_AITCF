"""10 Dec 2026, MORTAL KOMBAT: the jet filmed from mkjet11, her pick (plan 10.133).
Her words, with a screenshot of mkjet11 (between 21:46 and 21:50 UTC): "Нет, этот лучше. Сделай на базе этого." Her earlier
note stands: his eyes go from the diamond to the photograph and stay there, never to the camera.
  `vmkjet11` from mkjet11, Kling O3 Pro on Venice, 5 s, $0.77, one take. (vmkjet12 from mkjet12 was already filming.)"""
import json, shutil, sys, time
MOTION = ("Ule sits sprawled in the cream leather seat of his private jet at night, very still. Very slowly he turns the red "
          "diamond on its thin chain in the lamplight, studying it closely, coldly. Then, very slowly, he turns his head and his "
          "eyes leave the diamond and settle on the photograph of the girl with the red ribbon standing in the open auction box "
          "beside him, and stay on it: he weighs her, critically, with the tired, vulgar gaze of a fallen angel; the corner of "
          "his mouth moves only slightly. He never looks at the camera. The camera pushes in very slowly. The whiskey glints on "
          "the table. The same face and curly hair the whole time. A real man, real skin, a real 35mm film, never CGI.")
SHOTS = {'vmkjet11': {'engine': 'venice', 'duration': 5, 'start': 'mkjet11', 'motion': MOTION,
                      'note': "10 Dec 2026 MORTAL KOMBAT: Ule Glensdagen studies the diamond, then the photo (Kling)"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-vjet11-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in SHOTS.items(): plan['shots'][k] = v
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
