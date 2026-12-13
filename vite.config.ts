import { readFileSync } from 'node:fs';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// バージョンは package.json の1か所で持ち、ビルド時に埋め込む（設計書 5.7・C1）
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string };
// ページのタイトルと説明は文言の JSON から入れる（文言をコードや HTML に書かない。C6）
const ja = JSON.parse(readFileSync(new URL('./src/data/i18n/ja.json', import.meta.url), 'utf-8')) as {
  meta: { title: string; description: string };
  top: { h1: string };
};

const config = JSON.parse(readFileSync(new URL('./src/data/config.json', import.meta.url), 'utf-8')) as {
  share: { siteUrl: string };
};

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export default defineConfig(({ mode }) => {
  // 作品の URL。環境変数 VITE_SITE_URL があればそれ、なければ config.json の share.siteUrl（U4 で決定）。末尾は / にそろえる
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const raw = (env.VITE_SITE_URL ?? '').trim() || config.share.siteUrl.trim();
  const site = raw ? raw.replace(/\/?$/, '/') : '';

  return {
    // どこに置いても動くよう相対パスにする（設計書 5.1）
    base: './',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [
      {
        name: 'meta-from-i18n',
        transformIndexHtml: (html: string) =>
          html
            .replace(/%META_TITLE%/g, escapeHtml(ja.meta.title))
            .replace(/%META_DESCRIPTION%/g, escapeHtml(ja.meta.description))
            .replace(/%META_H1%/g, escapeHtml(ja.top.h1))
            // OGP の画像は絶対 URL が必要。URL が決まるまでは相対のまま（X などでは画像が出ない）
            .replace('%OG_URL%', site ? `<meta property="og:url" content="${escapeHtml(site)}" />` : '')
            .replace('%OG_IMAGE%', site ? `${escapeHtml(site)}og-default.png` : './og-default.png'),
      },
    ],
    test: {
      include: ['tests/**/*.test.ts'],
    },
  };
});
