"""10 Dec 2026, MORTAL KOMBAT 8b: the underground dance filmed from mk8b15 (plan 10.125).
Her yes (between 21:06 and 21:10 UTC): "Yes, and film the underground dance." mk8b15 checked on a crop first: Mila in the gold
crystal peep-toe pumps with the ankle strap on both feet, Kira in black patent heels. Wan on Venice, $1.30 (Kling refused the
dances before), one take. Her earlier words for the moves: sharp movements, heads whipping, swinging each other side to side,
more passion, a real modern erotic dance of 2026."""
import json, shutil, sys, time
MOTION = ("The two women dance a fierce, passionate modern erotic dance in the underground club: sharp, sudden jerks of the "
          "body, heads whipping back so their hair flies, the dark-haired woman swings the blonde from side to side by the waist, "
          "they snap together hip to hip and pull apart, a hand sliding up a thigh, then crash together again; the long red "
          "ribbon on the dark-haired woman's arm whips through the air. Their heels strike the wet concrete, the red and cyan "
          "haze swirls, the crowd moves in the dark behind. Both stay seen whole, head to heels; the same faces, dresses and "
          "shoes the whole time. Real bodies, real weight, a real 35mm film, underground arthouse, not a music video, never CGI.")
SHOTS = {'vmk8b15': {'engine': 'venice', 'duration': 5, 'start': 'mk8b15', 'motion': MOTION,
                     'note': '10 Dec 2026 MORTAL KOMBAT 8b: the underground dance, Mila in the crystal pumps (Wan)'}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-v8b15-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in SHOTS.items(): plan['shots'][k] = v
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
