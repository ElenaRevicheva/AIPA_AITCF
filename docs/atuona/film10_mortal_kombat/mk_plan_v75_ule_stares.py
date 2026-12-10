"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: Mila's pendant and bracelet; Ule stares, his own face (plan 10.96).

Her words, 10 Dec between 14:26 and 14:32 UTC: "Mila should wear a chain with a culon [кулон, pendant] dropping down to her bust
and a bracelet and Ule should just stare at Kira and Jean naturally obsessively, not touch Mila neck, Ule face should be Ule's".
Her yes to the next take.

  `mk8a17`  mk8a16 with: Mila wears a fine gold chain with a pendant falling to her bust, and a gold bracelet; Ule sits back,
            his own face, staring at Kira and Jean-Marc, obsessed, not touching her neck. Kira's half written out as untouchable
            (lesson of 10.95).
Image 1 = mk8a16, image 2 = mk12b3 (Ule's approved face and look), image 3 = mila (her face). About $0.117, Venice
seedream-v5-pro-edit. Adult arthouse, sensual.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v75_ule_stares.py"""
import json, shutil, sys, time

PROMPT = ("Keep image 1 exactly on the RIGHT half: Kira standing tall on her clear platform heels, her sheer black-and-green "
          "leather corset, emerald collar and emerald bracelets, ONE red ribbon knotted on her upper arm with long ends, one "
          "hand in her hair, her heel resting on Jean-Marc, who lies at the foot of the bed looking up at her; do not change "
          "Kira or Jean-Marc in any way. Keep the room, the light and the skeleton in its plain black Tom Ford tuxedo with one "
          "champagne glass. Keep Mila as she is in image 1 (her face exactly as image 3, sitting on Ule's knee, her sheer "
          "tulle top with one strap slipped off her shoulder, her long legs crossed, one lifted, her high gold stilettos), and "
          "add to Mila: a fine long gold chain with a small gold pendant that drops down onto her bust, and a slim gold "
          "bracelet on her wrist. Change Ule: his face is EXACTLY the face of image 2; he no longer kisses or touches Mila's "
          "neck; he sits upright in the armchair, his head turned away from her, staring across the room at Kira and "
          "Jean-Marc, naturally and obsessively, eyes fixed and dark, jaw tight, mouth closed; one hand still rests on Mila's "
          "thigh. Sensual underground arthouse, not explicit. Real skin, tulle and velvet in the candlelight; a real film "
          "still, 35mm, photoreal, wide frame, no text.")

IMAGES = {
    'mk8a17': {'refs': ['mk8a16', 'mk12b3', 'mila'], 'prompt': PROMPT,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a v14: Mila's pendant and bracelet; Ule (own face) stares obsessively at Kira and Jean-Marc"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a17-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
