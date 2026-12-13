// 計算（設計書 2章）。参照実装 sim/wage.py と同じ式・同じ順番で計算する（T-01 で 400件照合）。
// 料率・控除は rates.json から受け取る（wage.py は同じ値を直書きしている）。
// 手取りは「会社員・協会けんぽ・扶養なし・ほかの控除なし」の目安

import type { Config, MeltKey, Occupation, Rates, TierId } from '../data';

export type TakeHome = { gross: number; social: number; incomeTax: number; residentTax: number; net: number };

export type WageInput = {
  /** 年収（額面。円） */
  gross: number;
  hoursPerDay: number;
  holidays: number;
  overtimeMonth: number;
  commuteMinOneway: number;
  includeCommute: boolean;
  /** 仕事のための出費（円／月） */
  workCostMonth: number;
  /** 仕事のための見えない時間（分／日） */
  extraMinDay: number;
  over40: boolean;
  /** 手取りの直接入力（円／年）。null・0 なら目安を使う */
  netOverride: number | null;
};

export type BiggestTime = 'commute' | 'overtime' | null;

export type WageResult = {
  days: number;
  baseHours: number;
  overtimeHours: number;
  commuteHours: number;
  extraHours: number;
  totalHours: number;
  takeHome: TakeHome;
  /** 使った手取り（直接入力があればそれ） */
  net: number;
  /** 手取り − 出費×12 */
  money: number;
  /** 手取りが直接入力か */
  netIsInput: boolean;
  /** 名目の時給（円未満切り捨て） */
  nominal: number;
  /** 本当の時給（円未満切り捨て） */
  true: number;
  /** 溶けた割合（%未満切り捨て） */
  dropPct: number;
  /** 溶けた割合（切り捨て前） */
  drop: number;
  /** 溶けた内訳（名目に対する%。0.1%に丸め） */
  melt: Record<MeltKey, number>;
  /** 溶けた内訳（丸め前） */
  meltRaw: Record<MeltKey, number>;
  tier: TierId;
  biggestTime: BiggestTime;
};

export type HoursFor = { minutes: number | null; hours: number | null; days: number | null };

const r1 = (v: number) => Math.round(v * 10) / 10;

