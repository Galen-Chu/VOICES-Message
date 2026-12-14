/**
 * 聲管庫 UI 字串集中(V1 錄音機 + V2 講稿與 AI 語音轉寫 + 家族交接;家族慣例:文案不散落元件)。
 */
import type { VoiceAiHookErrorCode } from './hooks/useVoiceAi';
import type { RecorderErrorCode, TabKey } from './types';
import type { AudioKind } from './utils/audioKind';

export const APP_TITLE = '聲管庫 Voices';
export const SIDEBAR_IDENTITY_SUB = 'VOICES-Message';

/**
 * 側欄家族常駐切換(2026-11-20 三方互連,比照兩庫 U2 慣例):放識別塊外、窄螢幕只留圖示。
 * V2 起透過 `family:handoff:v1` 將整理好的講稿/草稿單向送往文管庫或媒管庫。
 */
export const FAMILY_LINKS: ReadonlyArray<{
  icon: string;
  label: string;
  title: string;
  url: string;
}> = [
  {
    icon: '✍️',
    label: '文管庫 ↗',
    title: '前往文管庫(文字發文:郵件→草稿→發佈)',
    url: 'https://galen-chu.github.io/TEXT-Message/',
  },
  {
    icon: '🎬',
    label: '媒管庫 ↗',
    title: '前往媒管庫(圖片/影片發佈)',
    url: 'https://galen-chu.github.io/MEDIA-Message/',
  },
];

export const TAB_LABELS: Record<TabKey, string> = {
  dashboard: '聲管 Dashboard',
  // 2026-11-20 更名「錄音機 Record」→「編發器 Voices」;內部 key 'record' 與 #record 不動
  record: '編發器 Voices',
  records: '錄音記錄 Records',
};

/** Dashboard(V0 落地頁延續 + V1 錄音 + V2 AI 講稿)。 */
export const VOICES_COPY = {
  brand: '聲管庫 Voices',
  tagline: '聲音為主、文字是講稿——錄音、AI 整理講稿到純前端音轉影片的聲音內容工作流',
  statusBadge: 'V3 錄音＋AI 講稿＋音轉影片',
  statusTitle: '產品狀態',
  statusDesc:
    '瀏覽器錄音機、V2 講稿 AI 與 V3 純前端音轉影片全數上線:支援錄音/匯入音檔、Gemini 語音轉逐字稿／貼文草稿、Canvas 波形＋封面合成 Reels/Shorts/YouTube 影片，並可一鍵將講稿交接給文管庫或媒管庫（零後端、音檔不落地）。',
  positioningTitle: '產品定位',
  positioningDesc:
    '家族第三條產品線:文管庫負責文字工作流、媒管庫負責媒體發佈,本產品負責聲音內容——先做「短語音+講稿+音轉影片」(零後端、瀏覽器錄音與 AI 整理),podcast 節目線為遠期(需音檔託管,屆時才觸發後端決策)',
  roadmapTitle: '發展路線',
  familyTitle: '家族產品',
  familyDesc: '同源部署、各自獨立 repo,跨產品走 family:* 契約鍵(見 V-PLAN §5)',
  redlineTitle: '資料紅線',
  redlineDesc: '音檔與合成影片僅存瀏覽器記憶體、絕不落地、絕不經後端——落地僅 metadata 與純文字講稿',
  ctaBtn: '開始錄音',
};

/** 編發器頁(V1 錄音 + V2 本地音檔匯入與錄前講稿大綱)。 */
export const REC_COPY = {
  pageTitle: '編發器 Voices',
  pageDesc: '瀏覽器錄音或匯入本地音檔（Chrome/Edge/Firefox=WebM、Safari=M4A），可邊看大綱提詞並以 Gemini AI 整理逐字稿',
  startBtn: '開始錄音',
  startingBtn: '啟動麥克風…',
  pauseBtn: '暫停',
  resumeBtn: '續錄',
  stopBtn: '停止並保存',
  importBtn: '📂 匯入音檔',
  importHint: '支援 MP3 / M4A / WAV / OGG / WebM（僅載入記憶體供播放與 AI 轉寫，絕不落地）',
  retryBtn: '重試',
  statusIdle: '待機',
  statusRecording: '● 收音中',
  statusPaused: '⏸ 已暫停(暫停時間不計入時長)',
  scriptLabel: '錄音大綱／提詞講稿（選填）',
  scriptPlaceholder: '錄音前可先寫重點大綱，停止保存時會自動帶入這筆錄音的講稿欄…',
  honestNote: '音檔只存在這個分頁的記憶體:重新整理或關閉分頁即消失——要保留請停止後到「錄音記錄」下載。',
  errorTitle: '無法開始錄音',
};

