"""10 Dec 2026, MORTAL KOMBAT 8a: the bones still, three skeletons only (plan 10.122).
Her words on mkbones2 (between 20:43 and 20:46 UTC): "сейчас это огромная груда костей. Там максимум будет 3 скелета ... должно
быть 3, потому что Ули остался жив и нашел себе новую девочку ... 3 черепа нормально, но ... их очень много, должно быть меньше."
  `mkbones3`  Image 1 = mkbones2 (keep the room, the ribbon, the katana, the chaos), fewer bones. seedream-v5-pro-edit, $0.11."""
import json, shutil, sys, time
PROMPT = ("Keep image 1 exactly: the same room, the same black silk bed, the same light, the red ribbon, the katana, the three "
          "skulls. Change only the amount of bones: far fewer bones, only what three human skeletons would leave, no more: "
          "three skulls, three sets of broken ribs, arm and leg bones, a few vertebrae and pelvis bones, scattered chaotically "
          "and mixed together across the black silk of the bed, a few fallen onto the marble floor. No big heap, no mountain "
          "of bones: the black silk sheet is clearly visible between them. Bones from three bodies jumbled together so it is "
          "hard to tell whose is whose. The wide red satin ribbon tangled through them and trailing to the floor, the katana "
          "lying among them. A real photograph from a dark arthouse film, cold, ominous, 35mm film grain, no gore, no blood, "
          "not cartoon, not CGI, wide 16:9 frame, no text.")
IMAGES = {'mkbones3': {'refs': ['mkbones2'], 'prompt': PROMPT, 'vmodel': 'seedream-v5-pro-edit',
                       'note': "10 Dec 2026 MORTAL KOMBAT 8a: three skeletons' bones scattered on the bed, the ribbon, the katana"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-bones3-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
