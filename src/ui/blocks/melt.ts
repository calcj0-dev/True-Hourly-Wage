// 何で溶けた？（設計書 1.1 の 4・F3）。内訳の横棒5本と「残った ◯円」。
// 名目の時給を100%とした同じ物差しで、前の棒が終わったところから次の棒を描く（順に引いていった流れが見える）

import type { Config } from '../../data';
import { num, pct1, yen } from '../../core/format';
import type { WageResult } from '../../core/wage';
import { t } from '../../i18n';
import { h } from '../dom';

export function createMelt(config: Config) {
  const note = h('p', { className: 'note' });
  const rows = config.meltOrder.map((k) => {
    const bar = h('i', { attrs: { style: `background:${config.meltColors[k]}` } });
    const val = h('b', { className: 'num' });
    const row = h('div', { className: 'mrow' }, [
      h('span', { className: 'ml' }, [h('span', { className: 'dot', attrs: { style: `background:${config.meltColors[k]}`, 'aria-hidden': 'true' } }), t(`melt.labels.${k}`)]),
      h('div', { className: 't', attrs: { 'aria-hidden': 'true' } }, [bar]),
      val,
    ]);
    return { k, row, bar, val };
  });
  const leftBar = h('i', { className: 'left' });
  const leftVal = h('b', { className: 'num' });
  const leftRow = h('div', { className: 'mrow total' }, [
    h('span', { className: 'ml', text: t('melt.left') }),
    h('div', { className: 't', attrs: { 'aria-hidden': 'true' } }, [leftBar]),
    leftVal,
  ]);

  const el = h('section', { className: 'band sec' }, [
    h('div', { className: 'wrap' }, [h('h2', { text: t('melt.title') }), note, h('div', { className: 'melt' }, [...rows.map((r) => r.row), leftRow])]),
  ]);

  function update(r: WageResult) {
    note.textContent = t('melt.note', {
      nominal: yen(r.nominal),
      net: yen(r.net),
      netKind: r.netIsInput ? t('melt.netInput') : t('melt.netEstimate'),
      hours: num(r.totalHours),
    });
    let offset = 0;
    for (const x of rows) {
      const v = Math.max(0, r.meltRaw[x.k]);
      const w = Math.min(100 - offset, v);
      x.bar.style.left = `${offset}%`;
      x.bar.style.width = `${w}%`;
      x.bar.classList.toggle('zero', r.melt[x.k] <= 0);
      offset = Math.min(100, offset + v);
      x.val.textContent = pct1(r.melt[x.k]);
      x.row.classList.toggle('off', r.melt[x.k] <= 0);
    }
    const keep = Math.max(0, 100 - r.drop);
    leftBar.style.width = `${keep}%`;
    leftVal.textContent = yen(r.true);
  }

  return { el, update };
}
