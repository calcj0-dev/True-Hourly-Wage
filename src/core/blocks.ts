// 結果の下に続くブロックの中身（画面から切り離してテストできるように）。
// 換算（D4）・統計との比較（D5）・紹介リンク（D7）・シリーズ（D6）

import type { Config, Occupation, Occupations } from '../data';
import { affiliateKind, hoursFor, occupationHourly, type AffiliateKind, type HoursFor, type WageResult } from './wage';

/** 買い物の時間。本当の時給で割る（1円未満にはしない） */
export function purchaseHours(price: number, r: Pick<WageResult, 'true'>, hoursPerDay: number): HoursFor {
  return hoursFor(price, Math.max(1, r.true), hoursPerDay);
}

/** 選んだ職種。見つからなければ全体平均（all）。職種データがなければ null */
export function selectedOccupation(occ: Occupations | null, id: string): Occupation | null {
  if (!occ || occ.items.length === 0) return null;
  return occ.items.find((o) => o.id === id) ?? occ.items.find((o) => o.id === 'all') ?? null;
}

export type CompareRow = { key: 'you' | 'occ' | 'youTrue'; value: number; name?: string };

/** 比べるのは名目の時給どうし（統計に通勤時間がないため）。あなた（本当）も並べる */
export function compareRows(r: Pick<WageResult, 'nominal' | 'true'>, o: Occupation): CompareRow[] {
  return [
    { key: 'you', value: r.nominal },
    { key: 'occ', value: occupationHourly(o), name: o.name },
    { key: 'youTrue', value: r.true },
  ];
}

export type AffiliateCopy = { kind: AffiliateKind; vars: { p: number; occ: string } };

/**
 * 紹介リンクの文（設計書 1.5）。リンク先が空ならブロックごと出さない（null）。
 * 職種を選んでいる（全体平均以外）→ occ、そうでなければ時間を一番削っているもの
 */
export function affiliateCopy(r: Pick<WageResult, 'biggestTime' | 'melt'>, o: Occupation | null, c: Config): AffiliateCopy | null {
  if (!c.links.affiliate.url.trim()) return null;
  const occSelected = !!o && o.id !== 'all';
  const kind = affiliateKind(r, occSelected);
  const p = kind === 'commute' ? r.melt.commute : kind === 'overtime' ? r.melt.overtime : 0;
  return { kind, vars: { p: Math.round(p), occ: o?.name ?? '' } };
}
