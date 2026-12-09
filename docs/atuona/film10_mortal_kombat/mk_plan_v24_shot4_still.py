"""9 Dec 2026, MORTAL KOMBAT, stanza 4 in the new look: ONE still (the first frame of the event), shown before filming.

Elena, 9 Dec about 00:55 UTC, on the finished shot 3b (`vmk3b6`, the wave and the smile): "Super, approved, go on".

Her rules that shape this still (her words are in the plan doc and in the film-style memory):
  - each stanza's picture holds only what THAT part of the poem says (9 Dec 00:23 UTC);
  - Panama is shown by its skyscrapers (same message);
  - an event, never a podium, with interesting movements, not only walking (8 Dec 21:55 UTC, 9 Dec 00:38 UTC);
  - no burst of water at her face (9 Dec 00:28 UTC).

Stanza 4, word by word:
    "Вся навыворот, нараспашку, / Ты шагаешь то вплавь, то вброд, / И не лень тебе, что не лень тебе / Снова в порт, и снова на борт?"
    -> "All inside out, wide open, / you stride, now swimming, now wading. / And doesn't it weary you that nothing
       wearies you: / back to the port, and back on board?"
  - "вся навыворот" (all inside out): her striped top is on inside out, the seams on the outside.
  - "нараспашку" (wide open): it hangs wide open and flies behind her; her arms are open.
  - "шагаешь ... то вброд" (you stride, wading): she strides through water up to her thighs.
  - "то вплавь" (now swimming): in the film; the water gets deeper and she swims.
  - "не лень тебе" (nothing wearies you): she does not slow down; her look.
  - "снова в порт" (back to the port): the flooded quay of the port; a moored ship.
  - "снова на борт" (back on board): the ship's lit gangway is where she is going. Boarding is a second little video.
  - Panama: the glass towers across the bay behind her.
The shoes of the earlier shots stay in her hand, held high out of the water (continuity; a movement, not a prop of mine).
Her face: the cast portrait is the only reference (plan doc 10.16).
Look: BROKEN LIGHT ("the light itself breaks into small trembling patches of colour", src/atuona-creative-ai.ts).

corrects: mk4 (mk_plan_v1.py: a night pier, two dock men hauling a rope, she strides and looks back) - was a walk with
two invented men; now only what the four lines say, in the new look.

The filming text is written here and NOT run.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v24_shot4_still.py   (adds the ids only; the still is `node gen.mjs image mk4v2`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2
from mk_plan_v15_shot1a_heels import HEELS_IN_HAND
from mk_plan_v11_film_1a_2 import END

WEAR_4 = ("her birthday dress: a floor-length gown of liquid black satin cut on the bias, thin straps, a deep neckline and a "
          "slit open to the hip, soaked and clinging to her body; over it a sheer silk-mesh sailor's striped top, black and "
          "ivory stripes, far too big for her, worn inside out, so that its raw seams and stitching are on the outside, and "
          "wide open: it has slid off both her shoulders and flies out behind her from her elbows like an open coat in the "
          "wind; a fine gold chain at her throat, a thin gold body chain at her waist, heavy gold hoop earrings; barefoot")

STILL = (f"Shot from the knees up, eye level, night, the flooded quay of the port of Panama City in a violent tropical "
         f"downpour: dark water covers the whole quay, the tops of iron mooring bollards stand out of it, and at the right "
         f"the black hull of a moored ship rises with its lit gangway coming down into the water, warm amber lamps along "
         f"its rail; behind her, across the bay, the glass skyscrapers of Panama City with the twisting spiral tower among "
         f"them, lit turquoise in the rain. {KIRA2} strides through the water toward the lens: the water is up to her "
         f"thighs and breaks white around her legs with each stride, her body leaning forward into it, both arms open "
         f"wide. In one hand, held high above her head out of the water, she carries {HEELS_IN_HAND}: the pair, two shoes. "
         f"She wears {WEAR_4}. Her wet curls are thrown back off her face so that her whole face is seen. Her eyes are on "
         f"the lens: awake, stubborn, untired, a woman whom nothing wearies; her lips closed, no smile, no teeth. Her face "
         f"is the face of the reference image, with its broad cheekbones, large wide-set eyes and full mouth; it is large "
         f"in the frame and sharp. There is no splash, jet or burst of water at her face or near her head: only fine rain "
         f"runs down her skin; the white water is at her legs only. Nobody else is in the picture. "
         f"The effect, in front of the camera: the amber lamps of the ship's gangway and the cold turquoise glow of the "
         f"towers break in every raindrop and on the moving water into small trembling patches of light that fall across "
         f"her skin, the satin and the flooded quay. Two burning colours, amber and turquoise, against deep black. "
         f"Reference image: image 1 = kira.{LOOK2}"
         ).replace('light from the street lamp and the city only', 'light from the lamps of the ship and the city only')

FILM = {'start': 'mk4v2', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 4, new look: she wades, the water deepens, she swims toward the ship, the shoes held high',
        'motion': ("One short event. She wades toward the lens through the flooded quay, the water at her thighs, the "
                   "inside-out striped top flying open behind her, the pair of shoes held high above her head in one hand. "
                   "The water gets deeper with every stride: to her waist, to her chest; then she pushes off and swims, "
                   "breaststroke, her head and shoulders above the water, the hand with the shoes still held up out of the "
                   "water, never letting them get wet. She does not slow down and she does not tire. Her face stays turned "
                   "to the lens, above the water, in full view for the whole shot, never covered by her hair, by the water "
                   "or by her arm: the same woman, stubborn, untired, her lips closed, the same face from the first frame "
                   "to the last. There is never a jet, a burst or a splash of water at her face. Behind her the towers of "
                   "Panama City stand in the rain; at the right the lit gangway of the ship waits. The amber and turquoise "
                   "lights tremble on the water. The camera moves backward slowly in front of her, low over the water, "
                   "keeping her face large in the frame." + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk4v2' in plan['images'] or 'vmk4v2' in plan['shots']: sys.exit('mk4v2 / vmk4v2 already in plan.json, nothing written')
    assert 'lamps of the ship and the city only' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-4v2-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk4v2'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 4, new look, portrait only: wading through the flooded port, inside out and wide open, the ship, the towers'}
    plan['shots']['vmk4v2'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk4v2 and shot vmk4v2 (the shot is text only, not filmed);', len(STILL), 'characters')
