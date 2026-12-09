"""9 Dec 2026, MORTAL KOMBAT, stanza 11a, third take: a long, slow run; the stone and the feelings change gradually.

Her words, 9 Dec about 13:14 UTC, on the second take (`vmk11a3`):
  "no. this shot should be retaken. firstly it should show the movement how they run to each other long enough, slowly.
   gradually turning to stones and emotions should change gradually, naturally from happiness to see each other to being
   full of this not understanding what is going on, and fear"

Why the second take could not do it: it was 5 seconds and began with the stone already at their knees and the two of
them one step apart, so there was no run to show and no room for three feelings. So:
  1. A new start frame `mk11a4` (refs: mk11a3 to keep the place, clothes and light; the kira and ule portraits for the
     faces): the same two, but at the START of the run, several long steps apart, glad to see each other, legs all
     living skin, no stone yet; her wet hair blown back so her face is free (the second take lost her face to her hair).
  2. The action `vmk11a4`, TEN seconds (Kling O3 Pro, Venice quote about $1.54, cap $1.60), in three slow stages:
     happiness to see each other -> not understanding what is going on -> fear. The stone is real, plain, dull old wet
     stone (her realism rule, 9 Dec 13:00 UTC), climbing step by step from the feet.

Her second message, 9 Dec about 13:17 UTC, while this was being written: "now everything is too quick and toyish, not
human". So also: everything at a real human pace, with real weight and breath; the stone with no bright shells or
decoration (in `vmk11a3` the white shells read as decoration, like a toy); faces changing only in small, real ways.
Ten seconds is longer than the 5 seconds that kept faces best (plan doc 10.31); the faces are kept turned to the lens and
the expressions small, and the take is checked frame by frame before it is shown.

The first start frame `mk11a4` (made 13:20 UTC) kept them one step apart and cut Ule's trousers to shorts, so it is NOT
filmed; `mk11a5` (refs mk11a4, kira, ule) puts them far apart and gives him back his long trousers; the action starts
from `mk11a5`.

corrects: `vmk11a3` (mk_plan_v27) "One short event in three beats" over 5 seconds, starting with stone at the knees - was
too short and started too late; now ten seconds from the first step, because of her words above.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v28_shot11a_long.py   (adds the ids; still `node gen.mjs image mk11a4`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v11_film_1a_2 import END

STILL = (f"Keep from image 1 the same woman and the same man, the same clothes, gold and wet hair, the same seaside "
         f"embankment of Panama City at night in the tropical downpour, the same palms, bay, glass towers with the spiral "
         f"tower, and the same light. Her face is exactly the face of image 2; his face is exactly the face of image 3. "
         f"Change the moment: this is the START of their run. They are still far apart, about six long steps from each "
         f"other on the wet stone promenade, running toward each other, both turned three-quarters toward the lens so "
         f"that both faces are seen whole and sharp. On both faces a warm, glad smile, the plain happiness of seeing each "
         f"other, small and real, not a laugh. Their legs and bare feet are entirely living skin, wet with rain: no stone "
         f"anywhere yet. The wind blows her long wet hair back behind her shoulders, so her whole face is free. Everything "
         f"is real and lit as a real night street, nothing of fantasy. "
         f"Reference images: image 1 = mk11a3 (place, clothes, light), image 2 = kira, image 3 = ule.{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real woman and a real man'
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught mid-run, motion blur on hair, cloth and rain, both faces sharp'
         ).replace('light from the street lamp and the city only', 'light from the lamps of the embankment and the city only')

FILM = {'start': 'mk11a4', 'engine': 'venice', 'duration': 10, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, third take: ten slow seconds, happiness -> not understanding -> fear, the real stone climbing gradually',
        'motion': ("Real people, real life, filmed like a real night on a real street: nothing of fantasy, nothing of a game, "
                   "a toy or a cartoon. Ten slow seconds, everything changing gradually, never suddenly. Everything moves "
                   "at a real human pace, slower than life rather than faster, never quick, never jerky: real bodies with "
                   "real weight, the chest rising with each breath, wet cloth clinging and swinging, rain on the skin. "
                   "Seconds 0 to 3: Kira and Ule run toward each other along the wet embankment in the rain, slowly, with "
                   "long strides, glad to see each other, a warm smile on both faces, their eyes on each other. "
                   "Seconds 3 to 6: at their feet the skin begins to turn into stone: plain, dull, old wet stone like the "
                   "worn sea wall beside them, grey-beige, with no shells, no decoration, no shine, no glow, no "
                   "edge, the skin colour slowly greying into it; and with every step it climbs a little higher, over the ankles, the calves, the knees; their "
                   "steps grow heavy and short. Their smiles slowly fade into not understanding: the brows draw together, "
                   "they glance down at their legs for a moment and look up at each other again, searching each other's "
                   "eyes, as if to ask what is happening. "
                   "Seconds 6 to 10: the stone climbs over their thighs to their hips and they can hardly move; the not "
                   "understanding slowly becomes fear, naturalistic and quiet, the way real people look when frightened: "
                   "the eyes widen, the breath catches, the lips part, the brows lift; no tears, no crying, no sadness, "
                   "no grimace, no shout. Two steps apart they reach their hands out to each other and cannot close the "
                   "distance; their fingertips stop a hand's width apart. "
                   "Both faces stay turned three-quarters toward the lens and seen the whole time; her wet hair stays "
                   "back behind her shoulders and never falls over her face; their heads stay up, they look down only "
                   "with their eyes. The camera is handheld at their height and moves slowly sideways with them, keeping "
                   "both faces large in the frame, like a real film camera."
                   + END.replace('The same woman from the first frame to the last: the same face, the same hair, the '
                                 'same dress, the same gold.',
                                 'The same woman and the same man from the first frame to the last: the same faces, '
                                 'the same hair, the same clothes, the same gold.'))}

FIX = (f"Keep image 1 as it is: the same woman and the same man, their faces (hers exactly image 2, his exactly image 3), "
       f"their glad smiles, their clothes, gold and wet hair, her hair blown back so her face is free, the same embankment, "
       f"palms, bay, towers, rain and light. Change two things only. First: they are much farther apart, about six long "
       f"steps of wet stone promenade between them, each at the very start of the run toward the other; the camera is a "
       f"little farther back so both are seen full length, from head to bare feet, both faces still clear. Second: he "
       f"wears long slim black evening trousers down to his bare ankles, soaked, not shorts. Nothing else changes. "
       f"Reference images: image 1 = mk11a4 (the frame to keep), image 2 = kira, image 3 = ule.{LOOK2}"
       ).replace('A photograph of a real woman', 'A photograph of a real woman and a real man'
       ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                 'Caught mid-run, motion blur on hair, cloth and rain, both faces sharp'
       ).replace('light from the street lamp and the city only', 'light from the lamps of the embankment and the city only')
FILM['start'] = 'mk11a5'

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a4' in plan['images'] or 'vmk11a4' in plan['shots']: sys.exit('mk11a4 / vmk11a4 already in plan.json, nothing written')
    assert 'lamps of the embankment and the city only' in STILL and 'same woman and the same man' in FILM['motion']
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a4-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a4'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a3', 'kira', 'ule'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, third take start: far apart, glad, no stone yet'}
    plan['shots']['vmk11a4'] = FILM
    else_note = None
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk11a4 and shot vmk11a4;', len(STILL), 'and', len(FILM['motion']), 'characters')
