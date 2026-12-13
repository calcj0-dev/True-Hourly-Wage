// 次は：年収どっちが上？（設計書 1.1 の 8・D6）。相手の URL が決まるまでは出さない（上の帯と同じ）

import { seriesUrl } from '../../data';
import { t } from '../../i18n';
import { h } from '../dom';

export function seriesNext(): HTMLElement | null {
  const url = seriesUrl('next');
  if (!url) return null;
  return h('section', { className: 'band' }, [
    h('div', { className: 'wrap' }, [
      h('div', { className: 'next' }, [
        h('div', {}, [
          h('p', { className: 'next-series', text: t('series.name') }),
          h('p', { className: 'next-title', text: t('series.nextTitle') }),
          h('p', { className: 'note', text: t('series.nextBody') }),
        ]),
        h('a', { className: 'btn', text: t('series.nextButton'), attrs: { href: url, target: '_blank', rel: 'noopener' } }),
      ]),
    ]),
  ]);
}
