"""8 Dec 2026, MORTAL KOMBAT, the key still made again. ONE still, shown to Elena before anything else is made.

Elena, 8 Dec about 17:20 UTC: "I do not really like this key still. We should make another version more looking like Kira.
She's magnificent. She's sexy ... look at her temperament ... And it should be rain in Panama"; "we need to change the clothes
of Kira and Mila. They are just too simple ... something extraordinary, sexy, hot ... truly luxurious"; "stick to the poem
content, because the content is full of details and facts"; "we have yesterday's director's cut super cool approach".

What changed against mk1a (the first take stays in plan.json and on disk):
  - her face is large and looks into the lens (in mk1a her head was thrown back, small in a wide frame, hair straight);
  - the place can only be Panama: Casco Viejo sea wall, royal palms, the towers of Panama City across the bay;
  - she STROLLS (the poem: "Ты гуляешь под ливнем в Панаме"), she does not run;
  - her age is the poem's ("Потеряшке - 41 от роду"); it is her birthday ("Ты ДР свой хочешь залить"), so she is dressed for it;
  - the sailor's striped shirt stays because the poem names it ("морская тельняжка тебе стала не по размеру"), now sheer silk;
  - wardrobe from the 2026 runways: liquid black satin slip gown, hip-high slit, sheer layer, gold on skin
    (sources in docs/atuona/2026-12-08_MORTAL_KOMBAT_FILM_PLAN.md section 10);
  - yesterday's Director's Cut rules for a still (src/atuona-creative-ai.ts liveStillDirective): a photograph of real people,
    caught mid-movement in the poem's own verb, ONE effect in front of the camera (BROKEN LIGHT), two burning colours against
    true black, no artist and no art movement named (mk_plan_v1.LOOK named three photographers: not used here).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v3_key_still.py   (adds the id only; the still itself is `node gen.mjs image mk1a2`)"""
import json, shutil, sys, time

LOOK2 = (" A photograph of a real woman, not an illustration: real skin with pores, fine hairs and uneven tone, rain running "
         "over it, no retouching, no smooth doll skin. 35mm film still, heavy grain, anamorphic lens, light from the street lamp "
         "and the city only, true black in the shadows. Caught mid-stride, motion blur on hair, hem and water, the face sharp. "
         "Luxurious, sensual adult cinema: implied, never explicit. The picture fills the whole frame edge to edge. No text, no "
         "letters, no watermark, no logo.")

KIRA2 = ("Kira (the woman from the kira reference image, exactly the same face: 41 years old, heavy long black curls, soaked "
         "and wild, never blue; pale freckled skin; piercing pale grey-green eyes under strong dark brows; full dark lips)")

WEAR2 = ("her birthday dress: a floor-length gown of liquid black satin cut on the bias, thin straps, a deep neckline and a "
         "slit open to the hip, soaked and clinging to her body, one bare thigh stepping out of the slit; over it, far too big "
         "for her and sliding off one shoulder, a sheer silk-mesh sailor's striped top, black and ivory stripes, the rain "
         "making it transparent; a fine gold chain at her throat, a thin gold body chain at her waist, heavy gold hoop "
         "earrings; barefoot, her gold stiletto sandals dangling from two fingers of one hand")

STILL = (f"Three-quarter shot from mid-thigh up, eye level, night, the old sea wall of Casco Viejo in Panama City in a violent "
         f"tropical downpour at the height of the rainy season: red brick paving under ankle-deep running water, tall royal "
         f"palms bending in the wind, a peeling colonial balcony heavy with bougainvillea, and across the black bay the glass "
         f"towers of Panama City glowing through sheets of warm rain. {KIRA2} strolls straight toward the camera through the "
         f"water, unhurried, hips swinging, chin up, her eyes locked on the lens with a slow dangerous half-smile: a magnificent "
         f"woman with a temper, who owns this street tonight. She wears {WEAR2}; her free hand lifts the wet hem. "
         f"The effect, in front of the camera: one amber sodium street lamp behind her and the cold turquoise glow of the "
         f"towers break in every raindrop into trembling shards of light that fall across her skin, the satin and the flooded "
         f"brick. Two burning colours, amber and turquoise, against deep black. Reference image: image 1 = kira.{LOOK2}")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk1a2' in plan['images']: sys.exit('mk1a2 is already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-keystill-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk1a2'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT key still, second version'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk1a2;', len(STILL), 'characters')
