// みんなの時給と並べると（設計書 1.1 の 6・D5）＋ 紹介リンク（1.5・D7）。
// 職種データがなければ比較は出さない。紹介リンクはリンク先が空なら出さない。両方なければブロックごと隠す

import type { Config, Occupations } from '../../data';
import { affiliateCopy, compareRows, selectedOccupation } from '../../core/blocks';
import { yen } from '../../core/format';
import type { WageResult } from '../../core/wage';
import { t, tList } from '../../i18n';
import { h } from '../dom';

const BAR_COLORS = { you: 'var(--pink)', occ: 'var(--tax)', youTrue: 'var(--ice)' } as const;

export function createCompare(config: Config, occupations: Occupations | null) {
  const rows = (['you', 'occ', 'youTrue'] as const).map((key) => {
    const name = h('span', { className: 'cn' });
    const bar = h('i', { attrs: { style: `background:${BAR_COLORS[key]}` } });
    const val = h('b', { className: 'num' });
    const row = h('div', { className: `crow ${key}` }, [name, h('div', { className: 't', attrs: { 'aria-hidden': 'true' } }, [bar]), val]);
    return { key, row, name, bar, val };
  });

  const compare = occupations
    ? h('div', { className: 'cmp-wrap' }, [
        // 「職種は『くわしく』で選べます。」は、選べる職種が2つ以上のときだけ（オーナー決定 2026-12-13）
        h('p', { className: 'note', text: occupations.items.length > 1 ? `${t('compare.note')}${t('compare.noteOcc')}` : t('compare.note') }),
        h('div', { className: 'cmp' }, rows.map((r) => r.row)),
        // 出典は統計の数字のすぐ下（D9 ①）
        h('p', { className: 'note src', text: t('compare.source', { label: occupations.source.label }) }),
      ])
    : null;

  const affLead = h('p', { className: 'aff-lead' });
  const affLink = h('a', {
    className: 'aff-link',
    attrs: { href: config.links.affiliate.url || '#', target: '_blank', rel: 'sponsored noopener' },
  });
  const aff = h('div', { className: 'aff' }, [
    // PR はリンクの前に置く（狭い画面でも必ずリンクの横に並ぶように）
    h('div', {}, [affLead, h('p', { className: 'aff-row' }, [h('span', { className: 'pr', text: t('affiliate.pr') }), affLink])]),
  ]);

  const el = h('section', { className: 'band sec' }, [h('div', { className: 'wrap' }, [compare ? h('h2', { text: t('compare.title') }) : null, compare, aff])]);

  function update(r: WageResult, occupationId: string) {
    const o = selectedOccupation(occupations, occupationId);
    if (compare && o) {
      const data = compareRows(r, o);
      const max = Math.max(...data.map((d) => d.value), 1);
      for (const x of rows) {
        const d = data.find((v) => v.key === x.key)!;
        x.name.textContent = x.key === 'occ' ? t('compare.occ', { name: d.name ?? '' }) : t(x.key === 'you' ? 'compare.you' : 'compare.youTrue');
        x.bar.style.width = `${(d.value / max) * 100}%`;
        x.val.textContent = yen(d.value);
      }
    }

    const copy = affiliateCopy(r, o, config);
    aff.hidden = !copy;
    if (copy) {
      const [lead = '', link = ''] = tList(`affiliate.${copy.kind}`);
      affLead.textContent = lead.replace('{p}', String(copy.vars.p)).replace('{occ}', copy.vars.occ);
      affLink.textContent = link.replace('{p}', String(copy.vars.p)).replace('{occ}', copy.vars.occ);
    }
    el.hidden = !compare && !copy;
  }

  return { el, update };
}
