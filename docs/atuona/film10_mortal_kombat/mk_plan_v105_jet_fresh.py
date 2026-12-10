"""10 Dec 2026, MORTAL KOMBAT: Ule's jet still drawn fresh from his portrait (plan 10.130).
mkjet9 (an edit of mkjet6q) came back almost a copy. Her yes (between 21:34 and 21:38 UTC): "Да, мы должны сделать jet видео.
Давай, сделай это." -> drawn fresh: image 1 = ule (his portrait: the face and the mood), image 2 = mkjet6q (only the jet, the
outfit, the box with the photo, the diamond). nano-banana-pro-edit, $0.23, one take."""
import json, shutil, sys, time
PROMPT = ("A new photograph, not a copy of image 2. The man is exactly the man of image 1: the same face, the same ice-blue "
          "piercing eyes, the same weathered tanned skin, strong cheekbones, light stubble, blond hair swept back with loose "
          "longer strands; the same dark, moody light as image 1. He wears the black silk tracksuit jacket over a white T-shirt "
          "and the black overcoat of image 2. He sits sprawled, relaxed and vulgar, in a cream leather seat of a luxurious private "
          "jet cabin at night: dark wood, the black oval windows, one warm low lamp, deep shadows, no flash, no bright light. "
          "Framed close, from the chest up, his face large and sharp on the right of the frame. In his raised hand, close to his "
          "face, the thin chain with one enormous red diamond of image 2; his eyes are cast down on the diamond, heavy-lidded, "
          "tired, cold, studying it; no smile, lips slightly parted: the weary, vulgar gaze of a fallen angel and a bastard. On "
          "the table in the soft foreground the open auction box with the printed photograph of image 2 propped in its lid. "
          "Handsome, sexy, dangerous, mature. A real photograph from a dark arthouse film, real skin, 35mm film grain, wide 16:9 "
          "frame, no text.")
IMAGES = {'mkjet10': {'refs': ['ule', 'mkjet6q'], 'prompt': PROMPT, 'vmodel': 'nano-banana-pro-edit',
                      'note': "10 Dec 2026 MORTAL KOMBAT: Ule's jet drawn fresh from his portrait, dark, close, the weary gaze"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet10-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
