"""9 Dec 2026, MORTAL KOMBAT, stanza 11a in the new look: ONE still, Kira AND Ule, the first "we" of the poem.

Her words, 9 Dec about 12:27 UTC, on the finished shot 4: "Approved. Okay, so, but where is our Ule? Where is our Mila?
Where is our John? I just see for a while just Kira. We should, I think, pivot to other heroes, right?"

Where the other heroes stand in her poem (plan doc, the shot table): Ule enters at 10b ("the old lover") and 11a is the
first "we"; Mila at 8b (the dance); Jean-Marc only at 14b ("the other fanatical lovers"). Stanzas 5 to 8a are Kira alone
in her words. The film is still assembled in the poem's order, so making these pieces first changes nothing in the cut
(shooting out of sequence). I start with 11a: the first stanza where "we" stands in her own words, and an event.

Stanza 11a, word by word:
    "Мы такие забавные антагонизмы, / окаменелости на бегу."
    -> "We are such funny antagonisms, / fossils on the run."
  - "мы" (we): Kira and Ule, in one frame, for the first time.
  - "антагонизмы" (antagonisms): they come at each other head-on, like two fighters.
  - "забавные" (funny): the same small crooked half-smile on both faces; they know each other too well.
  - "окаменелости на бегу" (fossils on the run): caught mid-run, and from their bare feet up to their knees they are
    already turning to grey stone while the rest of them is still alive and running. This is the one impossible thing of
    the SURREAL look (build_cut.py LOOK['11a'] = 'S').
  - Panama: the embankment by the bay, the glass towers, the spiral tower among them.
Not in her lines, so not in the picture: the Lotus (it is in 12a, "твоим Лотусом"), other people, props.
Her faces: the cast portraits are the only references (image 1 = kira, image 2 = ule; plan doc 10.16). Ule wears his
approved look (`mk12b3`, mk_plan_v4 WEAR_ULE); Kira her gown and the striped top, barefoot (the shoes were thrown away
in shot 4).

corrects: mk11a (mk_plan_v1.py: two full figures running toward each other from opposite ends of the frame, not
Panama) - was two small figures far apart; now both close, faces large, in the new look, only her words.

The filming text is written here and NOT run.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v26_shot11a_still.py   (adds the ids only; the still is `node gen.mjs image mk11a2`)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2, KIRA2
from mk_plan_v4_ule_still import ULE2, WEAR_ULE
from mk_plan_v11_film_1a_2 import END

WEAR_K = ("her birthday dress: a floor-length gown of liquid black satin cut on the bias, thin straps, a deep neckline and a "
          "slit open to the hip, soaked and clinging to her body, one bare leg out of the slit; over it, far too big for her "
          "and sliding off one shoulder, a sheer silk-mesh sailor's striped top, black and ivory stripes; a fine gold chain "
          "at her throat, heavy gold hoop earrings; barefoot")

STILL = (f"Shot from the knees up, eye level, night, the seaside embankment of Panama City in a violent tropical downpour: "
         f"the wet stone promenade, royal palms bent in the wind, the black bay at the right, and behind them the glass "
         f"skyscrapers of Panama City with the twisting spiral tower among them, lit turquoise in the rain. Two people run "
         f"at each other head-on and are caught one long step apart, in profile to each other and turned three-quarters "
         f"toward the lens, so that both faces are seen whole: at the left {KIRA2}, in {WEAR_K}; at the right {ULE2}, "
         f"in {WEAR_ULE}, barefoot too. Both lean forward into the run like two fighters coming in, fists loose, his open "
         f"jacket and her open striped top flying back. On both faces the same small crooked half-smile, the lips closed, "
         f"their eyes locked on each other: two who know each other far too well. Her face is the face of image 1, his "
         f"face is the face of image 2, both large in the frame and sharp. "
         f"One impossible thing: from their bare feet up to their knees both of them have already turned to stone in the "
         f"middle of the run: grey, weathered, cracked stone, like an old statue, with rain running over it, the stone "
         f"ending in a rough uneven line just below the knee, where living wet skin and cloth begin. Above the knees they "
         f"are alive and running. Their stone feet stand in the puddles of the promenade. Nobody else is in the picture. "
         f"The effect, in front of the camera: everything is real and lit as a real night street; the only impossible "
         f"thing is the stone. Amber lamps of the embankment and the cold turquoise glow of the towers. "
         f"Reference images: image 1 = kira, image 2 = ule.{LOOK2}"
         ).replace('A photograph of a real woman', 'A photograph of a real woman and a real man'
         ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                   'Caught mid-run, motion blur on hair, cloth and rain, both faces sharp'
         ).replace('light from the street lamp and the city only', 'light from the lamps of the embankment and the city only')

FILM = {'start': 'mk11a2', 'engine': 'venice', 'duration': 5, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, new look: Kira and Ule run at each other and turn to stone on the run',
        'motion': ("One short event. They run at each other along the embankment in the rain, both faces turned three-"
                   "quarters toward the lens and seen the whole time, their eyes locked on each other, the same small "
                   "crooked half-smile on both. With every step the grey stone climbs higher up their bodies, from the knees "
                   "to the hips, to the waist, to the chest, slowing them, until one step apart, close enough to touch, "
                   "they stop, turned to stone up to the shoulders in the middle of the run, his hand reaching for her and "
                   "hers for him. Only their faces stay alive: living skin, wet hair, the eyes still locked, the half-smile "
                   "still there. The rain runs over the stone. Their faces stay in full view for the whole shot, never "
                   "covered by hair or by a hand. The camera moves slowly sideways around them, keeping both faces large "
                   "in the frame." + END.replace('The same woman from the first frame to the last: the same face, the '
                                                  'same hair, the same dress, the same gold.',
                                                  'The same woman and the same man from the first frame to the last: '
                                                  'the same faces, the same hair, the same clothes, the same gold.'))}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a2' in plan['images'] or 'vmk11a2' in plan['shots']: sys.exit('mk11a2 / vmk11a2 already in plan.json, nothing written')
    assert 'lamps of the embankment and the city only' in STILL and 'a real woman and a real man' in STILL
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a2-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a2'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['kira', 'ule'], 'aspect': '16:9',
                                'look': False, 'prompt': STILL, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, new look, both portraits only: Kira and Ule run at each other, stone to the knees'}
    plan['shots']['vmk11a2'] = FILM
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added image mk11a2 and shot vmk11a2 (the shot is text only, not filmed);', len(STILL), 'characters')
