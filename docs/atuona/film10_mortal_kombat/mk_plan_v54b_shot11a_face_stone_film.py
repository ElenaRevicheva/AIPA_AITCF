"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4: Kira's living face and the turning to stone, filmed from her approved stills.

Her words, 9 Dec between 22:22 and 22:25 UTC (the clock bounds it), on mk11a48/49/50 and "Do I film both clips from these
stills for $2.24?": "Sure, do this."

  `vmk11a45` Kira's face: start mk11a48, ref mk11a37 (her approved face), Kling v3 omni on Replicate, 5 s pro: $1.12.
  `vmk11a46` the turning to stone: start mk11a49 (alive), end mk11a36 (her approved statues), no ref (Kling refuses refs
             with an end frame), Kling v3 omni on Replicate, 5 s pro: $1.12.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v54b_shot11a_face_stone_film.py"""
import json, shutil, sys, time

LIPS = ("Exactly the same face and the same age as the first frame and the reference portrait from the first second to the "
        "last; her lips bare, the natural pale pink of lips with no make-up, only clear gloss, never red, no lipstick at any "
        "moment; her body and her bust unchanged, nothing on her skin changes.")
FACE = ("An art-house film for adults, real life, a high-speed camera, true slow motion; a real woman, real skin, real rain; "
        "nothing of fantasy, of a cartoon or of a game. A close-up: she runs toward the camera, which moves backward just in "
        "front of her at her pace, her face filling the frame, her wet curls and long earrings swinging with every step, her "
        "shoulders rising and falling with her breath. Her face is fully alive and her expression keeps changing, like a great "
        "actress in one take: seconds 0 to 1.5 longing, her eyes searching for him beyond the camera, lips parted, the breath "
        "visible in the cold rain; seconds 1.5 to 2.5 she sees him: hope lights her eyes, the beginning of a smile without "
        "teeth; seconds 2.5 to 3.5 a flash of irony at herself, one corner of her mouth, a tiny lift of an eyebrow; seconds 3.5 "
        "to 5 something is wrong: her stride grows heavy, the smile fades, quiet fear and wonder, eyes wet and wide, still "
        "looking at him, head up, her face never hidden by her hair. Rain on her lashes and skin, headlights sliding over her "
        "face. " + LIPS + " ONE red ribbon on her bare left upper arm. Heavy rain. No text.")
STONE = ("Filmed like a real Hollywood film with a high-speed camera, true slow motion, real physics; nothing of fantasy, of a "
         "cartoon or of a game; real people turning into real stone. The two living people run toward each other through the "
         "heavy rain, reaching for each other's hands, and slow down as they turn to stone. From the first second a real grey "
         "stone surface climbs up their bodies like a slow wave, from their feet and shoes up their legs, over the cloth of "
         "the dress and the suit, up their arms to their fingers, up their necks and over their faces and hair: behind the "
         "wave the colour drains away and skin, cloth and hair become matte, cracked, rain-wet grey stone, real carved stone "
         "with weight, never clay, never plasticine, never paint; their movement slows as the stone rises and stops completely "
         "when it reaches their faces; their last living look is at each other. By the last second they are two grey stone "
         "statues, rigid, nothing on them moves, the tie and the dress are stone. Only the red silk ribbon on her arm stays "
         "real red silk. Everything around them lives: heavy rain falls, cars pass in the far lanes, water runs on the road. "
         "The camera stays still. No text.")

SHOTS = {
    'vmk11a45': {'start': 'mk11a48', 'engine': 'kling', 'mode': 'pro', 'refs': ['mk11a37'], 'duration': 5, 'motion': FACE,
                 'note': "9 Dec 2026 MORTAL KOMBAT shot 11a piece 4: Kira's face alive, her expression changing (Kling v3 omni, Replicate)"},
    'vmk11a46': {'start': 'mk11a49', 'end': 'mk11a36', 'engine': 'kling', 'mode': 'pro', 'duration': 5, 'motion': STONE,
                 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4: the two turn to stone, ending on her approved statues mk11a36 (Kling v3 omni, Replicate)'},
}

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in SHOTS): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a45v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots'].update(SHOTS)
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(SHOTS), '(not filmed)')
