// 結果をシェア（設計書 1.1 の 7・5.5・D3）。
// トグル（割合だけ／金額も出す。毎回「割合だけ」から。保存しない）、画像の見本、シェア文（編集可）、X にポスト、文をコピー

import type { Config } from '../../data';
import { siteUrl } from '../../data';
import type { WageResult } from '../../core/wage';
import { t } from '../../i18n';
import { canvasToBlob, drawShareImage } from '../../share/image';
import { copyText, post } from '../../share/share';
import { imageTexts, shareText, type ShareMode } from '../../share/text';
import { iceImageSvg } from '../ice';
import { h } from '../dom';

/** 画像を作り直すまでの待ち（入力中に何度も描かないように） */
const IMAGE_DEBOUNCE_MS = 300;
const FILE_NAME = 'true-hourly-wage.png';

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function createShare(config: Config) {
  let mode: ShareMode = config.share.defaultMode;
  let last: WageResult | null = null;
  let file: File | null = null;
  let objectUrl = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let drawSeq = 0;

  const modeButtons = (['pct', 'amt'] as const).map((m) =>
    h('button', {
      text: t(m === 'pct' ? 'share.modePct' : 'share.modeAmt'),
      attrs: { type: 'button', 'aria-pressed': String(m === mode) },
      on: { click: () => setMode(m) },
    }),
  );
  const img = h('img', { attrs: { alt: t('share.imageAlt'), width: String(config.share.image.width), height: String(config.share.image.height) } });
  const textarea = h('textarea', { attrs: { 'aria-label': t('share.textLabel'), rows: '3' } });
  const note = h('p', { className: 'share-note' });
  const xBtn = h('button', { className: 'btn x', text: t('share.x'), attrs: { type: 'button' }, on: { click: () => void post(textarea.value, siteUrl(), file) } });
  const copyBtn = h('button', {
    className: 'btn c',
    text: t('share.copy'),
    attrs: { type: 'button' },
    on: {
      click: async () => {
        const ok = await copyText(textarea.value);
        copyBtn.textContent = t(ok ? 'share.copied' : 'share.copyFailed');
        setTimeout(() => (copyBtn.textContent = t('share.copy')), 1500);
      },
    },
  });

  const el = h('section', { className: 'band share' }, [
    h('div', { className: 'wrap' }, [
      h('div', { className: 'share-img' }, [img]),
      h('div', { className: 'share-ctl' }, [
        h('h2', { text: t('share.title') }),
        h('div', { className: 'tog', attrs: { role: 'group', 'aria-label': t('share.modeLabel') } }, modeButtons),
        textarea,
        h('div', { className: 'btns' }, [xBtn, copyBtn]),
        note,
      ]),
    ]),
  ]);

  function setMode(m: ShareMode) {
    mode = m;
    modeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String((i === 0 ? 'pct' : 'amt') === m)));
    render(true);
  }

  function render(immediateImage: boolean) {
    if (!last) return;
    textarea.value = shareText(last, mode, config);
    note.textContent = t(mode === 'amt' ? 'share.noteAmt' : 'share.notePct');
    clearTimeout(timer);
    if (immediateImage) void drawImage();
    else timer = setTimeout(() => void drawImage(), IMAGE_DEBOUNCE_MS);
  }

  async function drawImage() {
    const r = last;
    if (!r) return;
    const id = ++drawSeq;
    const tier = config.tiers.find((x) => x.id === r.tier)!;
    const keep = (r.money / r.totalHours) / (r.takeHome.gross / r.baseHours);
    const cv = await drawShareImage({
      width: config.share.image.width,
      height: config.share.image.height,
      mode,
      texts: imageTexts(r, mode, config, hostOf(siteUrl())),
      tierColor: tier.color,
      iceSvg: iceImageSvg(
        config.meltOrder.map((k) => ({ color: config.meltColors[k], value: r.melt[k] })),
        keep,
        r.dropPct,
      ),
    });
    const blob = await canvasToBlob(cv);
    // 描いている間に次の変化が来ていたら捨てる
    if (id !== drawSeq || !blob) return;
    file = new File([blob], FILE_NAME, { type: 'image/png' });
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(blob);
    img.src = objectUrl;
  }

  function update(r: WageResult) {
    last = r;
    render(false);
  }

  return { el, update };
}
