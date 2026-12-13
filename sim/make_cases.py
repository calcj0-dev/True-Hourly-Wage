"""T-01 の照合データを作る（sim/crosscheck.py と同じ作り方・同じ乱数の種）。
使い方：python sim/make_cases.py  → tests/fixtures/cases.json
wage.py は設計フォルダの参照実装の写し（料率は直書き）。料率を変えたら wage.py も合わせてから作り直す"""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wage import true_wage, take_home, hours_for

random.seed(28)
cs = []
for _ in range(400):
    a = dict(gross=random.randrange(100, 3000) * 10000, hours_per_day=random.choice([6, 7, 7.5, 8, 9]), holidays=random.randint(90, 140),
             overtime_month=random.choice([0, 5, 10, 20, 45, 80]), commute_min_oneway=random.choice([0, 10, 25, 45, 60, 90]),
             include_commute=random.random() < 0.8, work_cost_month=random.choice([0, 5000, 15000, 30000]), extra_min_day=random.choice([0, 15, 30]),
             over40=random.random() < 0.5, net_override=random.choice([None, None, None, random.randrange(200, 1500) * 10000]))
    r = true_wage(**a); r.pop('takeHome')
    price = random.randrange(100, 500000)
    tw = max(1, r['true'])
    cs.append({'a': a, 'exp': r, 'th': take_home(a['gross'], a['over40']), 'price': price, 'tw': tw, 'hf': hours_for(price, tw, a['hours_per_day'])})

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tests', 'fixtures', 'cases.json')
with open(out, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(cs, f, ensure_ascii=False, separators=(',', ':'))
print(f'{len(cs)}件 → tests/fixtures/cases.json')
