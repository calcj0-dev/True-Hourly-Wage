// 入力（設計書 1.2・D2）。最初に見せるのは年収・残業・通勤と通勤のチェック、ほかは「くわしく」にたたむ。
// −／＋ボタンは押し続けると delayMs 後から intervalMs ごとに動く（config.json stepRepeat）

import type { Config, Occupations } from '../data';
import { t, tList } from '../i18n';
import { NUM_FIELDS, numCfg, parseNum, stepValue, type BoolField, type FieldError, type NumField, type RawState } from '../state';
import { h } from './dom';

export type InputsOptions = {
  config: Config;
  occupations: Occupations | null;
  raw: RawState;
  /** immediate：ボタン・チェックは即時、文字の入力は待ってから */
  onChange: (raw: RawState, immediate: boolean) => void;
  onReset: () => void;
  /** 手取りが空欄で −／＋を押したとき、目安の額（万円）から動かす */
  netEstimateMan: () => number;
};

export type InputsView = {
  el: HTMLElement;
  setErrors: (errors: Partial<Record<NumField, FieldError>>) => void;
  setRaw: (raw: RawState) => void;
};

/** i18n の inputs.<key> は [見出し, 補足, 単位] */
const I18N_KEY: Record<NumField, string> = {
  gross: 'gross',
  overtime: 'overtime',
  commute: 'commute',
  hoursPerDay: 'hoursPerDay',
  holidays: 'holidays',
  workCost: 'workCost',
  extra: 'extra',
  net: 'net',
};

export function createInputs(o: InputsOptions): InputsView {
  const { config } = o;
  let raw: RawState = { ...o.raw };
  const inputs = {} as Record<NumField, HTMLInputElement>;
  const errEls = {} as Record<NumField, HTMLElement>;
  const checks = {} as Record<BoolField, HTMLInputElement>;
  let select: HTMLSelectElement | null = null;

  const emit = (immediate: boolean) => o.onChange({ ...raw }, immediate);

  function numberField(f: NumField): HTMLElement {
    const [label = '', hint = '', unit = ''] = tList(`inputs.${I18N_KEY[f]}`);
    const cfg = numCfg(config, f);
    const id = `in-${f}`;
    const errId = `${id}-err`;
    const decimal = !Number.isInteger(cfg.step);
    const input = h('input', {
      className: 'num',
      attrs: {
        id,
        type: 'text',
        inputmode: decimal ? 'decimal' : 'numeric',
        autocomplete: 'off',
        enterkeyhint: 'done',
        'aria-describedby': errId,
        ...(f === 'net' ? { placeholder: t('inputs.netPlaceholder') } : {}),
      },
    });
    input.value = raw[f];
    fitWidth(input);
    input.addEventListener('input', () => {
      raw[f] = input.value;
      fitWidth(input);
      emit(false);
    });
    input.addEventListener('change', () => emit(true));
    inputs[f] = input;

    const bump = (sign: 1 | -1) => {
      let v = parseNum(input.value);
      if (v === null) v = f === 'net' ? Math.round(o.netEstimateMan() / cfg.step) * cfg.step : (cfg.default ?? cfg.min);
      input.value = String(stepValue(v, cfg.step, sign, cfg.min, cfg.max));
      fitWidth(input);
      raw[f] = input.value;
      emit(true);
    };

    const err = h('p', { className: 'err', attrs: { id: errId, 'aria-live': 'polite' } });
    errEls[f] = err;

    return h('div', { className: 'field' }, [
      h('label', { attrs: { for: id } }, [h('span', { className: 'lbl', text: label }), hint ? h('span', { className: 'hint', text: hint }) : null]),
      h('div', { className: 'stepper' }, [
        stepButton(-1, `${t('inputs.minus')} ${label}`, () => bump(-1), config),
        h('div', { className: 'box', on: { click: (e) => e.target !== input && input.focus() } }, [input, h('span', { className: 'unit', text: unit })]),
        stepButton(1, `${t('inputs.plus')} ${label}`, () => bump(1), config),
      ]),
      err,
    ]);
  }

  function checkField(f: BoolField, text: string): HTMLElement {
    const input = h('input', { attrs: { type: 'checkbox', id: `in-${f}` } });
    input.checked = raw[f];
    input.addEventListener('change', () => {
      raw[f] = input.checked;
      emit(true);
    });
    checks[f] = input;
    return h('label', { className: 'chk', attrs: { for: `in-${f}` } }, [input, h('span', { className: 'sw', attrs: { 'aria-hidden': 'true' } }), h('span', { text })]);
  }

  function occupationField(): HTMLElement | null {
    const items = o.occupations?.items ?? [];
    // 選べる職種が1つだけ（全体平均だけ）のあいだは出さない（オーナー決定 2026-12-13）
    if (items.length < 2) return null;
    select = h(
      'select',
      { attrs: { id: 'in-occupation' } },
      items.map((it) => h('option', { text: it.name, attrs: { value: it.id } })),
    );
    select.value = items.some((it) => it.id === raw.occupation) ? raw.occupation : 'all';
    select.addEventListener('change', () => {
      raw.occupation = select!.value;
      emit(true);
    });
    return h('div', { className: 'field' }, [h('label', { attrs: { for: 'in-occupation' } }, [h('span', { className: 'lbl', text: t('inputs.occupation') })]), select]);
  }

  const resetBtn = h('button', { className: 'reset', text: t('inputs.reset'), attrs: { type: 'button' }, on: { click: () => o.onReset() } });

  const more = h('details', { className: 'more' }, [
    h('summary', { text: t('inputs.more') }),
    h('div', { className: 'in' }, [
      h('div', { className: 'two' }, [numberField('hoursPerDay'), numberField('holidays')]),
      numberField('workCost'),
      numberField('extra'),
      checkField('over40', t('inputs.over40')),
      numberField('net'),
      occupationField(),
      resetBtn,
    ]),
  ]);

  const form = h('form', { className: 'inputs', attrs: { autocomplete: 'off', novalidate: '' }, on: { submit: (e) => e.preventDefault() } }, [
    numberField('gross'),
    numberField('overtime'),
    numberField('commute'),
    checkField('includeCommute', t('inputs.includeCommute')),
    more,
  ]);

  function setErrors(errors: Partial<Record<NumField, FieldError>>) {
    for (const f of Object.keys(NUM_FIELDS) as NumField[]) {
      const e = errors[f];
      const unit = tList(`inputs.${I18N_KEY[f]}`)[2] ?? '';
      const text = !e ? '' : e.kind === 'gross' ? t('inputs.errors.gross') : e.kind === 'costOver' ? t('inputs.errors.costOver') : t('inputs.errors.range', { min: e.min.toLocaleString('ja-JP'), max: e.max.toLocaleString('ja-JP'), unit });
      errEls[f].textContent = text;
      inputs[f].toggleAttribute('aria-invalid', !!e);
      inputs[f].closest('.field')?.classList.toggle('bad', !!e);
      // 「くわしく」の中の欄に案内が出たら開いて見せる
      if (e && more.contains(inputs[f])) more.open = true;
    }
  }

  function setRaw(next: RawState) {
    raw = { ...next };
    for (const f of Object.keys(NUM_FIELDS) as NumField[]) {
      inputs[f].value = raw[f];
      fitWidth(inputs[f]);
    }
    for (const f of Object.keys(checks) as BoolField[]) checks[f].checked = raw[f];
    if (select) select.value = raw.occupation;
  }

  return { el: form, setErrors, setRaw };
}

