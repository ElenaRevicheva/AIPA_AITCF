"""10 Dec 2026, MORTAL KOMBAT: the Arearea-way dance and the jet, both made inside the filters (plan 10.135).
Her words (between 22:15 and 22:21 UTC): "But we need to make this area style dance. Find a workaround and make it. And yeah, and as
for the jet, we need to make this video in the jet. So also find a workaround as well. Do that."
No rewording of a refused request. What changes is what the filter refused:
  Dance: Kling and Wan refused the micro dresses barefoot (vmk8b15, vmk8b16). `mk8b17` is the first frame of `vmk8b2`, the dance
         Kling already filmed and she approved (Kira in black lace, Mila in the gold gown, the ruined club in the rain), free.
         `vmk8b17` = the Arearea dance motion from it, Kling O3 Pro on Venice, 10 s, $1.54.
  Jet:   three takes blocked; the girl's photo looks very young, bare shoulder. `mkjet13` = mkjet11c with that photo replaced by
         a photograph of a clearly adult woman, dressed, with the red ribbon (nano edit, $0.23). `vmkjet13` from it, Kling, $0.77."""
import json, shutil, sys, time
from mk_plan_v104_dance_arearea_way import MOTION as DANCE_MOTION
from mk_plan_v108_jet11_film import MOTION as JET_MOTION
JET_PROMPT = ("Keep image 1 exactly: the same man, his curly light hair, white shirt, black overcoat, the red diamond in his hand, "
              "the jet cabin, the light, the whiskey, the open auction box. Change only the printed photograph standing in the box: "
              "it is now a fashion portrait of a clearly adult woman of about thirty, a model with a strong, grown-up face and dark "
              "hair, in a high-necked black evening dress with long sleeves, a long red silk ribbon tied on her wrist, photographed "
              "against a dark wall. Everything else unchanged. A real photograph, 35mm film grain, no text.")
IMAGES = {'mk8b17': {'engine': 'laptop', 'look': False, 'note': '10 Dec 2026 first frame of vmk8b2 (approved, Kling-filmed), ffmpeg, free'},
          'mkjet13': {'engine': 'venice', 'aspect': '16:9', 'look': False, 'refs': ['mkjet11c'], 'prompt': JET_PROMPT,
                      'vmodel': 'nano-banana-pro-edit', 'note': '10 Dec 2026 the jet with an adult, dressed woman in the box photo'}}
SHOTS = {'vmk8b17': {'engine': 'venice', 'duration': 10, 'start': 'mk8b17', 'motion': DANCE_MOTION,
                     'note': '10 Dec 2026 MORTAL KOMBAT: the Arearea-way dance from the approved dance frame (Kling)'},
         'vmkjet13': {'engine': 'venice', 'duration': 5, 'start': 'mkjet13', 'motion': JET_MOTION,
                      'note': '10 Dec 2026 MORTAL KOMBAT: Ule Glensdagen, the diamond then the photo (Kling)'}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES) or any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-v110-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images'].update(IMAGES); plan['shots'].update(SHOTS)
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), list(SHOTS))
