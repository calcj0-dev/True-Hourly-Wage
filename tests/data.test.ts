// JSON の検査（設計書 3章。T-06 の一部。残りは #5 で足す）
import { describe, expect, it } from 'vitest';
import { data, portalUrl, seriesUrl, siteUrl, validateData, type DataSet } from '../src/data';

/** 壊すための写し */
const copy = (): DataSet => structuredClone(data);

describe('データの検査', () => {
  it('今のデータは OK', () => {
    expect(validateData(data)).toEqual([]);
  });

  it('料率の年度は 2026', () => {
    expect(data.rates.year).toBe(2026);
  });

  it('料率が 0〜30% でないと NG', () => {
    const d = copy();
    d.rates.social.healthPct = 99;
    expect(validateData(d).join()).toMatch(/healthPct/);
  });

  it('所得税の速算表が昇順でないと NG', () => {
    const d = copy();
    const [a, b] = d.rates.incomeTax.brackets;
    d.rates.incomeTax.brackets[0] = b!;
    d.rates.incomeTax.brackets[1] = a!;
    expect(validateData(d).join()).toMatch(/brackets/);
  });

  it('基礎控除の最後が null でないと NG', () => {
    const d = copy();
    d.rates.incomeTax.kiso.at(-1)![0] = 99_999_999;
    expect(validateData(d).join()).toMatch(/kiso/);
  });

  it('判定の maxDrop が昇順でない・最後が null でないと NG', () => {
    const d = copy();
    d.config.tiers[1]!.maxDrop = 10;
    expect(validateData(d).join()).toMatch(/tiers/);
    const e = copy();
    e.config.tiers.at(-1)!.maxDrop = 100;
    expect(validateData(e).join()).toMatch(/tiers/);
  });

  it('換算の id が文言にないと NG', () => {
    const d = copy();
    d.config.purchases.push({ id: 'nothing', priceYen: 100 });
    expect(validateData(d).join()).toMatch(/buy\.items\.nothing/);
  });

  it('入力の初期値が範囲の外だと NG', () => {
    const d = copy();
    d.config.inputs.grossMan.default = 9999;
    expect(validateData(d).join()).toMatch(/grossMan/);
  });

  it('職種の数字が正でないと NG', () => {
    const d = copy();
    d.occupations!.items[0]!.monthly = 0;
    expect(validateData(d).join()).toMatch(/occupations/);
  });

  it('職種データがなくても OK（BAKA-135 より先に公開できる）', () => {
    const d = copy();
    d.occupations = null;
    expect(validateData(d)).toEqual([]);
  });

  it('必要な文言がないと NG', () => {
    const d = copy();
    delete (d.ja.top as Record<string, unknown>).h1;
    expect(validateData(d).join()).toMatch(/top\.h1/);
  });
});

describe('作品の URL（OGP・シェア）', () => {
  it('config.json の URL を使う', () => {
    expect(siteUrl()).toBe('https://true-hourly-wage.vercel.app/');
  });

  it('https でないと NG、空なら OK', () => {
    const d = copy();
    d.config.share.siteUrl = 'http://example.com/';
    expect(validateData(d).join()).toMatch(/siteUrl/);
    d.config.share.siteUrl = '';
    expect(validateData(d)).toEqual([]);
  });
});

describe('リンク', () => {
  it('まとめサイトへのリンクに UTM が付く（C2）', () => {
    expect(portalUrl('top')).toBe('https://app-lab-rust.vercel.app/?utm_source=true-hourly-wage&utm_medium=referral&utm_campaign=top');
    expect(portalUrl('footer')).toContain('utm_campaign=footer');
  });

  it('シリーズの相手の URL が空なら、リンクを出さない（D6）', () => {
    expect(seriesUrl('top')).toBe('');
    const c = structuredClone(data.config);
    c.links.series.baka135 = 'https://example.com/';
    expect(seriesUrl('top', c)).toBe('https://example.com/?utm_source=true-hourly-wage&utm_medium=referral&utm_campaign=series_top');
  });
});
