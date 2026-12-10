"""10 Dec 2026, MORTAL KOMBAT, stanza 8a: vmk8a13 re-written slow and surreal before it is filmed (plan 10.98).

Her words, 10 Dec between 15:01 and 15:05 UTC, about vmk8a7, the katana and gold remakes and vmk8a13: "all those should be
fulfilled with surrealism effects". vmk8a7 was already filming (its effects go in on the laptop, free); vmk8a13 had not
started, so its motion is replaced here. Same price, $0.77 on Kling (Wan $1.30 if refused).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v81_8a13_surreal.py"""
import json, os, shutil, sys, time

M13 = ("In deep dreamlike slow motion, like time melting: Ule, in the velvet armchair, slowly brushes his closed lips along "
       "Mila's neck up to just below her ear, his hand sliding along her thigh; Mila, on his knee, half closes her eyes but "
       "keeps watching Kira. Kira, standing over Jean-Marc in her sheer black-and-green leather corset, presses her clear "
       "platform heel to his chest and tosses back her hair in slow motion; strands of her hair float as if under water. "
       "Surreal effects: the candle flames stretch into long ribbons of light; the rain on the window stops in mid-air and "
       "hangs like diamonds; the champagne in the skeleton's raised glass rises out of the glass as floating golden "
       "bubbles; Kira's shadow on the wall moves a moment after she does; fine gold dust drifts slowly through the room. "
       "The skeleton in its plain black tuxedo lifts the glass in a slow toast. The camera glides in very slowly."
       " Everyone stays exactly themselves: the same faces, clothes and jewellery; Kira wears ONE red ribbon. Real bodies, "
       "real skin, silk and velvet in candlelight; surreal underground arthouse, a real 35mm film, never a game or a "
       "cartoon, never explicit.")

if __name__ == '__main__':
    if any(os.path.exists(f'logs/{f}') for f in ('vmk8a13_r.log', 'vmk8a13_rw.log')) or \
       any(f.startswith('vmk8a13_') for f in os.listdir('clips')):
        sys.exit('vmk8a13 already started or filmed, nothing changed')
    plan = json.load(open('plan.json'))
    shutil.copy('plan.json', f'plan.json.bak-pre-8a13-surreal-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk8a13']['motion'] = M13
    plan['shots']['vmk8a13']['note'] = "10 Dec 2026 MORTAL KOMBAT 8a: Ule at Mila's neck, Kira over Jean-Marc; slow, surreal"
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('vmk8a13 motion now slow and surreal')
