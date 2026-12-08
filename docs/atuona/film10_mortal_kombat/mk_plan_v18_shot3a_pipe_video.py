"""8 Dec 2026, MORTAL KOMBAT, shot 3a: the still with the pipe (mk3a2) filmed as a little video of its own.

Elena, 8 Dec about 22:35 UTC, on shot 3a with both stills in it (plan doc 10.26):
  "Yeah good but this was integrated as a photo but I want to make a little video out of this where her face will change
   and water will exploit out of the pipe and then what you previously achieved will be added in combination, without
   shorting or wiping anything"

Read as:
  - the pipe still must MOVE as a filmed video, not as a photo with a slow camera;
  - in it the water bursts ("explodes") out of the pipe and the expression of her face changes;
  - the shot made before (her still, the filmed blow and rise, the pipe photo) is added after it, whole: nothing of it is
    cut shorter and nothing is removed.

The text keeps the lesson of plan doc 10.25: the video model keeps a face only while it sees it. So her face is turned to
the lens for the whole clip and is never covered by hair, water or a hand; one beat only; five seconds ("a little video"),
half the usual length, which also gives the face less time to go.
"her face will change" is taken as her expression changing (grave -> eyes shut under the blow -> a slow dangerous
half-smile, lips closed: the look of her approved key still mk1a2). My reading; if she meant something else, this take is
kept and a new id is made.

vmk3a2 (mk_plan_v16, the old standing text) stays never to be filmed. This is a new id from the same still.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v18_shot3a_pipe_video.py   (adds the shot id only)
Film:  VENICE_VIDEO_MODEL=kling-o3-pro-image-to-video VENICE_OMIT=aspect_ratio,resolution BUDGET_USD=<ledger+1.55>
       VENICE_BUDGET_USD=<venice+1.55> node gen.mjs video vmk3a2p venice"""
import json, shutil, sys, time
from mk_plan_v11_film_1a_2 import END

FILM = {'start': 'mk3a2', 'engine': 'venice', 'duration': 5, 'note': '8 Dec 2026 MORTAL KOMBAT shot 3a, the pipe still as a little video: the water explodes, her face changes',
        'motion': ("One short event. The pipe in the sea wall at the left bursts: the jet of water explodes out of it with "
                   "sudden force, a great white fan of water and spray that flies level across the frame and breaks on her "
                   "cheek, her bare shoulder and her hip, throwing her wet curls back behind her. She does not step back and "
                   "she does not turn away: her face stays turned to the lens, in full view for the whole shot, never "
                   "covered by her hair, by the water or by a hand. Her expression changes: at the blow her eyes shut and "
                   "her jaw sets; then she opens her eyes again, straight into the lens, and her grave mouth slowly turns "
                   "into a dangerous half-smile, lips closed, no teeth. The heel swings in her hand; the mud splashes at "
                   "her feet; the sky stays clear and full of stars. The camera stands still and pushes in very slowly "
                   "toward her face." + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk3a2p' in plan['shots']: sys.exit('vmk3a2p already in plan.json, nothing written')
    assert 'mk3a2' in plan['images']
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-3a2p-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk3a2p'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added shot vmk3a2p (5 s, from mk3a2)')
