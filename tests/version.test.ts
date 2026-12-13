import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_VERSION, formatVersion } from '../src/version';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8')) as { version: string };

describe('バージョン（設計書 5.7・C1）', () => {
  it('package.json の version が埋め込まれる', () => {
    expect(APP_VERSION).toBe(pkg.version);
  });

  it('0.1.0 から始める', () => {
    expect(pkg.version).toBe('0.1.0');
  });

  it('画面には先頭に v を付けて出す', () => {
    expect(formatVersion()).toBe('v0.1.0');
  });
});
