// 入力の状態・検査・保存（設計書 1.1・1.2・5.3）。
// 範囲外・空の欄は欄の下に案内を出し、その欄は直前の正しい値で計算する（結果は直前の値のまま）。
// 仕事の出費が手取りを上回るときも同じ扱い（オーナー決定 2026-12-13：案 A）

import type { Config, NumInput } from './data';
import type { WageInput } from './core/wage';

export type NumField = 'gross' | 'overtime' | 'commute' | 'hoursPerDay' | 'holidays' | 'workCost' | 'extra' | 'net';
export type BoolField = 'includeCommute' | 'over40';

/** 画面の欄 → config.json inputs のキーと、計算に入れるときの倍率 */
export const NUM_FIELDS: Record<NumField, { cfg: keyof Config['inputs']; scale: number; optional?: boolean }> = {
  gross: { cfg: 'grossMan', scale: 10_000 },
  overtime: { cfg: 'overtimeMonth', scale: 1 },
  commute: { cfg: 'commuteMinOneway', scale: 1 },
  hoursPerDay: { cfg: 'hoursPerDay', scale: 1 },
  holidays: { cfg: 'holidays', scale: 1 },
  workCost: { cfg: 'workCostMonth', scale: 1 },
  extra: { cfg: 'extraMinDay', scale: 1 },
  net: { cfg: 'netMan', scale: 10_000, optional: true },
};

/** 欄に入っている文字（そのまま保存する） */
export type RawState = Record<NumField, string> & Record<BoolField, boolean> & { occupation: string };

export type FieldError = { kind: 'gross' } | { kind: 'range'; min: number; max: number } | { kind: 'costOver' };

export const STORAGE_KEY = 'truehourly.v1';

export function numCfg(c: Config, f: NumField): NumInput {
  return c.inputs[NUM_FIELDS[f].cfg] as NumInput;
}

/** 初期値（config.json） */
export function defaults(c: Config): RawState {
  const raw = {} as RawState;
  for (const f of Object.keys(NUM_FIELDS) as NumField[]) {
    const d = numCfg(c, f).default;
    raw[f] = d === null ? '' : String(d);
  }
  raw.includeCommute = c.inputs.includeCommute.default;
  raw.over40 = c.inputs.over40.default;
  raw.occupation = 'all';
  return raw;
}

/** 全角の数字・カンマ・空白を受け付ける（日本語入力のままでも打てるように） */
export function parseNum(s: string): number | null {
  const t = s
    .replace(/[０-９．－]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, '')
    .trim();
  if (t === '' || !/^-?\d*\.?\d+$|^-?\d+\.$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

export type Evaluated = {
  /** 計算に使う値（範囲外の欄は直前の正しい値） */
  input: WageInput;
  /** 案内を出す欄 */
  errors: Partial<Record<NumField, FieldError>>;
  /** 今回の正しい値（次の「直前の値」になる） */
  good: Record<NumField, number | null>;
};

/**
 * 入力を検査して、計算に使う値を作る。
 * prevGood：直前の正しい値。money（手取り−出費×12）の検査には takeHomeNet を使う
 */
export function evaluate(raw: RawState, c: Config, prevGood: Record<NumField, number | null>, takeHomeNet: (grossYen: number, over40: boolean) => number): Evaluated {
  const errors: Partial<Record<NumField, FieldError>> = {};
  const good = { ...prevGood };
  for (const f of Object.keys(NUM_FIELDS) as NumField[]) {
    const cfg = numCfg(c, f);
    const v = parseNum(raw[f]);
    if (v === null && NUM_FIELDS[f].optional && raw[f].trim() === '') {
      good[f] = null;
      continue;
    }
    if (v === null || v < cfg.min || v > cfg.max) {
      errors[f] = f === 'gross' && (v === null || v < cfg.min) ? { kind: 'gross' } : { kind: 'range', min: cfg.min, max: cfg.max };
      continue;
    }
    good[f] = v;
  }

  const val = (f: NumField) => (good[f] ?? 0) * NUM_FIELDS[f].scale;
  // 手取りの直接入力が 0 のときは目安を使う（wage.py と同じ）
  const netOverride = good.net ? val('net') : null;
  const net = netOverride ?? takeHomeNet(val('gross'), raw.over40);
  if (net - val('workCost') * 12 <= 0) {
    errors.workCost = { kind: 'costOver' };
    // 直前の出費が正しかったならそれに戻す。それもだめなら 0
    const prev = prevGood.workCost ?? 0;
    good.workCost = net - prev * 12 > 0 ? prev : 0;
  }

  const input: WageInput = {
    gross: val('gross'),
    overtimeMonth: val('overtime'),
    commuteMinOneway: val('commute'),
    includeCommute: raw.includeCommute,
    hoursPerDay: val('hoursPerDay'),
    holidays: val('holidays'),
    workCostMonth: val('workCost'),
    extraMinDay: val('extra'),
    over40: raw.over40,
    netOverride,
  };
  return { input, errors, good };
}

/** 初期値を「直前の正しい値」の出発点にする */
export function initialGood(c: Config): Record<NumField, number | null> {
  const g = {} as Record<NumField, number | null>;
  for (const f of Object.keys(NUM_FIELDS) as NumField[]) g[f] = numCfg(c, f).default;
  return g;
}

// ---------- 端末への保存（localStorage。使えなくても動く） ----------

export function loadRaw(c: Config, storage: Storage | undefined = globalThis.localStorage): RawState {
  const raw = defaults(c);
  try {
    const s = storage?.getItem(STORAGE_KEY);
    if (!s) return raw;
    const v = JSON.parse(s) as Partial<RawState>;
    for (const f of Object.keys(NUM_FIELDS) as NumField[]) if (typeof v[f] === 'string') raw[f] = v[f];
    if (typeof v.includeCommute === 'boolean') raw.includeCommute = v.includeCommute;
    if (typeof v.over40 === 'boolean') raw.over40 = v.over40;
    if (typeof v.occupation === 'string') raw.occupation = v.occupation;
  } catch {
    // 壊れていたら初期値
  }
  return raw;
}

export function saveRaw(raw: RawState, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(raw));
  } catch {
    // 保存できなくても使える
  }
}

export function clearRaw(storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // 消せなくても初期値には戻す
  }
}

/** −／＋ボタン：幅の倍数にそろえて動かし、範囲に収める */
export function stepValue(current: number, step: number, sign: 1 | -1, min: number, max: number): number {
  const next = Math.round((current + sign * step) / step) * step;
  const clamped = Math.min(max, Math.max(min, next));
  // 0.5 刻みなどの小数の誤差を消す
  const dec = (String(step).split('.')[1] ?? '').length;
  return Number(clamped.toFixed(dec));
}
