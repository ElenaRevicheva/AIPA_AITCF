"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4c/4d: the statues made expressive, real people in stone, the world alive.

Her words, 9 Dec between 18:46 and 18:49 UTC (the clock bounds it): "And please make these statues more more expressive. Now that it's just looking like a
toys of Ken and Barbie. These should be statues of real people, uh, not like dolls standing. More human looking statues.
And we clearly should see the rain, leave rain is falling, and everything else is live."

mk11a34 (and mk11a29, mk11a31 before it) were edits of one frame, so every one kept the same stiff standing pose: dolls.
New composition -> the two cast portraits ONLY (10.46), the whole picture in words: `mk11a36`, the two frozen MID-RUN,
leaning toward each other, carved like a master sculptor's work (real anatomy, tension, motion caught in stone), the
faces longing turning to fear, the hands reaching and apart; heavy visible rain; around them the city alive. mk11a35 (the
crash still, not made yet) and vmk11a23 (the statues clip) now start from mk11a36.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v48b_shot11a_statues_alive.py"""
import json, shutil, sys, time
from mk_plan_v41_shot11a_run_cut import PLACE
from mk_plan_v47_shot11a_cut_statues_crash import REAL

STILL = (f"{PLACE}. In the middle of the wet lane stand two life-size statues of real people, carved from weathered grey "
         f"limestone by a great sculptor, frozen in the middle of running to each other, a metre apart: a woman and a man "
         f"caught mid-stride, each leaning hard toward the other, one foot pushing off the ground, the body stretched forward, "
         f"one arm reaching out to the other, the stone fingers spread, the two hands a palm's width apart, never touching. "
         f"Real human anatomy in the stone: tendons in the necks and wrists, muscles in the calves and shoulders, the ribs "
         f"under the thin carved dress, the creases of the jacket pulled by the movement. The motion is caught in stone: her "
         f"long curls carved flying back from her face, the long cords of her very short dress carved swinging out, her long "
         f"grape-cluster earrings carved swinging; his long hair and his open dinner jacket carved flying back, the loose tie "
         f"carved in the air. Their carved faces: the woman is the woman of image 1, her face and age exactly, her straight "
         f"brows, high cheekbones, full mouth, strong jaw; the man is the man of image 2, his face exactly, his short beard; "
         f"on both faces longing turning into fear, eyes wide, lips parted, looking into each other's eyes. ONE bright red "
         f"silk ribbon, real silk, knotted around her stone left upper arm, the only colour, its ends lifting in the wind. "
         f"The stone is real: wet, matte, cracked, darker where the rain soaks it, a little moss in a crack. Heavy tropical "
         f"rain, clearly visible, long bright streaks in the headlights, splashing on the stone and the road. Everything "
         f"around them is alive: in the far lanes cars drive past with their lights streaking, behind them stopped cars with "
         f"wipers going and drivers' silhouettes, water running in the gutters, a burgundy coat lying on the wet road. The "
         f"camera low, at the height of their reaching hands, a wide lens. Reference images: image 1 = kira, image 2 = ule. "
         f"{REAL}")
MOTION = ("Real life, a real night street. The two statues are stone and stay perfectly still: nothing on them moves, their "
          "stone hands never move and never meet. Everything around them lives: heavy rain falls hard, clearly visible, "
          "splashing on the stone and running down the carved faces and fingers; cars drive past in the far lanes, their "
          "lights streaking; the stopped cars' wipers go; water runs in the gutters; the one red silk ribbon on her stone arm "
          "flutters in the wind. The camera moves very slowly closer, at the height of their hands. No text.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a36' in plan['images']: sys.exit('mk11a36 already in plan.json, nothing written')
    import os
    if os.path.exists('img/mk11a35.jpg'): sys.exit('mk11a35 already made, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a36-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a36'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira', 'ule'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c: expressive statues frozen mid-run, heavy rain, the city alive; portraits only'}
    l = plan['images']['mk11a35']
    l['refs'] = ['mk11a36', 'mk11a20']
    l['prompt'] = l['prompt'].replace('image 1 = mk11a34', 'image 1 = mk11a36').replace(
        'statues of image 1 standing apart in the lane, their stone hands far apart',
        'statues of image 1 frozen mid-run in the lane, leaning toward each other, their stone hands apart')
    assert 'mk11a36' in l['prompt'] and 'frozen mid-run' in l['prompt']
    s = plan['shots']['vmk11a23']; s['start'] = 'mk11a36'; s['motion'] = MOTION
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a36; mk11a35 and vmk11a23 now from it;', len(STILL), 'characters')