/** 数字の欄の幅を中身に合わせる（単位と重ならないように。空なら案内の文の長さ） */
function fitWidth(input: HTMLInputElement): void {
  const v = input.value;
  if (v === '' && input.placeholder) {
    // 案内の文は 15px、欄の文字は 24px（style.css）
    input.style.width = `${(input.placeholder.length * 15) / 24 + 0.4}em`;
  } else {
    input.style.width = `${Math.max(1, v.length) * 0.62 + 0.3}em`;
  }
}

/** −／＋ボタン。押し続けると連続で動く。キーボードでも押せる */
function stepButton(sign: 1 | -1, label: string, bump: () => void, config: Config): HTMLButtonElement {
  const { delayMs, intervalMs } = config.inputs.stepRepeat;
  let t1: ReturnType<typeof setTimeout> | undefined;
  let t2: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    clearTimeout(t1);
    clearInterval(t2);
  };
  const b = h('button', {
    className: 'step',
    text: sign > 0 ? '+' : '−',
    attrs: { type: 'button', 'aria-label': label },
  });
  b.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    try {
      // 押したまま指がずれても止まらないように
      b.setPointerCapture(e.pointerId);
    } catch {
      // 使えなくても動く
    }
    bump();
    t1 = setTimeout(() => (t2 = setInterval(bump, intervalMs)), delayMs);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(ev, stop);
  // キーボード（Enter・スペース）は click で来る。pointerdown で動かした分と二重にしない
  b.addEventListener('click', (e) => {
    if (e.detail === 0) bump();
  });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  return b;
}
