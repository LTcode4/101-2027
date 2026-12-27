# 2027 新年新希望 · 101

在 101 跨年煙火下排紫微命盤，抽出專屬的 2027 運勢卡。手機直式 3D 網頁小遊戲，中英雙語，僅供娛樂。

正式連結：https://101-2027.web-interactive.org

## 玩法

- **點夜空**放煙火、**左右拖曳**旋轉 101，點三下後開始。
- 輸入出生年、月、日、時辰與性別；時辰可選「不知道」。
- 文鳥叼籤，翻開運勢卡：幸運色、方位、裝飾、食物、適合職業、AI 取代值與各項運勢（佳／普／慘）。
- 可分享卡片，也可看十二宮命盤。
- 101 燈色依台灣時間的星期變換，月亮照當天真實月相。
- **長按 101** 可重跨一次倒數；台灣時間跨年前 10 秒會自動倒數，並放 8 分鐘煙火。

## 計算方式

- 依固定規則計算紫微斗數與八字，同樣的輸入結果相同，不呼叫 AI 服務。
- 時辰選「不知道」時，紫微以午時推算，八字只用三柱。
- 生日只存在玩家瀏覽器的 localStorage，不會送出。

## 技術

| 項目 | 使用 |
|---|---|
| 框架 | Vue 3 + Quasar 2（`@quasar/app-vite`）+ TypeScript |
| 3D | three.js，自訂抖色（dither）shader |
| 狀態 | Pinia |
| 樣式 | Tailwind CSS + SCSS |
| 音效 | Web Audio API 即時合成，沒有音檔 |
| 監控 / 埋點 | Sentry（`@sentry/vue`）、Google Tag Manager |
| 部署 | Cloudflare Workers 靜態資產（wrangler） |

## 開發

需要 Node.js 24（見 `.nvmrc`，先執行 `nvm use`）。

```bash
npm install
npm run dev              # 開發環境，http://localhost:9000
npm run dev:staging      # 用 staging 的環境變數
npm run dev:production   # 用 production 的環境變數
npm run lint
npm run format
```

開發環境下 `window.game` 會掛上遊戲實例，方便在 console 除錯；development、staging 環境網址加 `?debug=true` 會從 CDN 載入 vConsole（手機上看 console）。

### 環境變數

放在 `variables/` 資料夾（已被 `.gitignore` 排除，需另外取得），由 `variables/parser.js` 依 `ENVIRONMENT` 合併 `.env` 與 `.env.<環境>`：

| 變數 | 用途 |
|---|---|
| `QUASAR_ENVIRONMENT` | `development` / `staging` / `production`，送進 Sentry 的 environment |
| `QUASAR_GTM_ID` | Google Tag Manager 容器 ID，空值就不載入 |
| `QUASAR_SENTRY_DSN` | Sentry DSN，空值就不啟用 |

## 建置與部署

```bash
npm run build:staging       # 輸出到 dist/spa，--debug：不壓縮、保留 sourcemap
npm run build:production
make deploy-prd             # 詢問版本號 → build:production → wrangler deploy
```

- `Makefile` 與 `wrangler.jsonc` 已被 `.gitignore` 排除，需另外取得。
- 部署使用 `wrangler login` 的 OAuth 登入。
- Vue Router 是 history 模式，`wrangler.jsonc` 設定 `not_found_handling: "single-page-application"`，子路徑都回傳 `index.html`。

### 版本發布流程

1. 在 `develop` 開發、commit。
2. 更新 `package.json` 版本號，commit `chore: 版本號 x.y.z`。
3. `main` 以 `--no-ff` 合併 `develop`，commit 訊息 `release: vx.y.z`，打上 annotated tag `vx.y.z`。
4. 推送 `develop`、`main` 與 tag，再執行 `make deploy-prd`。

## 專案結構

```
src/
├── boot/                 # gtm、sentry、vconsole
├── fortune/              # 紫微、八字、月相、籤詩與運勢文案
├── game/                 # 3D 場景（three.js，不依賴 Vue）
│   ├── FortuneGame.ts    # 場景主迴圈、鏡頭、煙火
│   ├── map/xinyi.json    # 信義區街景資料
│   ├── towerLights.ts    # 101 每日燈色
│   ├── marquee.ts        # 101 跑馬燈
│   ├── avatar.ts         # 人物與職業服裝
│   ├── sound.ts          # 音樂與音效
│   └── quality.ts        # 依裝置效能調整畫質
├── components/fortune/   # 轉盤、文鳥抽籤、運勢卡、命盤
├── pages/                # 遊戲、輸入生日、宮位、404
├── i18n/                 # 中英文案
└── utils/                # 分享圖、台灣時間、下滑防護、埋點
scripts/bake-map.mjs      # 產生街景資料
scripts/test-fortune.ts   # 命盤與運勢測試
legacy-rush/              # 舊的跑酷版，保留備查，不會打包
```

## 資料來源

- 街道、建築、公園：© OpenStreetMap contributors（ODbL）
- 路樹、路燈：台北市開放資料

## 開發備註

- **vConsole**：不打包進專案，只在需要時從 CDN 載入，維持打包容量 1MB 內。
- **埋點事件**：`fortune_start`（has_hour）、`card_open`（lot、job）、`share`（method）、`chart_view`（`src/utils/track.ts`，在 `GamePage.vue` 送出，不送生日）。GTM 容器 `GTM-KM2S9TDG` 轉送到 GA4（`G-FYXZMLT5QC`）。
