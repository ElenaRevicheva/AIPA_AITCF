"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: mk8a12 corrected (plan 10.94).

Her words, 10 Dec between 14:17 and 14:20 UTC: "and delete the chain from skeleton - just tom ford suite on skeleton and champagne
glass". Also carried: her notes of 14:10-14:16 that mk8a12 did not fully fix (the chair still too close to the bed, the heels
not high and extravagant enough, the legs not supermodel long).

  `mk8a13`  mk8a12 with: the skeleton in a plain black Tom Ford tuxedo and only a champagne glass (no chain, no watch, no
            jewellery); Mila and Ule's armchair moved back to the window, away from the bed; Mila's legs longer, in very high
            extravagant Prada-style heels.
Image 1 = mk8a12, image 2 = mila (her face). About $0.114, Venice seedream-v5-pro-edit. Adult arthouse, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v71_skeleton_tomford.py"""
import json, shutil, sys, time

PROMPT = ("Keep from image 1: the room and its light, and Kira and Jean-Marc exactly as they are on the right (Kira standing on "
          "clear platform heels with ONE red ribbon on her upper arm, her heel on Jean-Marc lying at the foot of the bed); "
          "keep Mila and Ule's faces and their pose together (Mila sitting on one of Ule's knees, Ule's closed lips at her "
          "neck, his hands on her thigh and knee). Three changes. FIRST, the skeleton in the crimson wardrobe: dress it ONLY in "
          "a sleek black Tom Ford tuxedo with satin peak lapels, a white shirt and a black bow tie, holding ONE champagne "
          "glass; remove the gold chain, the watch and every piece of jewellery from it. SECOND, move Mila and Ule's velvet "
          "armchair back against the far rainy window, well away from the bed, with a wide stretch of dark floor between "
          "them and the bed; nothing of theirs touches the bed. THIRD, Mila (her face exactly as image 2) has extraordinarily "
          "long supermodel legs, crossed and stretched out, seen whole to the toe, in extravagant Prada runway heels: very "
          "high 12 cm pointed stilettos in gold metallic leather with crystal straps around the ankle and a sculpted gold "
          "heel. Real skin, silk and velvet in the candlelight; a real film still, 35mm, photoreal, wide frame, no text.")

IMAGES = {
    'mk8a13': {'refs': ['mk8a12', 'mila'], 'prompt': PROMPT,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a v10: skeleton in plain Tom Ford tuxedo + champagne only; chair to the window; Mila's Prada heels"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a13-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
