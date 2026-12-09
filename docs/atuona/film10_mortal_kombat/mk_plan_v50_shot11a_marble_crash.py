"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4c/4d: the statues in real marble, nothing on them moving, a real shatter.

Her words, 9 Dec between 19:46 and 19:49 UTC (her screenshot shows 2:46 PM Panama), on piece 4 at 0:24, the start of the
crash: "starting from this place, it is wrong. So on this status, the dress and the галстук Ули развивается на ветру.
Платье, которое должно окаменеть и не двигаться, оно должно окаменеть в движении и не двигаться. Галстук должен окаменеть в
движении и не двигаться. На статуях вообще не должно ничего двигаться, они окаменелые и должны красиво окаменеть. Красиво,
как будто человек окаменел, а не как будто кукла сделана из пластилина. И машина должна разбить этот камень, то есть это
должны как бы осколки камней. Но из чего делаются статуи? Они должны разлететься. А сейчас это как будто бы мультфильме. В
мультфильме что-то сделано из пластилина и разлетаются комки. Это некрасиво."
Then: "То есть машина должна, естественно, врезаться в окаменевшие статуи, и они должны, естественно, полететь в клочья, в
куски, по воздуху разлететься. Это самое красивое шот всего фильма. Он должен быть абсолютно естественным, как будто это
сделано в Голливуде."

Statues are carved from marble; marble breaks into sharp white shards, slabs and dust, never soft lumps.
  `mk11a43` = mk11a36 (the statues she called better) re-carved in real white marble, the dress, hair and tie carved rigid.
  `mk11a44` = the empty Lotus rushing at the marble statues (refs mk11a43, mk11a35).
  `vmk11a31` the statues (Kling O3 Pro, Venice): nothing on them moves; only rain, cars and the one silk ribbon.
  The crash, her most beautiful shot, filmed twice to choose the most natural: `vmk11a32` on Seedance 2.5 (Replicate, her
  credit, $1.16) and `vmk11a33` on Kling O3 Pro (Venice, $0.77).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v50_shot11a_marble_crash.py"""
import json, shutil, sys, time
from mk_plan_v47_shot11a_cut_statues_crash import REAL

STILL_S = ("Keep image 1 exactly: the same place, the same camera, the same light and heavy rain, the same city alive behind, "
           "the same two statues in exactly the same pose, frozen mid-run, leaning toward each other, their hands apart, the "
           "same faces, the one red silk ribbon on her left upper arm. Change one thing only: the statues are carved in real "
           "white Carrara marble by a master sculptor, like the great marble statues of Rome: hard, cold, solid stone, crisp "
           "chisel-sharp edges, fine grey veins in the marble, wet and gleaming in the headlights; her flying curls, the cords "
           "of her dress and the folds of the fabric carved rigid in the marble, frozen in mid-motion; his hair, his open "
           "jacket and his loose tie carved rigid in the marble, frozen in the air; a real person turned to stone, beautiful "
           f"and tragic; nothing soft, nothing like clay, nothing like a doll. Reference image: image 1 = mk11a36. {REAL}")
STILL_L = ("The same place, light and camera as image 1: the highway bridge of Panama City at night in heavy rain, the glass "
           "towers and the twisted tower behind, the two white marble statues of image 1 frozen mid-run in the lane, leaning "
           "toward each other, the one red silk ribbon on her marble arm. From the far end of the lane the same black Lotus "
           "hypercar as in image 2 comes rushing straight at the statues at full speed, a few metres from them, spray flying "
           "from its wheels, headlights blazing; its glass cabin EMPTY, nobody inside, no driver. The camera low on the wet "
           "road beside the statues, a wide lens, the instant before a crash in a Hollywood film. Reference images: image 1 = "
           f"mk11a43 (the place and the statues), image 2 = mk11a35 (the car). {REAL}")
STILL_MOTION = ("Real life, a real night street. The two figures are white marble statues: solid stone, absolutely rigid, frozen "
                "forever like a photograph; their carved hair, carved dress, carved cords, carved jacket and carved tie are "
                "marble and NEVER move, never flutter, never bend, never sway; their faces and hands never move. Everything "
                "else lives: heavy rain falls hard, clearly visible, splashing on the marble and running down the carved faces "
                "and fingers; cars drive past in the far lanes, their lights streaking; water runs on the road; the one real red "
                "silk ribbon on her marble arm flutters in the wind, the only soft thing. The camera moves very slowly closer. "
                "No text.")
CRASH = ("Filmed like the most beautiful shot of a real Hollywood film, with a high-speed camera: real physics, real weight, real "
         "slow motion; nothing of fantasy, of a cartoon or of a game. Seconds 0 to 1: the empty black Lotus rushes at the two "
         "white marble statues at full speed; the statues are rigid stone, nothing on them moves. Second 1: it hits them. "
         "Seconds 1 to 3.5: the marble explodes like real marble struck by a car: it cracks and bursts into hundreds of sharp "
         "angular white shards, broken slabs, a carved hand, a piece of a carved face, flying through the air in all "
         "directions, spinning, catching the headlights, with a cloud of fine white marble dust and rain spray; heavy pieces "
         "fall and shatter again on the wet asphalt and skid; nothing soft, nothing like clay or plasticine. The red silk "
         "ribbon is torn free and floats up into the rain. Seconds 3.5 to 5: the empty Lotus skids on and away down the lane; "
         "white marble fragments scatter and settle on the wet road; the red ribbon drifts down onto them. No people anywhere "
         "near. No text.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    ids = ('mk11a43', 'mk11a44'); vids = ('vmk11a31', 'vmk11a32', 'vmk11a33')
    if any(k in plan['images'] for k in ids) or any(k in plan['shots'] for k in vids): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a43-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a43'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a36'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL_S, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c: mk11a36 in real white marble, all carved rigid'}
    plan['images']['mk11a44'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a43', 'mk11a35'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL_L, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4d: the empty Lotus rushing at the marble statues'}
    plan['shots']['vmk11a31'] = {'start': 'mk11a43', 'engine': 'venice', 'duration': 5, 'motion': STILL_MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c: the marble statues, nothing on them moves'}
    plan['shots']['vmk11a32'] = {'start': 'mk11a44', 'engine': 'seedance', 'duration': 5, 'motion': CRASH,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4d: the marble shatters (Seedance 2.5, Replicate)'}
    plan['shots']['vmk11a33'] = {'start': 'mk11a44', 'engine': 'venice', 'duration': 5, 'motion': CRASH,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4d: the marble shatters (Kling O3 Pro, Venice)'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', ids, vids, '(not filmed)')
