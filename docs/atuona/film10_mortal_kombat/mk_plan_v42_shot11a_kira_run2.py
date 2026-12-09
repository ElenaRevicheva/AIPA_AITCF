"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 3b again: Kira's run with HER face, no lipstick.

Her words, 9 Dec about 16:09 UTC, on piece 3 (the cross-cut): "Better, but it is not the face of Kira. Ule is super, but
Kira's face is not her face. And she should not wear red lipstick. No lipstick, how to say it, very, just gloss on her
lips."

So Ule's piece (`vmk11a9`) stays. Kira's piece is made again: `mk11a22` from the kira portrait only (any frame among the
references is copied, 10.46), closer framing (head to hips) so the face is larger and the model has more of it, and the
face kept as bare as the portrait: no lipstick, no visible make-up, natural lips with only clear gloss, her own skin.
The coat slipping and the red ribbon stay (her words of 15:51 UTC). Its action `vmk11a11` is written; NOT filmed until
her word. `mk11a21` and `vmk11a10` are kept, not used.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v42_shot11a_kira_run2.py   (adds the ids; still `node gen.mjs image mk11a22`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v41_shot11a_run_cut import PLACE, WEAR_K, SLOW, END

FACE = ("the woman of image 1, exactly her face, unmistakably her: the same pale grey-green eyes, the same straight dark "
        "brows, the same high cheekbones, the same straight nose, the same full mouth, the same strong jaw, the same age; "
        "her face as bare as in image 1: no lipstick, no visible make-up, natural lips with only clear gloss, her own skin "
        "wet with rain; her own long black curly hair, loose and wet, flying behind her")

STILL = (f"{PLACE}. Running straight toward the lens along the wet lane, between cars that have braked and stopped with "
         f"their headlights blazing: {FACE}, wearing {WEAR_K}. Her arms reach forward; the coat is sliding off her shoulders "
         f"behind her. A real human running gait, upright, head up, the face turned straight to the lens, lit softly by "
         f"headlights from the front: joy, passion, longing, eyes fixed on someone just behind the camera. Framed from the "
         f"head to the hips, the camera close in front of her, a long lens, the background soft: her face large and sharp "
         f"in the frame. The face is exactly the face of image 1. Everything real, like a still from a real film, nothing "
         f"of fantasy, nothing of a game. Reference image: image 1 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the hair, the coat and the rain, the face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

FILM = {'start': 'mk11a22', 'engine': 'venice', 'duration': 5,
        'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 3b again: Kira runs toward him, her face, no lipstick; the coat falls, the red ribbon flies',
        'motion': (f"{SLOW} She runs toward the lens between the stopped cars, in slow motion, a real running gait, covering "
                   f"real ground, never jumping, never in place. Seconds 0 to 3: the open burgundy coat slides down off her "
                   f"shoulders and arms as she runs; seconds 3 to 5: it falls away behind her onto the wet road, and the long "
                   f"red satin ribbon on her bare arm flies free and ripples in the wind; her curls swing. Her face stays "
                   f"exactly the same face, bare, no lipstick, only clear gloss on her lips, from the first frame to the last; "
                   f"the same curls, dress and red ribbon. {END}")}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a22' in plan['images'] or 'vmk11a11' in plan['shots']: sys.exit('mk11a22 / vmk11a11 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a22-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a22'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 3b again: Kira running, her face, bare, clear gloss only; own portrait only'}
    plan['shots']['vmk11a11'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a22 and vmk11a11 (not filmed);', len(STILL), 'characters')
