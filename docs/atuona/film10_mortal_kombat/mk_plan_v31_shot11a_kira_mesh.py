"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: Kira on the far side of the highway sees Ule. Her new look.

Her words, 9 Dec about 14:33-14:36 UTC, while piece 1 (`vmk11a6`) was being finished:
  "and when it moves to Kira she should wear something completely different but very sexy but not a red silky dress -
   it is too popular. look for sexy night wear for women in 2026 super hot like maybe Versace, other sexy trends?"
  "super high heels sure with maximum open shoe structure and a platform"
  "and she should wear super cool bracelets and watches"

What the 2026 fashion press says (web search, 9 Dec): Versace's new direction looks back to Gianni Versace's 1980s
Miami collections (super-exaggerated shoulders); bare shoulders and off-the-shoulder dresses across Bottega Veneta,
Valentino and Versace; Saint Laurent and Tom Ford fall/winter 2026 with latex, lace and vampy collars; extreme heights
and platforms back, strappy and jewel-like sandals; sculptural gold cuffs worn high up the arm, stacked bangles, and
jewel-like "cocktail" watches with diamonds and playful shapes.

Her look, built from that (my pick; three options were weighed: Versace metal mesh, latex-and-lace, 80s shoulders):
  - dress: liquid silver metal mesh (the chainmail Versace made famous), off one shoulder, mid-thigh, a high slit;
    under rain and headlights it glitters and clings. Not red, not silk.
  - shoes: gold stilettos about 15 cm high on a platform, almost nothing else: two thin crystal straps across the
    toes and one at the ankle, open sides, open heel.
  - jewellery: a sculptural gold cuff high on the upper arm; a stack of gold bangles on one wrist; a diamond-set
    oval cocktail watch on the other; gold hoops.
  - hair: wet and slicked straight back from the face (a 2026 evening look; and four 11a takes lost her face under
    loose wet hair).

Piece 2 still `mk11a8`, references: the kira portrait only (a new scene keeps the face best from the portrait alone,
plan doc 10.16). The action `vmk11a7` is written and NOT filmed.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v31_shot11a_kira_mesh.py   (adds the ids; still `node gen.mjs image mk11a8`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2
from mk_plan_v11_film_1a_2 import END

WEAR_11A = ("a short evening dress of liquid silver metal mesh, fine as chainmail, draped off one shoulder, ending at mid-"
            "thigh with a high slit, clinging to her body and glittering in the rain and the headlights; gold stiletto "
            "sandals about fifteen centimetres high on a platform, with almost nothing to them: two thin crystal straps "
            "across the toes and one around the ankle, the sides and the heel open; a sculptural gold cuff worn high on "
            "her bare upper arm; a stack of gold bangles on one wrist; on the other wrist a jewel-like cocktail watch with "
            "a small oval face set with diamonds; heavy gold hoop earrings; her hair wet and slicked straight back from "
            "her face")

STILL = (f"Night, a violent tropical downpour, the sea viaduct of Panama City's coastal highway, a long concrete bridge "
         f"over the black bay; behind her the glass skyscrapers of Panama City with the twisting spiral tower among them. "
         f"At the far edge of the highway, by the wet concrete barrier, stands {KIRA2}, wearing {WEAR_11A}. She has just "
         f"turned and seen someone across the lanes, toward the lens: a lover from her past, by pure chance. She stands "
         f"still, her face toward the lens and sharp: stunned recognition, the lips parted, the breath caught, the eyes "
         f"wide and shining; one hand half raised. White headlights and red tail-lights of passing cars streak between us "
         f"and her, the rain lit in their beams. Full length, from her slicked-back hair to the open platform heels, her "
         f"face clear. Her face is exactly the face of image 1. Everything real, like a still from a real film, nothing "
         f"of fantasy. Reference image: image 1 = kira.{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

FILM = {'start': 'mk11a8', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2: Kira across the highway sees Ule',
        'motion': ("Real life, filmed like a real film: nothing of fantasy or of a game. She stands at the far edge of the "
                   "highway in the rain, cars passing between her and the camera. Seconds 0 to 2: she stares toward the "
                   "lens, not believing it, the lips parted. Seconds 2 to 5: slowly a smile of joy comes into her eyes "
                   "and then her mouth; she takes one step toward the road, looking for a gap between the cars. Her face "
                   "stays toward the lens and in full view the whole time; her hair stays slicked back; small, real "
                   "expressions." + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a8' in plan['images'] or 'vmk11a7' in plan['shots']: sys.exit('mk11a8 / vmk11a7 already in plan.json, nothing written')
    assert 'the headlights, the highway lamps and the city only' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a8-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a8'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2: Kira in silver mesh across the highway sees Ule'}
    plan['shots']['vmk11a7'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk11a8 and shot vmk11a7 (text only, not filmed);', len(STILL), 'characters')
