"""10 Dec 2026, MORTAL KOMBAT: the new Ule seated where the old one sat, the photo in front of him (plan 10.132).
Her words (between 21:41 and 21:45 UTC): "Давай попробуем, сделаем так. Хорошо. Только он должен переводить взгляд на
фотографию, а фотография стоит сзади него. Фотография должна быть перед ним. Посади его на то место, как сидел старый Уля.
Кстати, старый Ули тоже был неплох. Его можно сделать гличем ... кратковременным гличем перед этим новым Уля."
  `mkjet12`  image 1 = mkjet6q (the old seat: the sofa, the table, the box with the photo in front of him), image 2 = mkjet11
             (the new Ule). nano-banana-pro-edit, $0.23. Then `vmkjet12` on Kling via Venice, $0.77, 5 s."""
import json, shutil, sys, time
PROMPT = ("Keep the place and layout of image 1: the cream leather sofa along the cabin wall of the private jet, the low dark "
          "table in front of it, the open auction box on that table in front of him with the printed photograph of the girl "
          "with the red ribbon standing upright in its lid, fully visible, the crystal decanter beside it. Put the man of image 2 "
          "in the old man's place on the sofa: the same curly light-blond hair, the white shirt open at the collar, the black "
          "overcoat, the gold watch, sprawled at ease, relaxed and vulgar. His feet are NOT on the table: nothing covers the "
          "photograph. He faces the table: the box with the photograph is in front of him, between him and the camera's left. "
          "He holds the thin chain with the one enormous red diamond up before his eyes, studying it, heavy-lidded, tired, "
          "cold, no smile. Low warm night light, deep shadows, darker than image 1. A real photograph from a dark arthouse film, "
          "real skin, 35mm film grain, wide 16:9 frame, no text.")
MOTION = ("Ule sits sprawled on the cream leather sofa, very still. Very slowly he turns the red diamond on its thin chain in the "
          "lamplight, studying it closely, coldly. Then, very slowly, his eyes leave the diamond and drop to the photograph of "
          "the girl with the red ribbon standing in the open box in front of him, and stay on it: he weighs her, critically, "
          "with the tired, vulgar gaze of a fallen angel; the corner of his mouth moves only slightly. He never looks at the "
          "camera. The camera pushes in very slowly. Clouds slide past the black windows. The same face and curly hair the whole "
          "time. A real man, real skin, a real 35mm film, never CGI.")
IMAGES = {'mkjet12': {'refs': ['mkjet6q', 'mkjet11'], 'prompt': PROMPT, 'vmodel': 'nano-banana-pro-edit',
                      'note': "10 Dec 2026 MORTAL KOMBAT: the new Ule on the old sofa, the photo in front of him"}}
SHOTS = {'vmkjet12': {'engine': 'venice', 'duration': 5, 'start': 'mkjet12', 'motion': MOTION,
                      'note': "10 Dec 2026 MORTAL KOMBAT: the new Ule studies the diamond, then the photo (Kling)"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES) or any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet12-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items(): plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    for k, v in SHOTS.items(): plan['shots'][k] = v
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), list(SHOTS), '(not made)')
