"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b again: Kira from her APPROVED still, no lipstick, soft and sensual.

Her words, 9 Dec between 19:03 and 19:06 UTC (the clock bounds it): "I see how your task is being performed, and against
Kira is with red lipstick. Kira should stay without red lipstick, and her face should be the face of Kira. And moreover,
she's running, and her body is shaped in not a sexy way. It is. She's not looking sexy. She's not looking vulnerable.
She's not looking this like Dakota Johnson, fulfilled with sexual energy. She's just running like an ordinary woman on
sprint."

Why mk11a33 / vmk11a22 failed: mk11a33 was a NEW frame from the portrait (an athletic sprint, fists); in vmk11a22 the big
smile of "joy" aged her face and coloured her lips. Fix: start from mk11a23, the Kira still she approved (her face,
the long grapevine earrings); one small change only (10.46): the burgundy coat gone and with it the second red ribbon
that flew from it -> ONE ribbon, on her left arm. The softness goes into the motion: a slow gliding run, no smile, lips
softly parted, longing, then fear and the patch of stone. No actress is named in any prompt.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v49_shot11a_kira_soft.py"""
import json, shutil, sys, time
from mk_plan_v48_shot11a_piece4_notes import STONE

STILL = ("Keep image 1 exactly: the same woman, exactly the same face, the same age, the same eyes, brows, nose, mouth and "
         "jaw, the same bare lips with only clear gloss and no lipstick, the same long black curls, the same long grapevine "
         "diamond earrings, the same silver mesh dress with its long silver cords, the same bracelets, the same pose, the "
         "same place, light, rain and camera. Change two things only: the burgundy coat is gone, she wears no coat, her bare "
         "shoulders and arms wet with rain; and the red ribbon that flies loose on the left side of the picture is gone. "
         "ONE red satin ribbon only remains: the one knotted around her left upper arm, as in image 1. Reference image: "
         "image 1 = mk11a23.")
MOTION = ("Real life, filmed like a real romantic drama with a high-speed camera: true slow motion; a real woman, real skin, "
          "real rain; nothing of fantasy, of a cartoon or of a game. She runs toward the lens in a slow, soft, gliding run, "
          "never a sprint: no pumping arms, no fists, her hands open and soft, her shoulders loose, her hips swaying, her body "
          "soft and feminine, the wet silver cords swinging around her thighs, her long wet curls floating; vulnerable, "
          "sensual, full of desire, like a woman running into the arms of the man she loves. The camera slowly pushes in to "
          "her face. Seconds 0 to 2: longing, eyes fixed on him just behind the camera, lips softly parted, never a big smile. "
          "Seconds 2 to 3.5: her steps grow heavy, she slows, she does not understand; her open hand rises into the frame, "
          f"reaching for him. {STONE} She feels it; quiet human fear, the breath caught, the eyes wet and wide, still looking "
          "at him, head up, her face never hidden by her hair. Exactly the same face and the same age as the first frame from "
          "the first second to the last: she never looks older; her lips stay their natural pale colour with only clear "
          "gloss, never red, never lipstick; the same earrings and dress; ONE red ribbon only, on her left arm; no coat. "
          "Heavy rain. No text.")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'mk11a37' in plan['images'] or 'vmk11a25' in plan['shots']: sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a37-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['images']['mk11a37'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a23'], 'aspect': '16:9',
                                 'look': False, 'prompt': STILL,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: her approved mk11a23, no coat, one ribbon'}
    plan['shots']['vmk11a25'] = {'start': 'mk11a37', 'engine': 'venice', 'duration': 5, 'motion': MOTION,
                                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b again: Kira soft, sensual, no lipstick, her face; a touch of stone on her hand'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added mk11a37, vmk11a25 (not filmed)')
