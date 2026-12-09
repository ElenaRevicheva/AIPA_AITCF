"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4 again, on her notes: Kira's own face, one ribbon, a touch of stone on
the run, statues that do not touch.

Her words, 9 Dec between 18:41 and 18:46 UTC (the clock bounds it), on piece 4 (vmk11a17-20): "Again, Kira in the video is with red lipstick. And Kira looks
much older. The face of Kira is much older. Okay, so and there are two red ribbons. There should be just one red ribbon.
And in this video, uh, yes, there still should be a moment, maybe 2 seconds, maybe 1 sec, when they run, and at least
their bodies should little be how to say little turning to stone ... so that the process is clear that they are turning
to stones. And yes, when the statues are standing, they should not shake hands. Statues are statues. They should just
stay, and then they should be crushed by the car."

Found while doing it: gen.mjs adds PLAN.motion_look to every clip, written for film #9: "... faces and bodies unchanged,
bodies nearly still while light travels over them ...". It fights any change on a body; it is not changed here (the
plan is shared with film #9); the actions below name the small stone patch as the one exception.

  `mk11a33` (kira portrait ONLY, the whole look in words; any earlier frame is copied, 10.46): Kira running toward the
     lens, head to waist, her age and face as the portrait, bare lips with clear gloss, ONE red ribbon on her left arm.
  `vmk11a21` Ule from mk11a20; `vmk11a22` Kira from mk11a33: they slow, joy -> fear, and in the last 1.5 s a small patch
     of real grey stone spreads over the back of the reaching hand.
  `mk11a34` = mk11a31 kept, the hands a long way apart (never touching), her stone dress short, her stone face younger,
     one ribbon; `mk11a35` = the empty Lotus rushing at them (refs mk11a34, mk11a20).
  `vmk11a23` statues (still, only rain and the ribbon move) and `vmk11a24` the crash run on her Replicate credit
     (engine kling = Kling v3 omni, mode pro, $1.12 each): no faces there to keep, so a second engine cannot break a face.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v48_shot11a_piece4_notes.py"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v30_shot11a_lotus import CAR
from mk_plan_v41_shot11a_run_cut import PLACE
from mk_plan_v47_shot11a_cut_statues_crash import FILM_L, REAL

KIRA = ("the woman of image 1, exactly her face and exactly her age as in image 1, unmistakably her: the same pale grey-green "
        "eyes, the same straight dark brows, the same high cheekbones, the same straight nose, the same full mouth, the same "
        "strong jaw, fresh smooth skin wet with rain; her face as bare as in image 1: NO lipstick, no colour on her lips, no "
        "visible make-up, natural lips with only clear gloss; her own long black curly hair, loose and wet, flying behind her")
WEAR = ("a very short silver metal-mesh dress with thin straps and long silver chain cords hung with tiny crystal clusters "
        "like bunches of grapes, swinging from her hips; long grapevine earrings of round diamonds hanging to her "
        "collarbones; a diamond cocktail watch; ONE single long ribbon of bright red satin, knotted around her LEFT upper arm "
        "only, its ends streaming behind her; nothing at all on her right arm; no coat")
