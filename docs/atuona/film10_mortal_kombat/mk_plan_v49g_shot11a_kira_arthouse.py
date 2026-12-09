"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: a modest natural bust, soft arms, and an art-house sensual run.

Her words, 9 Dec between 19:22 and 19:24 UTC (the clock bounds it): "But the most important, that it is art house adult. So
there is no porn, but there is a sensitive meaning content. It is sexually, emotionally fulfilled. She should run sexy,
attractive, uh, with her unique emotions, not just running like a sprinter."

mk11a41 (v49f) was not shown to her: the bust came out big again with a deep cleavage and the mesh top turned to satin.
`mk11a42` = mk11a38 kept whole (the same silver mesh), two changes: only a little more fullness than mk11a38, modest,
no deep cleavage; arms and hands soft and graceful instead of a sprinter's. `vmk11a30` films it with a new motion: the
art-house adult run (desire, pride, irony, longing, her own), the coat falling, push-in, fear, the stone. vmk11a29 is not
filmed.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v49g_shot11a_kira_arthouse.py"""
import json, shutil, sys, time
from mk_plan_v48_shot11a_piece4_notes import STONE

STILL = ("Keep image 1 exactly: the same woman, exactly the same face, the same age, the same bare lips with only clear gloss, "
         "the same curls, the same long grapevine diamond earrings, the same silver metal-mesh dress exactly as in image 1, "
         "the same neckline, the same long silver cords, the same long legs and silver high heels, the same burgundy coat "
         "falling behind her, ONE red ribbon only on her left upper arm, the same place, light, rain and camera. Change two "
         "things only: her bust only a little fuller than in image 1, still modest and natural, softly shaped under the same "
         "mesh, no deep cleavage, nothing round or surgical; and her arms soft and graceful, her hands open and relaxed, one "
         "arm reaching gently forward, never a fist, never a sprinter's arms. Reference image: image 1 = mk11a38.")
MOTION = ("An art-house film for adults, real life, filmed with a high-speed camera: true slow motion; a real woman, real "
          "skin, real rain; sensual and emotionally charged, never pornographic; nothing of fantasy, of a cartoon or of a "
          "game. At first we see her whole figure, from her head to her silver high heels: she runs toward the man she "
          "desires with her whole body, a long sensual stride in high heels, her hips swaying, her shoulders open, her "
          "arms soft and graceful, her hands open; the burgundy coat slides off her shoulders in the first second and "
          "falls behind her onto the road, and she does not look back. Her wet skin catches the headlights, the wet silver "
          "cords swing around her thighs, her long wet curls float behind her. Her own emotion fills her: desire and pride, "
          "a little irony at herself, longing, the fear of losing him; lips softly parted, the breath visible, eyes heavy "
          "and shining, never a big smile, never teeth; never a sprinter, never a pose. Then the camera slowly pushes in to "
          "her face. Seconds 2 to 3.5: her stride grows heavy, she slows, she does not understand; her open hand rises into "
          f"the frame, reaching for him. {STONE} She feels it; quiet human fear, the breath caught, the eyes wet and wide, "
          "still looking at him, head up, her face never hidden by her hair. Exactly the same face and the same age as the "
          "first frame from the first second to the last: she never looks older; her lips stay their natural pale colour "
          "with only clear gloss, never red, never lipstick; the same earrings and silver mesh dress; her bust natural and "
          "modest, never changing size; ONE red ribbon only, on her left arm; no coat after it falls. Heavy rain. No text.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a42' in plan['images'] or 'vmk11a30' in plan['shots']: sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a42-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a42'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a38'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: mk11a38, a modest natural bust, soft arms'}
    plan['shots']['vmk11a30'] = {'start': 'mk11a42', 'engine': 'venice', 'duration': 5, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b again: the art-house adult run, the coat falls, push-in to fear and the stone'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a42, vmk11a30 (not filmed)')
