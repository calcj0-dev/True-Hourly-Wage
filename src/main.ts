import './style.css';
import { initAnalytics } from './analytics';
import { data, lookup, validateData } from './data';
import { setLocale, t } from './i18n';
import { createApp } from './ui/app';
import { h } from './ui/dom';
import { footerBand, preparing, seriesBand, topBand } from './ui/layout';

const root = document.querySelector<HTMLElement>('#app');

function start(el: HTMLElement): void {
  const errors = validateData(data);
  if (errors.length > 0) {
    // 理由はコンソールにだけ出す。画面は「準備中」
    for (const e of errors) console.error(`[データの検査] ${e}`);
    const text = lookup(data.ja, 'app.preparing');
    el.replaceChildren(preparing(typeof text === 'string' && text ? text : '準備中'));
    return;
  }

  setLocale('ja');
  initAnalytics(data.config.analytics.vercel);

  const app = createApp(data);
  el.replaceChildren(
    ...[
      seriesBand(),
      topBand(app.hero),
      h('main', { attrs: { id: 'main' } }, app.sections),
      footerBand(),
    ].filter((x): x is HTMLElement => x !== null),
  );
  document.title = t('meta.title');
}

if (root) start(root);
