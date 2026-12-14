/**
 * Gemini 音訊轉寫與貼文整理(V-PLAN V2 / D6,BYOK):
 * 瀏覽器以 base64 inlineData 直呼 Google Gemini generateContent(零後端)。
 *
 * 官方 API 參考:
 * - Audio understanding: https://ai.google.dev/gemini-api/docs/audio
 * - generateContent: https://ai.google.dev/api/generate-content
 * - 請求總上限 20MB;base64 膨脹約 4/3 倍 → 原檔閘 15MB(留餘裕誠實拒絕)。
 * - 支援 MIME:audio/wav, audio/mp3(audio/mpeg), audio/aiff, audio/aac, audio/ogg, audio/flac,
 *   audio/webm, audio/mp4(須剝除 `;codecs=...` 參數,僅傳主 MIME)。
 */

export const GEMINI_MODEL_CANDIDATES = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-2.0-flash',
] as const;

export const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export type VoiceAiTask = 'transcribe' | 'post';

export type VoiceAiErrorCode =
  | 'invalid_key'
  | 'quota'
  | 'server'
  | 'network'
  | 'no_content'
  | 'model_unavailable'
  | 'aborted'
  | 'unknown';

export const GEMINI_FALLBACK_DELAY_MS = 800;

/** inline 音訊原檔上限 15MB(base64 膨脹 ~4/3 後仍在 20MB 內)。 */
export const AUDIO_INLINE_LIMIT_BYTES = 15 * 1024 * 1024;

export type VoiceAiResult =
  | { ok: true; text: string }
  | { ok: false; code: VoiceAiErrorCode };

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** 剝除 MIME 的參數區段(如 `audio/webm;codecs=opus` → `audio/webm`),確保 Gemini 接受。 */
export function normalizeAudioMime(mime: string): string {
  const base = mime.split(';')[0]?.trim().toLowerCase() ?? '';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  if (base === 'audio/x-wav') return 'audio/wav';
  return base || 'audio/webm';
}

/** 音訊資格檢查(純函式):必須是非空且 ≤15MB。 */
export function checkAudioEligible(input: { size: number }): 'audio_empty' | 'audio_too_large' | null {
  if (input.size <= 0) return 'audio_empty';
  if (input.size > AUDIO_INLINE_LIMIT_BYTES) return 'audio_too_large';
  return null;
}

export function buildAudioPrompt(task: VoiceAiTask, existingNote = ''): string {
  const contextLine = existingNote.trim()
    ? `背景備註(僅供專有名詞對照,以實際音訊為準):${existingNote.trim().slice(0, 300)}`
    : '';
  if (task === 'transcribe') {
    return [
      '你是專業的繁體中文(台灣用語)語音逐字稿整理師。請仔細聆聽這段音訊,將內容轉寫為清晰好讀的繁體中文講稿。',
      '規則:',
      '- 忠實還原講者原意,不編造音訊中沒說的內容',
      '- 適度去除「嗯、啊、那個」等口語贅詞,補上正確標點與自然段落',
      '- 聽不清楚的片段標註「[聽不清楚]」,絕不瞎猜',
      '- 只輸出整理後的逐字稿正文,不要前言或後記',
      contextLine,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    '你是自媒體內容編輯。請仔細聆聽這段語音內容,將核心觀點整理為一篇適合發佈到社群媒體(Threads / Facebook / LinkedIn)的繁體中文(台灣用語)貼文草稿。',
    '規則:',
    '- 忠於語音原本的觀點與語氣,不杜撰未提及的事實或數據',
    '- 結構清晰:吸睛開頭 → 2~4 段重點整理(善用換行與重點句)→ 自然收尾或提問互動',
    '- 結尾附上 3~5 個貼合主題的 #標籤',
    '- 只輸出貼文草稿本身,不要前言或說明',
    contextLine,
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseGeminiReply(json: unknown): string | null {
  const candidates = (json as { candidates?: unknown[] })?.candidates;
  const parts = (candidates?.[0] as { content?: { parts?: Array<{ text?: string }> } })?.content
    ?.parts;
  const text = parts?.map((p) => p?.text ?? '').join('').trim();
  return text || null;
}

export function statusToCode(status: number): VoiceAiErrorCode {
  if (status === 400 || status === 401 || status === 403) return 'invalid_key';
  if (status === 404) return 'model_unavailable';
  if (status === 429) return 'quota';
  if (status >= 500) return 'server';
  return 'unknown';
}

const MODEL_STORAGE = 'voices-message:gemini-model';

function loadResolvedModel(): string {
  try {
    return localStorage.getItem(MODEL_STORAGE) ?? '';
  } catch {
    return '';
  }
}

function saveResolvedModel(model: string): void {
  try {
    localStorage.setItem(MODEL_STORAGE, model);
  } catch {
    // 靜默略過
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** 呼叫 Gemini generateContent 進行音訊轉逐字稿或整理貼文草稿(fetcher/delayMs 可注入測試)。 */
export async function analyzeAudioWithGemini(
  input: {
    apiKey: string;
    audioBase64: string;
    mimeType: string;
    task: VoiceAiTask;
    existingNote?: string;
    signal?: AbortSignal;
  },
  deps: { fetcher?: Fetcher; delayMs?: number } = {},
): Promise<VoiceAiResult> {
  const fetcher = deps.fetcher ?? fetch;
  const delayMs = deps.delayMs ?? GEMINI_FALLBACK_DELAY_MS;
  const prompt = buildAudioPrompt(input.task, input.existingNote);
  const normalizedMime = normalizeAudioMime(input.mimeType);
  const body = JSON.stringify({
    contents: [
      {
        parts: [
          { text: prompt },
          { inlineData: { mimeType: normalizedMime, data: input.audioBase64 } },
        ],
      },
    ],
    generationConfig: { temperature: input.task === 'transcribe' ? 0.2 : 0.7, maxOutputTokens: 4096 },
  });

  const candidates = [loadResolvedModel(), ...GEMINI_MODEL_CANDIDATES].filter(
    (m, i, arr): m is string => !!m && arr.indexOf(m) === i,
  );

  let lastCode: VoiceAiErrorCode = 'unknown';
  for (let idx = 0; idx < candidates.length; idx++) {
    const model = candidates[idx]!;
    if (input.signal?.aborted) return { ok: false, code: 'aborted' };

    let resp: Response;
    try {
      resp = await fetcher(`${GEMINI_API_BASE}/${model}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': input.apiKey,
        },
        body,
        signal: input.signal,
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError' || input.signal?.aborted) {
        return { ok: false, code: 'aborted' };
      }
      return { ok: false, code: 'network' };
    }

    if (resp.ok) {
      try {
        const text = parseGeminiReply(await resp.json());
        if (!text) return { ok: false, code: 'no_content' };
        saveResolvedModel(model);
        return { ok: true, text };
      } catch {
        return { ok: false, code: 'no_content' };
      }
    }

    lastCode = statusToCode(resp.status);
    // key 錯誤立即結束,不換模型浪費請求
    if (lastCode === 'invalid_key') return { ok: false, code: 'invalid_key' };

    if (idx + 1 < candidates.length && (lastCode === 'model_unavailable' || lastCode === 'quota' || lastCode === 'server')) {
      await sleep(delayMs, input.signal);
      continue;
    }
    return { ok: false, code: lastCode };
  }

  return { ok: false, code: lastCode };
}
