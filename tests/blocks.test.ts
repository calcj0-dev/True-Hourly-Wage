// 換算・比較・紹介リンク（設計書 1.1 の 5・6、1.5、D4・D5・D7）
import { describe, expect, it } from 'vitest';
import { data, type Occupations } from '../src/data';
import { affiliateCopy, compareRows, purchaseHours, selectedOccupation } from '../src/core/blocks';
import { createWage, occupationHourly, type WageInput } from '../src/core/wage';

const W = createWage(data.rates, data.config.tiers);
const base: WageInput = { gross: 5_000_000, hoursPerDay: 8, holidays: 120, overtimeMonth: 20, commuteMinOneway: 45, includeCommute: true, workCostMonth: 0, extraMinDay: 0, over40: false, netOverride: null };
const r = W.trueWage(base);
const withUrl = () => {
  const c = structuredClone(data.config);
  c.links.affiliate.url = 'https://example.com/aff';
  return c;
};
const occ: Occupations = {
  source: { name: 'x', year: 2025, label: '令和7年', url: '' },
  items: [
    { id: 'all', name: '会社員の平均（全体）', monthly: 340_600, bonus: 1_009_600, hours: 162, overtime: 11 },
    { id: 'nurse', name: '看護師', monthly: 300_000, bonus: 800_000, hours: 160, overtime: 6 },
  ],
};

describe('換算（D4）', () => {
  it('本当の時給 1,520円で割る。8つの値段', () => {
    const hours = data.config.purchases.map((p) => purchaseHours(p.priceYen, r, 8));
    expect(hours.map((h) => h.minutes ?? h.hours)).toEqual([6, 40, 3.3, 32.9, 39.5, 52.7, 98.7, 197.4]);
    expect(hours.map((h) => h.days)).toEqual([null, null, null, 4.5, 5, 7, 12.5, 25]);
  });

  it('本当の時給が0円でも止まらない（1円で割る）', () => {
    expect(purchaseHours(150, { true: 0 }, 8).hours).toBe(150);
  });

  it('値段の id はすべて文言にある（data の検査で確かめ済み）、欲しいものの初期値は3万円', () => {
    expect(data.config.myPurchaseDefaultYen).toBe(30_000);
  });
});

describe('統計との比較（D5）', () => {
  it('全体平均（令和7年 第1表）の名目の時給は 2,455円', () => {
    const all = selectedOccupation(data.occupations, 'all')!;
    expect(all.monthly).toBe(340_600);
    expect(occupationHourly(all)).toBe(2455);
  });

  it('あなた（名目）／職種（名目）／あなた（本当）の3本', () => {
    const rows = compareRows(r, occ.items[0]!);
    expect(rows.map((x) => [x.key, x.value])).toEqual([
      ['you', 2551],
      ['occ', 2455],
      ['youTrue', 1520],
    ]);
  });

  it('選んだ id がなければ全体平均、職種データがなければ null', () => {
    expect(selectedOccupation(occ, 'nope')!.id).toBe('all');
    expect(selectedOccupation(occ, 'nurse')!.id).toBe('nurse');
    expect(selectedOccupation(null, 'all')).toBeNull();
  });

  it('見本の印（sample）は残っていない', () => {
    expect(data.occupations!.items.some((i) => 'sample' in i)).toBe(false);
  });
});

describe('紹介リンク（D7・設計書 1.5）', () => {
  it('リンク先が空ならブロックを出さない', () => {
    expect(affiliateCopy(r, occ.items[0]!, data.config)).toBeNull();
  });

  it('全体平均なら、時間を一番削っているもの（通勤 10%）', () => {
    expect(affiliateCopy(r, occ.items[0]!, withUrl())).toEqual({ kind: 'commute', vars: { p: 10, occ: '会社員の平均（全体）' } });
  });

  it('残業が多いと overtime、どちらも0なら none', () => {
    expect(affiliateCopy(W.trueWage({ ...base, overtimeMonth: 60, commuteMinOneway: 10 }), null, withUrl())!.kind).toBe('overtime');
    expect(affiliateCopy(W.trueWage({ ...base, overtimeMonth: 0, commuteMinOneway: 0 }), null, withUrl())!.kind).toBe('none');
  });

  it('職種を選んでいれば occ（職種の名前が入る）', () => {
    expect(affiliateCopy(r, occ.items[1]!, withUrl())).toEqual({ kind: 'occ', vars: { p: 0, occ: '看護師' } });
  });
});
