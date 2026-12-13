// 溶けるアイスキャンディー（設計書 1.4・D10）。SVG。
// 点線＝名目の時給（元の大きさ）、ピンク＝残った部分（本当÷名目）、下の水たまり＝溶けた内訳の色分け。
// 残った割合が3%未満でも3%の高さで描く。数字が変わるとなめらかに動く（動きを減らす設定では動かさない）

export type IceView = {
  /** 残った割合（本当÷名目、0〜1） */
  keep: number;
  /** 溶けた割合（0〜100） */
  drop: number;
  nominalText: string;
  trueText: string;
  dropText: string;
  ariaLabel: string;
  /** 水たまりの色分け（内訳の順） */
  parts: { color: string; value: number }[];
};

const VB_W = 360;
const VB_H = 312;
const X = 138;
const W = 84;
const TOP = 26;
const BOT = 200;
const R = W / 2;
const MIN_KEEP = 0.03;
const PUDDLE_Y = 270;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f1 = (n: number) => n.toFixed(1);

/** アイスの形（上が丸い棒アイス） */
function shape(): string {
  return `M${X} ${BOT - 8}V${TOP + R}A${R} ${R} 0 0 1 ${X + W} ${TOP + R}V${BOT - 8}Q${X + W} ${BOT} ${X + W - 8} ${BOT}H${X + 8}Q${X} ${BOT} ${X} ${BOT - 8}Z`;
}

/** 残った部分を切り取る形。上の縁は溶けて波打つ */
function clip(yTop: number): string {
  const n = 4;
  const seg = (W + 8) / n;
  let d = `M${X - 4} ${f1(yTop)}`;
  for (let i = 0; i < n; i++) {
    const x0 = X - 4 + seg * i;
    const dip = i % 2 === 0 ? 7 : 3;
    d += `C${f1(x0 + seg * 0.3)} ${f1(yTop - 4)} ${f1(x0 + seg * 0.45)} ${f1(yTop + dip)} ${f1(x0 + seg * 0.6)} ${f1(yTop + dip)}`;
    d += `S${f1(x0 + seg * 0.9)} ${f1(yTop - 3)} ${f1(x0 + seg)} ${f1(yTop)}`;
  }
  d += `L${X + W + 4} ${BOT + 4}L${X - 4} ${BOT + 4}Z`;
  return d;
}

