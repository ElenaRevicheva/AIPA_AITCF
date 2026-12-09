"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: Kira's energy from the poem, written into vmk11a25 before it is filmed.

Her words, 9 Dec between 19:06 and 19:09 UTC (the clock bounds it): "As for Ole is super cool. Ole is good in sitting in his
car. Ole is good running. Just you did very good job. But as for should make her true Kira with her energy. Dive again
inside the content of my poetry. There is energy of Kira. She's not a porn star. She's not a sprinter. She is Kira. She
is a luxurious editorial chief of editorial. She's a personal assistant of Ule. Dive there."
Then, about 19:09 UTC (her screenshot shows 2:09 PM Panama), on mk11a23 with its two ribbons: "it should sit just one red
ribbon, not two ribbons on both hands" -> mk11a37 (v49) already has ONE ribbon.

Kira in poem #101, read again: "you stride, now swimming, now wading", "You strut along, little lost one, so funny; humour
heals the nerves", "I stand, and Stoically I follow Etiquette", "all of it my irony, a Woman's True Tale", "we are such
funny antagonisms, fossils on the run". A woman of etiquette, irony and stoic poise: the editor-in-chief of a luxury
magazine and Ule's personal assistant. She strides and glides; she never sprints and never poses. The longing and the
fear show under the poise, in her eyes. So v49's "soft, sensual, hips swaying" is replaced before filming.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v49b_shot11a_kira_energy.py"""
import json, os, shutil, sys, time
from mk_plan_v48_shot11a_piece4_notes import STONE

MOTION = ("Real life, filmed like a real drama with a high-speed camera: true slow motion; a real woman, real skin, real rain; "
          "nothing of fantasy, of a cartoon or of a game. She is the editor-in-chief of a luxury magazine and his personal "
          "assistant: a woman of etiquette, irony and stoic poise, magnetic, elegant, sure of her power. Even running in the "
          "rain she keeps her bearing: upright, chin up, shoulders back and open, long fluid elegant strides like a woman "
          "crossing her own runway, her open hands relaxed, her arms graceful, never a sprinter's pumping arms, never a fist, "
          "never a pose. Her wet silver cords swing around her thighs, her long wet curls float behind her. Under the poise, "
          "only her eyes give her away: longing and vulnerability. The camera slowly pushes in to her face. Seconds 0 to 2: "
          "a proud, composed face, eyes fixed on him just behind the camera, lips softly parted, the faintest ironic corner "
          "of a smile, never a big smile, never teeth. Seconds 2 to 3.5: her stride grows heavy, she slows, the poise cracks, "
          "she does not understand; her open hand rises into the frame, reaching for him. "
          f"{STONE} She feels it; quiet human fear, the breath caught, the eyes wet and wide, still looking at him, head up, "
          "her face never hidden by her hair. Exactly the same face and the same age as the first frame from the first "
          "second to the last: she never looks older; her lips stay their natural pale colour with only clear gloss, never "
          "red, never lipstick; the same earrings and dress; ONE red ribbon only, on her left arm; no coat. Heavy rain. "
          "No text.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if os.path.exists('clips/vmk11a25__venice-kling-o3-pro.mp4'): sys.exit('vmk11a25 already filmed, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-v49b-{time.strftime("%Y%m%d-%H%M%S")}')
    s = plan['shots']['vmk11a25']; s['motion'] = MOTION
    s['note'] = '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b again: Kira with her energy from the poem (editor-in-chief, poise, irony), no lipstick, her face; a touch of stone on her hand'
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('vmk11a25 motion rewritten,', len(MOTION), 'characters')
