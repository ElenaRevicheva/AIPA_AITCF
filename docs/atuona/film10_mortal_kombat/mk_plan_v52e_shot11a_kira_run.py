"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: Kira runs from mk11a47 to her approved still mk11a46.

Her words, 9 Dec between 21:12 and 21:14 UTC (the clock bounds it), on mk11a47 and "Do I film Kira from this frame to
your approved still for $1.12?": "Да, вот это сейчас хорошо."

`vmk11a41`: start mk11a47 (coat on her shoulders), end mk11a46 (her approved still: coat at her elbows, ribbon on her bare
left arm), ref mk11a37 (her approved face), Kling v3 omni on Replicate, 5 s, pro: $1.12. She runs the whole 5 s seen head
to heels, no push-in, the coat slides slowly; no stone hand in this take (10.64 and her note of 21:06-21:12).

vmk11a41 FAILED at no charge: "Cannot use reference images together w[ith an end frame]" (E006). So `vmk11a42`: the same
start, end and motion, no reference image (both frames carry her face), $1.12.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v52e_shot11a_kira_run.py"""
import json, shutil, sys, time

MOTION = ("An art-house film for adults, real life, filmed with a high-speed camera: true slow motion; a real woman, real skin, "
          "real rain; sensual and emotionally charged, never pornographic; nothing of fantasy, of a cartoon or of a game. For "
          "all five seconds she keeps running toward the camera and we see her whole figure, from her head to her silver high "
          "heels; the camera tracks backward in front of her at her pace, it never pushes in and never cuts to her face. A long, "
          "smooth, gliding stride in high heels, like a woman crossing a runway in slow motion, every step clearly seen, her "
          "hips swaying, her upper body calm and level, her arms soft and graceful close to her body, her hands open; never a "
          "sprinter, never a pose. As she runs, the burgundy coat slowly slides down off her shoulders, a little more with each "
          "step, uncovering her bare shoulders and upper arms, until it hangs from her elbows and flows open behind her; as it "
          "slides it reveals ONE red satin ribbon tied on the bare skin of her left upper arm, its ends streaming. Her wet skin "
          "catches the headlights, the wet silver satin bodice catches the light, the silver cords swing around her thighs, her "
          "long wet curls float behind her. Her own emotion fills her: desire and pride, a little irony, longing, the fear of "
          "losing him; lips softly parted, eyes heavy and shining, never a big smile, never teeth. Exactly the same face and "
          "the same age as the first frame and the reference portrait from the first second to the last; her lips bare, the "
          "natural pale pink of lips with no make-up, only clear gloss, never red, no lipstick at any moment; the same "
          "earrings, bodice, mesh skirt and cords; her bust held firmly by the fitted satin bodice, natural and calm, steady "
          "while she glides, never bouncing, never changing size; her hands stay human skin, nothing on them changes. ONE red "
          "ribbon only, never on the coat. Heavy rain, the city alive. No text.")

def add_42(plan):
    if 'vmk11a42' in plan['shots']: sys.exit('vmk11a42 already in plan.json, nothing written')
    s41 = dict(plan['shots']['vmk11a41']); s41.pop('refs', None)
    s41['note'] = s41['note'].replace('(Kling v3 omni, Replicate)', '(Kling v3 omni, Replicate, no reference: Kling refuses it with an end frame)')
    plan['shots']['vmk11a42'] = s41

if __name__ == '__main__' and sys.argv[1:] == ['42']:
    plan = json.load(open('plan.json'))
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a42v-{time.strftime("%Y%m%d-%H%M%S")}')
    add_42(plan); json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False); print('added vmk11a42 (not filmed)')
elif __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk11a41' in plan['shots']: sys.exit('vmk11a41 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a41v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a41'] = {'start': 'mk11a47', 'end': 'mk11a46', 'engine': 'kling', 'mode': 'pro', 'refs': ['mk11a37'], 'duration': 5,
                                 'motion': MOTION, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: Kira runs, the coat slides off, from mk11a47 to her approved mk11a46 (Kling v3 omni, Replicate)'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a41 (not filmed)')
