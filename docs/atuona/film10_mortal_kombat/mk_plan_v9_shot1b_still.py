"""8 Dec 2026, MORTAL KOMBAT, step 5: the film itself begins, in the poem's own order. ONE still: shot 1b in the new look.

RESULT, 8 Dec 19:48 UTC: REFUSED by the picture provider (HTTP 422, "Your prompt violates the content policy of Venice.ai
or the model provider", credits refunded, $0.00, request id in the generator ledger). No picture exists. A refusal is
final: this text is NOT re-worded to pass a filter. The id mk1b3 stays in plan.json as the record; never run it again.
My guess at the cause, not verified: words about a child stand in the same text as the sheer dress and the look line.

Elena, 8 Dec about 19:47 UTC, on Jean-Marc's blouse mk14b4: "super now - approved". All four heroes now have an approved
look (mk1a2 Kira, mk12b3 Ule with the Evija, mk8b2 Mila, mk14b4 Jean-Marc). Shot 1a's still is mk1a2 itself, so the next
piece in the poem's order is 1b. One piece at a time (her rule of the same day): this file adds 1b only.

The lines (1b): "И так хочешь на ручки к маме, / Потеряшке - 41 от роду."
Facts put on screen: she wants to be held by her mother; a lost girl; she is 41; it is still the Panama downpour of 1a.
Her decision of 8 Dec 16:00 UTC stays: the mother is symbolic, never a face: a lap and two hands.
Her birthday dress, the sheer sailor top and the gold are the approved look of mk1a2 (image 1).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v9_shot1b_still.py   (adds the id only; the still is `node gen.mjs image mk1b3`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2, WEAR2

WEAR_1B = (WEAR2.replace('one bare thigh stepping out of the slit', 'one bare leg lying out of the slit')
                .replace('dangling from two fingers of one hand', 'fallen on the step beside her'))

STILL = (f"Medium shot, eye level, night, a deep colonial doorway in the old quarter of Panama City, one step above a street "
         f"that the tropical downpour has turned into a river: tall carved wooden doors with peeling turquoise paint, a floor "
         f"of old patterned cement tiles, a wrought-iron balcony above pouring a curtain of rainwater across the front of the "
         f"doorway, bougainvillea petals floating past on the flooded brick. {KIRA2} has come in out of the rain and folded "
         f"herself down like a child: she kneels on the tiles and lays her whole upper body across the lap of an older woman "
         f"who sits on the doorstep, her wet cheek on the woman's knees, her arms wrapped round the woman's waist, her face "
         f"turned to the camera, large in the frame and sharp. Her eyes are open and look straight into the lens: for this one "
         f"moment the temper is gone, a magnificent forty-one-year-old woman who is a lost little girl again, rain or tears "
         f"on her face, her lips just parted. The older woman's face is never seen, it is above the top edge of the frame: only "
         f"her lap in a plain dark dress and her two worn, tender hands, one sunk in Kira's soaked black curls, the other "
         f"drawing her in by the shoulder. Kira wears {WEAR_1B}. "
         f"The effect, in front of the camera: a warm amber lamp inside the doorway behind them and the cold turquoise light "
         f"of the wet street in front meet on her skin, and the curtain of water falling from the balcony between her and the "
         f"camera breaks both lights into trembling shards. Two burning colours, amber and turquoise, against deep black. "
         f"Reference images: image 1 = mk1a2 (the same woman: her face, her hair, her dress, her striped top, her gold; do "
         f"not copy its place or its pose), image 2 = kira (her face).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught in the middle of the movement, motion blur on the falling water and the stroking hand, the face sharp'
         ).replace('light from the street lamp and the city only', 'light from one warm lamp inside the doorway and the wet street only')

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk1b3' in plan['images']: sys.exit('mk1b3 is already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-1b3-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk1b3'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk1a2', 'kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT shot 1b, new look'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk1b3;', len(STILL), 'characters')
