// 計算のテスト（設計書 7.1 の T-01・T-02・T-03・T-07）
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { data } from '../src/data';
import { affiliateKind, createWage, occupationHourly, type WageInput } from '../src/core/wage';

const W = createWage(data.rates, data.config.tiers);

/** テストケース.md 2章の基本の条件 */
const base: WageInput = {
  gross: 5_000_000,
  hoursPerDay: 8,
  holidays: 120,
  overtimeMonth: 20,
  commuteMinOneway: 45,
  includeCommute: true,
  workCostMonth: 0,
  extraMinDay: 0,
  over40: false,
  netOverride: null,
};
const tw = (p: Partial<WageInput> = {}) => W.trueWage({ ...base, ...p });

// ---------- T-01：wage.py と 400件照合 ----------

type PyCase = {
  a: {
    gross: number;
    hours_per_day: number;
    holidays: number;
    overtime_month: number;
    commute_min_oneway: number;
    include_commute: boolean;
    work_cost_month: number;
    extra_min_day: number;
    over40: boolean;
    net_override: number | null;
  };
  exp: Record<string, unknown> & { melt: Record<string, number> };
  th: Record<string, number>;
};
const cases = JSON.parse(readFileSync(new URL('./fixtures/cases.json', import.meta.url), 'utf-8')) as PyCase[];

describe('T-01 wage.py と同じ結果（sim/make_cases.py の 400件）', () => {
  it('400件ある', () => {
    expect(cases).toHaveLength(400);
  });

  it('本当の時給の全項目・手取りの内訳が一致する', () => {
    const keys = ['days', 'baseHours', 'overtimeHours', 'commuteHours', 'extraHours', 'totalHours', 'net', 'money', 'nominal', 'true', 'dropPct', 'tier', 'biggestTime'];
    const bad: string[] = [];
    cases.forEach((c, i) => {
      const a = c.a;
      const r = W.trueWage({
        gross: a.gross,
        hoursPerDay: a.hours_per_day,
        holidays: a.holidays,
        overtimeMonth: a.overtime_month,
        commuteMinOneway: a.commute_min_oneway,
        includeCommute: a.include_commute,
        workCostMonth: a.work_cost_month,
        extraMinDay: a.extra_min_day,
        over40: a.over40,
        netOverride: a.net_override,
      }) as unknown as Record<string, unknown> & { melt: Record<string, number> };
      for (const k of keys) {
        const x = r[k];
        const y = c.exp[k];
        const same = typeof x === 'number' && typeof y === 'number' ? Math.abs(x - y) < 1e-6 : x === y;
        if (!same) bad.push(`#${i} ${k}: ts=${String(x)} py=${String(y)}`);
      }
      for (const k of data.config.meltOrder) if (Math.abs(r.melt[k]! - c.exp.melt[k]!) > 1e-9) bad.push(`#${i} melt.${k}: ts=${r.melt[k]} py=${c.exp.melt[k]}`);
      const th = W.takeHome(a.gross, a.over40);
      if (JSON.stringify(th) !== JSON.stringify(c.th)) bad.push(`#${i} takeHome: ts=${JSON.stringify(th)} py=${JSON.stringify(c.th)}`);
    });
    expect(bad.slice(0, 5)).toEqual([]);
  });
});

// ---------- T-02：テストケース.md の値 ----------

