"""8 Dec 2026, MORTAL KOMBAT, shot 2 again: the same frame, her face and her shoes changed. ONE still. TEXT ONLY for now:
the Venice wallet read 8 Dec 19:58 UTC was $0.027 (access not permitted), so nothing can be generated until a top-up.

Elena, 8 Dec about 20:05 UTC, on mk2v2 (after "Yes, stanza 2 fits"):
  "but Kiras face is different on stanza 2 still and also her shoes - they should be latest trendy 2026 super sexy high heels"
  "like Prada"
  "yeah shoes should be exactly on the table but one shoe should stand, one like fallen on the side showing this expensive
   bottom of the shoe"

Checked against her portrait (00_PLAN/cast/kira.jpg), she is right: in mk2v2 the face is narrower, the lips thinner, the
eyes smaller and the broad smile changes her; the portrait has a broad face with wide strong cheekbones, large wide-set
pale grey-green eyes under straight dark brows, a full mouth, a firm jaw, a grave look.

corrects: mk_plan_v3_key_still.WEAR2 and mk_plan_v10_shot2_still (gold stiletto sandals, my choice) - now the heels below,
because of her words. From here on these are Kira's shoes in every still of the film.

The shoes, from the 2026 runways (searched 8 Dec; sources in the plan doc section 10.15): the season's heel is a sky-high
stiletto pump with a sharply elongated pointed toe; the house she names showed, for spring-summer 2026, sharp-toed
slingbacks with a strap across the foot and crystals hanging off the back of the heel (its own heels were low; she asked
for super sexy high heels, so its details sit on the season's high stiletto). Written as the shoe itself, not as the name
(the 7 Dec rule for stills: no names; and a still carries no logo).

Image 1 is the frame mk2v2, so the square, the table, the toast, the dress and the light stay; image 2 is her portrait.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v12_shot2_face_shoes.py   (adds the ids only)
After a top-up: BUDGET_USD=<ledger+0.12> VENICE_BUDGET_USD=<venice+0.12> node gen.mjs image mk2v3
Do NOT film vmk2v2 (it starts from mk2v2, the frame with the wrong face). Film vmk2v3 after she approves mk2v3."""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v11_film_1a_2 import SHOTS

FACE_KIRA = ("exactly the face of the woman in image 2, and no other woman: 41 years old; a broad face with wide, strong "
             "cheekbones and a firm jaw; large, wide-set, heavy-lidded pale grey-green eyes; straight strong dark brows; a "
             "straight nose; a full mouth with a fuller lower lip, dark rose; pale freckled skin; heavy long black curls, "
             "soaked. Her expression is hers too: grave and dangerous, the lips closed or just parted with only the "
             "beginning of a half-smile at one corner, never a wide smile, no teeth")

SHOES3 = ("a pair of sky-high stiletto slingback pumps of this season: glossy black patent leather, a sharply elongated "
          "pointed toe, a low-cut vamp, a thin slingback strap and one thin strap across the foot, a needle-thin heel twelve "
          "centimetres high, and a short string of crystals hanging off the back of each heel like drops of rain; the soles "
          "are flawless, unworn, mirror-polished lacquered leather the colour of dark gold")

STILL = (f"Keep image 1 as it is: the same flooded square at night, the same cathedral towers, palms and city towers, the same "
         f"marble cafe table, the same woman in the same pose raising the same glass of whisky, the same black satin dress, "
         f"sheer striped top and gold jewellery, the same coffee cup and birthday cake with its candle, the same rain and "
         f"light. Change only two things: her face, and the shoes on the table. "
         f"First, her face: it must be {FACE_KIRA}. Her face is large enough in the frame to recognise her, and sharp. "
         f"Second, the shoes: remove the gold sandals. In their place, on the marble table top right beside the coffee and the "
         f"cake, stand {SHOES3}. One shoe stands upright on the table. The other has fallen over on its side, its sole turned "
         f"toward the camera, so that the whole expensive gold-lacquered sole and the needle heel are plainly seen, rain "
         f"beading on the lacquer. Both shoes are on the table, nowhere else; she is barefoot. "
         f"The effect, in front of the camera, stays: the amber lamp of the bar shines through the whisky and the rain, the "
         f"turquoise glow of the city answers it, and now the amber light also runs along the gold sole of the fallen shoe. "
         f"Two burning colours, whisky amber and turquoise, against coffee-black darkness. "
         f"Reference images: image 1 = mk2v2 (the frame to keep), image 2 = kira (her face, to be matched exactly).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught in the middle of the movement, motion blur on the falling rain and the spilling whisky, the face sharp'
         ).replace('light from the street lamp and the city only', 'light from the lamp of the bar and the city only')

FILM = dict(SHOTS['vmk2v2'], start='mk2v3', note='8 Dec 2026 MORTAL KOMBAT shot 2, new look, her own face, the heels on the table')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk2v3' in plan['images'] or 'vmk2v3' in plan['shots']: sys.exit('mk2v3 / vmk2v3 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-2v3-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk2v3'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk2v2', 'kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT shot 2, her own face, the 2026 heels on the table'}
    plan['shots']['vmk2v3'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk2v3 and shot vmk2v3 (text only, nothing generated);', len(STILL), 'characters')
