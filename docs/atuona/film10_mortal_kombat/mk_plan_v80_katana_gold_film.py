"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: the two remakes filmed, slow and surreal (plan 10.98).

Her words, 10 Dec between 14:50 and 14:56 UTC: "remake the skeleton shot with a real katana and in clip with Kira and Mila red
ribbon of Kira should be long ... she should touch the inner part of Mila's leg making a line with a golden powder gloss, both
clips should be slower in motion and full of surrealistic special effects". Her yes to the stills, between 15:00 and 15:02 UTC:
"yea stills super, approved". From mk8a18 (katana) and mk8a19 (long ribbon, gold powder). Kling O3 Pro on Venice, $0.77 each;
Wan $1.30 if Kling refuses.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v80_katana_gold_film.py"""
import json, shutil, sys, time

ALIVE = (" Everyone stays exactly themselves: the same faces, clothes and jewellery; Kira wears ONE long red ribbon. Real "
         "bodies, real weight, real skin, silk and steel in candlelight, rain on the dark windows. Dreamlike slow motion "
         "the whole time, like time melting; surreal underground arthouse, a real 35mm film, never a game or a cartoon, "
         "never explicit.")
KATANA = ("In deep slow motion Kira brings the real katana down in one long diagonal stroke through the skeleton in its "
          "tuxedo. The mirror steel leaves a thin trail of white light hanging in the air. The skeleton splits along the cut "
          "and comes apart: the skull, ribs and bones drift apart weightlessly and hang in the air, turning slowly, then "
          "crumble into glittering bone dust; the champagne glass bursts into a slow cloud of crystal drops and golden "
          "bubbles floating upward; the candle flames bend toward the blade. The long red ribbon on Kira's arm unfurls and "
          "floats behind the stroke. Mila laughs, Ule raises his whisky, Jean-Marc freezes mid-step." + ALIVE)
GOLD = ("In deep slow motion Kira slowly draws her gold-dusted fingertip up along the inside of Mila's leg from the knee, "
        "leaving a thin shining line of gold powder on her skin that begins to glow softly like molten light; fine gold "
        "dust lifts from the line and floats up into the air, swirling slowly like a tiny galaxy around their faces in the "
        "candlelight. Mila's lips part, her eyes on Kira; the long ends of Kira's red ribbon slide slowly across the ivory "
        "silk. In the crimson wardrobe the skeleton slowly turns its skull toward them; Ule and Jean-Marc watch, still. The "
        "camera drifts in, very slowly." + ALIVE)

SHOTS = {
    'vmk8a18': {'start': 'mk8a18', 'motion': KATANA, 'note': '10 Dec 2026 MORTAL KOMBAT 8a: the katana stroke through the skeleton, slow, surreal'},
    'vmk8a19': {'start': 'mk8a19', 'motion': GOLD, 'note': "10 Dec 2026 MORTAL KOMBAT 8a: the gold-powder line on Mila's leg, slow, surreal"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a18v-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in SHOTS.items():
        plan['shots'][k] = {'engine': 'venice', 'duration': 5, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