STILL_K = (f"{PLACE}. Running straight toward the lens along the wet lane, between cars that have braked and stopped with "
           f"their headlights blazing: {KIRA}, wearing {WEAR}. A real human running gait, upright, head up, the face turned "
           f"straight to the lens, lit softly by headlights from the front: joy, passion, longing, eyes fixed on someone just "
           f"behind the camera. Framed from the head to the waist, the camera close in front of her, a long lens, the "
           f"background soft: her face large and sharp. The face is exactly the face of image 1. Everything real, like a "
           f"still from a real film. Reference image: image 1 = kira.{LOOK2}"
           ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp', 'Motion blur on the hair, the ribbon and the rain, the face sharp'
           ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')
STILL_S = (f"Keep image 1: the place, the camera, the light, the rain, the coat on the road, two life-size statues of weathered "
           f"grey limestone, the man's statue as it is. Change these things only. The two statues stand further apart, each "
           f"reaching toward the other, their stone hands a long way apart, half a metre of rain between the fingertips, "
           f"never touching, never holding. The woman's statue: her stone dress very short, ending high on her thighs, with "
           f"long stone cords hanging from her hips, long bare stone legs; her carved face young, exactly the face of image 2, "
           f"the same age as image 2; her long curls carved in stone; long grape-cluster earrings carved in stone. ONE bright "
           f"red silk ribbon only, real silk, knotted around her stone LEFT upper arm, its ends lifting in the wind; nothing "
           f"else of colour. Both statues perfectly still, real wet stone, cracked, rain streaming down. Reference images: "
           f"image 1 = mk11a31, image 2 = kira. {REAL}")
STILL_L = (f"The same place, light and camera as image 1: the highway bridge of Panama City at night in heavy rain, the glass "
           f"towers and the twisted tower behind, the stopped cars with their headlights, and the two life-size limestone "
           f"statues of image 1 standing apart in the lane, their stone hands far apart, the one red silk ribbon on her stone "
           f"arm. From the far end of the lane, {CAR.rstrip('.')}, the same car as in image 2, comes rushing straight at the "
           f"statues at full speed, a few metres from them, spray flying from its wheels, headlights blazing. Its glass cabin "
           f"is EMPTY: nobody inside, no driver. The camera low on the wet road beside the statues, a wide lens, a high-speed "
           f"camera, like the instant before a crash in a Hollywood film. Reference images: image 1 = mk11a34 (the place and "
           f"the statues), image 2 = mk11a20 (the car). {REAL}")

SLOW = ("Real life, filmed like a real drama with a high-speed camera: true slow motion; a real person, real skin, real rain; "
        "nothing of fantasy, of a cartoon or of a game.")
STONE = ("Seconds 3.5 to 5: the one change on the body: on the back of the hand reaching toward the lens a small patch of "
         "real grey stone spreads over the knuckles and fingers, matte, cracked, rain beading on it, like a real statue's hand; "
         "everything else on the body stays human.")
FILM_U = {'start': 'mk11a20', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4a again: Ule close, he slows, fear, a touch of stone on his hand',
          'motion': (f"{SLOW} He is still running toward the lens, and the camera slowly pushes in to his face. Seconds 0 to 2: "
                     f"joy, eyes fixed on her just behind the camera. Seconds 2 to 3.5: his steps grow heavy, he slows, the smile "
                     f"goes, he does not understand; his hand rises into the frame, reaching for her. {STONE} He feels it; quiet "
                     f"human fear, the breath caught, the eyes wet and wide, still looking at her, head up. The same man, face, "
                     f"hair and clothes from the first frame to the last. Heavy rain. No text.")}
FILM_K = {'start': 'mk11a33', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b again: Kira close, her face and age, no lipstick, one ribbon, a touch of stone on her hand',
          'motion': (f"{SLOW} She is still running toward the lens, and the camera slowly pushes in to her face. Seconds 0 to 2: "
                     f"joy, eyes fixed on him just behind the camera. Seconds 2 to 3.5: her steps grow heavy, she slows, the "
                     f"smile goes, she does not understand; her hand rises into the frame, reaching for him. {STONE} She feels "
                     f"it; quiet human fear, the breath caught, the eyes wet and wide, still looking at him, head up, her face "
                     f"never hidden by her hair. Exactly the same face and the same age from the first frame to the last: she "
                     f"never looks older; NO lipstick, no colour on her lips, only clear gloss; the same curls, earrings and "
                     f"dress; ONE red ribbon only, on her left arm. Heavy rain. No text.")}
FILM_S = {'start': 'mk11a34', 'engine': 'kling', 'mode': 'pro', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4c again: the statues stand apart in the rain; only the ribbon moves (Replicate)',
          'motion': ("Real life, a real night street. The two statues are stone and stand perfectly still, apart; nothing on "
                     "them moves, their stone hands never move and never meet. Only the world moves: heavy rain falls and "
                     "streams down the stone, water drips from the carved fingers, the one red silk ribbon on her stone arm "
                     "flutters in the wind, the headlights shine through the rain. The camera moves very slowly closer. No text.")}
FILM_L = dict(FILM_L, start='mk11a35', engine='kling', mode='pro',
              note='9 Dec 2026 MORTAL KOMBAT shot 11a piece 4d again: the driverless Lotus smashes the statues standing apart (Replicate)')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    ids = ('mk11a33', 'mk11a34', 'mk11a35'); vids = ('vmk11a21', 'vmk11a22', 'vmk11a23', 'vmk11a24')
    if any(k in plan['images'] for k in ids) or any(k in plan['shots'] for k in vids): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a33-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, p, refs, n in (('mk11a33', STILL_K, ['kira'], '4b still: Kira running, her face and age, one ribbon; portrait only'),
                          ('mk11a34', STILL_S, ['mk11a31', 'kira'], '4c still: the statues apart, her short stone dress, one ribbon'),
                          ('mk11a35', STILL_L, ['mk11a34', 'mk11a20'], '4d still: the empty Lotus rushing at the statues standing apart')):
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': refs, 'aspect': '16:9',
                             'look': False, 'prompt': p, 'note': f'9 Dec 2026 MORTAL KOMBAT shot 11a piece {n}'}
    for v, f in zip(vids, (FILM_U, FILM_K, FILM_S, FILM_L)): plan['shots'][v] = f
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', ids, vids, '(not filmed)')
