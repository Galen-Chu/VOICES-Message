# VOICES-Message(聲管庫)產品規劃

2026-10-14 立項(repo 建立、V-PLAN v1)。與 TEXT-Message(文管庫)、MEDIA-Message(媒管庫)為**家族第三條產品線**:文管庫文字為主、媒管庫媒體為主,本產品**聲音為主、文字是講稿**。

> 立項背景:媒管庫 M-PLAN §5 遠期「聲音線」原待媒管庫完成後再議產品名;2026-10-14 維護者定案**另立 repo 獨立開發**(VOICES-Message),與兩庫並行不互阻塞。

## 1. 平台現實與內容形態(沿用 2026-09-23 查證,動手前依串接紀律複查)

| 分發途徑 | 可行性 | 前置 |
| --- | --- | --- |
| 社群平台直傳音檔 | ❌ **無主流平台支援**(FB/IG/Threads/YouTube 皆不收純音檔) | — |
| 瀏覽器錄音 → 下載檔 | ✅ 零後端(MediaRecorder API) | 無 |
| 音轉影片(波形+封面)→ 社群 | ✅ 走媒管庫既有發佈線(影片) | 家族 handoff 契約 |
| Podcast RSS 託管 | ⚠️ 需音檔公開 URL(Firstory/SoundOn 或自建) | **觸發後端決策**(與「媒體絕不過後端」紅線定案綁一起) |

**內容形態定調(D2)**:短語音+講稿優先(社群可分發性最高、且零後端即可完成);podcast 節目線屬遠期。

## 2. 核心迴圈與紅線

**迴圈**:錄音(或匯入音檔)→ 整理(標題/說明/講稿)→ 分發(下載/音轉影片交媒管庫)→ 記錄(僅 metadata)。

**紅線(整套沿用家族體系)**:

- **音檔僅存瀏覽器記憶體,絕不落地、絕不經後端**;落地僅 metadata(檔名/類型/時長/大小/說明);
- token / AI key 比照家族:key 僅存使用者瀏覽器(BYOK);本產品 V0–V3 設計**零後端**;
- 未設定對應環境的建置=降級模式,建置不得失敗。

## 3. 決策記錄(D1–D9,D1–D7 2026-10-14 隨立項暫行定案;D8 2026-11-20、D9 2026-12-17 維護者拍板;任一項動工前維護者可推翻,改動即更新本節)

- **D1 產品定位**:VOICES-Message(聲管庫)——聲音為主、文字是講稿;家族分工=文管庫(文字)/媒管庫(媒體)/聲管庫(聲音),路線圖互不綁架。
- **D2 內容形態**:短語音+講稿優先;podcast 託管為遠期(§1)。
- **D3 分發策略**:一期下載檔(零後端);二期音轉影片交媒管庫(family handoff);podcast RSS 遠期。
- **D4 一期(V1)=純瀏覽器錄音機**:MediaRecorder 錄/停/播放/下載;格式探測適配 Chrome(webm)/Safari(mp4);錄音記錄僅 metadata 落地。
- **D5 音檔紅線**:絕不落地、絕不經後端(§2)。
- **D6 AI 候選(V2,待維護者拍板)**:Gemini BYOK 音訊輸入——逐字稿、摘要、講稿生成(瀏覽器直呼,零後端);金鑰沿用家族共用慣例(唯讀文管庫 `text-message:gemini-key`,見文管庫 CLAUDE.md IA-D8)。
- **D7 技術骨架**:同家族(文管庫 2026-10-06 升級後版本:React 19 / Vite 8 / TS 7 / Vitest 5);設計系統與 CI/Pages 管線自文管庫複製;共用元件複製、不 monorepo;`family:*` 契約鍵同規(不互讀對方內部鍵)。
- **D8 頁面命名:三庫編輯頁家族統一「編發器+英文詞」(2026-11-20 維護者拍板)**:文管庫「編發器 Draft」/媒管庫「編發器 Media」/本庫「編發器 Voices」——同位置同名,跨產品切換可預期(取「各 App 設定頁都叫設定」的uniform性,否決「編錄器/編譯器」差異化命名)。本庫「錄音機 Record」更名為**顯示層 only**:內部 Tab key `record`、hash 深連結 `#record` 依家族慣例不隨顯示名變動(對應文管庫 2026-09-04 IA 更名的「內部識別字不改名」原則);Dashboard CTA 改動作式「開始錄音」。「V1 錄音機」狀態徽章與「瀏覽器錄音機」等功能描述刻意保留——那是功能稱呼,不是頁名。
- **D9 雙部署目標、各自獨立(2026-12-17 維護者拍板)**:GitHub Pages 維持**正式站**(push `main` 自動部署、E2E 閘門、家族同源);另保留 Cloudflare Workers 靜態資產**鏡像站**(`voices-message.c415sc415s.workers.dev`,本機手動 `npm run deploy:worker`)。兩者建置分開(`--mode worker` base `/` → `dist-worker/`),Worker 設定不得影響 Pages 的 build/preview/E2E。Worker 只提供靜態檔案,不構成後端,D5 音檔紅線不變;但它與 github.io 不同源,`family:*` 交接與 IA-D8 共用金鑰在該站無效(誠實標示於 `docs/DEPLOYS.md`)。觸發起因與首次部署白畫面教訓見 `docs/DEPLOYS.md`。

