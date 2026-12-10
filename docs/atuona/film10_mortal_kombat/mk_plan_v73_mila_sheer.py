"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: Mila's notes again, built from mk8a13 so Kira stays whole (plan 10.96).

Her words, 10 Dec between 14:20 and 14:23 UTC: "Mila is better now but heels should be higher and one leg should be like little
bit lifted over another and Ule should be touching her neack [neck] close to the ear"; then between 14:23 and 14:26 UTC:
"maximum transparency of mila's bust". mk8a14 (from mk8a13) gave Mila the legs, the heels and Ule at her ear, but lost Kira: her
ribbon, emeralds and pose were gone and Jean-Marc held Mila's ankle. Not sent. This take starts from mk8a13 again.

  `mk8a15`  mk8a13 with: Mila's slip top made sheer tulle, as transparent as possible; her legs crossed, one lifted over the
            other, in much higher gold stilettos; Ule's lips on her neck below the ear. Kira and Jean-Marc NOT touched.
Image 1 = mk8a13, image 2 = mila (her face), image 3 = mk8a14 (Mila's crossed legs and higher heels, as a pose guide only).
About $0.117, Venice seedream-v5-pro-edit. Adult arthouse, sensual, never explicit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v73_mila_sheer.py"""
import json, shutil, sys, time

PROMPT = ("Keep image 1 exactly on the RIGHT half: Kira standing tall on her clear platform heels, her sheer black-and-green "
          "leather corset, emerald collar and emerald bracelets, ONE red ribbon knotted on her upper arm with long ends, one "
          "hand in her hair, her heel resting on Jean-Marc, who lies at the foot of the bed looking up at her; do not change "
          "Kira or Jean-Marc in any way. Keep the room, the light and the skeleton in its plain black Tom Ford tuxedo with one "
          "champagne glass. Change only the LEFT side, Mila and Ule in the armchair: Mila (her face exactly as image 2) sits on "
          "Ule's knee; her top is now a sheer champagne-gold tulle camisole, as transparent as possible, edged with a thin "
          "line of gold lace; her very long supermodel legs are crossed, one leg lifted over the other knee, pose like in image "
          "3, the foot pointed toward the bed but not touching anything; on her feet extravagant gold Prada runway stilettos "
          "about 14 cm high, needle-thin sculpted gold heels, crystal ankle straps; Ule's closed lips touch her neck just "
          "below her ear, his eyes closed, his hand on her lifted thigh. Sensual underground arthouse, not explicit: no sex "
          "act. Real skin, silk, tulle and velvet in the candlelight; a real film still, 35mm, photoreal, wide frame, no text.")

IMAGES = {
    'mk8a15': {'refs': ['mk8a13', 'mila', 'mk8a14'], 'prompt': PROMPT,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a v12: Mila sheer top, crossed lifted leg, 14 cm gold heels, Ule at her ear; Kira untouched"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a15-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
