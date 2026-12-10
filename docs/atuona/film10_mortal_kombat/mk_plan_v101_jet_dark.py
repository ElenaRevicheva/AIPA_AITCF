"""10 Dec 2026, MORTAL KOMBAT: the darker jet still (plan 10.125).
Her words on vmkjet6r (between 21:03 and 21:06 UTC): "... Лицо Ули некрасивое ... это не сексуальный Ули. И вид у него веселый,
совершенно не вдумчивый ... он должен быть таким вот вульгарным взглядом уставшего ангельского ублюдка, которым он является из
моей поэзии ... красивое норвежское лицо. Посмотри на его портрет." Her yes (between 21:06 and 21:09 UTC): "Yes, make the darker
jet still."
  `mkjet9`  Image 1 = mkjet6q (the jet, the outfit, the box with the photo), image 2 = ule (his portrait). nano-banana-pro-edit,
            $0.23, one take."""
import json, shutil, sys, time
PROMPT = ("Keep the scene of image 1: the private jet cabin at night, the cream leather sofa, the black silk tracksuit and black "
          "overcoat, the black sneakers up on the table, the open auction box with the printed photograph of the girl with the "
          "red ribbon, the crystal decanter, the thin chain with one enormous red diamond in his raised hand. Change the light "
          "and the man. The man has EXACTLY the face of image 2: a handsome rugged Norwegian man in his forties, ice-blue "
          "piercing eyes, strong cheekbones, weathered sun-tanned skin, blond hair swept back with loose longer strands, light "
          "stubble. Frame him closer, from the knees up, his face large and sharp. Low moody night light like image 2: one warm "
          "lamp, deep shadows, the black windows, no flash, no bright fashion light. He is not smiling: heavy-lidded, tired, "
          "vulgar, the weary gaze of a fallen angel and a bastard, his eyes cast down at the red diamond, studying it, lips "
          "slightly parted, utterly still. Sexy, dangerous, mature. A real photograph from a dark arthouse film, real skin, "
          "35mm film grain, wide 16:9 frame, no text.")
IMAGES = {'mkjet9': {'refs': ['mkjet6q', 'ule'], 'prompt': PROMPT, 'vmodel': 'nano-banana-pro-edit',
                     'note': "10 Dec 2026 MORTAL KOMBAT: Ule's jet, dark like his portrait, the weary gaze on the diamond"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet9-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
