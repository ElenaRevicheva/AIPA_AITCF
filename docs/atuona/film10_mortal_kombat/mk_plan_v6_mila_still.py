"""8 Dec 2026, MORTAL KOMBAT, step 3: ONE still of Mila in her new wardrobe, inside the stanza she belongs to.

Elena, 8 Dec about 18:15 UTC: "yes, Ule super now. head to Mila". Her brief for the clothes (17:50 UTC): "Best possible
sexy, best possible trendy, stylish, super juicy, fitting my underground aesthetic, luxurious art house adult style."

Her stanza (8b): "Только силы мои на исходе уже / В этом безбашенном ривью." Mila is the reckless revue itself.
Place: a roofless colonial ruin in Panama's old quarter turned into an underground club, the tropical rain falling straight
in on the dancers ("безбашенное": with its top blown off). Wardrobe from the 2026 runways (plan doc section 10.4): the
"liquid metal" column dress, backless, gold on skin.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v6_mila_still.py   (adds the id only; the still is `node gen.mjs image mk8b2`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2

MILA2 = ("Mila (the woman from the mila reference image, exactly the same face: about 30, very tall and long-limbed, "
         "porcelain-pale skin with faint freckles, pale blonde hair slicked straight back and wet, ice-blue eyes, a long neck, "
         "fine sharp cheekbones, a small knowing smile)")

WEAR_MILA = ("a floor-length column dress of liquid metal, molten champagne-gold lame that pours over her body like poured "
             "gold, held by two thread-thin chains at the shoulders, cut low at the front and open at the back to the base of "
             "her spine, slit high on one thigh, soaked and shining; one long gold drop earring brushing her collarbone, a "
             "wide gold cuff on her wrist, fine gold chains crossing her bare back; barefoot")

STILL = (f"Three-quarter shot from mid-thigh up, eye level, night, inside a roofless colonial ruin in Panama City's old "
         f"quarter that is tonight an underground club: high crumbling brick and coral-stone walls with empty arched windows, a "
         f"strangler fig and wet palm fronds growing down from the top of the wall, no roof, the tropical downpour falling "
         f"straight in on the dance floor, a crowd of dancing bodies as dark wet silhouettes behind. {MILA2} dances alone in "
         f"the middle of the rain, turning over her bare shoulder toward the camera, her arms rising above her head, her back "
         f"arched, wet chin lifted, her ice-blue eyes locked on the lens: cool, amused, completely in command of the room. "
         f"She wears {WEAR_MILA}. "
         f"The effect, in front of the camera: one crimson stage lamp behind her and one honey-gold lamp at her side strike "
         f"the falling rain, so that every drop burns red or gold and the wet metal of her dress throws moving gold light "
         f"onto her skin, the brick and the flooded floor. Two burning colours, crimson and gold, against deep black. "
         f"Reference image: image 1 = mila.{LOOK2}")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk8b2' in plan['images']: sys.exit('mk8b2 is already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-mila-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk8b2'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mila'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT Mila, new wardrobe, stanza 8'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk8b2;', len(STILL), 'characters')
