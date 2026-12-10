"""10 Dec 2026, MORTAL KOMBAT: the two new shots she asked for, stills first (plan 10.107-10.108).
Her words, between 19:16 and 19:31 UTC: "we need to make one more shot sure not porn, sure avoiding cheap striptease, but need
to show symbolically what happens after skeleton is crashed - that 4 of them are making love together and this red ribbon
flows through their bodies - no Cinderella effects! it should be the hottest moment after which Ule is sitting at his private
jet alone, opens his jewelry package from auction house and sees the bracelet chain with unique red diamonds" ... then "and a
photo of this new girl - extract this photo from the still with her or make this still or make a still from the video shot so
that it is clear she is his new exponate and his eyes are fulfilled with extreme irony and then final scene with Kira leaving".
  `mk8a20`  after the katana: the four entwined on the bed, the one red ribbon winding through all of them; symbolic, no nudity
            shown, no sparkle. Image 1 = mk8a17 (the room, the four as approved), 2 = mila (her face), 3 = mk12b3 (Ule's face).
  `mkjet1`  Ule alone in his private jet: the auction-house box, a chain bracelet of red diamonds, and a lot photo of the girl
            of her kept pick 018 (frame at 7.5 s of venice-018-1796741332343.mp4, saved as img/girl018.jpg, free).
            Image 1 = mk12b3 (Ule's face and look), 2 = girl018.
About $0.117 each, Venice seedream-v5-pro-edit. Only after her yes on the price.
Run on Oracle in ~/atuona-film9: python3 mk_plan_v83_love_jet_stills.py, then node gen.mjs image <id> for each."""
import json, shutil, sys, time

LOVE = ("Image 1 is the dark luxury hotel room above the rainy city at night; keep its room, window, lamp and bed, and keep the "
        "four people's faces exactly: Kira the dark-haired woman with the red ribbon, Mila the platinum-blonde woman (her face "
        "exactly as image 2), Ule the man (his face exactly as image 3), and Jean-Marc the man with long locks. The skeleton is "
        "gone: only a few broken bones and grey bone dust lie on the floor by the bed, and a katana leans against the wall. On "
        "the wide bed, in rumpled dark silk sheets, the four lie entwined together as one: tangled limbs, bare shoulders and "
        "backs, hands gripping wrists and hair, faces close, eyes closed, lips parted, breathing; the silk sheets cover their "
        "bodies, no nudity shown, no breasts or genitals visible. One single long thin bright red silk ribbon winds through all "
        "four of them: around Kira's wrist, across Mila's back, between Ule's fingers, over Jean-Marc's shoulder, like one "
        "thread binding them. Deep shadow, one warm low lamp, rain running down the window, city lights blurred; no gold dust, "
        "no sparkles, no glow, no magic, no candles' halos. Hot, symbolic, sensual underground arthouse, not explicit, not a "
        "striptease. A real film still, 35mm grain, photoreal skin and silk, wide 16:9 frame, no text.")
JET = ("A real film still. The man of image 1 (his face, hair and age exactly as image 1) sits alone at night in a cream leather "
       "seat of a private jet cabin, the oval window behind him black with clouds and a blinking wing light; dark suit, open "
       "white collar, a glass of whisky. On the polished walnut table in front of him: an opened black lacquered gift box from "
       "an auction house, tissue paper folded back, a small embossed lot card; on black velvet inside lies a chain bracelet set "
       "with rare deep blood-red diamonds catching the low cabin lamp. Tucked inside the open lid of the box is a printed "
       "photograph, like a lot photo in an auction catalogue: the young woman of image 2 (her face exactly as image 2, wet dark "
       "hair, a red ribbon), clearly his next acquisition, his new exhibit. He holds the red-diamond bracelet up in one hand and "
       "looks from it to the photograph; his eyes full of extreme irony, a cold tired half smile at the corner of his mouth. "
       "Warm low cabin light, deep shadows, quiet luxury, 35mm grain, photoreal, wide 16:9 frame, no text.")
MOON = ("Keep the two women of image 1 exactly: their faces (the blonde exactly as image 2), their bodies, their pose dancing "
        "body to body, foreheads touching, Kira's gloved hand on Mila; keep Mila's liquid-gold gown with its sculpted gold "
        "collar and cuffs and Kira's sheer black lace gown and long lace gloves. Change everything around them: no moon, no "
        "flowers, no petals, no vines, nothing romantic. They dance in a raw underground club in a ruined concrete basement: "
        "wet bare concrete floor, rusted steel beams, smoke, hard red and cold cyan light cutting through the haze, a strobe "
        "flash, sweat on their skin, a dark crowd pressed close behind them. Change their shoes: Kira wears very high black "
        "patent platform stilettos; Mila wears gold high-heeled sandals with thin straps laced up her leg to the knee, this "
        "season's lace-up heel. Both seen whole, head to heels, their long legs and the shoes clearly visible on the wet "
        "concrete. Hot, sharp, sexy, underground arthouse, not sweet. A real film still, 35mm grain, photoreal, wide 16:9 "
        "frame, no text.")
IMAGES = {
    'mk8b8': {'refs': ['mk8b7', 'mila'], 'prompt': MOON,
              'note': "10 Dec 2026 MORTAL KOMBAT 8b seductive dance remade: underground club, no moon or flowers, platform heels, lace-up sandals"},
    'mk8a20': {'refs': ['mk8a17', 'mila', 'mk12b3'], 'prompt': LOVE,
               'note': "10 Dec 2026 MORTAL KOMBAT 8a after the katana: the four entwined, one red ribbon through them (symbolic)"},
    'mkjet1': {'refs': ['mk12b3', 'girl018'], 'prompt': JET,
               'note': "10 Dec 2026 MORTAL KOMBAT: Ule alone in his jet, auction box, red-diamond bracelet, the lot photo of the 018 girl"},
}
if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['images'] for k in IMAGES): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-love-jet-{time.strftime("%Y%m%d-%H%M%S")}')
    for k, v in IMAGES.items():
        plan['images'][k] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'aspect': '16:9', 'look': False, **v}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added', list(IMAGES), '(not made)')
