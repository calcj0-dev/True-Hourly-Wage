// JSON のデータを読み込み、検査して渡す窓口（設計書 3章・C6）。
// 検査で NG なら、理由をコンソールに出して画面に「準備中」を出す（main.ts）。
// 職種データ（BAKA-135 と共通）はファイルがなくても動く（全体平均もなしで、比較の欄を出さない）

import configJson from './data/config.json';
import jaJson from './data/i18n/ja.json';
import ratesJson from './data/rates.json';

// ---------- 型 ----------

export type Rates = {
  year: number;
  social: { healthPct: number; kaigoPct: number; kodomoPct: number; pensionPct: number; pensionCapMonthYen: number; koyoWorkerPct: number };
  incomeTax: {
    fukkoPct: number;
    /** [課税所得の上限（null＝上限なし）, 税率%, 控除額] */
    brackets: [number | null, number, number][];
    /** [合計所得の上限（null＝上限なし）, 基礎控除] */
    kiso: [number | null, number][];
    kyuyo: { minYen: number; minUntil: number; bands: [number, number, number][]; maxYen: number };
  };
  residentTax: { ratePct: number; kisoYen: number; choseiYen: number; kintouYen: number };
  sources: string[];
};

export type NumInput = { min: number; max: number; default: number | null; step: number };
export type TierId = 'fresh' | 'melting' | 'half' | 'liquid';
export type MeltKey = 'tax' | 'cost' | 'overtime' | 'commute' | 'extra';

export type Config = {
  inputs: {
    grossMan: NumInput;
    overtimeMonth: NumInput;
    commuteMinOneway: NumInput;
    includeCommute: { default: boolean };
    hoursPerDay: NumInput;
    holidays: NumInput;
    workCostMonth: NumInput;
    extraMinDay: NumInput;
    over40: { default: boolean };
    netMan: NumInput;
    stepRepeat: { delayMs: number; intervalMs: number };
  };
  tiers: { id: TierId; maxDrop: number | null; color: string }[];
  meltOrder: MeltKey[];
  meltColors: Record<MeltKey, string>;
  purchases: { id: string; priceYen: number }[];
  myPurchaseDefaultYen: number;
  /** siteUrl：作品の URL（U4。2026-12-13 決定）。環境変数 VITE_SITE_URL があればそちらが先 */
  share: { defaultMode: 'pct' | 'amt'; image: { width: number; height: number }; siteUrl: string; siteUrlEnv: string };
  links: {
    portal: string;
    series: { baka135: string; utm: string };
    affiliate: { url: string; provider: string; pr: boolean };
  };
  analytics: { vercel: boolean; ga4: boolean };
};

export type Occupation = { id: string; name: string; monthly: number; bonus: number; hours: number; overtime: number; sample?: boolean };
export type Occupations = { source: { name: string; year: number; label: string; url: string }; items: Occupation[] };

/** 文言は入れ子の JSON。値は文字か文字の並び */
export type Messages = { [key: string]: string | string[] | Messages };

export type DataSet = { rates: Rates; config: Config; ja: Messages; occupations: Occupations | null };

// ---------- 読み込み ----------

// 職種データはあってもなくてもよい（公開の順番が決まっていないため。U1・U3）
const occFiles = import.meta.glob<{ default: unknown }>('./data/occupations.json', { eager: true });
const occJson = Object.values(occFiles)[0]?.default ?? null;

// JSON の形は実行時の検査（validateData）で確かめる
export const data: DataSet = {
  rates: ratesJson as unknown as Rates,
  config: configJson as unknown as Config,
  ja: jaJson as unknown as Messages,
  occupations: occJson as Occupations | null,
};

