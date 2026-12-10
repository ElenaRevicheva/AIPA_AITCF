"""10 Dec 2026, MORTAL KOMBAT: the jet and the four filmed (plan 10.119).
Her yes, between 20:29 and 20:31 UTC: "yeah. let us film it." (to "Shall I film the four and the jet now for up to $2.07").
  `vmkjet6q`  from mkjet6q (her black-sneakers pick with the photo she liked laid in the lid). Kling $0.77.
  `vmk8a23`   from mk8a23 (her pick for the four). Kling $0.77; if Kling refuses (refunded), Wan $1.30, her standing rule.
First run (20:30 UTC) stopped at Venice's price check, nothing charged: the two shots had no length; engine and
5 s added (the field the earlier clips carry). Run on Oracle in ~/atuona-film9: python3 mk_plan_v96_jet_four_film.py, then run_jet_four.sh"""
import json, shutil, sys, time
JET = ("Ule sprawls on the cream leather sofa of the private jet at night, legs crossed on the table, black sneakers, black "
       "silk tracksuit and overcoat. The one enormous red diamond swings slowly on its thin chain from his raised fingers; his "
       "eyes follow it, then drop to the photograph of the girl with the red ribbon in the open box; a slow, cold, ironic half "
       "smile. The camera pushes in very slowly toward his face. Soft cabin light, clouds passing the black windows, the crystal "
       "decanter catching the light. A real man with real skin, a real 35mm film, slow, never CGI.")
FOUR = ("Very slowly the camera glides in across the black silk. Kira kisses Ule deeply, his hand sliding into her hair; Mila "
        "arches slowly on the silk, Jean-Marc's hand gliding along her thigh as he lowers his lips to her shoulder; the long red "
        "ribbon slides and tightens over their skin, binding the four together. Rain runs down the tall windows, the chandelier "
        "glimmers, the katana gleams among the broken bones and ash on the marble. Slow, hot, sensual; real bodies, real skin; "
        "artful underground arthouse, a real 35mm film, not explicit.")
SHOTS = {
    'vmkjet6q': {'engine': 'venice', 'duration': 5, 'start': 'mkjet6q', 'motion': JET, 'note': "10 Dec 2026 MORTAL KOMBAT: Ule in his jet, the red diamond, the girl's photo"},
    'vmk8a23': {'engine': 'venice', 'duration': 5, 'start': 'mk8a23', 'motion': FOUR, 'note': '10 Dec 2026 MORTAL KOMBAT 8a: the four with the red ribbon, after the katana'},
}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet-four-film-{time.strftime("%Y%m%d-%H%M%S")}')
    if 'mkjet6q' not in plan['images']:
        plan['images']['mkjet6q'] = {'engine': 'laptop', 'look': False, 'note': '10 Dec 2026 mkjet6 + the photo from mkjet1 laid in the lid, ffmpeg, free'}
    for k, v in SHOTS.items():
        plan['shots'][k] = v
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
