// ページの枠（設計書 1.1 の 1・2・9）：シリーズの帯、上の帯、下の帯。
// 入力と結果（#3）、換算・比較など（#4）、シェア（#5）は main の中に足していく

import { data, portalUrl, seriesUrl, type Config } from '../data';
import { t } from '../i18n';
import { formatVersion } from '../version';
import { externalLink, h } from './dom';

/** シリーズの帯（D6）。相手の URL が決まるまでは出さない */
export function seriesBand(): HTMLElement | null {
  const url = seriesUrl('top');
  if (!url) return null;
  return h('div', { className: 'series' }, [h('span', { text: t('series.name') }), externalLink(t('series.toBaka135'), url)]);
}

/** 上の帯（C1・C2）。バージョン、まとめサイトへのリンク、タイトル、ひとこと */
export function topBand(content?: HTMLElement): HTMLElement {
  return h('header', { className: 'band top' }, [
    h('div', { className: 'wrap' }, [
      h('div', { className: 'bar' }, [
        h('span', { className: 'ver num', text: formatVersion() }),
        externalLink(t('top.portal'), portalUrl('top')),
      ]),
      h('h1', { text: t('top.h1') }),
      h('p', { className: 'lead', text: t('top.lead') }),
      content,
    ]),
  ]);
}

/**
 * 免責の文（D9 ③・5.6）。「このページには広告（PR）を含みます。」は、紹介リンクを出すとき（リンク先があるとき）だけ入れる
 * （オーナー決定 2026-12-13）
 */
export function disclaimerText(c: Config = data.config): string {
  const pr = c.links.affiliate.url.trim() ? t('footer.pr') : '';
  return `${t('footer.disclaimer')}${pr}${t('footer.privacy')}`;
}

/** 下の帯（D9 ③④・C1・C2）。免責、出典、まとめサイトへのリンク、バージョン */
export function footerBand(): HTMLElement {
  return h('footer', { className: 'band foot' }, [
    h('div', { className: 'wrap' }, [
      h('p', { className: 'note', text: disclaimerText() }),
      h('p', { className: 'note', text: t('footer.sources') }),
      h('div', { className: 'bar' }, [
        externalLink(t('top.portal'), portalUrl('footer')),
        h('span', { className: 'ver num', text: formatVersion() }),
      ]),
    ]),
  ]);
}

/** データの検査が NG のとき（設計書 3章）。文言が読めないこともあるので、固定の文字にも戻れるようにする */
export function preparing(text: string): HTMLElement {
  return h('main', { className: 'preparing' }, [h('p', { text }), h('span', { className: 'ver num', text: formatVersion() })]);
}
