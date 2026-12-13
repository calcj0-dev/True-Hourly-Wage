// 買い物の時間換算と表示の形（設計書 7.1 の T-04）
import { describe, expect, it } from 'vitest';
import { daysText, hoursText, num, pct, pct1, yen } from '../src/core/format';
import { hoursFor } from '../src/core/wage';

describe('T-04 hoursFor（本当の時給 1,520円）', () => {
  it('テストケース.md 3章の8つ', () => {
    const exp: [number, number | null, number | null, number | null][] = [
      [150, 6, null, null],
      [1_000, 40, null, null],
      [5_000, null, 3.3, null],
      [50_000, null, 32.9, 4.5],
      [60_000, null, 39.5, 5],
      [80_000, null, 52.7, 7],
      [150_000, null, 98.7, 12.5],
      [300_000, null, 197.4, 25],
    ];
    for (const [price, minutes, hours, days] of exp) expect(hoursFor(price, 1520)).toEqual({ minutes, hours, days });
  });

  it('1時間未満は分で切り上げ、最小1分', () => {
    expect(hoursFor(1, 1520).minutes).toBe(1);
    expect(hoursFor(1519, 1520).minutes).toBe(60);
  });

  it('ちょうど1時間からは時間', () => {
    expect(hoursFor(1520, 1520)).toEqual({ minutes: null, hours: 1, days: null });
  });

  it('1日の勤務時間ちょうどから日数が付く（0.5日単位で切り上げ）', () => {
    expect(hoursFor(1520 * 8, 1520, 8).days).toBe(1);
    expect(hoursFor(1520 * 7.99, 1520, 8).days).toBeNull();
    expect(hoursFor(1520 * 8.1, 1520, 8).days).toBe(1.5);
    expect(hoursFor(1520 * 6, 1520, 6).days).toBe(1);
  });
});

describe('表示の形', () => {
  it('円・%', () => {
    expect(num(3_902_996)).toBe('3,902,996');
    expect(yen(1520)).toBe('1,520円');
    expect(pct(40)).toBe('40%');
    expect(pct1(8.5)).toBe('8.5%');
    expect(pct1(0)).toBe('0.0%');
  });

  it('分・時間・日', () => {
    expect(hoursText(hoursFor(150, 1520))).toBe('6分');
    expect(hoursText(hoursFor(5_000, 1520))).toBe('3.3時間');
    expect(daysText(hoursFor(5_000, 1520))).toBe('');
    expect(daysText(hoursFor(150_000, 1520))).toBe('12.5日ぶんの勤務');
    expect(daysText(hoursFor(60_000, 1520))).toBe('5日ぶんの勤務');
  });
});
