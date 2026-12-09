"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: Kira filmed from her approved still mk11a46.

Her words, 9 Dec between 20:53 and 21:02 UTC (the clock bounds it), on mk11a46 and the question "Do I film Kira from this
still for $1.12?": "Yes, this is approved. Exactly."

`vmk11a40` from mk11a46, Kling v3 omni on Replicate, refs mk11a37 (her approved face) + mk11a46, 5 s, mode pro: $1.12.
The v51 motion with her notes of 10.64 and 20:50: the coat already hangs from her elbows and slides off her arms; the run
lasts longer (to second 3, the stone at 4); the stone on her hand is clean carved grey stone, never dirt or a held rock.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v52c_shot11a_kira_film.py"""
import json, shutil, sys, time
from mk_plan_v51_shot11a_kira_refs import MOTION as M51

SWAPS = [
    ("the burgundy coat slides off her shoulders in the first second and falls behind her onto the road, and she does not look back.",
     "the burgundy coat, already slipped off her shoulders and hanging from her elbows, flows open behind her, slides down her "
     "arms and falls behind her onto the road, and she does not look back."),
    ("Seconds 2 to 3.5: her stride grows heavy", "Seconds 3 to 4: her stride grows heavy"),
    ("Seconds 3.5 to 5: the one change on the body: on the back of the hand reaching toward the lens a small patch of real grey "
     "stone spreads over the knuckles and fingers, matte, cracked, rain beading on it, like a real statue's hand;",
     "Seconds 4 to 5: the one change on the body: the fingers and the back of the hand reaching toward the lens turn into clean, "
     "smooth, pale grey carved stone, like the hand of a real stone statue, with fine hairline cracks and rain beading on it; "
     "the hand itself becomes stone: never dirt, never mud, never ash, never a rock held in the hand;"),
    ("ONE red ribbon only, on her left arm; no coat after it falls.",
     "ONE red ribbon only, tied on the bare skin of her left upper arm, never on the coat; no coat after it falls."),
]
MOTION = M51
for a, b in SWAPS:
    assert MOTION.count(a) == 1, a[:60]
    MOTION = MOTION.replace(a, b)

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk11a40' in plan['shots']: sys.exit('vmk11a40 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a40v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a40'] = {'start': 'mk11a46', 'engine': 'kling', 'mode': 'pro', 'refs': ['mk11a37', 'mk11a46'], 'duration': 5,
                                 'motion': MOTION, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: Kira from her approved still mk11a46 (Kling v3 omni, Replicate)'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a40 (not filmed)')
