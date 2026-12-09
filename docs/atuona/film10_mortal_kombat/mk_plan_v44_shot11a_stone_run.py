"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4 as three cuts: the stone rises ON THE RUN; long flying cords on her dress.

Her words, 9 Dec about 17:15 UTC, on mk11a25: "I have topped up Venice with $20 more. Yes, your approach is good, but
make them stone up, slowly, gradually, on the go, on their run. So they run towards each other and very slowly, when they
are getting close to each other, they are fulfilling with these stones. Remember, her грозди на платье должны
развиваться. У нее должны быть длинные грозди, не короткие." (her dress cords must fly; long, not short).

A run with both in one frame collapses the distance (10.40, 10.50), so piece 4 is cut like piece 3, each from an approved
frame with small changes only (10.47):
  4a `mk11a26` = mk11a20 (Ule's run) kept; camera a little further back, framed head to knees; grey stone on his shins.
  4b `mk11a27` = mk11a23 (Kira's approved run) kept, her face kept; the coat gone (fallen behind her on the road); the dress
     cords long, to the knees, flying; framed head to knees; grey stone on her shins.
  4c `mk11a28` = mk11a25 (the meeting) kept; the cords long and flying; the burgundy drape behind her hips gone (the coat
     only on the road); the stone up to mid-thigh, where the runs end.
Clips (Kling O3 Pro, 5 s each, $0.77 each): `vmk11a13` Ule runs, the stone climbs from his shins over the knees to the
thighs; `vmk11a14` Kira the same, the cords flying; `vmk11a15` they meet, the stone climbs to their chests, the hands
cannot meet. Cut 4a-4b-4c at slow x2. `vmk11a12` (from mk11a24) stays written, not filmed.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v44_shot11a_stone_run.py   (adds the ids; then `node gen.mjs image <id>`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

FIX = (lambda s, two=False: (s.replace('A photograph of a real woman', 'A photograph of a real woman and a real man') if two else s
       ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                 'Motion blur on the rain, the cords and the ribbon, the faces sharp'
       ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only'))
STONE = ("plain dull grey stone, cracked, rough and real like an old statue, no shells, no glow")
CORDS = ("the dress is the same silver metal mesh, but the curtain of fine silver chain cords hanging from her hips is LONG: "
         "dense long cords hung with tiny clusters of crystals like bunches of grapes, falling from her hips down to her "
         "knees, flying and swirling out with the movement")

STILL_U = FIX(f"Keep image 1 exactly as it is: the same man running toward the lens with the same face, hair, velvet jacket, "
              f"open shirt, loose tie, gold cross and ring, the same Lotus behind him with its door open, the stopped cars, "
              f"the highway, the towers, the rain, the same light. Two changes only. The camera is a little further back, so "
              f"he is framed from his head to his knees, still running, his face still large and sharp and happy. His legs "
              f"below the knees have begun to turn to {STONE}: the stone covers his shins and creeps up toward his knees, "
              f"while he keeps running. Nothing else changes. Reference image: image 1 = mk11a20 (the frame to keep).{LOOK2}"
              ).replace('A photograph of a real woman', 'A photograph of a real man')
STILL_K = FIX(f"Keep image 1 exactly as it is: the same woman running toward the lens, exactly the same face, bare with only "
              f"clear gloss on her lips, the same curls, the long grapevine diamond earrings, the watch, the red satin ribbon "
              f"on her arm, the highway, the cars, the tower, the rain, the same light. Changes only these. Her burgundy coat "
              f"is gone from her shoulders: it has fallen and lies far behind her on the wet road. {CORDS}. The camera is a "
              f"little further back, so she is framed from her head to her knees, still running, her face large and sharp. "
              f"Her legs below the knees have begun to turn to {STONE}: the stone covers her shins and creeps up toward her "
              f"knees, while she keeps running. Her face is exactly the face of image 2. Nothing else changes. Reference "
              f"images: image 1 = mk11a23 (the frame to keep), image 2 = kira.{LOOK2}")
STILL_M = FIX(f"Keep image 1 exactly as it is: the same two people with the same faces, poses and reaching hands, her face "
              f"turned to the lens, his clothes, her earrings, watch and red ribbon, the highway, the cars, the tower, the "
              f"rain, the same light and camera. Changes only these. {CORDS}. The burgundy cloth hanging behind her hips is "
              f"gone: her coat lies only on the road behind her. The {STONE} on both of them has climbed higher: over their "
              f"knees up to the middle of their thighs. Her face is exactly the face of image 2. Nothing else changes. "
              f"Reference images: image 1 = mk11a25 (the frame to keep), image 2 = kira.{LOOK2}", two=True)

SLOW = ("Real life, filmed like a real film with a high-speed camera: true slow motion, every movement slowed down, like the "
        "slow-motion effect in films; nothing of fantasy or of a game. Night, heavy rain, the highway bridge; the camera "
        "tracks backward in front of the runner, keeping the face large and sharp and turned to the lens the whole time.")
END = ("Head up the whole time, never looking down. Real people, real rain; the drops hang and break in the headlights. No text.")
RISE = ("the plain grey stone climbs slowly and gradually from the shins over the knees up to the middle of the thighs, "
        "spreading like a slow tide while the legs keep moving")
FILM_U = {'start': 'mk11a26', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4a: Ule runs toward her, the stone rising on the run',
          'motion': (f"{SLOW} He keeps running toward the lens between the stopped cars, a real running gait covering real "
                     f"ground, never jumping, never in place. As he runs, {RISE}; his steps grow heavier and slower. Seconds "
                     f"0 to 2: joy and passion; seconds 2 to 4: he feels it and does not understand; seconds 4 to 5: the first "
                     f"quiet fear in his eyes, still running to her. The same man from the first frame to the last: the same "
                     f"face, hair and clothes. {END}")}
FILM_K = {'start': 'mk11a27', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: Kira runs toward him, the stone rising on the run, the long cords flying',
          'motion': (f"{SLOW} She keeps running toward the lens between the stopped cars, a real running gait covering real "
                     f"ground, never jumping, never in place; the long silver cords of her dress fly and swirl around her "
                     f"legs, her curls and the red ribbon stream, the long earrings swing. As she runs, {RISE}; her steps "
                     f"grow heavier and slower. Seconds 0 to 2: joy and passion; seconds 2 to 4: she feels it and does not "
                     f"understand; seconds 4 to 5: the first quiet fear in her eyes, still running to him. The same woman from "
                     f"the first frame to the last: exactly the same face, bare, no lipstick, only clear gloss on her lips; the "
                     f"same curls, dress, earrings and red ribbon. {END}")}
FILM_M = {'start': 'mk11a28', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c: they meet, the stone climbs to their chests, the hands cannot meet',
          'motion': ("Real life, filmed like a real film with a high-speed camera: true slow motion, every movement slowed "
                     "down. Night, heavy rain, the highway bridge; the camera moves slowly closer to the two of them. Seconds "
                     "0 to 2: the last slow step, they lean toward each other to embrace, eyes locked, the fingertips nearly "
                     "touching, the long silver cords of her dress swinging. Seconds 2 to 4: the plain grey stone climbs "
                     "slowly from their thighs over the hips to the waist; they do not understand. Seconds 4 to 5: the stone "
                     "reaches their chests and arms; their hands stop a finger's width apart and cannot meet; quiet real fear "
                     "in both faces, the eyes wide, the breath caught, lips parted; no tears, no grimace. Heads up the whole "
                     "time, never looking down, faces never hidden by hair. The same two people from the first frame to the "
                     "last: the same faces, her bare face with only clear gloss, her curls, the long earrings, the red ribbon; "
                     "his face, hair and clothes. Real people, real rain; the drops hang in the headlights. No text.")}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    ids = ('mk11a26', 'mk11a27', 'mk11a28'); vids = ('vmk11a13', 'vmk11a14', 'vmk11a15')
    if any(k in plan['images'] for k in ids) or any(k in plan['shots'] for k in vids): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a26-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, p, refs, n in (('mk11a26', STILL_U, ['mk11a20'], '4a still: mk11a20 kept, head to knees, the stone on his shins'),
                          ('mk11a27', STILL_K, ['mk11a23', 'kira'], '4b still: mk11a23 kept, coat gone, long cords, the stone on her shins'),
                          ('mk11a28', STILL_M, ['mk11a25', 'kira'], '4c still: mk11a25 kept, long cords, no drape, the stone to mid-thigh')):
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': refs, 'aspect': '16:9',
                             'look': False, 'prompt': p, 'note': f'9 Dec 2026 MORTAL KOMBAT shot 11a piece {n}'}
    for v, f in zip(vids, (FILM_U, FILM_K, FILM_M)): plan['shots'][v] = f
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', ids, vids, '(not filmed);', len(STILL_U), len(STILL_K), len(STILL_M), 'characters')