/** standalone：シェア画像用。色を直接書き、文字と動きを入れない */
function svg(v: Pick<IceView, 'parts'> & Partial<IceView>, keepNow: number, dropNow: number, standalone = false): string {
  const full = BOT - TOP;
  const keep = Math.min(1, Math.max(MIN_KEEP, keepNow));
  const yTop = BOT - full * keep;
  // 水たまりは溶けた割合で広がる
  const prx = 46 + 118 * Math.min(1, Math.max(0, dropNow / 100));
  const pry = 9 + 6 * Math.min(1, Math.max(0, dropNow / 100));
  const total = v.parts.reduce((a, p) => a + Math.max(0, p.value), 0) || 1;
  let px = VB_W / 2 - prx;
  const puddle = v.parts
    .filter((p) => p.value > 0)
    .map((p) => {
      const w = (2 * prx * p.value) / total;
      const r = `<rect x="${f1(px)}" y="${PUDDLE_Y - pry}" width="${f1(w + 0.5)}" height="${pry * 2}" fill="${p.color}"/>`;
      px += w;
      return r;
    })
    .join('');
  const trueY = Math.max(TOP + 40, yTop + 6);
  const showGloss = BOT - yTop > 46;

  return `
<defs>
  <linearGradient id="ice-g" x1="0" x2="1">
    <stop offset="0" stop-color="#ff9fbe"/><stop offset=".55" stop-color="#ff8fb1"/><stop offset="1" stop-color="#f7739c"/>
  </linearGradient>
  <linearGradient id="stick-g" x1="0" x2="0" y1="0" y2="1">
    <stop offset="0" stop-color="#c99a5b"/><stop offset=".25" stop-color="#e2b77a"/>
  </linearGradient>
  <clipPath id="ice-c"><path d="${clip(yTop)}"/></clipPath>
  <clipPath id="ghost-c"><rect x="0" y="0" width="${VB_W}" height="${f1(yTop + 2)}"/></clipPath>
  <clipPath id="pud-c"><ellipse cx="${VB_W / 2}" cy="${PUDDLE_Y}" rx="${f1(prx)}" ry="${f1(pry)}"/></clipPath>
</defs>
<ellipse cx="${VB_W / 2}" cy="${PUDDLE_Y + 3}" rx="${f1(prx + 10)}" ry="${f1(pry + 5)}" ${standalone ? 'fill="#f6d5e0"' : 'class="ice-shadow"'}/>
<g clip-path="url(#pud-c)">${puddle}<rect x="0" y="${PUDDLE_Y - pry}" width="${VB_W}" height="${f1(pry * 0.8)}" fill="#fff" opacity=".22"/></g>
<rect x="${X + R - 10}" y="${BOT - 6}" width="20" height="58" rx="9" fill="url(#stick-g)"/>
<path d="${shape()}" fill="none" ${standalone ? 'stroke="#b9a7ae"' : 'class="ice-ghost"'} stroke-width="2.5" stroke-dasharray="7 7" clip-path="url(#ghost-c)"/>
<g clip-path="url(#ice-c)">
  <path d="${shape()}" fill="url(#ice-g)"/>
  ${showGloss ? `<rect x="${X + 12}" y="${f1(yTop + 16)}" width="9" height="${f1(BOT - yTop - 30)}" rx="4.5" fill="#fff" opacity=".5"/>` : ''}
</g>
<path d="M${X + W - 16} ${BOT - 2}c0 6 5 9 5 14a5 5 0 0 1-10 0c0-5 5-8 5-14z" fill="#ff8fb1"/>
<g${standalone ? '' : ' class="drip"'}><path d="M${X + 16} ${BOT + 6}c0 4 4 7 4 10a4 4 0 0 1-8 0c0-3 4-6 4-10z" fill="#ff8fb1"/></g>
${
    standalone
      ? ''
      : `<line x1="${X + W + 6}" y1="${TOP + 1}" x2="${X + W + 22}" y2="${TOP + 1}" class="ice-ghost" stroke-width="1.5" stroke-dasharray="3 3"/>
<text x="${X + W + 28}" y="${TOP + 6}" class="ice-lbl ice-mute">${esc(v.nominalText ?? '')}</text>
<circle cx="${X + W + 14}" cy="${f1(trueY - 5)}" r="4" fill="#ff5d8f"/>
<text x="${X + W + 28}" y="${f1(trueY)}" class="ice-lbl ice-strong">${esc(v.trueText ?? '')}</text>
<text x="${VB_W / 2}" y="${VB_H - 8}" text-anchor="middle" class="ice-lbl ice-mute">${esc(v.dropText ?? '')}</text>`
  }`;
}

/** シェア画像用のアイス（文字なし・動きなし・色は直接）。縦は水たまりまで */
export function iceImageSvg(parts: IceView['parts'], keep: number, drop: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 ${TOP - 6} ${VB_W - 80} ${PUDDLE_Y + 24 - (TOP - 6)}" width="${VB_W - 80}" height="${PUDDLE_Y + 24 - (TOP - 6)}">${svg({ parts }, keep, drop, true)}</svg>`;
}

const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (x: number) => 1 - Math.pow(1 - x, 3);

export function createIce(): { el: SVGSVGElement; update: (v: IceView) => void } {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `0 0 ${VB_W} ${VB_H}`);
  el.setAttribute('role', 'img');
  el.classList.add('ice');
  let keep = 1;
  let drop = 0;
  let raf = 0;
  let seq = 0;

  function update(v: IceView) {
    el.setAttribute('aria-label', v.ariaLabel);
    cancelAnimationFrame(raf);
    // 新しい変化が来たら、前の動きと「最後の形」の予約は何もしない
    const id = ++seq;
    const k0 = keep;
    const d0 = drop;
    if (reduceMotion() || (Math.abs(v.keep - k0) < 1e-4 && Math.abs(v.drop - d0) < 1e-2)) {
      keep = v.keep;
      drop = v.drop;
      el.innerHTML = svg(v, keep, drop);
      return;
    }
    let start = -1;
    const dur = 480;
    const frame = (now: number) => {
      if (id !== seq) return;
      if (start < 0) start = now;
      const p = Math.min(1, Math.max(0, (now - start) / dur));
      keep = k0 + (v.keep - k0) * ease(p);
      drop = d0 + (v.drop - d0) * ease(p);
      el.innerHTML = svg(v, keep, drop);
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // 裏のタブなどで動きが止まっても、最後の形は必ず描く
    setTimeout(() => {
      if (id !== seq) return;
      seq++;
      cancelAnimationFrame(raf);
      keep = v.keep;
      drop = v.drop;
      el.innerHTML = svg(v, keep, drop);
    }, dur + 80);
  }

  return { el, update };
}
