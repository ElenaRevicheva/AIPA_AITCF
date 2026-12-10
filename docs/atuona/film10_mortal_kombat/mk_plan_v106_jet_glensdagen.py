"""10 Dec 2026, MORTAL KOMBAT: Ule as Ule Glensdagen of her novel (plan 10.131).
Her words on mkjet10 (between 21:37 and 21:42 UTC): "у этого Ули недостаточно сексуальное лицо, оно слишком прилизанные волосы
... он выглядит сейчас как какой-то спортсмен баскетбола. Это владелец самого богатого аукционного дома в мире, специализирующегося
на ... Гоген, импрессионисты, андерграундная эстетика. Сейчас он открывает блокчейн, аукционный дом Пастораль на Атуоне.
Погрузись в контент."
Her novel (docs/atuona/2026-10-05_CLOSE_READING_ATUONA.md): "Ule Glensdagen, a curly light-haired Creature who'd aged 47 years
yesterday"; "devilishly-angelically beautiful, as if he'd stepped down from church frescoes"; a Norwegian with a Russian mother
and a Viking father; his hundred identical white shirts; a double whiskey; his Embraer leaving London at midnight.
  `mkjet11`  image 1 = ule (portrait), image 2 = mkjet10 (the diamond, the box with the photo). nano-banana-pro-edit, $0.23."""
import json, shutil, sys, time
PROMPT = ("A new photograph. The man has the face of image 1 (the same ice-blue eyes, strong Nordic bones, light stubble), now "
          "47 years old and devilishly, angelically beautiful, like an angel stepped down from a church fresco gone to the "
          "bad: thick curly light-blond hair falling in loose curls to his jaw, not slicked back. A Norwegian billionaire, the "
          "owner of the world's richest auction house of Gauguin and the Impressionists. He wears one of his hundred identical "
          "crisp white shirts, open at the collar, sleeves rolled, a black cashmere overcoat thrown over his shoulders, a thin "
          "gold watch; nothing sporty. He sits sprawled, relaxed and vulgar, in a cream leather seat of his Embraer private jet "
          "at midnight: dark walnut, the black oval windows, one warm low lamp, deep shadows, a double whiskey on the table. "
          "Framed close, from the chest up. He holds up the thin chain with the one enormous red diamond of image 2 close to "
          "his face, studying it, heavy-lidded, tired, cold; no smile, lips slightly parted: the weary vulgar gaze of a fallen "
          "angel and a bastard. In the soft foreground the open auction box with the printed photograph of image 2 in its lid. "
          "Sexy, dangerous, refined. A real photograph from a dark arthouse film, real skin, 35mm film grain, wide 16:9, no text.")
IMAGES = {'mkjet11': {'refs': ['ule', 'mkjet10'], 'prompt': PROMPT, 'vmodel': 'nano-banana-pro-edit',
                      'note': "10 Dec 2026 MORTAL KOMBAT: Ule Glensdagen in his Embraer, curls, white shirt, the red diamond"}}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-jet11-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
