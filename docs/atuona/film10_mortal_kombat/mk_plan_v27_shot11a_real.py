"""9 Dec 2026, MORTAL KOMBAT, stanza 11a again: maximum human realism; the stone made real; happy, then scared.

Her words, 9 Dec about 13:00 UTC, on the finished shot 11a (`vmk11a2`):
  "make sure that this shot is not like toyish, is not like cartoonish, or like a fantasy movie about Star Wars. So what
   is the most important? That my film is not about fantasy. It is about maximum human realism. Maximum. But sure, with
   this pelicula, with this scenario, with this my underground aesthetic, emotional stuff, wired with surrealistic
   impressionism effects ... it is sexy, but not porn ... It is something vulnerable.
   Right now they are running towards each other and they become stones. And their faces should change. So firstly,
   they are happy to run to each other. But when they see that they turn out to be stones, their faces should show
   emotions ... naturalistically, not like in cartoons when heroes cry or are sad ... They should be scared."

What read as fantasy in `mk11a2` / `vmk11a2` (my reading): the stone was grey cracked statue plaster with a hard edge,
like boots of a costume or a game effect; and both laughed big. So:
  1. The still `mk11a3`: image 1 = mk11a2 (it keeps both faces, the place and the run), ONE change: the stone is a REAL
     material photographed as real: the wet fossil coral limestone of Panama City's old sea walls ("окаменелости" are
     fossils, so the stone is literally fossil stone), growing out of their own skin with no edge, no glow.
  2. The action `vmk11a3`: happy running to each other -> they feel it, glance down -> REAL fear on both faces (eyes
     widen, breath catches, lips part), never a cry, a grin or a grimace; they reach for each other and cannot get there.
     Small and true, because a strong expression also changes a face (plan doc 10.31): fear in the eyes and breath.

corrects: `mk11a2` "grey, weathered, cracked stone, like an old statue ... the stone ending in a rough uneven line just
below the knee" - was a statue effect that reads as fantasy; now real wet fossil limestone grown out of the skin, because
of her words above. corrects: `vmk11a2` "the same small crooked half-smile ... the half-smile still there" - was one
mood held to the end; now happy, then scared, because of her words above.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v27_shot11a_real.py   (adds the ids; still `node gen.mjs image mk11a3`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v11_film_1a_2 import END

STILL = (f"Keep image 1 exactly as it is: the same woman and the same man with the same faces, the same run toward each "
         f"other, the same clothes, gold and wet hair, the same embankment, palms, bay, towers and rain, the same light. "
         f"Change only one thing: the stone on their legs. Now it is real stone, photographed as a real thing, not a "
         f"statue, not plaster, not a costume and not an effect: the pale grey-beige fossil coral limestone of the old "
         f"sea walls of Panama City, porous and pitted, with small fossil shells and bits of coral pressed into it, dark "
         f"and glistening with rain, with white salt stains and a little green moss in the pores. It follows the exact "
         f"living shape of their own feet and calves: their toes, ankles, tendons and muscles are still there, only "
         f"become stone. It has no edge: over a hand's width below the knee their skin turns into it gradually, the skin "
         f"pores becoming the pores of the stone, the skin colour turning to the colour of wet limestone. No cracks of "
         f"light, no glow, no smoke, no sparkle. Everything else stays alive and real. It looks like a real photograph "
         f"of two real people whose legs are becoming real stone. "
         f"Reference image: image 1 = mk11a2 (the frame to keep).{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real woman and a real man'
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught mid-run, motion blur on hair, cloth and rain, both faces sharp'
         ).replace('light from the street lamp and the city only', 'light from the lamps of the embankment and the city only')

FILM = {'start': 'mk11a3', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, maximum realism: happy running to each other, the real stone climbs, they are scared',
        'motion': ("Real people, real life, filmed like a real night on a real street: nothing of fantasy, nothing of a game "
                   "or a cartoon. One short event in three beats. First: Kira and Ule run toward each other along the "
                   "embankment in the rain, happy, their eyes on each other, a real open joy on both faces. Second: their "
                   "legs grow heavy; the wet fossil limestone climbs up from their calves over their knees to their thighs, "
                   "slowly, the skin turning into stone with no edge; they stumble and slow, glance down at their legs for "
                   "a moment and look up at each other again. Third: their faces change to real fear, naturalistic and "
                   "quiet, the way real people look when they are frightened: the eyes widen, the breath catches, the lips "
                   "part, the brows lift; no tears, no crying, no sadness, no grimace, no shout. They reach their hands "
                   "out to each other and cannot take the last step; their fingertips stop a hand's width apart. Both "
                   "faces stay turned three-quarters toward the lens and seen the whole time; her wet hair stays back "
                   "behind her shoulders and never falls over her face; she never looks down for more than a moment. The "
                   "camera is handheld at their height, close, steady, like a real film camera."
                   + END.replace('The same woman from the first frame to the last: the same face, the same hair, the '
                                 'same dress, the same gold.',
                                 'The same woman and the same man from the first frame to the last: the same faces, '
                                 'the same hair, the same clothes, the same gold.'))}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a3' in plan['images'] or 'vmk11a3' in plan['shots']: sys.exit('mk11a3 / vmk11a3 already in plan.json, nothing written')
    assert 'lamps of the embankment and the city only' in STILL and 'same woman and the same man' in FILM['motion']
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a3-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a3'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a2'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, the stone made real (fossil coral limestone), one change'}
    plan['shots']['vmk11a3'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk11a3 and shot vmk11a3;', len(STILL), 'and', len(FILM['motion']), 'characters')
