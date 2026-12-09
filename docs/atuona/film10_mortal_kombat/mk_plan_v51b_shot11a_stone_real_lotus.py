"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4: back to her approved stone statues; a real Lotus; Kira with fresh refs.

Her words, 9 Dec between 20:22 and 20:23 UTC (the clock bounds it), on mk11a36 shown again: "Yes, this still is better.
It's okay. And clothes should not move on the stones. So everything is from stone. It should be crashed by a live lotus
car, not by toyish lotus, but by a live real lotus car. So everything should be real, not like in a computer game."

v51 failed and cost nothing: Seedance refused the Kira start frame ("flagged as sensitive", E005: final, no Seedance for
Kira); the Kling take failed on an expired Replicate file link stored for the `kira` portrait in uploads.json (404). The
cache is not touched: `vmk11a37` uses refs mk11a37 (her approved face, one ribbon, no coat) + mk11a41, both uploaded fresh.

  `vmk11a38` the stone statues from mk11a36 (her approved still), Kling O3 Pro on Venice: everything stone, nothing moves.
  `vmk11a39` the crash from mk11a35 (the real black Lotus behind her approved statues), Seedance 2.5 on Replicate.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v51b_shot11a_stone_real_lotus.py"""
import json, shutil, sys, time
from mk_plan_v50_shot11a_marble_crash import STILL_MOTION as SM, CRASH as CR
from mk_plan_v51_shot11a_kira_refs import MOTION as KIRA

STONE_MOTION = SM.replace('white marble statues', 'grey stone statues').replace('are marble and', 'are stone and').replace(
    'splashing on the marble', 'splashing on the stone').replace('her marble arm', 'her stone arm')
STONE_MOTION = STONE_MOTION.replace("Real life, a real night street.", "Real life, a real night street. Everything on the statues is "
                                    "stone: the dress, the hair, the jacket and the tie are carved stone, not cloth.")
CRASH = CR.replace('white marble statues', 'grey stone statues').replace('the marble explodes like real marble struck by a car',
    'the stone explodes like real stone struck by a car').replace('sharp angular white shards', 'sharp angular grey stone shards'
    ).replace('fine white marble dust', 'fine grey stone dust').replace('white marble fragments', 'grey stone fragments')
CRASH = CRASH.replace("Seconds 0 to 1: the empty black Lotus", "The black Lotus is a real car filmed on a real street: real metal, "
                      "real glass, real reflections of the city lights, real weight on its wheels, spray from real tyres; "
                      "nothing like a toy or a computer game. Seconds 0 to 1: the empty black Lotus")
for t in ('grey stone statues', 'carved stone, not cloth'): assert t in STONE_MOTION, t
for t in ('grey stone shards', 'grey stone dust', 'real metal'): assert t in CRASH, t
assert 'marble' not in STONE_MOTION and 'marble' not in CRASH

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    vids = ('vmk11a37', 'vmk11a38', 'vmk11a39')
    if any(k in plan['shots'] for k in vids): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a37v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a37'] = {'start': 'mk11a41', 'engine': 'kling', 'mode': 'pro', 'refs': ['mk11a37', 'mk11a41'], 'duration': 5,
                                 'motion': KIRA, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: the satin Kira, Kling v3 omni with her approved face as reference (Replicate)'}
    plan['shots']['vmk11a38'] = {'start': 'mk11a36', 'engine': 'venice', 'duration': 5, 'motion': STONE_MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c: her approved stone statues, nothing on them moves'}
    plan['shots']['vmk11a39'] = {'start': 'mk11a35', 'engine': 'seedance', 'duration': 5, 'motion': CRASH,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4d: a real Lotus shatters the stone statues (Seedance 2.5, Replicate)'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', vids, '(not filmed)')