// ---------- 検査 ----------

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isColor = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** 入れ子の文言を "a.b.c" で引く */
export function lookup(m: Messages, path: string): unknown {
  let cur: unknown = m;
  for (const k of path.split('.')) {
    if (cur === null || typeof cur !== 'object' || Array.isArray(cur)) return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur;
}

/** 上限が昇順で、最後だけ null（上限なし）か */
function ascendingLimits(limits: (number | null)[], lastNull: boolean): boolean {
  if (limits.length === 0) return false;
  for (let i = 0; i < limits.length; i++) {
    const v = limits[i];
    const isLast = i === limits.length - 1;
    if (isLast && lastNull) {
      if (v !== null) return false;
    } else {
      if (!isNum(v)) return false;
      const prev = limits[i - 1];
      if (i > 0 && isNum(prev) && v <= prev) return false;
    }
  }
  return true;
}

/** 画面で使う文言のうち、#1 の時点で必ずいるもの（ほかは各タスクで足す） */
const REQUIRED_TEXT = [
  'format.yen',
  'format.pct',
  'buy.minutes',
  'buy.hours',
  'buy.days',
  'meta.title',
  'meta.description',
  'series.name',
  'series.toBaka135',
  'top.h1',
  'top.lead',
  'top.portal',
  'footer.disclaimer',
  'footer.pr',
  'footer.privacy',
  'footer.sources',
];

/** データを検査し、NG の理由を返す（空なら OK） */
export function validateData(d: DataSet): string[] {
  const errs: string[] = [];
  const err = (msg: string) => errs.push(msg);

  // --- rates.json ---
  const r = d.rates;
  if (!r || typeof r !== 'object') {
    err('rates: 読めない');
  } else {
    if (!Number.isInteger(r.year)) err('rates.year: 年がない');
    const pct: [string, unknown][] = [
      ['social.healthPct', r.social?.healthPct],
      ['social.kaigoPct', r.social?.kaigoPct],
      ['social.kodomoPct', r.social?.kodomoPct],
      ['social.pensionPct', r.social?.pensionPct],
      ['social.koyoWorkerPct', r.social?.koyoWorkerPct],
      ['incomeTax.fukkoPct', r.incomeTax?.fukkoPct],
      ['residentTax.ratePct', r.residentTax?.ratePct],
    ];
    for (const [k, v] of pct) if (!isNum(v) || v < 0 || v > 30) err(`rates.${k}: 料率が0〜30%でない（${String(v)}）`);
    if (!isNum(r.social?.pensionCapMonthYen) || r.social.pensionCapMonthYen <= 0) err('rates.social.pensionCapMonthYen: 正の数でない');

    const br = r.incomeTax?.brackets;
    if (!Array.isArray(br) || !ascendingLimits(br.map((b) => b[0]), true)) err('rates.incomeTax.brackets: 区分が昇順でない／最後が null でない');
    else {
      for (const b of br) if (!isNum(b[1]) || b[1] < 0 || b[1] > 100 || !isNum(b[2]) || b[2] < 0) err(`rates.incomeTax.brackets: 税率か控除額がおかしい（${JSON.stringify(b)}）`);
      if (!ascendingLimits(br.map((b) => b[1]), false)) err('rates.incomeTax.brackets: 税率が昇順でない');
    }

    const kiso = r.incomeTax?.kiso;
    if (!Array.isArray(kiso) || !ascendingLimits(kiso.map((k) => k[0]), true)) err('rates.incomeTax.kiso: 区分が昇順でない／最後が null でない');
    else for (const k of kiso) if (!isNum(k[1]) || k[1] < 0) err(`rates.incomeTax.kiso: 控除額がおかしい（${JSON.stringify(k)}）`);

    const ky = r.incomeTax?.kyuyo;
    if (!ky || !isNum(ky.minYen) || !isNum(ky.minUntil) || !isNum(ky.maxYen) || !Array.isArray(ky.bands)) err('rates.incomeTax.kyuyo: 項目がない');
    else {
      const lims = ky.bands.map((b) => b[0]);
      if (!ascendingLimits([ky.minUntil, ...lims], false)) err('rates.incomeTax.kyuyo: 区分が昇順でない');
      for (const b of ky.bands) if (!isNum(b[1]) || b[1] < 0 || b[1] > 1 || !isNum(b[2])) err(`rates.incomeTax.kyuyo.bands: 率か加算額がおかしい（${JSON.stringify(b)}）`);
    }

    const rt = r.residentTax;
    if (!rt || ![rt.kisoYen, rt.choseiYen, rt.kintouYen].every((v) => isNum(v) && v >= 0)) err('rates.residentTax: 金額がおかしい');
  }

  // --- config.json ---
  const c = d.config;
  if (!c || typeof c !== 'object') {
    err('config: 読めない');
  } else {
    const nums = ['grossMan', 'overtimeMonth', 'commuteMinOneway', 'hoursPerDay', 'holidays', 'workCostMonth', 'extraMinDay', 'netMan'] as const;
    for (const k of nums) {
      const v = c.inputs?.[k];
      if (!v || !isNum(v.min) || !isNum(v.max) || !isNum(v.step) || v.min > v.max || v.step <= 0) {
        err(`config.inputs.${k}: 範囲か幅がおかしい`);
        continue;
      }
      if (v.default !== null && (!isNum(v.default) || v.default < v.min || v.default > v.max)) err(`config.inputs.${k}: 初期値が範囲の外`);
    }
    if (c.inputs && isNum(c.inputs.holidays?.max) && c.inputs.holidays.max >= 365) err('config.inputs.holidays: 最大が365日以上（勤務日が0になる）');
    if (c.inputs && isNum(c.inputs.hoursPerDay?.min) && c.inputs.hoursPerDay.min <= 0) err('config.inputs.hoursPerDay: 最小が0以下');

    const tiers = c.tiers;
    if (!Array.isArray(tiers) || !ascendingLimits(tiers.map((t) => t.maxDrop), true)) err('config.tiers: maxDrop が昇順でない／最後が null でない');
    else
      for (const t of tiers) {
        if (!isColor(t.color)) err(`config.tiers.${t.id}: 色がおかしい`);
        if (typeof lookup(d.ja, `result.tiers.${t.id}`) !== 'string') err(`i18n: 判定の名前 result.tiers.${t.id} がない`);
      }

    if (!Array.isArray(c.meltOrder) || c.meltOrder.length === 0) err('config.meltOrder: ない');
    else
      for (const k of c.meltOrder) {
        if (!isColor(c.meltColors?.[k])) err(`config.meltColors.${k}: 色がない`);
        if (typeof lookup(d.ja, `melt.labels.${k}`) !== 'string') err(`i18n: 内訳の名前 melt.labels.${k} がない`);
      }

    if (!Array.isArray(c.purchases) || c.purchases.length === 0) err('config.purchases: ない');
    else
      for (const p of c.purchases) {
        if (!isNum(p.priceYen) || p.priceYen <= 0) err(`config.purchases.${p.id}: 値段が正でない`);
        if (typeof lookup(d.ja, `buy.items.${p.id}`) !== 'string') err(`i18n: 換算の名前 buy.items.${p.id} がない`);
      }

    const portal = c.links?.portal;
    if (typeof portal !== 'string' || !portal.startsWith('https://') || !portal.includes('{from}')) err('config.links.portal: https で始まり {from} を含むこと');
    if (typeof c.links?.series?.baka135 !== 'string') err('config.links.series.baka135: 文字でない（未定なら空）');
    if (typeof c.links?.affiliate?.url !== 'string') err('config.links.affiliate.url: 文字でない（未定なら空）');
    const su = c.share?.siteUrl;
    if (typeof su !== 'string' || (su.trim() !== '' && !su.startsWith('https://'))) err('config.share.siteUrl: https で始まること（未定なら空）');
  }

  // --- i18n/ja.json ---
  for (const p of REQUIRED_TEXT) {
    const v = lookup(d.ja, p);
    if (typeof v !== 'string' || v === '') err(`i18n: ${p} がない`);
  }

  // --- occupations.json（あるときだけ） ---
  const o = d.occupations;
  if (o !== null) {
    if (!o || typeof o.source?.label !== 'string' || !Array.isArray(o.items) || o.items.length === 0) err('occupations: 形がおかしい');
    else {
      if (!o.items.some((i) => i.id === 'all')) err('occupations: 全体平均（id: all）がない');
      const ids = new Set<string>();
      for (const i of o.items) {
        if (typeof i.id !== 'string' || ids.has(i.id)) err(`occupations: id が重複／ない（${String(i.id)}）`);
        ids.add(i.id);
        if (typeof i.name !== 'string' || i.name === '') err(`occupations.${i.id}: 名前がない`);
        if (!isNum(i.monthly) || i.monthly <= 0 || !isNum(i.hours) || i.hours <= 0) err(`occupations.${i.id}: 給与か時間が正でない`);
        if (!isNum(i.bonus) || i.bonus < 0 || !isNum(i.overtime) || i.overtime < 0) err(`occupations.${i.id}: 賞与か残業時間が負`);
      }
    }
  }

  return errs;
}

// ---------- URL ----------

/** まとめサイトへのリンク（C2）。from は top／footer */
export function portalUrl(from: 'top' | 'footer', c: Config = data.config): string {
  return c.links.portal.replace('{from}', from);
}

/** シリーズの相手へのリンク（D6）。URL が決まるまでは空 */
export function seriesUrl(from: 'top' | 'next', c: Config = data.config): string {
  const base = c.links.series.baka135.trim();
  if (!base) return '';
  return base + c.links.series.utm.replace('{from}', from);
}

/** 作品の URL。環境変数 VITE_SITE_URL → config.json の share.siteUrl → 今のページの URL の順 */
export function siteUrl(c: Config = data.config): string {
  const v = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim();
  if (v) return v;
  if (c.share.siteUrl.trim()) return c.share.siteUrl.trim();
  return typeof location === 'undefined' ? '' : location.origin + location.pathname;
}
