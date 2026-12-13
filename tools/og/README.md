# OGP の画像を作る

`public/og-default.png`（1200×630）は、このフォルダの `og.html` を画面写真にして作る。文言は `src/data/i18n/ja.json`、アイスは `src/ui/ice.ts` から読む（AI の画像生成は使わない）。

```sh
npx vite --port 5179 --strictPort          # 別の端末で動かしておく
"C:/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1200,630 --hide-scrollbars --virtual-time-budget=5000 \
  --screenshot=public/og-default.png http://localhost:5179/tools/og/og.html
```
