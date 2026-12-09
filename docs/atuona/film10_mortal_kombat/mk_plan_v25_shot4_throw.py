"""9 Dec 2026, MORTAL KOMBAT, stanza 4: the filming text with her movement, the shoes thrown away, then into the water.

Her words, 9 Dec about 12:05 UTC, on the finished shot 4 (`vmk4v2`: she wades, then swims with the shoes held up):
  "no. she should throw away with a fierce force her shoes in the water and yes, then go inside the water herself"

So the still stays (`mk4v2`); the action changes:
  - she wades toward the lens with the pair of shoes held high (the first frame);
  - she THROWS THEM AWAY, with fierce force, far out into the water: "вся навыворот, нараспашку" (all inside out, wide open);
  - then she goes into the water herself and swims: "то вплавь, то вброд" (now swimming, now wading).
The throw goes out to the open water at the left of the frame, with the arm that holds them, so the arm never crosses
her face; her face comes straight back to the lens after the throw (a face is kept only while the model sees it: plan
doc 10.25; a strong change of expression changes it too: 10.31, so fierce is in the arm, not in a grimace).

corrects: `vmk4v2` (mk_plan_v24): "the hand with the shoes still held up out of the water, never letting them get wet" -
was a woman who keeps her shoes; now she throws them away, because of her words above. `vmk4v2` is kept, not used.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v25_shot4_throw.py   (adds the shot only)
Film: node gen.mjs video vmk4v3 venice   (Kling O3 Pro, 5 seconds, see mk_plan_v11 for the environment)"""
import json, shutil, sys, time
from mk_plan_v11_film_1a_2 import END

FILM = {'start': 'mk4v2', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 4: she throws her shoes away into the water with fierce force, then goes into the water and swims',
        'motion': ("One short event in three beats. First: she wades toward the lens through the flooded quay, the water at "
                   "her knees, the striped top flying open, the pair of black stiletto shoes held high in her raised hand. "
                   "Second: with fierce force she swings that arm back and throws the shoes away, hard and far, out over "
                   "the open water at the left of the frame; the two shoes fly spinning through the rain and fall into the "
                   "dark water far away with two small splashes. Her whole body follows the throw, her arm swings wide out "
                   "to the side and never crosses her face. Third: without looking after them, she turns her face straight "
                   "back to the lens and walks on into deeper water, to her waist, to her chest, then pushes off and swims "
                   "toward the lens, breaststroke, her head and shoulders above the water. Her face stays in full view for "
                   "the whole shot, both eyes always seen, never covered by her hair, by the water or by her arm; her look "
                   "is hard, free and untired, her lips closed, the same grave face from the first frame to the last, no "
                   "grimace and no smile. There is never a jet, a burst or a splash of water at her face. Behind her the "
                   "towers of Panama City stand in the rain; at the right the lit gangway of the ship waits. The amber and "
                   "turquoise lights tremble on the water. The camera moves backward slowly in front of her, low over the "
                   "water, keeping her face large in the frame." + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk4v3' in plan['shots']: sys.exit('vmk4v3 already in plan.json, nothing written')
    assert 'mk4v2' in plan['images']
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-4v3-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk4v3'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added shot vmk4v3 (start mk4v2, 5 seconds);', len(FILM['motion']), 'characters')
