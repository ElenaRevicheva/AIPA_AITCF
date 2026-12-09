"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: Kira's look, her next corrections on `mk11a11`, made as a fresh photograph.

Her words, 9 Dec about 14:55 UTC: "no. earrings should be longer but they should not be so thin - they should look like
beautiful grapes and heels should be thinner, but higher and platform bigger"; then "and also she should have a super sexy
clutch".

Why a fresh photograph: two edits that began "keep image 1 exactly" (`mk11a10`, `mk11a11`) left the shoes almost
unchanged; the edit model holds the old shoes stronger than the words. So `mk11a12` is written as a whole new photograph
(image 1 = mk11a11 only for the place, dress and pose; image 2 = kira for the face), with every piece of the look spelled
out, so the shoes and earrings are drawn new:
  - earrings: long, falling to the collarbones, in clusters like bunches of grapes: round diamonds and clear crystals,
    full and heavy, not thin threads;
  - shoes: needle-thin stiletto about 18 cm, a bigger platform under the front of the foot (about 6 cm), mirror silver,
    fine diamond chain straps;
  - a clutch in the hand at her side: a small sculptural minaudiere of mirror silver set with crystals, glittering;
  - kept: silver mesh dress with the long chain cords, gold cuff high on the arm, the diamond watch, no bangles,
    hair slicked back.
The action `vmk11a7` starts from `mk11a12` (not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v34_shot11a_kira_grapes.py   (adds mk11a12; still `node gen.mjs image mk11a12`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2

WEAR = ("a short dress of liquid silver metal mesh with thin straps and a high slit, and from her hips waves of long, fine "
        "silver chain cords flowing down past her knees; earrings that fall from her ears to her collarbones in long "
        "clusters like bunches of grapes: many round diamonds and clear crystals gathered together, full, heavy and "
        "glittering, not thin threads; a sculptural gold cuff high on one bare upper arm; on the wrist of the hand that "
        "reaches out a jewel-like diamond watch, and no other bracelets; in the other hand, hanging at her side, a small "
        "sculptural clutch of mirror silver set with crystals, glittering in the headlights; her hair wet and slicked "
        "straight back; on her feet mirror-silver sandals with very high needle-thin stiletto heels, about eighteen "
        "centimetres, thin as a pencil at the tip, and a big platform under the front of the foot, about six centimetres "
        "high, her arches steep, the foot held only by fine silver chain straps set with tiny diamonds")

STILL = (f"A new photograph of the scene in image 1: night, a violent tropical downpour, the sea viaduct of Panama City's "
         f"coastal highway over the black bay, the wet concrete barrier, cars streaking past with white headlights and red "
         f"tail-lights, and behind her the glass skyscrapers with the twisting spiral tower. At the far edge of the highway "
         f"stands {KIRA2}, in the same pose as in image 1, wearing {WEAR}. She has just seen someone across the lanes, toward "
         f"the lens: a lover from her past, by chance; her face toward the lens and sharp, stunned, the lips parted. Full "
         f"length, from her slicked-back hair to the platform heels, the earrings and the clutch clearly seen. Her face is "
         f"exactly the face of image 2. Everything real, like a still from a real film, nothing of fantasy. "
         f"Reference images: image 1 = mk11a11 (place, dress, pose), image 2 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a12' in plan['images']: sys.exit('mk11a12 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a11'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a12-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a12'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a11', 'kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, fresh photograph: grape-cluster earrings, 18 cm needle heels, 6 cm platform, crystal clutch'}
    plan['shots']['vmk11a7']['start'] = 'mk11a12'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a12; vmk11a7 now starts from it;', len(STILL), 'characters')
