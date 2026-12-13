"""IDEA-028 あなたの本当の時給：計算の参照実装（本番は src/core/wage.ts）
手取りは「会社員・協会けんぽ・扶養なし・ほかの控除なし」の目安。2026年（令和8年）の料率と控除
"""
import math
# ---- 料率（2026年度。data/rates.json に置く） ----
R = dict(
    health=9.9/2,        # 協会けんぽ 全国平均 9.9%（労使折半）
    kaigo=1.62/2,        # 介護（40〜64歳）1.62%
    kodomo=0.23/2,       # 子ども・子育て支援金 0.23%
    pension=18.3/2,      # 厚生年金 18.3%
    koyo=0.5,            # 雇用保険 労働者負担 5/1000（一般の事業）
    pension_cap_month=650_000,  # 厚生年金の標準報酬月額の上限
    fukko=2.1,           # 復興特別所得税
    jumin=10.0, jumin_kintou=5_000, jumin_chosei=2_500, jumin_kiso=430_000,
)
TAX = [(1_950_000, 5, 0), (3_300_000, 10, 97_500), (6_950_000, 20, 427_500), (9_000_000, 23, 636_000),
       (18_000_000, 33, 1_536_000), (40_000_000, 40, 2_796_000), (float('inf'), 45, 4_796_000)]

def kyuyo_kojo(g):
    """給与所得控除（令和8・9年分。220万円以下は最低保障74万円。国税庁 タックスアンサー No.1410 で確認 2026-12-13。
    設計フォルダの参照実装は 190万円以下になっていたのを直した）"""
    if g <= 2_200_000: return min(g, 740_000)
    if g <= 3_600_000: return g * 0.3 + 80_000
    if g <= 6_600_000: return g * 0.2 + 440_000
    if g <= 8_500_000: return g * 0.1 + 1_100_000
    return 1_950_000

def kiso_kojo(income):
    """所得税の基礎控除（令和8・9年分。income＝合計所得金額）"""
    for lim, v in [(1_320_000, 1_040_000), (3_360_000, 880_000), (4_890_000, 680_000), (6_550_000, 670_000), (23_500_000, 620_000)]:
        if income <= lim: return v
    return 480_000  # 2,350万円超は目安（対象外の帯）

def social(g, over40=False):
    rate = R['health'] + R['kodomo'] + R['koyo'] + (R['kaigo'] if over40 else 0)
    pen_base = min(g, R['pension_cap_month'] * 12)
    return math.floor(g * rate / 100 + pen_base * R['pension'] / 100)

def income_tax(taxable):
    taxable = max(0, math.floor(taxable / 1000) * 1000)
    for lim, rate, ded in TAX:
        if taxable <= lim:
            return math.floor((taxable * rate / 100 - ded) * (1 + R['fukko'] / 100))

def take_home(g, over40=False):
    """年収（額面）g → 手取りの目安。戻り値は内訳つき"""
    s = social(g, over40)
    inc = max(0, g - kyuyo_kojo(g))
    it = income_tax(inc - s - kiso_kojo(inc))
    jt_base = max(0, math.floor((inc - s - R['jumin_kiso']) / 1000) * 1000)
    jt = 0 if jt_base == 0 else max(0, math.floor(jt_base * R['jumin'] / 100) - R['jumin_chosei']) + R['jumin_kintou']
    return {'gross': g, 'social': s, 'incomeTax': it, 'residentTax': jt, 'net': g - s - it - jt}

def true_wage(gross, hours_per_day=8.0, holidays=120, overtime_month=0.0, commute_min_oneway=0, include_commute=True,
              work_cost_month=0, extra_min_day=0, over40=False, net_override=None):
    """本当の時給。
    名目の時給＝年収（額面）÷ 所定の労働時間（1日の勤務時間×勤務日数）
    本当の時給＝（手取り − 仕事のための出費×12）÷（所定＋残業＋通勤の往復（include_commute のとき）＋見えない時間）
    溶けた内訳（名目の時給に対する割合）は、税・社会保険料 → 出費 → 残業 → 通勤 → 見えない時間 の順に足して出す"""
    days = 365 - holidays
    base_h = hours_per_day * days
    ot_h = overtime_month * 12
    commute_h = (commute_min_oneway * 2 * days / 60) if include_commute else 0
    extra_h = extra_min_day * days / 60
    th = take_home(gross, over40)
    net = net_override if net_override else th['net']
    money = net - work_cost_month * 12
    nominal = gross / base_h
    steps = [('tax', net / base_h), ('cost', money / base_h), ('overtime', money / (base_h + ot_h)),
             ('commute', money / (base_h + ot_h + commute_h)), ('extra', money / (base_h + ot_h + commute_h + extra_h))]
    melt = {}; prev = nominal
    for k, v in steps:
        melt[k] = (prev - v) / nominal * 100; prev = v
    true = prev
    hours = base_h + ot_h + commute_h + extra_h
    drop = (1 - true / nominal) * 100
    return {'days': days, 'baseHours': base_h, 'overtimeHours': ot_h, 'commuteHours': commute_h, 'extraHours': extra_h, 'totalHours': hours,
            'takeHome': th, 'net': net, 'money': money, 'nominal': math.floor(nominal), 'true': math.floor(true),
            'dropPct': math.floor(drop), 'melt': {k: round(v, 1) for k, v in melt.items()},
            'tier': tier(drop), 'biggestTime': biggest_time(melt)}

def tier(drop):
    """判定：溶けた割合（%）で4段階"""
    if drop < 20: return 'fresh'      # ほぼ定価
    if drop < 40: return 'melting'    # じわじわ溶けてる
    if drop < 60: return 'half'       # 半分溶けた
    return 'liquid'                   # ほぼ液体

def biggest_time(melt):
    """紹介リンクの文言用：時間で一番削っているもの（残業か通勤）。どちらも0なら None"""
    o, c = melt['overtime'], melt['commute']
    if o <= 0 and c <= 0: return None
    return 'commute' if c >= o else 'overtime'

def hours_for(price, true_hourly, hours_per_day=8.0):
    """この買い物はあなたの◯時間。1時間未満は分（切り上げ）、それ以上は0.1時間（切り上げ）。8時間以上は勤務日数も（0.5日単位で切り上げ）"""
    h = price / true_hourly
    if h < 1: return {'minutes': max(1, math.ceil(h * 60)), 'hours': None, 'days': None}
    hh = math.ceil(h * 10) / 10
    return {'minutes': None, 'hours': hh, 'days': (math.ceil(h / hours_per_day * 2) / 2) if h >= hours_per_day else None}

def occupation_hourly(o):
    """統計の名目の時給：（所定内給与×12＋年間賞与）÷（（所定内実労働時間＋超過実労働時間）×12）。o は occupations.json の1件"""
    return math.floor((o['monthly'] * 12 + o['bonus']) / ((o['hours'] + o['overtime']) * 12))
