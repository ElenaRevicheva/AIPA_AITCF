"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: Mila on one knee of Ule (plan 10.93).

Her words, 10 Dec between 14:08 and 14:10 UTC (crossing mk8a10, which added Mila's gold red-carpet heels to mk8a9): "no Mila
should sit on one knee of Ule clearly showing her long legs in high heels - Ule is full of desire and passion". Her yes.

  `mk8a11`  Kira, Jean-Marc, the skeleton and the room as in mk8a10; Mila and Ule in a NEW pose: she sits upright on one of his
            knees, turned to the camera, her long legs crossed and seen whole down to the gold stilettos; Ule in the armchair
            holds her waist, his face full of desire; both look at Kira and Jean-Marc.
Image 1 = mk8a10. About $0.11, Venice seedream-v5-pro-edit. The lesson of 10.90: a pose change is written out in full.
Adult arthouse, sensual, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v69_mila_on_knee.py"""
import json, shutil, sys, time

PROMPT = ("Image 1 shows the room and everyone. Keep from image 1 only: the room, the light, the rainy city window, the tuxedo "
          "skeleton with champagne in the crimson wardrobe, and Kira and Jean-Marc exactly as they are on the right (Kira "
          "standing on clear platform heels with ONE red ribbon on her upper arm, her heel on Jean-Marc, who lies at the foot "
          "of the bed). REDRAW the left side with a new pose for Mila and Ule: Ule (his face, midnight-blue velvet jacket, "
          "ivory shirt open, loose black tie) sits in the velvet armchair by the window, his whisky set down on the side "
          "table; Mila (her face, long platinum hair, gold silk and lace lingerie, gold collar, bangles, chandelier earrings) "
          "no longer lies across his lap: she sits upright on ONE of his knees, sideways, her back straight, turned toward the "
          "camera, her very long slender legs crossed and stretched out in front of the chair, seen whole from her hips down "
          "to her elegant high gold strappy stiletto sandals, refined like a Prada red carpet. Ule's hand holds her waist, his "
          "other hand on her knee; his face is full of desire and passion, his eyes burning. Both Mila and Ule look across the "
          "room at Kira and Jean-Marc. Sensual underground arthouse, not explicit: no sex act. Real skin, real silk and velvet "
          "in the candlelight; a real film still, 35mm, photoreal, wide frame, no text.")

IMAGES = {
    'mk8a11': {'refs': ['mk8a10'], 'prompt': PROMPT,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a v8: Mila sits on one knee of Ule, long legs in gold stilettos, Ule full of desire"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a11-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