/** 料率を受け取って、計算の関数をまとめて作る */
export function createWage(rates: Rates, tiers: Config['tiers']) {
  const s = rates.social;
  const it = rates.incomeTax;
  const rt = rates.residentTax;
  // wage.py の R と同じ値（労使折半のものは2で割る。雇用保険は労働者負担そのもの）
  const R = {
    health: s.healthPct / 2,
    kaigo: s.kaigoPct / 2,
    kodomo: s.kodomoPct / 2,
    pension: s.pensionPct / 2,
    koyo: s.koyoWorkerPct,
    pensionCapMonth: s.pensionCapMonthYen,
    fukko: it.fukkoPct,
    jumin: rt.ratePct,
    juminKintou: rt.kintouYen,
    juminChosei: rt.choseiYen,
    juminKiso: rt.kisoYen,
  };
  const TAX = it.brackets.map(([lim, rate, ded]) => [lim ?? Infinity, rate, ded] as const);
  const KISO = it.kiso.map(([lim, v]) => [lim ?? Infinity, v] as const);

  /** 給与所得控除（令和8・9年分） */
  function kyuyoKojo(g: number): number {
    const k = it.kyuyo;
    if (g <= k.minUntil) return Math.min(g, k.minYen);
    for (const [lim, rate, add] of k.bands) if (g <= lim) return g * rate + add;
    return k.maxYen;
  }

  /** 所得税の基礎控除（令和8・9年分。income＝合計所得金額） */
  function kisoKojo(income: number): number {
    for (const [lim, v] of KISO) if (income <= lim) return v;
    return KISO[KISO.length - 1]![1];
  }

  /** 社会保険料（厚生年金は標準報酬月額の上限×12 で頭打ち） */
  function social(g: number, over40 = false): number {
    const rate = R.health + R.kodomo + R.koyo + (over40 ? R.kaigo : 0);
    const penBase = Math.min(g, R.pensionCapMonth * 12);
    return Math.floor((g * rate) / 100 + (penBase * R.pension) / 100);
  }

  /** 所得税（復興特別所得税込み）。課税所得は1,000円未満切り捨て */
  function incomeTax(taxable: number): number {
    const t = Math.max(0, Math.floor(taxable / 1000) * 1000);
    for (const [lim, rate, ded] of TAX) if (t <= lim) return Math.floor(((t * rate) / 100 - ded) * (1 + R.fukko / 100));
    return 0;
  }

  /** 年収（額面）→ 手取りの目安 */
  function takeHome(g: number, over40 = false): TakeHome {
    const so = social(g, over40);
    const inc = Math.max(0, g - kyuyoKojo(g));
    const itx = incomeTax(inc - so - kisoKojo(inc));
    const jb = Math.max(0, Math.floor((inc - so - R.juminKiso) / 1000) * 1000);
    const jt = jb === 0 ? 0 : Math.max(0, Math.floor((jb * R.jumin) / 100) - R.juminChosei) + R.juminKintou;
    return { gross: g, social: so, incomeTax: itx, residentTax: jt, net: g - so - itx - jt };
  }

  /** 判定：溶けた割合（%）で段階を選ぶ（config.json の tiers） */
  function tier(drop: number): TierId {
    for (const t of tiers) if (t.maxDrop === null || drop < t.maxDrop) return t.id;
    return tiers[tiers.length - 1]!.id;
  }

  /**
   * 本当の時給。
   * 名目＝年収 ÷（1日の勤務時間×勤務日数）
   * 本当＝（手取り − 出費×12）÷（勤務時間＋残業＋通勤の往復（チェックがオンのとき）＋見えない時間）
   * 溶けた内訳は 税・社会保険料 → 出費 → 残業 → 通勤 → 見えない時間 の順に入れていったときの下がり幅
   */
  function trueWage(a: WageInput): WageResult {
    const days = 365 - a.holidays;
    const baseH = a.hoursPerDay * days;
    const otH = a.overtimeMonth * 12;
    const commuteH = a.includeCommute ? (a.commuteMinOneway * 2 * days) / 60 : 0;
    const extraH = (a.extraMinDay * days) / 60;
    const th = takeHome(a.gross, a.over40);
    const netIsInput = !!a.netOverride;
    const net = netIsInput ? a.netOverride! : th.net;
    const money = net - a.workCostMonth * 12;
    const nominal = a.gross / baseH;
    const steps: [MeltKey, number][] = [
      ['tax', net / baseH],
      ['cost', money / baseH],
      ['overtime', money / (baseH + otH)],
      ['commute', money / (baseH + otH + commuteH)],
      ['extra', money / (baseH + otH + commuteH + extraH)],
    ];
    const meltRaw = {} as Record<MeltKey, number>;
    let prev = nominal;
    for (const [k, v] of steps) {
      meltRaw[k] = ((prev - v) / nominal) * 100;
      prev = v;
    }
    const drop = (1 - prev / nominal) * 100;
    const melt = {} as Record<MeltKey, number>;
    for (const [k] of steps) melt[k] = r1(meltRaw[k]);
    return {
      days,
      baseHours: baseH,
      overtimeHours: otH,
      commuteHours: commuteH,
      extraHours: extraH,
      totalHours: baseH + otH + commuteH + extraH,
      takeHome: th,
      net,
      money,
      netIsInput,
      nominal: Math.floor(nominal),
      true: Math.floor(prev),
      dropPct: Math.floor(drop),
      drop,
      melt,
      meltRaw,
      tier: tier(drop),
      biggestTime: biggestTime(meltRaw),
    };
  }

  return { R, kyuyoKojo, kisoKojo, social, incomeTax, takeHome, tier, trueWage };
}

/** 時間を一番削っているもの（残業か通勤。同じなら通勤）。どちらも0なら null */
export function biggestTime(melt: Pick<Record<MeltKey, number>, 'overtime' | 'commute'>): BiggestTime {
  const o = melt.overtime;
  const c = melt.commute;
  if (o <= 0 && c <= 0) return null;
  return c >= o ? 'commute' : 'overtime';
}

/**
 * この買い物はあなたの◯時間。1時間未満は分（切り上げ）、それ以上は0.1時間（切り上げ）。
 * 1日の勤務時間以上なら勤務日数も（0.5日単位で切り上げ）
 */
export function hoursFor(price: number, hourly: number, hoursPerDay = 8): HoursFor {
  const h = price / hourly;
  if (h < 1) return { minutes: Math.max(1, Math.ceil(h * 60)), hours: null, days: null };
  return { minutes: null, hours: Math.ceil(h * 10) / 10, days: h >= hoursPerDay ? Math.ceil((h / hoursPerDay) * 2) / 2 : null };
}

/** 統計の名目の時給：（所定内給与×12＋年間賞与）÷（（所定内実労働時間＋超過実労働時間）×12） */
export function occupationHourly(o: Pick<Occupation, 'monthly' | 'bonus' | 'hours' | 'overtime'>): number {
  return Math.floor((o.monthly * 12 + o.bonus) / ((o.hours + o.overtime) * 12));
}

export type AffiliateKind = 'occ' | 'commute' | 'overtime' | 'none';

/** 紹介リンクの文言（設計書 1.5・D7）：職種を選んでいれば occ、なければ時間を一番削っているもの、どちらも0なら none */
export function affiliateKind(r: Pick<WageResult, 'biggestTime'>, occupationSelected: boolean): AffiliateKind {
  if (occupationSelected) return 'occ';
  return r.biggestTime ?? 'none';
}
