// シェア文・画像の文（設計書 7.1 の T-05）
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { data } from '../src/data';
import { num } from '../src/core/format';
import { createWage, type WageInput } from '../src/core/wage';
import { imageTexts, sharePart, shareText, xIntentUrl } from '../src/share/text';

const c = data.config;
const W = createWage(data.rates, c.tiers);
const base: WageInput = { gross: 5_000_000, hoursPerDay: 8, holidays: 120, overtimeMonth: 20, commuteMinOneway: 45, includeCommute: true, workCostMonth: 0, extraMinDay: 0, over40: false, netOverride: null };
const r = W.trueWage(base);

describe('シェア文（D10 の例）', () => {
  it('割合だけ：私の時給、40%溶けてた。うち通勤で10%。あなたは？', () => {
    expect(shareText(r, 'pct', c)).toBe('私の時給、40%溶けてた。うち通勤で10%。あなたは？\n#あなたの本当の時給');
  });

  it('金額も出す：私の本当の時給は1,520円でした（40%溶けてた）。あなたは？', () => {
    expect(shareText(r, 'amt', c)).toBe('私の本当の時給は1,520円でした（40%溶けてた）。あなたは？\n#あなたの本当の時給');
  });

  it('{part} は税・社会保険料を除いて一番大きいもの。残業が大きければ「残業」', () => {
    expect(sharePart(W.trueWage({ ...base, overtimeMonth: 60, commuteMinOneway: 10 }), c)!.key).toBe('overtime');
    expect(shareText(W.trueWage({ ...base, overtimeMonth: 60, commuteMinOneway: 10 }), 'pct', c)).toContain('うち残業で');
  });

  it('{part} は1%未満なら入れない', () => {
    const rr = W.trueWage({ ...base, overtimeMonth: 0, commuteMinOneway: 0 });
    expect(sharePart(rr, c)).toBeNull();
    expect(shareText(rr, 'pct', c)).toBe('私の時給、21%溶けてた。あなたは？\n#あなたの本当の時給');
  });

  it('X の投稿画面に文と URL が入る', () => {
    const u = new URL(xIntentUrl('a b\n#c', 'https://example.com/'));
    expect(u.origin + u.pathname).toBe('https://x.com/intent/post');
    expect(u.searchParams.get('text')).toBe('a b\n#c');
    expect(u.searchParams.get('url')).toBe('https://example.com/');
  });
});

// ---------- T-05：いろいろな入力で、出してはいけない数字が入らない ----------

type PyCase = { a: Record<string, number | boolean | null> };
const cases = (JSON.parse(readFileSync(new URL('./fixtures/cases.json', import.meta.url), 'utf-8')) as PyCase[]).slice(0, 120);
const inputs: WageInput[] = cases.map(({ a }) => ({
  gross: a.gross as number,
  hoursPerDay: a.hours_per_day as number,
  holidays: a.holidays as number,
  overtimeMonth: a.overtime_month as number,
  commuteMinOneway: a.commute_min_oneway as number,
  includeCommute: a.include_commute as boolean,
  workCostMonth: a.work_cost_month as number,
  extraMinDay: a.extra_min_day as number,
  over40: a.over40 as boolean,
  netOverride: a.net_override as number | null,
}));

/** 文と画像の文を全部つなげる */
const allText = (rr: ReturnType<typeof W.trueWage>, mode: 'pct' | 'amt') => {
  const im = imageTexts(rr, mode, c, 'true-hourly-wage.example');
  return [shareText(rr, mode, c), im.title, ...im.main, im.part, im.tier, im.foot].join('\n');
};

/** 数字として含まれるか（カンマあり・なし。前後が数字でないこと） */
const hasNumber = (text: string, n: number) =>
  [num(n), String(Math.round(n))].some((s) => new RegExp(`(^|[^0-9,])${s.replace(/,/g, ',')}($|[^0-9,])`).test(text));

describe('T-05 出さない数字', () => {
  it('割合だけ：「円」が入らない', () => {
    for (const a of inputs) expect(allText(W.trueWage(a), 'pct')).not.toContain('円');
  });

  it('割合だけ：本当の時給の数字も入らない', () => {
    for (const a of inputs) {
      const rr = W.trueWage(a);
      if (rr.true >= 100) expect(hasNumber(allText(rr, 'pct'), rr.true)).toBe(false);
    }
  });

  it('どちらの形でも、名目の時給・年収・手取りの数字が入らない', () => {
    for (const a of inputs) {
      const rr = W.trueWage(a);
      for (const mode of ['pct', 'amt'] as const) {
        const text = allText(rr, mode);
        expect(hasNumber(text, rr.nominal), `名目 ${rr.nominal}`).toBe(false);
        expect(hasNumber(text, rr.takeHome.gross)).toBe(false);
        expect(hasNumber(text, rr.takeHome.gross / 10_000)).toBe(false);
        expect(hasNumber(text, rr.net)).toBe(false);
      }
    }
  });

  it('金額も出す：本当の時給は入る', () => {
    expect(allText(r, 'amt')).toContain('1,520円');
  });
});