/** 錯誤碼 → 可行動文案。 */
export const RECORDER_ERROR_COPY: Record<RecorderErrorCode, string> = {
  'not-supported': '此瀏覽器不支援錄音(需要 MediaRecorder 與麥克風存取 API)。請改用最新版 Chrome、Edge 或 Safari。',
  denied: '麥克風權限被拒絕。請點網址列的權限圖示允許麥克風後重試。',
  'no-device': '找不到麥克風,或麥克風正被其他應用程式使用。請確認裝置狀態後重試。',
  unknown: '錄音啟動失敗,請再試一次。',
};

/** 錄音記錄頁(V1 + V2 講稿、Gemini 音訊 AI、家族交接)。 */
export const RECORDS_COPY = {
  pageTitle: '錄音記錄 Records',
  pageDesc: '每段錄音的 metadata 與講稿(存於本機瀏覽器);本工作階段音檔可直接播放、下載與 AI 轉寫',
  honestTitle: '🔒 音檔紅線',
  honestDesc:
    '音檔僅存瀏覽器記憶體、絕不落地——這份清單只存 metadata 與純文字講稿。重新整理或關閉分頁後音檔即消失(記錄與講稿保留);要保留音檔請在離開前下載。',
  emptyTitle: '還沒有錄音記錄',
  emptyDesc: '到「編發器」錄第一段聲音，或匯入本地音檔。',
  audioUnavailable: '音檔已不在此工作階段(重新整理/關閉分頁即消失)——此為紅線設計,非故障',
  download: '下載',
  deleteBtn: '刪除',
  notePlaceholder: '說明／專有名詞備註(選填)',
  transcriptLabel: '講稿／逐字稿（純文字落地，可手動編修或由 AI 生成）',
  transcriptPlaceholder: '尚無講稿——可直接輸入，或對本工作階段音檔按「✨ AI 轉逐字稿」',
  aiTranscribeBtn: '✨ AI 轉逐字稿',
  aiPostBtn: '✨ AI 轉貼文草稿',
  aiBusyTranscribe: '轉寫逐字稿中…',
  aiBusyPost: '整理貼文草稿中…',
  aiStopBtn: '⏹ 停止',
  videoExportBtn: '🎬 音轉影片（Reels / Shorts）',
  copyBtn: '📋 複製講稿',
  sendToTextBtn: '✍️ 送至文管庫',
  sendToMediaBtn: '🎬 送至媒管庫',
  confirmDeleteTitle: '刪除這筆錄音記錄?',
  confirmDeleteDesc: '刪除後 metadata 與講稿無法復原;若音檔仍在這個工作階段的記憶體,也會一併消失、無法再下載。',
  confirmCancel: '取消',
  confirmDelete: '刪除',
  kindLabel: {
    webm: 'WebM',
    mp4: 'M4A',
    mpeg: 'MP3',
    wav: 'WAV',
    ogg: 'OGG',
    unknown: '未知格式',
  } satisfies Record<AudioKind, string>,
};

/** V3 純前端音轉影片 Modal 文案。 */
export const VIDEO_EXPORT_COPY = {
  modalTitle: '🎬 音轉影片（V3 純前端合成）',
  honestNote:
    '全程在瀏覽器記憶體以 Canvas + Web Audio 合成，絕不落地、絕不經後端。MediaRecorder 為即時錄製（30 秒語音約需 30 秒合成）。',
  unsupported: '此瀏覽器不支援 Canvas.captureStream 或影片 MediaRecorder 編碼，請改用最新版 Chrome / Edge / Safari。',
  presetLabel: '影片畫幅',
  themeLabel: '背景配色',
  titleLabel: '畫面主標題',
  subtitleLabel: '副標／簡介（選填）',
  subtitlePlaceholder: '例如：EP.01 個人品牌日常筆記',
  coverLabel: '背景封面圖（選填，僅存記憶體）',
  coverPick: '🖼️ 選擇封面圖',
  coverClear: '移除封面',
  renderBtn: '▶️ 開始合成影片',
  reRenderBtn: '🔄 重新合成',
  cancelBtn: '⏹ 取消合成',
  rendering: (pct: number) => `合成中… ${pct}%（請勿關閉分頁）`,
  previewLabel: (w: number, h: number) => `即時畫面預覽（${w}×${h}）`,
  doneTitle: (ext: string, size: string) => `✅ 影片合成完成（${ext} · ${size}）`,
  downloadBtn: (ext: string) => `下載影片（.${ext.toLowerCase()}）`,
  handoffMediaBtn: '🎬 把講稿送至媒管庫並開啟 ↗',
  handoffMediaHint:
    '瀏覽器安全限制無法透過 localStorage 傳送影片檔：請先點「下載影片」，再到媒管庫選取剛下載的影片檔（講稿已自動放進媒庫收件匣）。',
  failedFallback: '影片合成失敗，請確認音檔格式可播放後再試',
  close: '關閉',
};

