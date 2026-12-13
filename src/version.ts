// バージョン（設計書 5.7・C1）。書くのは package.json の1か所だけ

export const APP_VERSION: string = __APP_VERSION__;

/** 画面に出す形（v0.1.0） */
export function formatVersion(v: string = APP_VERSION): string {
  return `v${v}`;
}
