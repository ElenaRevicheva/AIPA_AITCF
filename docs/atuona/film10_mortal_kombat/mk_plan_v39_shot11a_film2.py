"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 2: film Kira from `mk11a17` (her pick), with the action written for her look.

Her words, 9 Dec about 15:33 UTC, on the screenshot of `mk11a17` (the wider, heavier red ribbon), answering "Do I film
piece 2 from the light-ribbon still ($0.77)?": "no. this is better - go with this one". So `mk11a17` is her still, and
`vmk11a7` is filmed from it.

The action text of `vmk11a7` (written 9 Dec for `mk11a8`, never filmed) said "her hair stays slicked back" and "the same
gold"; both are wrong for her look now (her own loose curls, plan 10.46; the red ribbon instead of the gold cuff, 10.47).
Rewritten here for the same event, before the first run (the id was never run, so no generator id is re-run):
she walks along the edge of the highway in the rain, sees Ule across the lanes, stops, stares, joy slowly comes, one step
toward the road; her curls, coat, cords and the red ribbon move in the wind.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v39_shot11a_film2.py   (then `node gen.mjs video vmk11a7 venice`)"""
import json, shutil, sys, time, os, glob

MOTION = ("Real life, filmed like a real film: nothing of fantasy or of a game. Night, heavy rain, the highway on the bridge, "
          "cars passing behind her. Seconds 0 to 2: she walks along the edge of the highway in her platform heels, a real "
          "walk, her head turned toward the lens; she sees someone across the lanes and slows, then stops, staring, not "
          "believing it, the lips parted. Seconds 2 to 5: slowly a smile of joy comes into her eyes and then her mouth; she "
          "takes one step toward the road, looking for a gap between the cars. The wind and rain move her loose black curls, "
          "swing the open burgundy coat and the silver cords of her dress, and the long red ribbon on her arm streams and "
          "ripples in the wind the whole time. Her face stays toward the lens and in full view the whole time; small, real "
          "expressions. The same woman from the first frame to the last: the same face, the same curls, the same coat, dress "
          "and red ribbon. Real people, real rain, real water; heavy rain falls the whole time and the light breaks in the "
          "drops. No text.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    s = plan['shots']['vmk11a7']
    if glob.glob('clips/vmk11a7*') or glob.glob('logs/vmk11a7*'): sys.exit('vmk11a7 already run, nothing written')
    if s.get('start') == 'mk11a17' and s.get('motion') == MOTION: sys.exit('already set, nothing written')
    assert s['start'] == 'mk11a18'
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-v11a7-{time.strftime("%Y%m%d-%H%M%S")}')
    s['start'] = 'mk11a17'
    s['motion'] = MOTION
    s['note'] = '9 Dec 2026 MORTAL KOMBAT shot 11a piece 2: Kira (her look: curls, burgundy coat, red ribbon) sees Ule across the highway; from her pick mk11a17'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('vmk11a7 now starts from mk11a17 with the new action;', len(MOTION), 'characters')
