# あなたの本当の時給（True Hourly Wage）

年収・残業・通勤時間から、手取りを働くために使った時間で割った「本当の時給」を出すブラウザツール（IDEA-028）。サーバーなし、入力は端末の中だけで計算します。

## 使い方

```sh
npm install
npm run dev        # 手元で開く
npm test           # テスト
npm run build      # 公開用に作る（dist/）
```

- バージョンは `package.json` の `version` の1か所だけ
- 料率・文言・設定は `src/data/` の JSON。読み込み時に検査し、NG なら画面に「準備中」、理由はコンソールに出る
- 職種データ `src/data/occupations.json` は BAKA-135 と共通。なくても動く
- 作品の URL は `src/data/config.json` の `share.siteUrl`（環境変数 `VITE_SITE_URL` があればそちらが先）
- 計算の照合データ `tests/fixtures/cases.json` は `python sim/make_cases.py` で作り直す（`sim/wage.py` は設計フォルダの参照実装の写し）
- OGP の画像 `public/og-default.png` の作り方は [tools/og/README.md](tools/og/README.md)
- シェア画像を並べて見る開発用のページ：`npx vite` で開き `/tools/check/share.html`（`?gross=3000000&ot=80&cm=90` で条件を変えられる。公開されない）
- 進み具合は [docs/ロードマップ.md](docs/ロードマップ.md)
