// 計測（設計書 5.4・D8）。Vercel Web Analytics のページ表示だけ。
// カスタムイベントは送らない（無料プランで使えないため）。GA4 は入れない。
// 入力した数字は送らない。失敗しても例外を出さない（広告ブロックなどで読み込めなくても使えるように）

import { inject } from '@vercel/analytics';

/** 起動時に1回呼ぶ。公開版だけ */
export function initAnalytics(enabled: boolean): void {
  if (!enabled || !import.meta.env.PROD) return;
  try {
    inject({ mode: 'production', framework: 'vanilla' });
  } catch {
    // 読み込めなくても使える
  }
}
