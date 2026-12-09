"""9 Dec 2026, MORTAL KOMBAT, stanza 11a, fourth take: two people running to embrace, and stopped by the past.

Her words, 9 Dec about 13:32 UTC, on the third take (`vmk11a4`):
  "No, it's looking like they are playing a game, like a Star Wars or a computer game ... their emotions are not natural
   human emotions. When two people are running towards each other, they are full of this happiness ... joyfulness,
   wanting to see each other, to hug each other, full of passion ... but when they're turning to stones, gradually they
   feel scared. They do not understand what's going on. Like in life, when two people getting attached to each other,
   they are some kind of stuck because they have their experiences in the past, they have their mistakes in the past,
   and they feel like stuck before getting too close. They are afraid that they may again make the mistake, destroy
   everything ... When the moment comes that they are getting too close, they like become stuck. So they're like turning
   stones. Right now, it's looking like a game that they're jumping towards each other. They should run gradually,
   slowly, motion of running, not jumping. And then when they are getting close to each other, they are gradually,
   slowly motioned, turning stones, and their faces show this fear, this anxiety, this paralysis of the past"

Root cause (mine): in `mk11a2` (mk_plan_v26) I read "антагонизмы" as a fight and wrote "Both lean forward into the run
like two fighters coming in, fists loose". Every later frame was made from that one, so they crouched and lunged with
fists, which reads as a fighting game. Her meaning: the antagonism is inside them (the wish to hold each other against
the fear from the past), and "fossils on the run" is that fear stopping them just before the embrace.

So, from her words:
  1. Start frame `mk11a6` (refs: mk11a5 for the place, clothes and light; the kira and ule portraits for the faces):
     the pose changed entirely: upright, a real natural run, arms beginning to open for the embrace, joy and passion.
  2. Action `vmk11a5`, ten seconds: a real slow run (not jumping) -> close, the stone rises slowly, joy turns to anxiety
     -> stopped an arm's length apart, the open arms frozen before the embrace, fear and paralysis on both faces.
     They keep looking at each other and never down (every take where they looked down at their legs dropped Kira's head
     and her hair hid her face).

corrects: `mk11a2` (mk_plan_v26) "Both lean forward into the run like two fighters coming in, fists loose" - was a fight;
now two people running to embrace, because of her words above. corrects: `vmk11a4` (mk_plan_v28) "they glance down at
their legs" - was looking down; now they never look down, because her face was lost each time.

The start frame `mk11a6` came out with them about two steps apart (the distance has collapsed in every frame so far),
so the first beat asks for true slow motion over the last steps instead of a long distance.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v29_shot11a_embrace.py   (adds the ids; still `node gen.mjs image mk11a6`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v11_film_1a_2 import END

STILL = (f"Keep from image 1 the same woman and the same man, the same clothes, gold and wet hair, the same seaside "
         f"embankment of Panama City at night in the tropical downpour, the same palms, bay, glass towers with the spiral "
         f"tower, and the same light. Her face is exactly the face of image 2; his face is exactly the face of image 3. "
         f"Change their bodies and their faces completely: this is not a fight and not a game. Two lovers run toward each "
         f"other to embrace, about five steps apart, a real, natural run: bodies upright, heads up, one foot on the wet "
         f"stone and the other lifting behind, no crouching, no leaning forward, no fists. Their hands are open and their "
         f"arms are beginning to open toward each other for the embrace. On both faces the real joy and passion of two "
         f"people who want to hold each other: eyes shining and fixed on each other, lips parted in a soft, breathless "
         f"smile. Her long wet hair streams back behind her shoulders, so her whole face is free. The camera stands a "
         f"little in front of them, at eye level, so both faces are seen three-quarters and sharp; both are seen from head "
         f"to bare feet. Everything is real, like a still from a real film, nothing of fantasy. "
         f"Reference images: image 1 = mk11a5 (place, clothes, light), image 2 = kira, image 3 = ule.{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real woman and a real man'
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught mid-run, motion blur on hair, cloth and rain, both faces sharp'
         ).replace('light from the street lamp and the city only', 'light from the lamps of the embankment and the city only')

FILM = {'start': 'mk11a6', 'engine': 'venice', 'duration': 10, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, fourth take: running to embrace, stopped by fear of the past, turning to stone',
        'motion': ("Real people, real life, filmed like a scene from a real film: nothing of fantasy, nothing of a game, a "
                   "fight or a cartoon. Everything slow and gradual, never sudden. "
                   "Seconds 0 to 4: two lovers run the last steps toward each other along the wet embankment in the rain "
                   "to embrace, in true slow motion like a real film shot at a high frame rate, so these few steps last "
                   "four seconds: a real, natural run, bodies upright, heads up, feet landing and pushing off the wet stone, never "
                   "jumping, never crouching, no fists; their arms open toward each other; their faces full of joy and "
                   "passion, eyes shining and fixed on each other, a soft breathless smile. "
                   "Seconds 4 to 7: when they are close, their steps grow slow and heavy, as if something holds them; "
                   "the skin of their feet and legs slowly turns into plain, dull, old wet stone, rising very slowly "
                   "from the feet over the ankles and calves to the knees, with no edge, no shine, no glow. They feel "
                   "it but they do not look down: they keep looking at each other. The joy slowly drains from their "
                   "faces; they do not understand what is happening; anxiety comes into their eyes. "
                   "Seconds 7 to 10: they stop an arm's length apart, stuck, unable to take the last step; the stone "
                   "reaches their hips; their open arms freeze in the air just before the embrace, their fingers almost "
                   "touching. On both faces a quiet, real fear: the fear of people who were hurt before and are afraid "
                   "to make the same mistake again and destroy everything; eyes wide and wet, the breath shallow and "
                   "held, the lips slightly parted and trembling, the eyes still on each other. No tears falling, no "
                   "crying, no grimace, no shout. "
                   "Their heads stay up the whole time; her wet hair stays back behind her shoulders and never covers "
                   "her face; both faces are seen three-quarters and sharp from the first second to the last. The "
                   "camera moves slowly on a dolly at eye level, a little in front of them, like a real film camera."
                   + END.replace('The same woman from the first frame to the last: the same face, the same hair, the '
                                 'same dress, the same gold.',
                                 'The same woman and the same man from the first frame to the last: the same faces, '
                                 'the same hair, the same clothes, the same gold.'))}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a6' in plan['images'] or 'vmk11a5' in plan['shots']: sys.exit('mk11a6 / vmk11a5 already in plan.json, nothing written')
    assert 'lamps of the embankment and the city only' in STILL and 'same woman and the same man' in FILM['motion']
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a6-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a6'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a5', 'kira', 'ule'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, fourth take start: running to embrace, arms opening'}
    plan['shots']['vmk11a5'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk11a6 and shot vmk11a5;', len(STILL), 'and', len(FILM['motion']), 'characters')
