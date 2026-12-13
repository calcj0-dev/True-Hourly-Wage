// 文言の取り出し（C7）。公開時は日本語だけ。言語を足すときは src/data/i18n/ に JSON を足す

import { data, lookup, type Messages } from '../data';

export type Locale = 'ja';
export type Vars = Record<string, string | number>;

const messagesByLocale: Record<Locale, Messages> = { ja: data.ja };
let messages: Messages = messagesByLocale.ja;

export function setLocale(next: Locale): void {
  messages = messagesByLocale[next];
  if (typeof document !== 'undefined') document.documentElement.lang = next;
}

/** {name} の形の差し込みを置き換える。値がない差し込みはそのまま残す */
export function format(template: string, vars: Vars = {}): string {
  return template.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all));
}

/** "top.h1" のように引く。見つからなければキーをそのまま返す（検査で事前に防ぐ） */
export function t(path: string, vars?: Vars): string {
  const v = lookup(messages, path);
  return typeof v === 'string' ? format(v, vars) : path;
}

/** ["見出し", "補足", "単位"] のような並びを引く */
export function tList(path: string): string[] {
  const v = lookup(messages, path);
  return Array.isArray(v) ? v : [];
}
