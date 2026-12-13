// 免責の文（D9 ③・5.6）。PR の1文は紹介リンクを出すときだけ（オーナー決定 2026-12-13）
import { describe, expect, it } from 'vitest';
import { data } from '../src/data';
import { disclaimerText } from '../src/ui/layout';

const PR = 'このページには広告（PR）を含みます。';
const PRIVACY = '入力した数字はこの端末の中だけで計算し、外に送りません。';

describe('免責の文', () => {
  it('紹介リンクのリンク先が空なら、PR の1文を入れない', () => {
    const text = disclaimerText(data.config);
    expect(text).not.toContain(PR);
    expect(text.endsWith(PRIVACY)).toBe(true);
  });

  it('リンク先があれば、元の文と同じ並び（…ありません。＋PR＋入力した数字は…）', () => {
    const c = structuredClone(data.config);
    c.links.affiliate.url = 'https://example.com/aff';
    expect(disclaimerText(c)).toBe(
      '手取りは、会社員・協会けんぽ（全国平均）・扶養なし・ほかの控除なしの前提で、2026年度の保険料率と税金で計算した目安です。住民税は本来、前の年の所得で決まります。統計の数字は平均で、あなたの職場の相場とは違うことがあります。転職をすすめるものではありません。' +
        PR +
        PRIVACY,
    );
  });
});
