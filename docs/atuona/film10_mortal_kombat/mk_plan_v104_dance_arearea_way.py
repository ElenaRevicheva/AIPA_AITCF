"""10 Dec 2026, MORTAL KOMBAT 8b: the underground dance the Arearea way (plan 10.128).
Her words (between 21:19 and 21:23 UTC): "Find the clip Arearea. There Kira dances with Mila. The dance should be roughly the
same." Then: "Да, вот сделай такое же видео. В нем не отказано было, а просто оно должно быть другое. И должно быть в сексуальных
платьях, либо в сексуальном нижнем белье, либо в максимально коротких платьях. Можно даже без туфлей."
  `mk8b16`  still: image 1 = kD1 (the Arearea dance frame: the pose and the closeness), 2 = kira, 3 = mila. Our club, short
            dresses, barefoot. seedream-v5-pro-edit, $0.12.
  Her yes for the clip (between 21:24 and 21:31 UTC): "Да, я утверждаю такой танец, только ... чтобы не были выкручены тела
  неестественным образом, чтобы голова не оказывалась ... со стороны спины ... движения были естественными" -> anatomy line added.
  `vmk8b16` the clip: the Arearea dance motion (vkD1, which Kling filmed on 11 Oct) in our club, Kling O3 Pro on Venice, 10 s."""
import json, shutil, sys, time
PROMPT = ("Photoreal 35mm film still, full-body medium-wide shot, caught mid-movement, the same closeness and pose as image 1. "
          "A raw concrete underground club at 3 a.m., red and cyan haze drifting low over a wet glittering concrete floor, a dark "
          "crowd dancing in the haze far behind, no moon, no flowers, no idol. Two women dance close together, hips touching, slow "
          "and seductive, both barefoot on the wet concrete. The dark-haired woman has exactly the face of image 2, long wavy black "
          "hair swinging with the turn, in a sheer black lace micro mini dress, a long red silk ribbon tied on her upper arm, one "
          "arm raised into her hair, her eyes catching the lens over her shoulder, lips parted. The platinum-blonde woman has "
          "exactly the face of image 3, hair slicked back, in a liquid gold metal micro mini slip dress with a gold collar, her "
          "hands at the other woman's waist, leaning into the turn, eyes half closed. Long bare legs. Motion blur on the swinging "
          "hair and the hands, sharp faces. Underground luxury fashion film, sensual and intimate, never explicit. Real skin, sweat "
          "and water, heavy film grain, crushed blacks, wide 16:9 frame, no text.")
MOTION = ("Continuous slow sensual dance, the bodies always moving: the dark-haired woman finishes her turn and rolls her body "
          "slowly toward the camera, her wet hair swinging, her hand sliding from her hair down her neck; the blonde follows her, "
          "hands on her waist, both swaying their hips together to a slow deep beat; they turn half around each other, the "
          "dark-haired woman's eyes find the lens again, her lips part, a slow knowing smile; the red ribbon on her arm sways. "
          "The red and cyan haze drifts across their skin and the wet concrete as they move; the crowd sways in the dark behind. "
          "Handheld camera circling slowly with them. Natural human anatomy at every moment: real joints, real weight, each head "
          "stays facing forward on its own neck, no body twists unnaturally, no limbs bend the wrong way, every arm and leg "
          "belongs to the right body. Seductive, intimate, never explicit; nobody undresses; no text.")
IMAGES = {'mk8b16': {'refs': ['kD1', 'kira', 'mila'], 'prompt': PROMPT, 'vmodel': 'seedream-v5-pro-edit',
                     'note': '10 Dec 2026 MORTAL KOMBAT 8b: the underground dance the Arearea way, short dresses, barefoot'}}
SHOTS = {'vmk8b16': {'engine': 'venice', 'duration': 10, 'start': 'mk8b16', 'motion': MOTION,
                     'note': '10 Dec 2026 MORTAL KOMBAT 8b: the dance the Arearea way (Kling O3 Pro, 10 s)'}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES) or any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b16-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items(): plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    for k, v in SHOTS.items(): plan['shots'][k] = v
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), list(SHOTS), '(not made)')
