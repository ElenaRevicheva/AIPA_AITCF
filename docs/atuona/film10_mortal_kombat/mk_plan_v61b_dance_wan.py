"""10 Dec 2026, MORTAL KOMBAT: the seductive dance on Wan, because Kling refused it (plan 10.80).

`vmk8b3` (Kling O3 Pro on Venice) came back at 11:30 UTC with "provider_content_policy ... Credits have been refunded"
(cost $0). Her standing word (9 Dec): "If Kling refused, rejected, make it on WAN through Venice." A provider refusal is
final, so the same action goes to Wan 3.0 on Venice as `vmk8b4` (a new id, never re-running one), 5 s, from mk8b7,
capped at her approved $0.77 (Wan 3.0 cost $1.30 for 10 s on 8 Dec).

Run on Oracle in ~/atuona-film9: python3 mk_plan_v61b_dance_wan.py"""
import json, shutil, sys, time
from mk_plan_v61_dance_leaving_film import M8B

if __name__ == '__main__':
    plan = json.load(open('plan.json'))
    if 'vmk8b4' in plan['shots']: sys.exit('vmk8b4 already in plan.json, nothing written')
    shutil.copy('plan.json', f'plan.json.bak-pre-mk-8b4v-{time.strftime("%Y%m%d-%H%M%S")}')
    plan['shots']['vmk8b4'] = {'engine': 'venice', 'duration': 5, 'start': 'mk8b7', 'motion': M8B,
                               'note': '10 Dec 2026 MORTAL KOMBAT 8b extra on Wan (Kling refused vmk8b3): seductive dance, full figures, heels'}
    json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
    print('added vmk8b4 (not filmed)')
