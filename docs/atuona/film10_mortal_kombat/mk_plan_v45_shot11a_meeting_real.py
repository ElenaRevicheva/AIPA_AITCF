"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4c again: the meeting with real human weight.

Her words, 9 Dec about 17:40 UTC, on my proposal (the stone as real old wet limestone, legs heavy like wading through wet
cement, eyes on each other, plain human fear, hands a finger's width apart): "Yes, you should redo. Please do that."
Her rule of 17:32-17:35 UTC: "максимально human realistically ... real humans", never cartoon, Star Wars or a toy game.

What was wrong in `vmk11a15`: their hands met and held, both looked down at the hands, a pale mist rose at her hips. So
`vmk11a16` starts from the same frame `mk11a28` (long cords, stone at the knees) and the action names those three
things as what must not happen. Kling O3 Pro, 5 s, $0.77.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v45_shot11a_meeting_real.py   (adds vmk11a16; then film it)"""
import json, shutil, sys, time

FILM = {'start': 'mk11a28', 'engine': 'venice', 'duration': 5,
        'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c again: the meeting, real human weight, hands never touch',
        'motion': ("Real life, filmed like a real drama with a high-speed camera: true slow motion, a real man and a real woman, "
                   "real skin, real rain; nothing of fantasy, of a cartoon or of a game. Night, heavy rain on the highway "
                   "bridge; the camera moves slowly closer to them at chest height. Seconds 0 to 2: the last step toward each "
                   "other; their legs are heavy and stiff, like wading through wet cement, every step harder; they still smile, "
                   "eyes locked on each other, arms reaching. Seconds 2 to 4: the grey stone on their legs, real old wet "
                   "limestone, matte and rough with rain running over it, slowly creeps up over their thighs and hips; their "
                   "feet will not lift any more; the smiles go, they do not understand. Seconds 4 to 5: the stone reaches their "
                   "waists; their hands stay a finger's width apart and never touch; quiet human fear, the breath caught, the "
                   "eyes wet and wide, lips parted, still looking into each other's eyes. Their heads stay up and their eyes "
                   "stay on each other's faces the whole time: they never look down at their hands or legs. Their hands never "
                   "meet, never hold. No mist, no smoke, no dust, no particles, no glow: only stone, rain and skin. The same two "
                   "people from the first frame to the last: her face bare with only clear gloss, her curls, the long "
                   "earrings, the long silver cords, the red ribbon; his face, hair and clothes. No text.")}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk11a16' in plan['shots']: sys.exit('vmk11a16 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-v45-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a16'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a16;', len(FILM['motion']), 'characters')
