"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: Mila's heels added to mk8a9 (plan 10.92).

Her words, 10 Dec between 14:05 and 14:08 UTC (written to my proposal, crossing mk8a9): "Mila sits across Ule's lap in the
armchair, leaning back on his chest with her legs over the armrest. Her legs should be long and also wearing high heels but not
like from a striptease - like from Prada fashion carpet. Both stare at Kira and Jean-Marc. Kira wears one red ribbon only, on
her upper arm. What stays: everything else from the still you liked." mk8a9 already has the positions and the one ribbon; this
take adds Mila's red-carpet heels and turns both gazes straight to Kira and Jean-Marc.

  `mk8a10`  mk8a9 with: Mila's long legs in elegant high stiletto sandals of a fashion red carpet; Mila and Ule stare straight
            at Kira and Jean-Marc. Everything else as mk8a9 (a small edit, so "keep image 1" is right here: nobody moves).
Image 1 = mk8a9. About $0.11, Venice seedream-v5-pro-edit. Adult arthouse, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v68_mila_heels.py"""
import json, shutil, sys, time

PROMPT = ("Keep image 1 exactly: the same room, the same people in the same places, the same light, Kira with her ONE red "
          "ribbon on her upper arm and her clear platform heels, Jean-Marc at the foot of the bed, the tuxedo skeleton in the "
          "crimson wardrobe, Ule in the armchair with Mila across his lap leaning back on his chest. Two changes only. First: "
          "Mila's very long bare legs, draped over the armrest, now wear elegant high stiletto sandals like from a Prada "
          "red-carpet show: thin gold straps, a slender gold stiletto heel, refined and luxurious, not a stripper shoe; her "
          "legs long and slender, seen whole to the heels. Second: Mila and Ule both turn their heads and stare straight at "
          "Kira and Jean-Marc, eyes fixed on them, fascinated. Real skin, real silk and leather in the candlelight; a real film "
          "still, 35mm, photoreal, wide frame, no text.")

IMAGES = {
    'mk8a10': {'refs': ['mk8a9'], 'prompt': PROMPT,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a v7: mk8a9 + Mila's red-carpet gold stilettos, both stare at Kira and Jean-Marc"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a10-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
