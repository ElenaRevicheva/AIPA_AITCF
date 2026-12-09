"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: her notes of about 15:12 UTC (see mk_plan_v37), second try, portrait ALONE.

`mk11a15` (refs kira first, mk11a14 second) came out almost a copy of mk11a14: same face, slicked hair, same legs, the
DNA-like tower; only the bag changed (on chains). So whatever frame is among the references is copied, first or second.
The only still that ever drew new things was `mk11a13`, made from the kira portrait alone. So `mk11a16`: refs = kira
only; the whole look written out in words, with her own curls, the named face, the low camera for long legs, the bag on
long chain cords like the dress. The shoes are written as in mk11a13 (she approved them: "Туфли хорошие сейчас").
The action `vmk11a7` starts from `mk11a16` (not filmed).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v37b_shot11a_kira_alone.py   (adds mk11a16; still `node gen.mjs image mk11a16`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v37_shot11a_kira_face import FACE

WEAR = ("over everything an oversized coat of deep burgundy wool, wide open and slipping off one shoulder, a long loose "
        "belt of the same cloth flying in the wind, the coat falling below her knees and swinging open so it frames and "
        "never hides the dress; under it a very short dress of liquid silver metal mesh with thin straps, ending high on "
        "her thighs, and from her hips a dense curtain of many fine silver chain cords flowing down to her ankles; "
        "matching the dress, a small bag of the same silver mesh and crystals hanging from her hand on several long silver "
        "chain cords like the cords of the dress, swinging by her knee, the bag and the dress one set; earrings falling "
        "to her collarbones in long clusters like bunches of grapes, round diamonds and clear crystals; a smooth polished "
        "gold cuff high on her upper arm; a jewel-like diamond cocktail watch, no other bracelets; on her feet "
        "mirror-silver sandals with extremely high needle-thin stiletto heels, about eighteen centimetres, on a big "
        "platform under the front of the foot about six centimetres high, the foot held only by fine silver chain straps "
        "set with tiny diamonds")

STILL = (f"Night, a violent tropical downpour, the sea viaduct of Panama City's coastal highway, a long concrete bridge "
         f"over the black bay; behind her the glass skyscrapers of Panama City, among them the real twisted tower: a slim "
         f"glass skyscraper whose floors turn like a screw as it rises, not a sculpture, not a helix. At the far edge of "
         f"the highway, by the wet concrete barrier, stands {FACE}, wearing {WEAR}. She has just turned and seen someone "
         f"across the lanes, toward the lens: a lover from her past, by pure chance; stunned recognition, the lips parted, "
         f"the eyes wide; one hand half raised. White headlights and red tail-lights of passing cars streak between us and "
         f"her. The camera low, near the wet road, looking slightly up, so her long legs are long in the frame; full "
         f"length, from her hair to the platform heels. Everything real, like a still from a real film, nothing of "
         f"fantasy. Reference image: image 1 = kira (her face and hair).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Motion blur on the passing cars, the coat and the rain, her face sharp'
         ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a16' in plan['images']: sys.exit('mk11a16 already in plan.json, nothing written')
    assert plan['shots']['vmk11a7']['start'] == 'mk11a15'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a16-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a16'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2, portrait alone: Kira face and curls, long legs by a low camera, bag on long chain cords, the approved shoes and coat in words'}
    plan['shots']['vmk11a7']['start'] = 'mk11a16'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a16; vmk11a7 now starts from it;', len(STILL), 'characters')
