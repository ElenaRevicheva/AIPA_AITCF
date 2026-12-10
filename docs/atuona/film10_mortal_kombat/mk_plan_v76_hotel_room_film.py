"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: the hotel room filmed from four of her stills (plan 10.97).

Her word, 10 Dec between 14:31 and 14:38 UTC, with screenshots of mk8a7, mk8a13, mk8a1 and mk8a5: "film these". Price shown before:
$0.77 each on Kling (Venice), $1.30 on Wan (Venice) if Kling refuses; one take each.

  `vmk8a1`   from mk8a1: the seduction, death watching from the wardrobe, Ule in the armchair, Jean-Marc in the doorway.
  `vmk8a5`   from mk8a5: Kira pulls the luxury skeleton out, shows it to the men, smashes it with a samurai katana
             (her word, 10 Dec between 14:38 and 14:40 UTC: "remember skeleton should be smashed in the end with a samurai knife").
  `vmk8a7`   from mk8a7: Kira's heel on Jean-Marc, Mila at Ule's feet, the skeleton raising its champagne.
  `vmk8a13`  from mk8a13: Ule's lips at Mila's neck, Mila's long legs, Kira over Jean-Marc, the Tom Ford skeleton.
Adult underground arthouse: seduction, never a sex act, no nudity beyond the stills.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v76_hotel_room_film.py"""
import json, shutil, sys, time

ALIVE = (" Everyone stays exactly themselves the whole time: the same faces, the same clothes and jewellery; Kira wears ONE "
         "red ribbon only. Real bodies, real weight, real skin and silk in candlelight, rain running down the dark windows, "
         "the city lights far below; slow sensual underground arthouse, a real 35mm film, never a game or a cartoon, "
         "never explicit.")
M1 = ("Very slowly the camera pushes in across the bed. Kira, on her knees at the foot of the bed, leans forward toward Mila "
      "and runs one fingertip slowly up Mila's bare calf; Mila, lying back on the ivory silk, turns her head and smiles, her "
      "gold bangles catching the light. In the crimson glow of the half-open wardrobe the skeleton slowly turns its skull "
      "toward them. Ule in the velvet armchair lifts his whisky to his lips without taking his eyes off them; Jean-Marc "
      "leans in the doorway, watching. The candle flames tremble." + ALIVE)
M5 = ("Kira, standing tall in her black-and-green leather corset, turns, seizes the skeleton in its tuxedo by the lapel and "
      "pulls it forward into the candlelight, holding it up to Ule and Jean-Marc like a trophy, a mocking smile on her "
      "lips; she lets it go, draws a long gleaming samurai katana and with one fast diagonal slash cuts straight through "
      "it: the skeleton smashes apart, the skull, ribs and arm bones fly and scatter over the ivory silk sheets in a burst "
      "of grey bone dust, the champagne glass shatters. Mila throws her head back and laughs; Ule grins over his whisky; "
      "Jean-Marc steps forward, stunned. The long red ribbon lifts from Kira's arm with the stroke of the blade." + ALIVE)
M7 = ("Kira, sitting on the edge of the bed in her sheer black-and-green leather corset and clear platform heels, slowly "
      "slides the sole of her heel down Jean-Marc's chest as he lies looking up at her, spellbound, his hand rising toward "
      "her ankle; she runs her hand through her hair and looks down at him. Across the room Mila, kneeling by Ule's "
      "armchair, looks up at him and rests her cheek against his knee; Ule watches Kira. In the crimson wardrobe the "
      "skeleton in its tuxedo slowly raises its champagne glass, as if in a toast. The camera drifts slowly to the "
      "right." + ALIVE)
M13 = ("Ule, in the velvet armchair, slowly brushes his closed lips along Mila's neck up to just below her ear, his hand "
       "sliding along her thigh; Mila, sitting on his knee, half closes her eyes but keeps watching Kira across the room, "
       "her long legs in gold heels shifting slowly. Kira, standing over Jean-Marc in her sheer black-and-green leather "
       "corset, presses her clear platform heel to his chest and tosses back her hair; he gazes up at her. In the crimson "
       "wardrobe the skeleton in its plain black tuxedo lifts its champagne glass in a slow toast. The camera glides "
       "slowly in." + ALIVE)

SHOTS = {
    'vmk8a1': {'start': 'mk8a1', 'motion': M1, 'note': '10 Dec 2026 MORTAL KOMBAT 8a: the seduction, death watching from the wardrobe'},
    'vmk8a5': {'start': 'mk8a5', 'motion': M5, 'note': '10 Dec 2026 MORTAL KOMBAT 8a: Kira shows the luxury skeleton and breaks it'},
    'vmk8a7': {'start': 'mk8a7', 'motion': M7, 'note': "10 Dec 2026 MORTAL KOMBAT 8a: Kira's heel on Jean-Marc, the skeleton's toast"},
    'vmk8a13': {'start': 'mk8a13', 'motion': M13, 'note': "10 Dec 2026 MORTAL KOMBAT 8a: Ule at Mila's neck, Kira over Jean-Marc"},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8a-film-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in SHOTS.items():
        plan['shots'][k] = {'engine': 'venice', 'duration': 5, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
