"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4: the turning to stone as a living video (plan 10.68).

Her words, 9 Dec between 22:46 and 22:51 UTC (the clock bounds it), on "Do I film the living turning to stone, 10 s, for
$2.24?": "Yes, film this. And they should move a little bit, so while stone is covering their bodies, they should be alive.
They should be still alive. They shouldn't stand like in a photograph is. Okay, do that."

`vmk11a47`: start mk11a49, NO end frame (vmk11a46 froze the world: start and end in the same pose), ref mk11a37 (her
face), Kling v3 omni on Replicate, 10 s, pro: $2.24.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v55_shot11a_stone_alive.py"""
import json, shutil, sys, time

MOTION = ("Filmed like a real Hollywood film, live action, real physics, real people turning into real stone; nothing of "
          "fantasy, of a cartoon or of a game, never a still photograph: everything is alive and moving for all ten seconds. "
          "The camera moves in a slow, continuous arc around the two of them, so the bridge, the towers and the city lights "
          "slide past behind them. Cars keep driving past in both directions, their headlights and tail lights streaking and "
          "reflecting on the wet road; heavy rain falls hard and splashes on the asphalt and on them; water runs. The woman and "
          "the man are alive: they breathe hard, their chests rise and fall, their wet hair and clothes move, they lean the "
          "last bit closer to each other, their reaching hands slowly come together until their fingertips touch, their eyes "
          "never leave each other, her lips part, his brow trembles; love, longing and fear on their faces. While they move, "
          "from second 2 a real grey stone surface slowly climbs up their bodies like a rising tide, from their feet and shoes "
          "up their legs, over the dress and the suit, up their arms to the touching fingers, up their necks and over their "
          "faces and hair: behind it the colour drains and skin, cloth and hair become matte, cracked, rain-wet grey stone, "
          "real carved stone with weight, never clay, never plasticine, never paint. They keep moving a little the whole time, "
          "slower and slower as the stone rises: a breath, a blink, a last small lean; only in the last two seconds are they "
          "completely stone and still, while the rain, the cars, the city and the camera keep moving around them. Only the red "
          "silk ribbon on her arm stays real red silk and keeps fluttering. Her face is the face of the reference portrait: her "
          "own face and age, her lips bare and natural pale pink, never red, until the stone covers them. No text.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk11a47' in plan['shots']: sys.exit('vmk11a47 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a47v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a47'] = {'start': 'mk11a49', 'engine': 'kling', 'mode': 'pro', 'refs': ['mk11a37'], 'duration': 10,
                                 'motion': MOTION, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4: the living turning to stone, the world moving around them (Kling v3 omni, Replicate, 10 s)'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a47 (not filmed)')
