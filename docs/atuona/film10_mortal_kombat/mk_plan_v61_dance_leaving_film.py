"""10 Dec 2026, MORTAL KOMBAT: the two extra shots filmed from her stills mk8b7 and mk14b8 (plan 10.80).

Her words, 10 Dec between 11:06 and 11:09 UTC (the clock bounds it), answering "film both clips for $1.54?":
"Yes, film everything. Remember- full bodies with legs on heels in the dance and when Jean and mila and Kira walks -
sure no shoes, it is a sunrise after the night of dance. Go, film it super cool sexy and surrealistic highest quality
human".

  `vmk8b3`  from mk8b7: the seductive dance; the camera pulls back so both are seen whole, head to heels, high heels on
            the wet stone (the still is framed from the shins up).
  `vmk14b4` from mk14b8: the film's last clip (10.79): all barefoot at sunrise; Kira walks away looking back, a thin red
            silk ribbon appears tied on her bare arm, the wind tears it off and it flies up into the sky; the clip ends
            on the ribbon in the air, which passes into the kept stranger-ribbon shot venice-018 (cut on the laptop).
Kling O3 Pro on Venice, 5 s, $0.77 each.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v61_dance_leaving_film.py"""
import json, shutil, sys, time

ALIVE = (" Everyone stays exactly themselves the whole time: the same faces, the same clothes (Kira's black waxed lace "
         "gown with the high lace collar and long lace gloves; Mila's gold beaded dress with the gold collar, bangles and "
         "cuff), real bodies, real weight, real wet skin; the surreal things are real and photographed; a real film, "
         "highest quality, never a game or a cartoon.")
M8B = ("Slow and seductive: Kira and Mila dance body to body in the roofless ruin at night, hips moving together, "
       "Mila's hand sliding slowly down Kira's waist, Kira's gloved arm around Mila's neck, their faces almost touching, "
       "breathing together, eyes half closed. The camera slowly pulls back and lowers so both women are seen whole, head "
       "to heels: their long legs, and their high heels stepping together on the wet glittering stone. Around them the "
       "raindrops hang still in the air like glass beads and drift slowly, bougainvillea flowers float in the air, the "
       "huge full moon glows in the broken roof, the crowd behind them dark and soft." + ALIVE)
M14B = ("Sunrise after the night of dance, all three barefoot. Kira walks barefoot away down the wet stone steps toward "
        "the bay, her black lace train trailing, and turns her head back over her bare shoulder to look at Mila and "
        "Jean-Marc, who sit close and barefoot on the wall above, his arm around her, laughing into each other. As Kira "
        "walks, a thin bright red silk ribbon, about a finger wide, appears tied in a small knot on her bare upper arm; "
        "a gust of wind tears it loose; the ribbon flies up and away, fluttering high into the pale dawn sky with the two "
        "moons, and the camera tilts up to follow it; the clip ends on the red ribbon alone in the air. Mist on the "
        "mirror-still bay. Jean-Marc stays exactly himself: his face, locs, sheer torn ivory blouse, bottle-green silk "
        "trousers." + ALIVE)

SHOTS = {
    'vmk8b3': {'start': 'mk8b7', 'motion': M8B, 'note': '10 Dec 2026 MORTAL KOMBAT 8b extra: seductive dance, pull back to full figures and heels'},
    'vmk14b4': {'start': 'mk14b8', 'motion': M14B, 'note': '10 Dec 2026 MORTAL KOMBAT 14b last clip: barefoot sunrise, the ribbon flies off Kira\'s arm into the sky'},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b3v-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in SHOTS.items():
        plan['shots'][k] = {'engine': 'venice', 'duration': 5, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