describe('T-02 テストケース.md の値', () => {
  it('1章 手取りの目安（年収ごと）', () => {
    const table: [number, number, number, number, number][] = [
      // 年収200万円は給与所得控除74万円（220万円以下。国税庁 No.1410）。設計フォルダのテストケースは 1,643,700円（190万円以下としていた）
      [2_000_000, 294_300, 0, 56_000, 1_649_700],
      [3_000_000, 441_450, 35_632, 117_300, 2_405_618],
      [4_000_000, 588_600, 65_905, 176_600, 3_168_895],
      [5_000_000, 735_750, 119_354, 241_900, 3_902_996],
      [6_000_000, 882_900, 186_026, 307_200, 4_623_874],
      [8_000_000, 1_158_900, 435_660, 453_600, 5_951_840],
      [10_000_000, 1_270_200, 821_190, 637_400, 7_271_210],
      [15_000_000, 1_548_450, 2_097_879, 1_109_600, 10_244_071],
    ];
    for (const [g, social, incomeTax, residentTax, net] of table) {
      expect(W.takeHome(g)).toEqual({ gross: g, social, incomeTax, residentTax, net });
    }
  });

  it('年収500万円・40歳以上：社会保険料 776,250円、手取り 3,870,782円', () => {
    const t = W.takeHome(5_000_000, true);
    expect(t.social).toBe(776_250);
    expect(t.net).toBe(3_870_782);
  });

  it('厚生年金は年780万円で頭打ち', () => {
    expect(W.social(10_000_000)).toBe(Math.floor((10_000_000 * 5.565) / 100 + (650_000 * 12 * 9.15) / 100));
  });

  it('給与所得控除の境目（220万・360万・660万・850万円）', () => {
    expect(W.kyuyoKojo(1_900_000)).toBe(740_000);
    expect(W.kyuyoKojo(2_000_000)).toBe(740_000);
    expect(W.kyuyoKojo(2_200_000)).toBe(740_000);
    expect(W.kyuyoKojo(2_200_001)).toBeCloseTo(740_000.3, 6);
    expect(W.kyuyoKojo(3_600_000)).toBe(1_160_000);
    expect(W.kyuyoKojo(6_600_000)).toBe(1_760_000);
    expect(W.kyuyoKojo(8_500_001)).toBe(1_950_000);
  });

  it('基礎控除の境目（令和8・9年分）', () => {
    expect([1_320_000, 3_360_000, 3_360_001, 4_890_001, 6_550_001, 23_500_001].map(W.kisoKojo)).toEqual([1_040_000, 880_000, 680_000, 670_000, 620_000, 480_000]);
  });

  it('2章 本当の時給（6つの条件）', () => {
    const rows: [Partial<WageInput>, number, number, number, [number, number, number, number, number], string][] = [
      [{}, 2551, 1520, 40, [21.9, 0, 8.5, 10.0, 0], 'half'],
      [{ includeCommute: false }, 2551, 1774, 30, [21.9, 0, 8.5, 0, 0], 'melting'],
      [{ workCostMonth: 15_000 }, 2551, 1450, 43, [21.9, 3.6, 8.1, 9.5, 0], 'half'],
      [{ extraMinDay: 30 }, 2551, 1450, 43, [21.9, 0, 8.5, 10.0, 2.7], 'half'],
      [{ overtimeMonth: 0, commuteMinOneway: 0 }, 2551, 1991, 21, [21.9, 0, 0, 0, 0], 'melting'],
      [{ netOverride: 4_200_000 }, 2551, 1635, 35, [16.0, 0, 9.2, 10.7, 0], 'melting'],
    ];
    for (const [p, nominal, tr, drop, m, tier] of rows) {
      const r = tw(p);
      expect([r.nominal, r.true, r.dropPct, r.tier]).toEqual([nominal, tr, drop, tier]);
      expect([r.melt.tax, r.melt.cost, r.melt.overtime, r.melt.commute, r.melt.extra]).toEqual(m);
    }
  });

  it('名目＝年収÷（8時間×245日）、本当＝手取り÷（1,960＋240＋367.5時間）', () => {
    const r = tw();
    expect(r.days).toBe(245);
    expect(r.totalHours).toBeCloseTo(1960 + 240 + 367.5, 9);
    expect(r.true).toBe(Math.floor(3_902_996 / (1960 + 240 + 367.5)));
  });

  it('内訳を足すと溶けた割合になる', () => {
    for (const p of [{}, { workCostMonth: 15_000 }, { extraMinDay: 30 }, { netOverride: 4_200_000 }]) {
      const r = tw(p);
      const sum = Object.values(r.meltRaw).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(r.drop, 9);
    }
  });

  it('4章 統計の名目の時給（形の確認）', () => {
    expect(occupationHourly({ monthly: 340_600, bonus: 900_000, hours: 165, overtime: 10 })).toBe(2374);
  });
});

// ---------- T-03：判定の境目、紹介リンクの文の選び方 ----------

describe('T-03 判定と紹介リンク', () => {
  it('判定の境目（19.9→fresh、20→melting、40→half、60→liquid）', () => {
    expect([19.9, 20, 39.9, 40, 59.9, 60, 100].map(W.tier)).toEqual(['fresh', 'melting', 'melting', 'half', 'half', 'liquid', 'liquid']);
  });

  it('時間を一番削っているもの：通勤／残業／なし', () => {
    expect(tw().biggestTime).toBe('commute');
    expect(tw({ overtimeMonth: 60, commuteMinOneway: 10 }).biggestTime).toBe('overtime');
    expect(tw({ overtimeMonth: 0, commuteMinOneway: 0 }).biggestTime).toBeNull();
  });

  it('紹介リンクの文：職種を選んでいれば occ、なければ通勤／残業／none', () => {
    expect(affiliateKind(tw(), true)).toBe('occ');
    expect(affiliateKind(tw(), false)).toBe('commute');
    expect(affiliateKind(tw({ overtimeMonth: 60, commuteMinOneway: 10 }), false)).toBe('overtime');
    expect(affiliateKind(tw({ overtimeMonth: 0, commuteMinOneway: 0 }), false)).toBe('none');
  });

  it('紹介リンクの4つの文が文言にある', () => {
    for (const k of ['occ', 'commute', 'overtime', 'none']) {
      expect((data.ja.affiliate as Record<string, unknown>)[k]).toHaveLength(2);
    }
  });
});

// ---------- T-07：手取りの直接入力、通勤のチェック ----------

describe('T-07 手取りの直接入力と通勤のチェック', () => {
  it('手取りの直接入力が目安より優先される', () => {
    const r = tw({ netOverride: 4_200_000 });
    expect(r.net).toBe(4_200_000);
    expect(r.netIsInput).toBe(true);
    expect(r.takeHome.net).toBe(3_902_996);
  });

  it('直接入力が空（null・0）なら目安を使う', () => {
    expect(tw({ netOverride: null }).net).toBe(3_902_996);
    expect(tw({ netOverride: 0 }).net).toBe(3_902_996);
    expect(tw({ netOverride: 0 }).netIsInput).toBe(false);
  });

  it('通勤のチェックをオフにすると、通勤の内訳が0で通勤時間も入らない', () => {
    const r = tw({ includeCommute: false });
    expect(r.melt.commute).toBe(0);
    expect(r.commuteHours).toBe(0);
    expect(r.true).toBeGreaterThan(tw().true);
  });
});
