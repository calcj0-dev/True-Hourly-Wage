// シェア文と画像の文（設計書 5.5・6章・D3・D10）。
// 「割合だけ」（初期）と「金額も出す」。どちらでも名目の時給・年収・手取りは入れない（収入の見当がつかないように）

import type { Config, MeltKey } from '../data';
import { num } from '../core/format';
import type { WageResult } from '../core/wage';
import { t } from '../i18n';

export type ShareMode = 'pct' | 'amt';

/** {part}：税・社会保険料を除いた内訳で一番大きいもの（1%以上のとき） */
export function sharePart(r: Pick<WageResult, 'melt'>, c: Config): { key: MeltKey; p: number } | null {
  let best: { key: MeltKey; v: number } | null = null;
  for (const k of c.meltOrder) {
    if (k === 'tax') continue;
    const v = r.melt[k];
    if (!best || v > best.v) best = { key: k, v };
  }
  if (!best || best.v < 1) return null;
  return { key: best.key, p: Math.round(best.v) };
}

function partText(r: Pick<WageResult, 'melt'>, c: Config): string {
  const part = sharePart(r, c);
  return part ? t('share.part', { name: t(`share.partNames.${part.key}`), p: part.p }) : '';
}

/** シェア文（本文＋改行＋ハッシュタグ）。URL は別に付ける */
export function shareText(r: Pick<WageResult, 'melt' | 'dropPct' | 'true'>, mode: ShareMode, c: Config): string {
  const body = mode === 'amt' ? t('share.amt', { true: num(r.true), drop: r.dropPct }) : t('share.pct', { drop: r.dropPct, part: partText(r, c) });
  return `${body}\n${t('share.tag')}`;
}

export type ImageTexts = {
  title: string;
  /** 割合だけ：["時給の", "40%", "が溶けていた"]／金額も：["1,520円", "時給の40%が溶けた"] */
  main: string[];
  part: string;
  tier: string;
  foot: string;
};

/** シェア画像の文。host は作品の URL のホスト名 */
export function imageTexts(r: Pick<WageResult, 'melt' | 'dropPct' | 'true' | 'tier'>, mode: ShareMode, c: Config, host: string): ImageTexts {
  const main =
    mode === 'amt'
      ? [t('share.image.amt1', { true: num(r.true) }), t('share.image.amt2', { drop: r.dropPct })]
      : [t('share.image.pct1'), t('share.image.pct2', { drop: r.dropPct }), t('share.image.pct3')];
  return {
    title: t('share.image.title'),
    main,
    part: partText(r, c),
    tier: t('share.image.tier', { tier: t(`result.tiers.${r.tier}`) }),
    foot: t('share.image.foot', { host }),
  };
}

/** X の投稿画面の URL */
export function xIntentUrl(text: string, url: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}
