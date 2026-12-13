// シェア画像 1200×630（設計書 6章）。Canvas に描く。
// 左：タイトル・大きな数字・うち◯◯・判定、右：アイス（ice.ts の画像用 SVG）、下の帯：判定の色に「年収・時給シリーズ  ホスト名」。
// 文字はフォントの読み込みを待ってから描く

import type { ImageTexts } from './text';

export type ImageSpec = {
  width: number;
  height: number;
  mode: 'pct' | 'amt';
  texts: ImageTexts;
  tierColor: string;
  /** アイスの SVG（文字なし） */
  iceSvg: string;
};

const BG = '#fff0f5';
const INK = '#151515';
const MUTE = '#5f6670';
const ROUND = '"Zen Maru Gothic", "Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif';
const NUM = `Figtree, ${ROUND}`;

const font = (weight: number, size: number, family = ROUND) => `${weight} ${size}px ${family}`;

/** 描く文字のフォントを読み込んでおく（使う文字だけ取りに行く） */
async function loadFonts(spec: ImageSpec): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const all = [spec.texts.title, ...spec.texts.main, spec.texts.part, spec.texts.tier, spec.texts.foot].join('');
  try {
    await Promise.all([document.fonts.load(font(900, 50), all), document.fonts.load(font(700, 34), all), document.fonts.load(font(800, 150, NUM), all)]);
    await document.fonts.ready;
  } catch {
    // 読み込めなくても、代わりのフォントで描く
  }
}

function loadImage(svg: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** 幅に収まらなければ文字を小さくする */
function fitFont(g: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string, maxW: number): void {
  let s = size;
  g.font = font(weight, s, family);
  while (s > 20 && g.measureText(text).width > maxW) {
    s -= 4;
    g.font = font(weight, s, family);
  }
}

export async function drawShareImage(spec: ImageSpec): Promise<HTMLCanvasElement> {
  const { width: W, height: H, texts, mode } = spec;
  await loadFonts(spec);
  const ice = await loadImage(spec.iceSvg);

  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const L = 72;
  const textW = 640;

  // 地と下の帯（判定の色）
  g.fillStyle = BG;
  g.fillRect(0, 0, W, H);
  // 右に薄い円（アイスの背景）
  g.fillStyle = '#ffe1ea';
  g.beginPath();
  g.arc(W - 250, 300, 230, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = spec.tierColor;
  g.fillRect(0, H - 60, W, 60);

  g.textBaseline = 'alphabetic';
  g.fillStyle = INK;
  g.font = font(900, 44);
  g.fillText(texts.title, L, 104);

  if (mode === 'pct') {
    const [a = '', b = '', c = ''] = texts.main;
    g.font = font(900, 48);
    g.fillText(a, L, 196);
    fitFont(g, b, 800, 168, NUM, textW);
    g.fillText(b, L - 6, 352);
    g.font = font(900, 48);
    g.fillText(c, L, 418);
  } else {
    const [a = '', b = ''] = texts.main;
    fitFont(g, a, 800, 136, NUM, textW);
    g.fillText(a, L - 4, 290);
    g.font = font(900, 48);
    g.fillText(b, L, 364);
  }

  if (texts.part) {
    g.fillStyle = MUTE;
    g.font = font(700, 34);
    g.fillText(texts.part, L, 474);
  }
  g.fillStyle = spec.tierColor;
  g.font = font(900, 42);
  g.fillText(texts.tier, L, 534);

  g.fillStyle = '#fff';
  g.font = font(700, 26);
  g.fillText(texts.foot, L, H - 20);

  if (ice) {
    const ih = 470;
    const iw = (ice.naturalWidth / ice.naturalHeight) * ih || 300;
    g.drawImage(ice, W - 250 - iw / 2, 60, iw, ih);
  }
  return cv;
}

export function canvasToBlob(cv: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => cv.toBlob((b) => resolve(b), 'image/png'));
}
