// 入力の検査・保存・−／＋（設計書 1.1・1.2・5.3）
import { describe, expect, it } from 'vitest';
import { data } from '../src/data';
import { createWage } from '../src/core/wage';
import { STORAGE_KEY, clearRaw, defaults, evaluate, initialGood, loadRaw, parseNum, saveRaw, stepValue } from '../src/state';

const c = data.config;
const W = createWage(data.rates, c.tiers);
const net = (g: number, o40: boolean) => W.takeHome(g, o40).net;
const ev = (p: Partial<ReturnType<typeof defaults>>, prev = initialGood(c)) => evaluate({ ...defaults(c), ...p }, c, prev, net);

/** localStorage の代わり */
function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

describe('初期値（config.json）', () => {
  it('年収500万・残業20・通勤45・通勤を含める・8時間・120日・出費0・見えない0・40歳未満・手取り空欄', () => {
    const r = ev({});
    expect(r.errors).toEqual({});
    expect(r.input).toEqual({
      gross: 5_000_000,
      overtimeMonth: 20,
      commuteMinOneway: 45,
      includeCommute: true,
      hoursPerDay: 8,
      holidays: 120,
      workCostMonth: 0,
      extraMinDay: 0,
      over40: false,
      netOverride: null,
    });
    expect(W.trueWage(r.input).true).toBe(1520);
  });
});

describe('数字の読み取り', () => {
  it('全角・カンマ・空白も読める', () => {
    expect(parseNum('５００')).toBe(500);
    expect(parseNum('1,000')).toBe(1000);
    expect(parseNum(' 7.5 ')).toBe(7.5);
    expect(parseNum('７．５')).toBe(7.5);
  });
  it('数字でなければ null', () => {
    expect(parseNum('')).toBeNull();
    expect(parseNum('abc')).toBeNull();
    expect(parseNum('1e3')).toBeNull();
  });
});

describe('範囲外・空のとき', () => {
  it('年収が50万円未満・空なら「年収を入れてください」、計算は直前の値', () => {
    for (const gross of ['', '49', 'x']) {
      const r = ev({ gross });
      expect(r.errors.gross).toEqual({ kind: 'gross' });
      expect(r.input.gross).toBe(5_000_000);
    }
  });

  it('年収が上限を超えたら範囲の案内', () => {
    expect(ev({ gross: '5001' }).errors.gross).toEqual({ kind: 'range', min: 50, max: 5000 });
  });

  it('ほかの欄も範囲外なら案内を出して直前の値で計算する', () => {
    const r = ev({ holidays: '365' });
    expect(r.errors.holidays).toEqual({ kind: 'range', min: 0, max: 300 });
    expect(r.input.holidays).toBe(120);
  });

  it('直前の正しい値を引き継ぐ', () => {
    const first = ev({ overtime: '40' });
    const second = ev({ overtime: '' }, first.good);
    expect(second.input.overtimeMonth).toBe(40);
  });

  it('手取りの空欄は正しい（目安を使う）', () => {
    const r = ev({ net: '' });
    expect(r.errors.net).toBeUndefined();
    expect(r.input.netOverride).toBeNull();
  });

  it('手取りを入れたら円にして渡す', () => {
    expect(ev({ net: '420' }).input.netOverride).toBe(4_200_000);
  });
});

describe('出費が手取りを上回るとき（案 A）', () => {
  it('出費の欄に案内を出し、直前の出費で計算する', () => {
    const ok = ev({ workCost: '10000' });
    const r = ev({ gross: '200', workCost: '150000' }, ok.good);
    expect(r.errors.workCost).toEqual({ kind: 'costOver' });
    expect(r.input.workCostMonth).toBe(10_000);
    expect(W.trueWage(r.input).true).toBeGreaterThan(0);
  });

  it('直前の出費でもだめなら 0 で計算する', () => {
    const prev = { ...initialGood(c), workCost: 200_000 };
    const r = ev({ gross: '200', workCost: '150000' }, prev);
    expect(r.input.workCostMonth).toBe(0);
  });

  it('手取りを直接入れていれば、その額と比べる', () => {
    expect(ev({ net: '100', workCost: '90000' }).errors.workCost).toEqual({ kind: 'costOver' });
    expect(ev({ net: '200', workCost: '90000' }).errors.workCost).toBeUndefined();
  });
});

describe('−／＋ボタン', () => {
  it('幅の倍数にそろえて動く', () => {
    expect(stepValue(500, 10, 1, 50, 5000)).toBe(510);
    expect(stepValue(503, 10, 1, 50, 5000)).toBe(510);
    expect(stepValue(503, 10, -1, 50, 5000)).toBe(490);
    expect(stepValue(8, 0.5, 1, 1, 16)).toBe(8.5);
    expect(stepValue(7.7, 0.5, -1, 1, 16)).toBe(7);
  });
  it('範囲に収める', () => {
    expect(stepValue(50, 10, -1, 50, 5000)).toBe(50);
    expect(stepValue(0, 5, -1, 0, 200)).toBe(0);
    expect(stepValue(240, 5, 1, 0, 240)).toBe(240);
  });
});

describe('端末への保存（truehourly.v1）', () => {
  it('保存して読み戻せる', () => {
    const s = memStorage();
    const raw = { ...defaults(c), gross: '620', includeCommute: false, occupation: 'all' };
    saveRaw(raw, s);
    expect(s.getItem(STORAGE_KEY)).not.toBeNull();
    expect(loadRaw(c, s)).toEqual(raw);
  });

  it('「入力を消す」で消え、初期値に戻る', () => {
    const s = memStorage();
    saveRaw({ ...defaults(c), gross: '620' }, s);
    clearRaw(s);
    expect(loadRaw(c, s)).toEqual(defaults(c));
  });

  it('壊れていても初期値で動く。保存できなくても止まらない', () => {
    const s = memStorage();
    s.setItem(STORAGE_KEY, '{broken');
    expect(loadRaw(c, s)).toEqual(defaults(c));
    expect(() => saveRaw(defaults(c), undefined)).not.toThrow();
  });
});
