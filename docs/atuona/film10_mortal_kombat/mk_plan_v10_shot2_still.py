"""8 Dec 2026, MORTAL KOMBAT, step 5 goes on: ONE still, shot 2 (stanza 2) in the new look.

Why shot 2 and not 1b: the 1b still (mk1b3, mk_plan_v9_shot1b_still.py) was REFUSED by the picture provider at 19:48 UTC
(HTTP 422, content policy, credits refunded, not billed). A refusal is final: the 1b text is not re-worded to pass a
filter. What 1b becomes is Elena's decision. Shot 2 is the next piece in the poem's own order.

The lines (2): "Ты ДР свой хочешь залить, / И забыть, и отключить. / Ливни, ливни...В Панаме - плыть. / Виски - кофе. И будешь жить."
Facts put on screen (plan doc section 10.3): her birthday; to drown it, forget it, switch it off; rains, rains; in Panama
one swims; whisky, coffee; and you will live.
corrects: the first still of shot 2 (mk2: she floats on her back in black water, seen from above, face small, no birthday,
no whisky, no coffee, no Panama) - now the poem's own things are in the frame, because of her words of 17:20 UTC ("stick to
the poem content, because the content is full of details and facts").

Run on Oracle in ~/atuona-film9: python3 mk_plan_v10_shot2_still.py   (adds the id only; the still is `node gen.mjs image mk2v2`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2, WEAR2

WEAR_2 = (WEAR2.replace('one bare thigh stepping out of the slit', 'one bare leg out of the slit')
               .replace('dangling from two fingers of one hand', 'standing on the table beside the coffee'))

STILL = (f"Medium shot from the waist up, eye level, night, the terrace of a small bar on a square in the old quarter of "
         f"Panama City, in a violent tropical downpour that has flooded the square knee-deep: cafe chairs floating away on the "
         f"brown water, royal palms thrashing, behind them the two white bell towers of the old colonial cathedral, and over "
         f"the tiled roofs the glass towers of Panama City glowing through the rain. {KIRA2} sits alone on the edge of a marble "
         f"cafe table, above the water, on her forty-first birthday. On the table beside her: a small white cup of black "
         f"coffee, steaming in the rain, and a tiny birthday cake with one thin candle that the rain has just put out, a thread "
         f"of smoke still rising from it. She lifts a heavy crystal glass of whisky toward the camera in a toast to herself, "
         f"the rain falling into the glass and overflowing it down her wrist, her head tilted, her eyes locked on the lens "
         f"with a slow, defiant, dangerous half-smile: she is drowning this birthday and she will live. Her face is large in "
         f"the frame and sharp. She wears {WEAR_2}. "
         f"The effect, in front of the camera: an amber lamp of the bar behind her shines through the whisky and through the "
         f"rain, and the cold turquoise glow of the city towers answers it from the other side, so that the overflowing glass "
         f"burns like a small lantern in her hand and amber and turquoise shards slide over her wet skin, the satin and the "
         f"flood. Two burning colours, whisky amber and turquoise, against coffee-black darkness. "
         f"Reference images: image 1 = mk1a2 (the same woman: her face, her hair, her dress, her striped top, her gold; do "
         f"not copy its place or its pose), image 2 = kira (her face).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught in the middle of the movement, motion blur on the falling rain and the spilling whisky, the face sharp'
         ).replace('light from the street lamp and the city only', 'light from the lamp of the bar and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk2v2' in plan['images']: sys.exit('mk2v2 is already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-2v2-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk2v2'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk1a2', 'kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT shot 2, new look, the poem facts in the frame'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk2v2;', len(STILL), 'characters')
