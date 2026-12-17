# 部署紀錄(DEPLOYS)

> 聲管庫有**兩個各自獨立的部署目標**(V-PLAN D9,2026-12-17),產物與流程互不影響:
>
> | 目標 | 網址 | 觸發 | 建置 | 產物 | 角色 |
> | --- | --- | --- | --- | --- | --- |
> | GitHub Pages | https://galen-chu.github.io/VOICES-Message/ | push `main` → `deploy.yml` 自動(E2E 閘門) | `npm run build`(base `/VOICES-Message/`) | `dist/` | **正式站**(家族同源) |
> | Cloudflare Workers 靜態資產 | https://voices-message.c415sc415s.workers.dev | 維護者本機手動 `npm run deploy:worker`(或 `npx wrangler deploy`) | `npm run build:worker`(`--mode worker`,base `/`;由 `wrangler.jsonc` 的 `build.command` 自動執行) | `dist-worker/` | 獨立鏡像站(無後端、純靜態) |
>
> **慣例**:Pages 每次 push 都由 Actions 留紀錄,不在本檔記錄;**Worker 每次 `wrangler deploy` 後在下表加一列**(日期/內容/commit/Version ID/探針結果)。完整版本史可用 `npx wrangler deployments list` 查詢。

## Worker 站的已知限制(誠實標示)

- **家族功能只在 Pages 站有效**:`family:handoff:v1` 交接與 IA-D8 唯讀文管庫 Gemini 金鑰都依賴 `galen-chu.github.io` 同源 localStorage。workers.dev 是不同 origin,「送至文管庫/媒管庫」寫入的是 workers.dev 自己的 localStorage,開啟的 github.io 文管庫/媒管庫讀不到;AI 金鑰也必須在 Worker 站另行設定。
- 錄音記錄(`voices-message:v1`)也依 origin 分開存,兩站資料不互通。
- 音檔紅線不變:Worker 只提供靜態檔案,音檔仍然只存在瀏覽器記憶體。

## 驗證方式(部署後必做,不看指令有沒有跑完)

```bash
W=https://voices-message.c415sc415s.workers.dev
curl -s "$W/" | grep -o 'src="[^"]*\.js"'        # 必須是 /assets/index-*.js(不是 /VOICES-Message/…)
curl -s -o /dev/null -w "%{http_code} %{content_type}\n" "$W/assets/index-<hash>.js"   # 必須是 200 text/javascript
```

症狀辨識:如果 JS 回 `200 text/html`(約 1 KB),代表 SPA fallback 回了 index.html → 畫面全白,原因是 base 路徑錯誤(見下表 #1)。

## Worker 部署紀錄

| # | 日期 | 內容 | 對應 commit | Version ID | 探針/備註 |
| --- | --- | --- | --- | --- | --- |
| 1 | 2026-12-17 | 首次 `npx wrangler deploy`(wrangler 4.174.0 自動設定:新建 `wrangler.jsonc`、改 `vite.config.ts` 加 `@cloudflare/vite-plugin`、`preview` 改 `wrangler dev`) | `86b4a66`(未提交的自動改動) | `ab489741` | **❌ 白畫面**:沿用 Pages 的 base `/VOICES-Message/`,但 Worker 從根路徑提供檔案 → JS 請求落到 SPA fallback 回 `text/html`。指令本身顯示 Success |
| 2 | 2026-12-17 | 修正為獨立部署:`--mode worker`(base `/`)輸出 `dist-worker/`、`wrangler.jsonc` 加 `build.command` 與 `assets.directory`、移除 `@cloudflare/vite-plugin`、`preview` 還原 `vite preview`(Playwright webServer 依賴) | 本次 commit | `a2f5de1c` | ✅ index 引用 `/assets/index-JVcH02tA.js` → `200 text/javascript 281253B`(與 Pages 同一份 bundle);Pages 不受影響 |

## 地雷

- **自動設定 wrangler 會改動 Pages 管線**:`wrangler deploy` 偵測到沒有設定檔時,會自動改 `vite.config.ts`/`package.json`。其中 `preview` 被改成 `wrangler dev` 會讓 Playwright webServer(`npm run preview`)失效,而 E2E 是 Pages 的部署閘門。現在 `wrangler.jsonc` 已提交,不會再觸發自動設定;如果改動被還原,不要直接提交。
- **殘留的重新導向檔**:`@cloudflare/vite-plugin` 會留下 `.wrangler/deploy/config.json`(指向 `dist/wrangler.json`)。移除 plugin 後要刪掉 `.wrangler/deploy/`,否則 `wrangler deploy` 會報錯 `redirected configuration path … does not exist`。
