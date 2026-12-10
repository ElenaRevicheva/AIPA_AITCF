"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: vmk8a7 to Wan after Kling refused, slow and surreal (plan 10.98).

Kling's answer at 15:05 UTC: "provider_content_policy ... Credits have been refunded" ($0). Her standing word: "If Kling refused,
rejected, make it on WAN through Venice" (Wan 3.0, $1.30, one take). Her word between 15:01 and 15:05 UTC: "all those should be
fulfilled with surrealism effects", so the motion is re-written slow and surreal before the Wan take.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v83_8a7_wan_surreal.py"""
import json, os, shutil, sys, time

M7 = ("In deep dreamlike slow motion, like time melting: Kira, sitting on the edge of the bed in her sheer black-and-green "
      "leather corset and clear platform heels, slowly slides the sole of her heel down Jean-Marc's chest as he lies looking "
      "up at her, spellbound; she runs her hand through her hair and her dark strands float as if under water. Across the "
      "room Mila, kneeling by Ule's armchair, rests her cheek against his knee while Ule watches Kira. Surreal effects: the "
      "candle flames stretch into long ribbons of light; raindrops stop on the window and hang like diamonds; fine gold dust "
      "drifts slowly through the air; in the crimson wardrobe the skeleton in its tuxedo raises its champagne glass and the "
      "bubbles float up out of it like tiny golden planets. The camera drifts slowly to the right."
      " Everyone stays exactly themselves: the same faces, clothes and jewellery; Kira wears ONE red ribbon. Real bodies, "
      "real skin, silk and velvet in candlelight; surreal underground arthouse, a real 35mm film, never a game or a "
      "cartoon, never explicit.")

if __name__ == '__main__':
    if any(f.startswith('vmk8a7_') and not f.endswith('.part') for f in os.listdir('clips')):
        sys.exit('vmk8a7 already filmed, nothing changed')
    plan = json.load(open('plan.json'))
    shutil.copy('plan.json', f'plan.json.bak-pre-8a7-wan-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk8a7']['motion'] = M7
    plan['shots']['vmk8a7']['note'] = "10 Dec 2026 MORTAL KOMBAT 8a: Kira's heel on Jean-Marc; slow, surreal; Wan after Kling refused"
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('vmk8a7 motion now slow and surreal')