/** V2 Gemini BYOK 音訊 AI 金鑰與結果 Modal 文案(對齊媒管庫 IA-D8 慣例)。 */
export const AI_COPY = {
  keyBtn: '🔑 AI 金鑰',
  keySourceOwn: '金鑰:本機',
  keySourcePeer: '金鑰:文管庫(唯讀)',
  keySourceNone: '金鑰:未設定',
  keyModalTitle: '🔑 AI 金鑰設定',
  keyOwnLabel: '本機金鑰(只存在此瀏覽器)',
  keyOwnPlaceholder: '貼上 Gemini API key(AIza… 或 AQ. 開頭)',
  keySave: '儲存本機金鑰',
  keySavedNotice: '已儲存本機金鑰',
  keyClear: '清除',
  keyClearedNotice: '已清除本機金鑰',
  keyPeerCheck: '使用文管庫已設定的金鑰(唯讀)',
  keyPeerDetected: '已偵測到文管庫的金鑰',
  keyPeerMissing: '未偵測到文管庫的金鑰——先在文管庫設定',
  keyNotes: [
    '金鑰只存在此瀏覽器(localStorage),不經任何後端。',
    '勾選「文管庫金鑰」=唯讀文管庫設定的金鑰;文管庫端清除後,這裡即讀不到。',
    '三產品共用同一份 Gemini 配額。',
    'AI 轉寫時,音檔會由瀏覽器直送 Google Gemini API(≤15MB);本站不留存音檔。',
  ],
  close: '關閉',
  resultTitleTranscribe: '✨ AI 逐字稿結果',
  resultTitlePost: '✨ AI 貼文草稿結果',
  resultHint: '送出前可先編修內容(人審窗口)。',
  applyToTranscript: '存進這筆講稿',
  sendToText: '✍️ 送至文管庫',
  sendToMedia: '🎬 送至媒管庫',
  copy: '複製',
};

export const AI_ERROR_COPY: Record<VoiceAiHookErrorCode, string> = {
  invalid_key: '金鑰無效或沒有權限——請檢查 AI 金鑰設定',
  quota: 'Gemini 配額已用盡或被限流——稍後再試',
  server: 'Google 服務暫時異常,請稍後再試',
  network: '網路異常,請確認連線後再試',
  no_content: '模型沒有回覆內容,請再試一次',
  model_unavailable: '目前沒有可用的模型候選,請稍後再試',
  aborted: '已停止',
  unknown: '發生未知錯誤,請再試一次',
  no_key: '尚未設定 AI 金鑰——可自行填入,或勾選使用文管庫已設定的金鑰',
  peer_key_missing: '文管庫的金鑰已不存在(可能已在文管庫清除)——改用本機金鑰,或回文管庫重新設定',
  audio_empty: '音檔內容為空,無法轉寫',
  audio_too_large: '音檔超過 15MB(超出 Gemini inline 請求上限)——請改錄較短片段或先壓縮音檔',
};

/** 操作回饋(toast;role=status)。 */
export const NOTICE_COPY = {
  saved: '已存入錄音記錄——音檔只在本工作階段可播放、下載與 AI 轉寫',
  imported: '已匯入本地音檔——可立即播放或用 AI 轉逐字稿(僅存本工作階段記憶體)',
  saveFailed: '記錄寫入失敗(瀏覽器儲存空間可能已滿):本清單僅存在這個工作階段',
  deleted: '已刪除錄音記錄',
  transcriptApplied: '已更新講稿內容',
  copied: '已複製到剪貼簿',
  copyFailed: '複製失敗(瀏覽器未允許存取剪貼簿)',
  emptyTextHandoff: '講稿是空的——請先輸入內容或用 AI 轉寫後再送出',
  sentToText: (n: number) => `已送至文管庫(文管庫收件匣待取用 ${n} 筆;僅送文字、音檔不跨庫)`,
  sentToMedia: (n: number) => `已送至媒管庫(媒管庫收件匣待取用 ${n} 筆;僅送文字、音檔不跨庫)`,
  handoffFailed: '送出失敗(瀏覽器儲存空間已滿或無痕模式不支援跨分頁儲存)',
};
