"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 3, shown by CUTTING: Ule runs alone, Kira runs alone, each from the portrait.

Her word, 9 Dec about 15:51 UTC, quoting my proposal "Cut between them ... two short pieces, Ule running alone and Kira
running alone, each from their portrait, cut together ... They meet in piece 4. Cost: about $1.76 (two stills, two
5-second clips)." -> "Yes, do that." Then (Russian, her words): "Будь уверен, что движение их, как они бегут, должно быть
медленным, замедленным, как спецэффект в фильмах. Пальто должно спасть с ее плеч или вообще упасть в процессе движения и
показать вот эту ленточку, которая раздевается, красную. И максимально лицо Киры, это должно быть лицо Киры, лицо Ули,
это должно быть лицо Ули, максимально."
  = their run must be slow, slowed down like the special effect in films; the coat must slip off her shoulders or fall
    altogether during the movement and show the red ribbon flying ("раздевается", read as "развевается", flutters);
    Kira's face must be Kira's, Ule's must be Ule's, to the maximum.

How (verified lessons, plan 10.43-10.46, 10.50): a frame among the references is copied, so each still has its OWN
portrait as the only reference, the look in words, the face features named (seen 15:52 UTC on the portraits:
Ule = dark-blond wet hair pulled back to the shoulders, pale blue eyes, weathered tanned skin, a short sandy beard;
Kira = long loose black curls, pale grey-green eyes). Each runs TOWARD THE LENS (the other one is behind the camera), the
camera tracking backward in front: the face large, sharp and turned to us; framed head to knees. Slow motion asked in the
action (high-speed camera) and kept at x2 in the finishing.

  `mk11a20` (ref ule) -> `vmk11a9`: Ule runs from his stopped Lotus toward us, between stopped cars.
  `mk11a21` (ref kira) -> `vmk11a10`: Kira runs toward us; her coat slips off her shoulders and falls to the road; the
  red ribbon flies free.
The wide still `mk11a19` and its action `vmk11a8` are kept, not filmed (10.50).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v41_shot11a_run_cut.py   (adds the ids; then `node gen.mjs image mk11a20` etc.)"""
import json, shutil, sys, time
from mk_plan_v3_key_still import LOOK2
from mk_plan_v4_ule_still import WEAR_ULE

PLACE = ("Night, a violent tropical downpour, the sea viaduct of Panama City's coastal highway, a long concrete bridge over "
         "the black bay; behind, the glass skyscrapers of Panama City with the slim twisted tower whose floors turn like a screw")
ULE_FACE = ("the man of image 1, exactly his face: about 47, a weathered, tanned face with fine lines on the forehead, pale blue "
            "eyes, a straight nose, a short sandy-blond beard, a strong jaw; his dark-blond hair, wet, pulled back and "
            "falling to his shoulders; tall, broad-shouldered")
KIRA_FACE = ("the woman of image 1, exactly her face: pale grey-green eyes, straight dark brows, high cheekbones, a straight nose, "
             "full lips, a strong jaw, olive skin wet with rain; her own long black curly hair, loose and wet, flying behind "
             "her; a tall woman with long slim legs")
WEAR_K = ("an oversized deep burgundy wool coat, open, already slipping back off both her shoulders and down her arms; a very "
          "short silver metal-mesh dress with thin straps and a dense curtain of fine silver chain cords swinging from her "
          "hips; long diamond earrings like bunches of grapes; a diamond cocktail watch; a long ribbon of bright red satin, a "
          "few centimetres wide, knotted around her bare upper arm, its long ends streaming behind her")

def still(face, wear, ref, extra):
    return (f"{PLACE}. Running straight toward the lens along the wet lane, between cars that have braked and stopped with "
            f"their headlights blazing: {face}, wearing {wear}. {extra} A real human running gait in mid-stride, upright, "
            f"head up, the face turned to the lens, large and sharp, lit by headlights: joy, passion, longing, eyes fixed on "
            f"someone just behind the camera. Framed from the head to the knees, the camera close in front of the runner, a "
            f"long lens, the background soft. Slow-motion feeling: rain drops hang in the light. The face is exactly the face "
            f"of image 1. Everything real, like a still from a real film, nothing of fantasy, nothing of a game. "
            f"Reference image: image 1 = {ref}.{LOOK2}"
            ).replace('Caught mid-stride, motion blur on hair, hem and water, the face sharp',
                      'Motion blur on the hair, the clothes and the rain, the face sharp'
            ).replace('light from the street lamp and the city only', 'light from the headlights, the highway lamps and the city only')

STILL_U = still(ULE_FACE, WEAR_ULE, 'ule', "Behind him his gloss-black Lotus hypercar stands stopped across the lane, its door open."
                ).replace('A photograph of a real woman', 'A photograph of a real man')
STILL_K = still(KIRA_FACE, WEAR_K, 'kira', "Her arms reach forward; the coat is sliding off her shoulders behind her.")

SLOW = ("Real life, filmed like a real film with a high-speed camera: true slow motion, every movement slowed down, like the "
        "slow-motion effect in films; nothing of fantasy or of a game. Night, heavy rain, the highway bridge; the camera "
        "tracks backward in front of the runner, keeping the face large and sharp and turned to the lens the whole time.")
END = ("Head up the whole time, never looking down. Small, real expressions: joy, passion, longing. Real people, real rain, "
       "real water; heavy rain falls the whole time and the drops hang and break in the headlights. No text.")
FILM_U = {'start': 'mk11a20', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 3a: Ule runs toward her (cut with 3b), slow motion',
          'motion': (f"{SLOW} He runs toward the lens away from his stopped Lotus, between the stopped cars, in slow motion, "
                     f"a real running gait, covering real ground, never jumping, never in place; his open velvet jacket flies "
                     f"back, the soaked shirt clings, his wet hair swings. The same man from the first frame to the last: the "
                     f"same face, hair and clothes. {END}")}
FILM_K = {'start': 'mk11a21', 'engine': 'venice', 'duration': 5,
          'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 3b: Kira runs toward him (cut with 3a), slow motion, the coat falls, the red ribbon flies',
          'motion': (f"{SLOW} She runs toward the lens between the stopped cars in her platform heels, in slow motion, a real "
                     f"running gait, covering real ground, never jumping, never in place. Seconds 0 to 3: the open burgundy "
                     f"coat slides down off her shoulders and arms as she runs; seconds 3 to 5: it falls away behind her onto "
                     f"the wet road, and the long red satin ribbon on her bare arm flies free and ripples in the wind; her "
                     f"curls and the silver cords of her dress swing. The same woman from the first frame to the last: the "
                     f"same face, curls, dress and red ribbon. {END}")}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in ('mk11a20', 'mk11a21')) or any(k in plan['shots'] for k in ('vmk11a9', 'vmk11a10')):
        sys.exit('mk11a20/21 or vmk11a9/10 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a20-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, p, ref, n in (('mk11a20', STILL_U, 'ule', 'piece 3a still: Ule runs toward the lens'),
                         ('mk11a21', STILL_K, 'kira', 'piece 3b still: Kira runs toward the lens, the coat slipping')):
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': [ref], 'aspect': '16:9',
                             'look': False, 'prompt': p, 'note': f'9 Dec 2026 MORTAL KOMBAT shot 11a {n}; own portrait only'}
    plan['shots']['vmk11a9'] = FILM_U
    plan['shots']['vmk11a10'] = FILM_K
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a20, mk11a21, vmk11a9, vmk11a10 (not filmed);', len(STILL_U), len(STILL_K), 'characters')
