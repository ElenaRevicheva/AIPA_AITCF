"""10 Dec 2026, MORTAL KOMBAT: Ule's jet still remade on her notes (plan 10.110).
Her words, between 19:37 and 19:39 UTC: "No, this is not Uli's face. It's not Uli. Look at the Uli's portrait ... And look at
this ribbon. And look at the bracelet and chain. No, it should be thinner. It should be truly luxurious, something unique.
Maybe a chain with one diamond, just one, but enormous, red. And Uli should sit in a luxurious private jet. Now it's small,
it's tiny, it is not comfortable. He should be surrounded by luxurious atmosphere, and he should wear an extremely luxurious
costume as well, like Tom Ford or something like that. But make it super luxurious. And Uli should be Uli."
  `mkjet2`  Image 1 = ule (his approved portrait: the face), 2 = mk12b3 (his approved look), 3 = girl018 (the lot photo).
About $0.117, Venice seedream-v5-pro-edit, one take.
Run on Oracle in ~/atuona-film9: python3 mk_plan_v84_jet_ule_luxury.py, then node gen.mjs image mkjet2"""
import json, shutil, sys, time
PROMPT = ("A real film still. The man is EXACTLY the man of image 1: the same face, the same lean rugged face with sharp "
          "cheekbones, piercing pale blue eyes, light stubble, long dark-blond hair slicked back, his age; the same man as in "
          "image 2. He sits alone at night in the vast main lounge of an ultra-luxury private jet: a wide cabin like a penthouse, "
          "deep cream leather club armchair and a long sofa, polished dark walnut and brushed gold, a thick carpet, soft warm "
          "hidden lighting, a crystal decanter, large oval windows black with night clouds. He wears an extremely luxurious "
          "midnight-blue velvet Tom Ford dinner jacket with silk satin peak lapels, a crisp white shirt open at the collar, a "
          "slim gold watch. On the walnut table before him, an opened black lacquered box from a famous auction house, its "
          "tissue folded back and an embossed lot card; tucked in the open lid, a printed lot photograph of the young woman of "
          "image 3 (her face exactly as image 3, wet dark hair, a red ribbon), clearly his next acquisition, his new exhibit. "
          "From his fingers hangs a very thin, delicate platinum chain with one single enormous blood-red diamond, unique, "
          "catching the light. He looks from the red diamond to the photograph, his eyes full of extreme cold irony, a faint "
          "bitter half smile. Quiet obscene luxury, deep shadows, 35mm grain, photoreal, wide 16:9 frame, no text.")
IMAGES = {'mkjet2': {'refs': ['ule', 'mk12b3', 'girl018'], 'prompt': PROMPT,
                     'note': "10 Dec 2026 MORTAL KOMBAT: Ule (his own face) in a vast luxury jet lounge, Tom Ford velvet, one enormous red diamond on a thin chain, the lot photo"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet2-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
