// シェアの動き（設計書 5.5）。スマホで画像つきの共有が使えればそれ、だめなら X の投稿画面を開く

import { xIntentUrl } from './text';

/** 画像つきで共有できるか。スマホ（指で操作する画面）だけ。パソコンは X の投稿画面にする（設計書 5.5） */
export function canShareFile(file: File): boolean {
  try {
    const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    return touch && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * 投稿する。画像つきの共有を先に試し、使えない・失敗したら X の投稿画面を新しいタブで開く。
 * 押した直後に呼ぶこと（ブラウザは押した操作の中でしか共有を開かない）
 */
export async function post(text: string, url: string, file: File | null): Promise<'shared' | 'cancelled' | 'intent'> {
  if (file && canShareFile(file)) {
    try {
      await navigator.share({ files: [file], text: `${text}\n${url}` });
      return 'shared';
    } catch (e) {
      // 利用者が閉じたときは何もしない
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  window.open(xIntentUrl(text, url), '_blank', 'noopener');
  return 'intent';
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
