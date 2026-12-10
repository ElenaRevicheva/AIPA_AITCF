"""10 Dec 2026, MORTAL KOMBAT 8b: the underground dance drawn fresh, so Mila wears the crystal pump (plan 10.125).
Four edits (mk8b10, mk8b11, mk8b13, mk8b14) kept the shoes the picture already had. Her yes (between 21:06 and 21:10 UTC): "Yes,
and film the underground dance." -> drawn from scratch: image 1 = mila, 2 = kira (faces), 3 = shoe_crystal (the pump she pointed
at, from mk8b10). seedream-v5-pro-edit, $0.12, one take. Filmed on Wan ($1.30) only if the shoes are right; else shown to her."""
import json, shutil, sys, time
PROMPT = ("A real film still from a dark underground arthouse film. A raw concrete underground club at 3 a.m., red and cyan haze, "
          "wet glittering concrete floor, a dark crowd dancing in the haze behind, no moon, no flowers. Two women dance close "
          "together in the centre, sharp, passionate, hips pressed together, one hand in the other's hair, heads thrown back. "
          "Both are seen whole, head to heels, long legs, the shoes clear on the wet concrete. The platinum-blonde woman has "
          "exactly the face of image 1, in a liquid gold metal mini dress with a gold collar and bangles; on BOTH her feet exactly "
          "the shoe of image 3: very high stiletto peep-toe pumps completely covered in sparkling gold crystals, with a thin gold "
          "ankle strap (no sandals, no T-straps, no rope). The dark-haired woman has exactly the face of image 2, in a sheer "
          "black waxed lace gown slit to the hip, one long red silk ribbon tied on her upper arm; on BOTH her feet black patent "
          "platform stilettos. Each woman wears one matching pair. Sexy, hot, dangerous; real skin, real fabric, 35mm film grain, "
          "photoreal, wide 16:9 frame, no text.")
IMAGES = {'mk8b15': {'refs': ['mila', 'kira', 'shoe_crystal'], 'prompt': PROMPT, 'vmodel': 'seedream-v5-pro-edit',
                     'note': "10 Dec 2026 MORTAL KOMBAT 8b underground dance, drawn fresh: Mila in the crystal pump"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b15-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
