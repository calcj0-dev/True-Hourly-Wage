// 入力 → 検査 → 計算 → 表示 のつなぎ（設計書 1.1）。ボタンなしで、入れるとすぐ下に結果が出る

import type { DataSet } from '../data';
import { createWage, type WageResult } from '../core/wage';
import { clearRaw, defaults, evaluate, initialGood, loadRaw, saveRaw, type RawState } from '../state';
import { createBuy } from './blocks/buy';
import { createCompare } from './blocks/compare';
import { createMelt } from './blocks/melt';
import { seriesNext } from './blocks/series';
import { createShare } from './blocks/share';
import { h } from './dom';
import { createInputs } from './inputs';
import { createResult } from './result';

/** 数字の入力は少し待ってから計算する（設計書 1.1） */
const TYPE_DEBOUNCE_MS = 200;

export type App = {
  /** 上の帯の中に置く、入力と結果の2列 */
  hero: HTMLElement;
  /** 何で溶けた？ など、下に続く区切り */
  sections: HTMLElement[];
  /** 最新の結果（#4・#5 のブロックが使う） */
  onResult: (fn: (r: WageResult, raw: RawState) => void) => void;
};

export function createApp(d: DataSet): App {
  const { config } = d;
  const wage = createWage(d.rates, config.tiers);
  let raw = loadRaw(config);
  let good = initialGood(config);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners: ((r: WageResult, raw: RawState) => void)[] = [];

  const result = createResult(config);
  const melt = createMelt(config);
  const buy = createBuy(config);
  const compare = createCompare(config, d.occupations);
  const share = createShare(config);

  const inputs = createInputs({
    config,
    occupations: d.occupations,
    raw,
    onChange: (next, immediate) => {
      raw = next;
      clearTimeout(timer);
      if (immediate) run();
      else timer = setTimeout(run, TYPE_DEBOUNCE_MS);
    },
    onReset: () => {
      clearRaw();
      raw = defaults(config);
      good = initialGood(config);
      inputs.setRaw(raw);
      run(false);
    },
    netEstimateMan: () => wage.takeHome((good.gross ?? 0) * 10_000, raw.over40).net / 10_000,
  });

  function run(save = true) {
    const ev = evaluate(raw, config, good, (g, o40) => wage.takeHome(g, o40).net);
    good = ev.good;
    inputs.setErrors(ev.errors);
    if (save) saveRaw(raw);
    const r = wage.trueWage(ev.input);
    result.update(r);
    melt.update(r);
    buy.update(r, r.baseHours / r.days);
    compare.update(r, raw.occupation);
    share.update(r);
    for (const fn of listeners) fn(r, raw);
  }

  const hero = h('div', { className: 'grid' }, [inputs.el, result.el]);
  // 最初の計算は画面に置いたあと（アイスの動きのため）
  requestAnimationFrame(() => run(false));

  return {
    hero,
    // 何で溶けた？ → 換算 → 比較・紹介リンク → シェア → シリーズの相手
    sections: [melt.el, buy.el, compare.el, share.el, seriesNext()].filter((x): x is HTMLElement => x !== null),
    onResult: (fn) => listeners.push(fn),
  };
}
