"""9 Dec 2026, MORTAL KOMBAT, stanza 3b: the filming text with her movement in it, the wave and the sarcastic smile.

Her words, 9 Dec about 00:38 UTC, on the towers still without the splash (`mk3b5`) and on my action in words (gusts of
rain rock her, her eyes come back to the lens, the strangers step back):
  "she still needs interesting movements fitting the poem in addition to her just walking like for example waving hand
   and smiling sarcastically to all those people standing under the roof"

So the still stays (`mk3b5`); the action changes. What she does, against the stanza:
    "Many a time the bastards hit just like this, / the way you beat your own, till even strangers were afraid."
  - she is hit by the rain and keeps walking ("just like this", "many a time");
  - she turns her eyes to the strangers who stand dry under the roof of the lobby, lifts her hand and WAVES to them, with
    a sarcastic smile (her example, taken as given): the beaten one greets the ones who only watched;
  - at her wave they step back ("even strangers were afraid").
The hand that waves is the one that holds the shoe, on the lobby's side of the frame, so it never crosses her face
(a face is kept only while the model sees it: plan doc 10.25). Her head turns only part of the way; both eyes stay seen.
No burst of water at her face (plan doc 10.30).

corrects: `vmk3b5` (mk_plan_v22): "She does not raise a hand ... her lips closed; at the very end one corner of her mouth
lifts" - was a woman who only walks and is rocked by the rain; now she acts toward the strangers, because of her words
above. `vmk3b5` is not to be filmed.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v23_shot3b_wave.py   (adds the shot only)
Film: node gen.mjs video vmk3b6 venice   (Kling O3 Pro, 5 seconds, see mk_plan_v11 for the environment)"""
import json, shutil, sys, time
from mk_plan_v11_film_1a_2 import END

FILM = {'start': 'mk3b5', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 3b among the towers: the rain hits her, she waves to the strangers under the roof with a sarcastic smile, they step back',
        'motion': ("One short event in three beats. First: she walks toward the lens through the downpour, and a hard gust "
                   "of driven rain hits her from the side; it rocks her shoulders and whips her hair back off her face, and "
                   "she does not slow down. Second: still walking, she turns her eyes and a little of her head toward the "
                   "people in dark suits and evening dress who stand dry under the roof of the lit lobby at the left; she "
                   "lifts the hand that holds the black stiletto shoe, out to her side at the height of her shoulder, and "
                   "waves to them with it, slowly, twice, the shoe swinging from her fingers: a mocking little greeting. "
                   "As she waves, her closed lips pull into a crooked, sarcastic smile, one corner of her mouth higher than "
                   "the other, one eyebrow raised. The people under the roof flinch and step back from her, away from the "
                   "edge, deeper under the roof. Third: she lets the hand fall, and her eyes come back to the lens with the "
                   "same sarcastic smile still on her mouth, as another gust of rain hits her and she does not flinch. "
                   "Her face is in full view for the whole shot, both eyes always seen, never covered by her hair, by the "
                   "water, by the shoe or by her hand; the waving hand stays out at her side and never crosses her face. "
                   "It is the same woman from the first frame to the last. There is never a jet, a burst or a splash of "
                   "water at her face, her nose or her mouth: only rain running down her skin. In the dark glass at the "
                   "right her reflection walks and waves with her. The red light stays. The camera moves backward slowly in "
                   "front of her, keeping her face large in the frame." + END)}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk3b6' in plan['shots']: sys.exit('vmk3b6 already in plan.json, nothing written')
    assert 'mk3b5' in plan['images']
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-3b6-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk3b6'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added shot vmk3b6 (start mk3b5, 5 seconds);', len(FILM['motion']), 'characters')
