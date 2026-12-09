"""Run on Oracle after mk_plan_v28 already added mk11a4/vmk11a4: adds image mk11a5 and points vmk11a4 at it."""
import json, shutil, sys, time
sys.path.insert(0, '.')
import mk_plan_v28_shot11a_long as m
plan = json.load(open('plan.json'))
if 'mk11a5' in plan['images']: sys.exit('mk11a5 already in plan.json, nothing written')
assert 'vmk11a4' in plan['shots'] and plan['shots']['vmk11a4']['start'] == 'mk11a4'
shutil.copy('plan.json', f'plan.json.bak-pre-mk-11a5-{time.strftime("%Y%m%d-%H%M%S")}')
plan['images']['mk11a5'] = {'engine': 'venice', 'vmodel': 'seedream-v5-pro-edit', 'refs': ['mk11a4', 'kira', 'ule'], 'aspect': '16:9',
                            'look': False, 'prompt': m.FIX, 'note': '9 Dec 2026 MORTAL KOMBAT shot 11a, third take start: far apart, his long trousers'}
plan['shots']['vmk11a4']['start'] = 'mk11a5'
json.dump(plan, open('plan.json', 'w'), indent=1, ensure_ascii=False)
print('added mk11a5; vmk11a4 now starts from it;', len(m.FIX), 'characters')
