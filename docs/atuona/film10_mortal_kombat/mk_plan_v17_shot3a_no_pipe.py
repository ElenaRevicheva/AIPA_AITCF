"""8 Dec 2026, MORTAL KOMBAT, shot 3a: the pipe removed from the still, and the action written as an EVENT.

Elena, 8 Dec about 21:55 UTC, on mk3a2 (I had told her: the rain comes out of a pipe in the sea wall, like a hose):
  "Yes, remove the pipe. And what is most important, that scenario should be interesting. It's not like a podium where
   heroes are just going back and forth. So this poem has very interesting scenario. Not just like going or sitting or
   walking. Okay?"

1. The still mk3a3: image 1 = mk3a2, ONE change, the pipe and its jet removed; the rain has no source. A reference frame
   keeps its face and lets an object be changed (plan doc 10.16, verified again on mk1a3), and her face in mk3a2 is right.

2. The action. corrects: mk_plan_v16 FILM (vmk3a2: "her head turns with the blow ... she brings her face back to the lens,
   lifts her chin and stands") and plan doc 10.3 stanza 3 "she takes it standing" (my reading) - was a pose held for ten
   seconds; now an event with a beginning, a turn and an end, because of her words above.
   The event is the poem's own: "Ливень наотмашь" (a backhand blow) and, in the next two lines of the same stanza, "Много
   раз вот так били паскуды" (many a time the bastards hit just like this). So the rain does to her what they did:
     - the blow lands: her head snaps aside, the heel is torn out of her fingers and falls in the mud;
     - it puts her down on one knee, one hand in the black mud;
     - she gets up out of the mud, slowly, and turns her face back INTO the rain.
   Three beats, one continuous movement, no walking. vmk3a2 is NOT to be filmed (it starts from the frame with the pipe).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v17_shot3a_no_pipe.py   (adds the ids only; the still is `node gen.mjs image mk3a3`)
Film only after her word on the still and on this action: node gen.mjs video vmk3a3 venice  (Kling O3 Pro, see mk_plan_v11)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v11_film_1a_2 import END

STILL = (f"Keep image 1 exactly as it is: the same woman with the same face and the same grave look, the same wet black "
         f"curls thrown to the right, the same black satin gown, sheer striped top and gold jewellery, the same black "
         f"stiletto heel in her hand, the same pose, the same mud flat with its pools and splashes, the same fishing boat, "
         f"the same sea wall, palms and amber street lamp, the same towers of Panama City, the same clear sky full of stars. "
         f"Change only one thing: the pipe. Remove the pipe and its nozzle at the left edge of the picture, and remove the "
         f"single jet of water that shoots out of it. There is no pipe, no hose, no nozzle and no jet anywhere. In their "
         f"place the left side of the picture is empty dark night air above the sea wall, and the rain has no source: it "
         f"comes out of that empty dark as a wide, level sheet of thousands of separate raindrops, as tall as she is, "
         f"flying sideways from the left edge of the frame, lit from behind by the amber lamp, and it bursts on her cheek, "
         f"her shoulder and her hip exactly as before. Nothing else in the picture changes. "
         f"Reference image: image 1 = mk3a2 (the frame to keep).{LOOK2}"
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught at the moment of the blow, motion blur on the flying rain and her hair, the face sharp')

FILM = {'start': 'mk3a3', 'engine': 'venice', 'duration': 10, 'note': '8 Dec 2026 MORTAL KOMBAT shot 3a, new look, the rain strikes her down, she gets up',
        'motion': ("One continuous event in three beats. First: the level sheet of rain hits her from the left like the back "
                   "of a hand; her head snaps to the side, her wet curls fly across her face, and the black stiletto heel is "
                   "torn out of her fingers and falls into the mud. Second: the blow puts her down on one knee in the black "
                   "mud, one hand sunk in it to the wrist, the satin gown dragging in the water; she stays there for one "
                   "breath, head down, the rain beating on her bare shoulders. Third: she pushes herself up out of the mud, "
                   "slowly, wipes her mouth with the back of her muddy hand, and turns her face straight back into the rain, "
                   "chin up, eyes open, taking it. Her face is the same face from the first frame to the last: grave, lips "
                   "closed, no smile, no laugh. The sky stays clear and full of stars while the rain flies sideways out of "
                   "the empty dark; there is no pipe and no hose. The camera stands low and still, then pushes in slowly "
                   "toward her face as she rises." + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk3a3' in plan['images'] or 'vmk3a3' in plan['shots']: sys.exit('mk3a3 / vmk3a3 already in plan.json, nothing written')
    assert 'Caught at the moment of the blow' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-3a3-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk3a3'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk3a2'], 'aspect': '16:9',
                               'look': False, 'prompt': STILL, 'note': '8 Dec 2026 MORTAL KOMBAT shot 3a, the pipe removed, the rain out of nowhere'}
    plan['shots']['vmk3a3'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk3a3 and shot vmk3a3 (the shot is text only, not filmed);', len(STILL), 'characters')
