"""10 Dec 2026, MORTAL KOMBAT 8a: the bones still for the glitch after the bed scene (plan 10.120).
Her words (between 20:31 and 20:40 UTC): "after the bed scene can we make a short glitch of the still with bones lying on the bed
with a red ribbon around them and a katana nearby? - not a video - just a glitch of the still - no cartoonish, realistic and
scary"; her yes: "yes make the bones still".
  `mkbones1`  Image 1 = mk8a23 (her pick for the four: the room). seedream-v5-pro-edit, $0.11, one take. Glitch made free on
              the laptop afterwards."""
import json, shutil, sys, time
PROMPT = ("Keep the room of image 1 exactly: the grand penthouse suite at night, the crystal chandelier, the tall windows over "
          "the rainy city, the black marble, the vast bed with black silk sheets. Now the room is empty: no people at all. On "
          "the crumpled black silk sheets lie the broken bones of a human skeleton, a cracked skull, ribs, long arm and leg "
          "bones, scattered, dusted with grey ash. A long wide red satin ribbon is wound tightly around the bones, binding them, "
          "its ends trailing off the bed onto the marble. A real katana with a black hilt lies on the sheet beside them, its "
          "blade catching the cold light. Silent, cold, ominous, after the night is over. A real photograph from a dark arthouse "
          "film, real textures, deep shadow, one low cold light, 35mm film grain, no gore, no blood, not cartoon, not CGI, wide "
          "16:9 frame, no text.")
IMAGES = {'mkbones1': {'refs': ['mk8a23'], 'prompt': PROMPT, 'vmodel': 'seedream-v5-pro-edit',
                       'note': "10 Dec 2026 MORTAL KOMBAT 8a: the bones on the bed, the red ribbon, the katana (for the glitch)"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-bones1-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
