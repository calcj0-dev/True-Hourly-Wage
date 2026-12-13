// 数字を画面に出す形にする（円・%・分・時間・日）。言葉の形は文言の JSON（format・buy）から

import { t } from '../i18n';
import type { HoursFor } from './wage';

const nf = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0 });

/** 3桁区切り（円未満は四捨五入。計算の結果はすでに切り捨て済み） */
export function num(v: number): string {
  return nf.format(Math.round(v));
}

/** 1,520円 */
export function yen(v: number): string {
  return t('format.yen', { n: num(v) });
}

/** 21.9%（内訳は0.1%まで） */
export function pct1(v: number): string {
  return t('format.pct', { n: v.toFixed(1) });
}

/** 40%（溶けた割合は整数） */
export function pct(v: number): string {
  return t('format.pct', { n: String(v) });
}

/** 6分／3.3時間 */
export function hoursText(h: HoursFor): string {
  if (h.minutes !== null) return t('buy.minutes', { m: h.minutes });
  return t('buy.hours', { h: String(h.hours) });
}

/** 12.5日ぶんの勤務（8時間未満は空） */
export function daysText(h: HoursFor): string {
  return h.days === null ? '' : t('buy.days', { d: String(h.days) });
}
