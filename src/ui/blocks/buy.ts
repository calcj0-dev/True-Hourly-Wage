// その買い物、あなたの何時間ぶん？（設計書 1.1 の 5・D4）。カード8枚と「欲しいもの ◯円 → ◯時間（◯日ぶん）」

import type { Config } from '../../data';
import { purchaseHours } from '../../core/blocks';
import { daysText, hoursText, yen } from '../../core/format';
import type { WageResult } from '../../core/wage';
import { t } from '../../i18n';
import { parseNum } from '../../state';
import { h } from '../dom';

export function createBuy(config: Config) {
  let last: { r: WageResult; hpd: number } | null = null;

  const cards = config.purchases.map((p) => {
    const hours = h('div', { className: 'h num' });
    const days = h('div', { className: 'd' });
    const card = h('div', { className: 'buy' }, [
      h('div', { className: 'n', text: t(`buy.items.${p.id}`) }),
      h('div', { className: 'p num', text: yen(p.priceYen) }),
      hours,
      days,
    ]);
    return { p, card, hours, days };
  });

  const mineInput = h('input', {
    className: 'num',
    attrs: { id: 'in-mine', type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: t('buy.minePlaceholder'), enterkeyhint: 'done' },
  });
  mineInput.value = String(config.myPurchaseDefaultYen);
  const mineOut = h('div', { className: 'out num', attrs: { 'aria-live': 'polite' } });
  mineInput.addEventListener('input', () => renderMine());

  function renderMine() {
    if (!last) return;
    const price = parseNum(mineInput.value);
    if (price === null || price <= 0) {
      mineOut.textContent = '';
      return;
    }
    const hf = purchaseHours(price, last.r, last.hpd);
    mineOut.textContent = `→ ${hoursText(hf)}${hf.days === null ? '' : t('buy.mineDays', { d: String(hf.days) })}`;
  }

  const el = h('section', { className: 'band sec' }, [
    h('div', { className: 'wrap' }, [
      h('h2', { text: t('buy.title') }),
      h('p', { className: 'note', text: t('buy.note') }),
      h('div', { className: 'buys' }, cards.map((c) => c.card)),
      h('div', { className: 'mine' }, [
        h('div', { className: 'field' }, [
          h('label', { attrs: { for: 'in-mine' } }, [h('span', { className: 'lbl', text: t('buy.mine') })]),
          h('div', { className: 'stepper' }, [h('div', { className: 'box', on: { click: () => mineInput.focus() } }, [mineInput, h('span', { className: 'unit', text: t('buy.mineUnit') })])]),
        ]),
        mineOut,
      ]),
    ]),
  ]);

  function update(r: WageResult, hoursPerDay: number) {
    last = { r, hpd: hoursPerDay };
    for (const c of cards) {
      const hf = purchaseHours(c.p.priceYen, r, hoursPerDay);
      c.hours.textContent = hoursText(hf);
      c.days.textContent = daysText(hf);
    }
    renderMine();
  }

  return { el, update };
}
