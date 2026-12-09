"""9 Dec 2026, MORTAL KOMBAT, stanza 11a piece 4b: the satin Kira filmed with her portrait as a reference (lips, face).

Her words, 9 Dec between 20:08 and 20:22 UTC (the clock bounds it), on piece 4 v5: "So, you showed me many times the still
where lips of Kira are not red. I approved this still. Now again, Kira is with red lips. Her bust is again jumping back
and forth, not beautifully. It is shown very shortly that she's running, so this is a very hard shot. It's not easy, but
we should make it. So as for Ule, it's okay. As with Kira, she is not beautiful there. As far as it comes to statues,
they are like from white stone. But reverse back to the still that I approved. I approved the still where the stones are
standing. Show me this still again. I approved it. Because right now it's not good. I don't like how these statues look."

Kling O3 Pro on Venice gets only the start frame, and it paints colour on her lips as she moves (vmk11a22, 29, 34). Kling
v3 omni on Replicate (gen.mjs engine `kling`) also takes reference images: `vmk11a35` from mk11a41 with refs kira +
mk11a41, mode pro ($1.12). A second take on Seedance 2.5 (`vmk11a36`, $1.16, start frame only). Both on her Replicate credit.

Run on Oracle in ~/atuona-film9: python3 mk_plan_v51_shot11a_kira_refs.py"""
import json, shutil, sys, time
from mk_plan_v50b_shot11a_kira_satin_glide import MOTION as M50B

A = "her lips stay their natural pale colour with only clear gloss, never red, never lipstick;"
B = ("her bust held by the fitted satin bodice, natural, moving only softly and subtly with her stride, never bouncing, "
     "never jumping, never shaking, never changing size;")
assert M50B.count(A) == 1 and M50B.count(B) == 1
MOTION = M50B.replace(A, "her lips stay exactly as in the first frame and in the reference portrait: bare, the natural pale pink "
                         "of lips with no make-up, only clear gloss; never red, never darker, no lipstick, no lip colour at any "
                         "moment;"
                ).replace(B, "her bust held firmly by the fitted satin bodice, natural and calm, it stays steady while she glides, "
                             "never bouncing, never jumping, never swinging, never changing size;")

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if any(k in plan['shots'] for k in ('vmk11a35', 'vmk11a36')): sys.exit('an id already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a35v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk11a35'] = {'start': 'mk11a41', 'engine': 'kling', 'mode': 'pro', 'refs': ['kira', 'mk11a41'], 'duration': 5,
                                 'motion': MOTION, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: the satin Kira, Kling v3 omni with her portrait as reference (Replicate)'}
    plan['shots']['vmk11a36'] = {'start': 'mk11a41', 'engine': 'seedance', 'duration': 5,
                                 'motion': MOTION, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a piece 4b: the satin Kira, Seedance 2.5 (Replicate)'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk11a35, vmk11a36 (not filmed)')
