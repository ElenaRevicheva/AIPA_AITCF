"""8 Dec 2026, MORTAL KOMBAT stills, re-takes after the full-size check of the first 26 (all accepted by Venice).
New ids only; the first takes stay. Run on Oracle in ~/atuona-film9: python3 mk_plan_v2_retakes.py
  mk1b2  - the mother's lap read as a man (dark shirt, heavy forearms). Now a flower-print house dress, slender aged hands,
           a grey braid falling into the frame. Still no face (Elena: "just symbolic").
  mk10a2 - the current was drawn as lightning bolts (an invented effect). Now only light: bands of blue-white light.
  mk13b2 - the car had turned into a different, modern car. Image 1 = mk12b, the same black wedge-shaped Lotus.
  mk14b2 - Kira was walking down toward the two lovers. Now she leaves up the steps and they take her place (image 1 = mk14a)."""
import json, shutil, sys, time
from mk_plan_v1 import LOOK, KIRA, ULE, MILA

R = {}
R['1b2'] = ('vmk1b2', ['mk1a', 'kira'],
    f"Medium-wide shot, a stone doorstep sheltered from the downpour, night. {KIRA}, barefoot, in the soaked oversized sailor-striped shirt over the short black silk slip, curled up wet like a child with her head and arms in the lap of her elderly mother, who sits on a low wooden chair in the doorway. Only the mother's lap and hands are in the frame, her face is above the top edge and never shown: a faded flower-print cotton house dress over her knees, a long grey braid falling over her shoulder into the frame, slender aged woman's hands with a thin gold wedding band, one hand in Kira's wet hair, the other cupping her cheek. A warm amber lamp behind them, cold blue rain in front, the two colours meeting on Kira's skin. Reference images: image 1 = mk1a, image 2 = kira. Image 1 shows her wardrobe, the rain and the night of this film: keep them.{LOOK}",
    "Continuous slow movement: Kira pulls her knees in and presses her face deeper into her mother's lap; the two slender old hands stroke the wet hair back from her forehead and cup her cheek; her body shudders once and lets go, her breath slows, her eyes close. Rain pours in the foreground. The camera drifts slowly closer. The mother's face never enters the frame. Real people, real rain; no text.")
R['10a2'] = ('vmk10a2', ['mk1a', 'kira'],
    f"Wide shot from above at an angle, a bare room just before dawn, dark wet floorboards. {KIRA} lying on the floor in the wet black silk slip, her back arched off the boards, head tipped back, lips parted, one arm stretched toward an old valve radio receiver with a softly glowing amber dial beside her. Narrow bands of cold blue-white light, like light thrown through moving water, lie across her whole body from her feet to her throat. No lightning, no sparks, no electric arcs: only light on skin and silk. Reference images: image 1 = mk1a, image 2 = kira. Image 1 shows her wardrobe and the night of this film: keep them.{LOOK}",
    "Continuous movement: the bands of blue-white light travel up her body in slow waves from her feet to her throat, and her back arches with each wave, her fingers spreading on the boards, her breath catching; she rolls onto her side, reaches the receiver and turns its dial; the light fades along her legs, the room falls dark, then slow grey dawn light comes over her skin as she lies breathing. For one beat the light runs backward. The camera circles slowly above her. No lightning, no sparks. Real person; no text.")
R['13b2'] = ('vmk13b2', ['mk12b', 'kira', 'ule'],
    f"Wide shot, the end of the night, thinning rain, steam rising from the asphalt, a grey row of closed roadside service bays behind. The same gloss-black wedge-shaped 1980s Lotus Esprit as in image 1, with its pop-up headlights and thin gold pinstripe, parked three-quarter front to the camera. {KIRA} in the wet black silk slip and {ULE} lie spent on its low flat sloping bonnet: she on her back along the bonnet with her head on his chest, one bare leg hanging down, his arm across her waist, both soaked, breathing hard, eyes open to the sky. One crimson tail-light glow on the wet ground, low fever colour fading to grey. Reference images: image 1 = mk12b (the car, the road, the rain), image 2 = kira, image 3 = ule.{LOOK}",
    "Continuous slow movement: both breathe hard, chests rising and falling; her hand travels slowly up his chest to his jaw; he turns his face into her wet hair and kisses her forehead; she laughs once, silently, and lets her arm fall open off the bonnet. The rain thins to single drops; steam rises around the car. The camera rises slowly above them. Real people, real rain; no text.")
R['14b2'] = ('vmk14b2', ['mk14a', 'kira', 'mila', 'jean'],
    f"Wide shot, dawn, the same wide wet stone steps going down into the still water as in image 1, soft grey-blue light, steam on the water. In the foreground {KIRA}, in the black silk slip, the striped shirt trailing from her hand, climbing the steps toward the camera and away from the water, whole figure, her face calm, already leaving. Behind and below her, on the step at the water's edge where she was sitting, two lovers are settling down, wet and laughing, their eyes only on each other: {MILA} in an ivory satin slip dress and Jean-Marc (the man from the jean reference image, long dark locs, short beard) in an open dark linen shirt, his arm round her. Reference images: image 1 = mk14a (the place and the light), image 2 = kira, image 3 = mila, image 4 = jean.{LOOK}",
    "Continuous slow movement: Kira climbs the last steps toward the camera without a word and walks out of the frame past the lens, trailing the striped shirt; behind her the two lovers sit down on her step at the water's edge, the blonde woman leaning back against his chest, his mouth at her temple, both looking out at the water. The camera stays with them and settles. The light slowly warms. Real people; no text.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    clash = [k for k in R if f'mk{k}' in plan['images'] or R[k][0] in plan['shots']]
    if clash: sys.exit(f'ids already in plan.json, nothing written: {clash}')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-retakes-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, (shot, refs, still, motion) in R.items():
        plan['images'][f'mk{k}'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': refs, 'aspect': '16:9',
            'look': False, 'prompt': still, 'note': f'8 Dec 2026 MORTAL KOMBAT re-take {k}'}
        plan['shots'][shot] = {'start': f'mk{k}', 'engine': 'venice', 'duration': 10, 'motion': motion,
            'note': f'8 Dec 2026 MORTAL KOMBAT re-take {k}'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added re-takes', list(R))
