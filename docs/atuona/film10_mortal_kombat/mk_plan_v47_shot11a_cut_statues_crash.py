"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4 by cutting: real faces in fear, the statues, the driverless Lotus crash.

Her words, 9 Dec about 18:08 UTC, on my proposal of 10.59 (4a Ule close, 4b Kira close, 4c the statues) and the test
still mk11a29: "yeah, make it and then the shot when these statues are crashed by a rushing lotus without a driver inside
- maximum realism, like in hollywood".

Nothing changes on a living body on screen (10.59). Pieces:
  4a `vmk11a17` from mk11a20 (Ule's approved run frame, no stone): the camera pushes in to his face; he slows and stops,
     joy -> not understanding -> fear. Nothing on his body changes.
  4b `vmk11a18` from `mk11a30` = mk11a27 kept (coat gone, long cords, her face) with real skin on her legs (the stone of
     mk11a27 removed): the same as 4a for her.
  4c `vmk11a19` from `mk11a31` = mk11a29 kept, her statue fixed (the short corded dress carved in stone, her face carved
     as Kira's, the long grape earrings): rain on the stone, only the red silk ribbon moves, the camera barely moves.
  4d `vmk11a20` from `mk11a32` = the same place a moment before the crash: Ule's black Lotus Evija rushing at the
     statues, its glass cabin EMPTY, nobody inside; the action: it smashes through them, the limestone bursts into heavy
     chunks and dust, the red ribbon torn loose into the rain; real physics, a high-speed camera, like a Hollywood film.
Stills $0.12 each, clips 5 s $0.77 each.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v47_shot11a_cut_statues_crash.py   (adds the ids; then the stills)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v30_shot11a_lotus import CAR

FIX = (lambda s: s.replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                           'Motion blur on the rain, the cords and the ribbon, the face sharp'
                ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only'))
REAL = ("A real photograph, 35mm film still, heavy grain, light from the headlights and the city only, true black shadows; "
        "nothing of fantasy, of a cartoon or of a game; no glow, no magic, no particles. No text, no letters, no watermark, "
        "no logo.")

STILL_K = FIX(f"Keep image 1 exactly as it is: the same woman running toward the lens, exactly the same face, bare with only "
              f"clear gloss on her lips, the same curls, the long grapevine diamond earrings, the watch, the red satin ribbon, "
              f"the short silver mesh dress with its long flying cords, the coat lying far behind her on the road, the "
              f"highway, the cars, the tower, the rain, the same light and camera. Change one thing only: there is no stone on "
              f"her at all; her legs are her own bare legs, real skin wet with rain, down to her platform heels. Her face is "
              f"exactly the face of image 2. Nothing else changes. Reference images: image 1 = mk11a27 (the frame to keep), "
              f"image 2 = kira.{LOOK2}")
STILL_S = (f"Keep image 1 exactly as it is: the place, the camera, the light, the rain, the two limestone statues in their "
           f"pose, the man's statue unchanged, the real red silk ribbon on her stone arm, the coat on the road. Change only the "
           f"woman's statue. Her stone dress is very short, ending high on her thighs, with a dense curtain of long cords "
           f"hanging from her hips to her knees, all carved in the same grey limestone, the long stone legs bare below. Her "
           f"long grape-cluster earrings carved in stone hang down to her collarbones. Her carved stone face is a portrait of "
           f"the woman of image 2, unmistakably her: her straight brows, high cheekbones, straight nose, full mouth, strong "
           f"jaw, her long loose curls carved in stone; the first moment of fear on it, the lips parted. Still real weathered "
           f"stone, wet, cracked, rain streaming down it. Nothing else changes. Reference images: image 1 = mk11a29 (the frame "
           f"to keep), image 2 = kira. {REAL}")
STILL_L = (f"The same place, light and camera as image 1: the highway bridge of Panama City at night in heavy rain, the glass "
           f"towers and the twisted tower behind, the stopped cars with their headlights, and the two life-size limestone "
           f"statues of image 1 standing in the lane, reaching for each other, the red silk ribbon on her stone arm. From the "
           f"far end of the lane, {CAR.rstrip('.')}, the same car as in image 2, comes rushing straight at the statues at "
           f"full speed, a few metres from them, spray flying from its wheels, headlights blazing. Its glass cabin is EMPTY: "
           f"nobody inside, no driver, the seats bare, the steering wheel turning by itself. The camera low on the wet road "
           f"beside the statues, a wide lens, a high-speed camera, like the instant before a crash in a Hollywood film. "
           f"Reference images: image 1 = mk11a31 (the place and the statues), image 2 = mk11a20 (the car). {REAL}")

FACE_SLOW = ("Real life, filmed like a real drama with a high-speed camera: true slow motion; a real person, real skin, real "
             "rain; nothing of fantasy, of a cartoon or of a game.")
FILM_U = {'start': 'mk11a20', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4a: Ule close, he slows and stops, joy -> fear; nothing changes on his body',
          'motion': (f"{FACE_SLOW} He is still running toward the lens, and the camera slowly pushes in to his face. Seconds 0 to "
                     f"2: joy, eyes fixed on her just behind the camera. Seconds 2 to 4: his steps grow heavy, he slows, his legs "
                     f"will not obey him; the smile goes, he does not understand. Seconds 4 to 5: he stops, his face close and "
                     f"large: quiet human fear, the breath caught, the eyes wet and wide, still looking at her. Head up the whole "
                     f"time, never looking down. Nothing on his body changes: no stone, no colour change, no smoke, no glow. "
                     f"The same man, face, hair and clothes from the first frame to the last. Heavy rain, the drops hang in the "
                     f"headlights. No text.")}
FILM_K = {'start': 'mk11a30', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: Kira close, she slows and stops, joy -> fear; nothing changes on her body',
          'motion': (f"{FACE_SLOW} She is still running toward the lens, the long silver cords of her dress swinging, and the "
                     f"camera slowly pushes in to her face. Seconds 0 to 2: joy, eyes fixed on him just behind the camera. "
                     f"Seconds 2 to 4: her steps grow heavy, she slows, her legs will not obey her; the smile goes, she does not "
                     f"understand. Seconds 4 to 5: she stops, her face close and large: quiet human fear, the breath caught, the "
                     f"eyes wet and wide, still looking at him. Head up the whole time, never looking down, her face never hidden "
                     f"by her hair. Nothing on her body changes: no stone, no colour change, no smoke, no glow. Exactly the same "
                     f"face from the first frame to the last, bare, only clear gloss on her lips; the same curls, earrings, "
                     f"dress and red ribbon. Heavy rain, the drops hang in the headlights. No text.")}
FILM_S = {'start': 'mk11a31', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c: the two limestone statues in the rain; only the red ribbon moves',
          'motion': ("Real life, a real night street; nothing of fantasy, of a cartoon or of a game. The two statues are stone "
                     "and stay perfectly still: nothing on them moves, nothing changes. Only the world moves: heavy rain falls "
                     "and streams down the stone faces and fingers, water drips from the carved hands, the bright red silk "
                     "ribbon on her stone arm flutters and ripples in the wind, the headlights of the stopped cars shine through "
                     "the rain. The camera moves very slowly closer, at the height of their reaching hands. No text.")}
FILM_L = {'start': 'mk11a32', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4d: the driverless Lotus smashes through the statues, Hollywood realism',
          'motion': ("Filmed like a real Hollywood action film with a high-speed camera: real physics, real weight, slow motion; "
                     "nothing of fantasy, of a cartoon or of a game. Seconds 0 to 1: the black Lotus hypercar rushes at the two "
                     "limestone statues at full speed, its glass cabin empty, nobody inside. Seconds 1 to 3: it smashes straight "
                     "through them: the heavy grey limestone bursts into big real chunks and fragments and a cloud of stone dust "
                     "and rain spray; the pieces tumble and bounce heavily on the wet asphalt; the red silk ribbon is torn loose "
                     "and flies up into the rain. Seconds 3 to 5: the empty Lotus skids on and away down the lane, sparks and "
                     "spray behind it; stone pieces roll to a stop; the red ribbon drifts down onto the wet broken stone. No "
                     "people anywhere near. No text.")}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    ids = ('mk11a30', 'mk11a31', 'mk11a32'); vids = ('vmk11a17', 'vmk11a18', 'vmk11a19', 'vmk11a20')
    if any(k in plan['images'] for k in ids) or any(k in plan['shots'] for k in vids): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a30-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, p, refs, n in (('mk11a30', STILL_K, ['mk11a27', 'kira'], '4b still: mk11a27 kept, no stone on her legs'),
                          ('mk11a31', STILL_S, ['mk11a29', 'kira'], '4c still: mk11a29 kept, her statue with the short corded dress and her face'),
                          ('mk11a32', STILL_L, ['mk11a31', 'mk11a20'], '4d still: the driverless Lotus rushing at the statues')):
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': refs, 'aspect': '16:9',
                             'look': False, 'prompt': p, 'note': f'9 Dec 2026 MORTAL KOMBAT shot 11a piece {n}'}
    for v, f in zip(vids, (FILM_U, FILM_K, FILM_S, FILM_L)): plan['shots'][v] = f
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', ids, vids, '(not filmed)')
