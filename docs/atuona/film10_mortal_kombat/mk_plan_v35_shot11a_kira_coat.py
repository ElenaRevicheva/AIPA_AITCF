"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: Kira's full look, a fresh still from her portrait alone, with the coat.

Her words, 9 Dec about 15:01 UTC (Russian, her words): "На ней должно быть еще надето унисекс ярко ... бордового цвета
пальто ... но пальто не должно закрывать ее платье. То есть в течение движения должно быть отчетливо видно это пальто,
как оно будет либо спадать с нее ... это открытое пальто, которое будет показывать ноги, красивое платье, часы ... Может
быть, это пальто с обрезанными рукавами, но обязательно с поясом."
  = she also wears a bright unisex burgundy coat; it must not hide the dress; while she moves the coat is clearly seen,
    slipping off her; open, showing the legs, the dress, the watch; maybe with cut-off sleeves, but surely with a belt.

Why from the portrait alone: three edits that used the previous frame as reference copied its shoes whatever the words
said (plan doc 10.43). Made only from the kira portrait, the shoes and the coat are drawn new; the place and pose are
written out again and will differ a little.

The whole look (her choices 14:33-15:01 UTC, checked against the 2026 press in 10.41-10.42; burgundy/bordeaux is a big
autumn 2026 colour, Who What Wear and Marie Claire):
  - an oversized unisex coat in bright burgundy wool, sleeveless (cut-off sleeves), open, a long loose belt untied and
    hanging; slipping off one shoulder;
  - the short silver metal-mesh dress with long silver chain cords from the hips past the knees;
  - long earrings in clusters like bunches of grapes, diamonds and clear crystals;
  - a gold cuff high on the upper arm; a diamond cocktail watch; no other bracelets; a small crystal clutch;
  - mirror-silver sandals: needle-thin stiletto about 18 cm, a big platform about 6 cm, fine diamond chain straps;
  - wet hair slicked straight back.
The action `vmk11a7` starts from `mk11a13` (not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v35_shot11a_kira_coat.py   (adds mk11a13; still `node gen.mjs image mk11a13`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2

WEAR = ("over everything an oversized unisex coat of bright burgundy wool, cut sleeveless at the shoulders, worn wide open "
        "and slipping off one shoulder, a long loose belt of the same cloth untied and hanging down at her side, the coat "
        "falling to below her knees and swinging open so it frames and never hides the dress; under it a short dress of "
        "liquid silver metal mesh with thin straps and a high slit, and from her hips waves of long, fine silver chain "
        "cords flowing down past her knees; earrings that fall from her ears to her collarbones in long clusters like "
        "bunches of grapes: many round diamonds and clear crystals gathered together, full and glittering; a sculptural "
        "gold cuff high on her bare upper arm; on one wrist a jewel-like diamond cocktail watch, and no other bracelets; "
        "in the other hand a small sculptural clutch of mirror silver set with crystals; her hair wet and slicked "
        "straight back from her face; on her feet mirror-silver sandals with extremely high needle-thin stiletto heels, "
        "about eighteen centimetres, as thin as a pencil at the tip, on a big platform under the front of the foot about "
        "six centimetres high, her arches steep, the foot held only by fine silver chain straps set with tiny diamonds")

STILL = (f"Night, a violent tropical downpour, the sea viaduct of Panama City's coastal highway, a long concrete bridge "
         f"over the black bay; behind her the glass skyscrapers of Panama City with the twisting spiral tower among them. "
         f"At the far edge of the highway, by the wet concrete barrier, stands {KIRA2}, wearing {WEAR}. The wind and rain "
         f"pull the open burgundy coat back off her shoulder. She has just turned and seen someone across the lanes, "
         f"toward the lens: a lover from her past, by pure chance; her face toward the lens and sharp: stunned "
         f"recognition, the lips parted, the eyes wide and shining; one hand half raised. White headlights and red "
         f"tail-lights of passing cars streak between us and her, the rain lit in their beams. Full length, from her "
         f"slicked-back hair to the platform heels: the coat, the dress, the cords, the earrings, the watch, the clutch and "
         f"the shoes all clearly seen. Her face is exactly the face of image 1. Everything real, like a still from a real "
         f"film, nothing of fantasy. Reference image: image 1 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars, the coat and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a13' in plan['images']: sys.exit('mk11a13 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a12'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a13-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a13'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, fresh from the portrait: burgundy sleeveless coat with belt, 18 cm needle heels, grape earrings, clutch'}
    plan['shots']['vmk11a7']['start'] = 'mk11a13'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a13; vmk11a7 now starts from it;', len(STILL), 'characters')
