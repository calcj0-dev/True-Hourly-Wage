// 結果（設計書 1.1 の 3・1.3・D10）：アイスの絵、本当の時給、名目→◯%溶けた、うち通勤、判定、目安の1行

import type { Config } from '../data';
import { yen } from '../core/format';
import type { WageResult } from '../core/wage';
import { t } from '../i18n';
import { h } from './dom';
import { createIce } from './ice';

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 文を差し込み位置で分け、そこから後ろを太字にする */
export function splitBold(text: string, marker: string, value: string): (Node | string)[] {
  const i = text.indexOf(marker);
  if (i < 0) return [text];
  return [text.slice(0, i), h('b', { text: value + text.slice(i + marker.length) })];
}

/** 数字をなめらかに変える。新しい変化が来たら前の動きは止める */
function createTween(el: HTMLElement, render: (v: number) => string) {
  let current = 0;
  let seq = 0;
  let raf = 0;
  const dur = 420;
  return (to: number) => {
    const id = ++seq;
    cancelAnimationFrame(raf);
    const from = current;
    current = to;
    if (reduceMotion() || from === to) {
      el.textContent = render(to);
      return;
    }
    let start = -1;
    const frame = (now: number) => {
      if (id !== seq) return;
      if (start < 0) start = now;
      const p = Math.min(1, Math.max(0, (now - start) / dur));
      el.textContent = render(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // 裏のタブなどで動きが止まっても、最後の数字は必ず出す
    setTimeout(() => {
      if (id !== seq) return;
      seq++;
      cancelAnimationFrame(raf);
      el.textContent = render(to);
    }, dur + 80);
  };
}

export function createResult(config: Config) {
  const ice = createIce();
  // 大きな数字は動くので読み上げない。読み上げは最後の数字だけ（live）
  const big = h('div', { className: 'big num', attrs: { 'aria-hidden': 'true' } });
  const spoken = h('span', { className: 'sr' });
  const sub = h('p', { className: 'sub' });
  const part = h('p', { className: 'part' });
  const tag = h('span', { className: 'tag' });
  const tweenBig = createTween(big, (v) => yen(v));

  const el = h('section', { className: 'res', attrs: { 'aria-labelledby': 'res-label' } }, [
    ice.el,
    h('div', { className: 'res-body' }, [
      h('p', { className: 'res-label', text: t('result.trueLabel'), attrs: { id: 'res-label' } }),
      big,
      h('div', { attrs: { 'aria-live': 'polite', 'aria-atomic': 'true' } }, [spoken, sub]),
      part,
      tag,
      h('p', { className: 'note one', text: t('result.oneLine') }),
    ]),
  ]);

  function update(r: WageResult) {
    const tier = config.tiers.find((x) => x.id === r.tier)!;
    // 名目は切り捨て前の値で割合を出す（アイスの高さ）
    const keep = r.nominal > 0 ? (r.money / r.totalHours) / (r.takeHome.gross / r.baseHours) : 0;
    ice.update({
      keep,
      drop: r.dropPct,
      nominalText: t('result.iceNominal', { yen: yen(r.nominal) }),
      trueText: t('result.iceTrue', { yen: yen(r.true) }),
      dropText: t('result.iceDrop', { drop: r.dropPct }),
      ariaLabel: t('result.iceAlt', { nominal: yen(r.nominal), true: yen(r.true), drop: r.dropPct }),
      parts: config.meltOrder.map((k) => ({ color: config.meltColors[k], value: r.melt[k] })),
    });

    tweenBig(r.true);
    spoken.textContent = `${t('result.trueLabel')} ${yen(r.true)}`;

    // 「名目 ◯円 → 」はふつう、「◯%溶けた」は太字（試作品と同じ）
    sub.replaceChildren(...splitBold(t('result.sub', { nominal: yen(r.nominal) }), '{drop}', String(r.dropPct)));

    // うち通勤で −◯円（名目×通勤の内訳%。通勤が0なら出さない）
    if (r.melt.commute > 0) {
      part.textContent = t('result.commutePart', { yen: yen((r.nominal * r.melt.commute) / 100) });
      part.hidden = false;
    } else part.hidden = true;

    tag.textContent = t(`result.tiers.${r.tier}`);
    tag.style.setProperty('--tier', tier.color);
    el.style.setProperty('--tier', tier.color);
  }

  return { el, update };
}