## 4. 分期

- **V0(✅ 2026-10-14)**:repo 與文件(V-PLAN/README/CLAUDE/LICENSE)、骨架(可建置可測試可部署)、設計系統、首批純邏輯:`src/utils/audioKind.ts`(音檔類型偵測)+ `src/utils/recorderMime.ts`(錄音格式探測)+ 測試;CI(test→contrast→build→E2E)與 Pages 部署管線。
- **V1 瀏覽器錄音機(✅ 2026-11-13)**:MediaRecorder 錄音(暫停/續錄,暫停時間不計入時長)、播放、下載(副檔名依偵測格式 webm/m4a/…)、錄音記錄(僅 metadata,localStorage `voices-message:v1`)+ 標題/說明 inline 編輯 + 刪除確認 Modal;麥克風權限與不支援環境的誠實降級(每錯誤碼一條可行動文案)。IA=三頁籤(聲管 Dashboard/錄音機 Record/錄音記錄 Records,hash 深連結);音檔本體僅存分頁記憶體——重新整理後記錄頁誠實標示「音檔已不在此工作階段」而非假裝可播。45 測/對比度/E2E 4(含 headless 無麥克風權限降級路徑)全綠。
- **V2 講稿與 AI(✅ 2026-12-13 完成)**:本地音檔匯入(`RecordPage`,探測時長、僅記憶體不落地)、錄前提詞大綱與錄後講稿欄位(`RecordingMeta.transcript`,向後相容舊 `voices-message:v1`)、Gemini BYOK 音訊轉逐字稿與社群貼文草稿(`services/gemini/{keyStore,audioAi}.ts` + `useVoiceAi` + `VoiceAiModals`,沿用 IA-D8 唯讀文管庫金鑰、15MB inline 閘門、人審 Modal 與 AbortController 停止)、家族交接寫入端(`services/family/handoff.ts`,透過 `family:handoff:v1` 將整理後的講稿/草稿一鍵送往文管庫或媒管庫,兩端收件匣同步擴充接收 `'voices-message'`)。**2026-11-13 擴充:TTS 配音與字幕架構另立 `docs/TTS-PLAN.md` 規劃(TD 編號決議)**。
- **V3 音轉影片分發(✅ 2026-12-13 完成)**:純前端零後端 Canvas 波形＋選填封面圖合成(`src/utils/audioVideo.ts` 純邏輯 + 6 測、`src/services/videoExport.ts` Web Audio + `captureStream` + `MediaRecorder`、`src/components/VideoExportModal.tsx`),支援 9:16 Reels/Shorts、1:1 方形、16:9 YouTube 三畫幅與四種配色主題,即時預覽與進度條、取消與不支援環境誠實降級;產出影片僅存分頁記憶體供下載,並提供一鍵把講稿送至媒管庫(`family:handoff:v1` + `#handoff`)銜接發佈。
- **遠期 Podcast RSS**:音檔託管(Firstory/SoundOn API 或自建 R2)→ 觸發後端決策,與媒管庫 M3 圖床共用同一個「後端資料邊界」大定案,不逐案判。

## 5. 與家族的整合(沿用文管庫 `docs/IA-PLAN.md` §3.2 契約)

- 三站同源(`galen-chu.github.io`)→ localStorage 與配額共用;跨產品一律走版本化 `family:*` 契約鍵,**不互讀對方內部鍵**(`text-message:v2` / `media-message:v1` / 本產品 `voices-message:v1`);
- 唯一例外沿用 IA-D8:媒管庫/本產品可唯讀文管庫 Gemini 金鑰(`text-message:gemini-key`,使用當下才讀、永不寫入或清除);
- **三庫文案交接契約(2026-12-13 V2 擴充)**:`family:handoff:v1` 之 `FamilyProduct` 擴為 `'text-message' | 'media-message' | 'voices-message'`;本產品作為寫入端(`from: 'voices-message'`, `to: 'text-message' | 'media-message'`, `kind: 'caption'`),僅交接純文字講稿/草稿(**音檔絕不進入**),文管庫文庫 `FamilyCard` 與媒管庫媒庫收件匣皆同步接收。

## 6. 邊界備忘

- 文管庫=文字工作流、媒管庫=媒體發佈、本產品=聲音內容;**音轉影片的「影片發佈」屬媒管庫**,本產品只產出影片檔並交接;
- 三 repo 各自部署、各自路線圖;家族契約變更須三庫同步協調。
V0 上線紀錄:2026-10-14 晚 Pages 手動開啟後部署綠燈,https://galen-chu.github.io/VOICES-Message/ HTTP 200、bundle 探測通過(CI 新知:新 repo 首跑 enablement:true 仍報 Resource not accessible——首次必須人工開 Pages)
