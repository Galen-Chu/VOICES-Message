import { describe, expect, it, vi } from 'vitest';
import {
  AUDIO_INLINE_LIMIT_BYTES,
  GEMINI_API_BASE,
  GEMINI_MODEL_CANDIDATES,
  analyzeAudioWithGemini,
  buildAudioPrompt,
  checkAudioEligible,
  normalizeAudioMime,
  type Fetcher,
} from './audioAi';

describe('音訊 MIME 正規化與資格檢查', () => {
  it('剝除 codecs 參數並標準化常見別名', () => {
    expect(normalizeAudioMime('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(normalizeAudioMime('audio/mp4; codecs=mp4a.40.2')).toBe('audio/mp4');
    expect(normalizeAudioMime('audio/x-m4a')).toBe('audio/mp4');
    expect(normalizeAudioMime('audio/x-wav')).toBe('audio/wav');
    expect(normalizeAudioMime('')).toBe('audio/webm');
  });

  it('空檔與 >15MB 拒絕,15MB 內放行', () => {
    expect(checkAudioEligible({ size: 0 })).toBe('audio_empty');
    expect(checkAudioEligible({ size: AUDIO_INLINE_LIMIT_BYTES + 1 })).toBe('audio_too_large');
    expect(checkAudioEligible({ size: AUDIO_INLINE_LIMIT_BYTES })).toBeNull();
  });
});

describe('buildAudioPrompt', () => {
  it('依任務區分逐字稿與貼文草稿,有備註時附加背景參考', () => {
    expect(buildAudioPrompt('transcribe')).toContain('逐字稿');
    expect(buildAudioPrompt('post')).toContain('貼文草稿');
    expect(buildAudioPrompt('transcribe', '專有名詞:Antigravity')).toContain('Antigravity');
  });
});

describe('analyzeAudioWithGemini 請求形狀與降級', () => {
  it('以官方 generateContent URL、x-goog-api-key 與 inlineData 送出音訊', async () => {
    const fetcher = vi.fn<Fetcher>(async () =>
      new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: '這是整理好的逐字稿。' }] } }] }),
        { status: 200 },
      ),
    );
    const res = await analyzeAudioWithGemini(
      {
        apiKey: 'AIzaTestKey',
        audioBase64: 'AAAA',
        mimeType: 'audio/webm;codecs=opus',
        task: 'transcribe',
      },
      { fetcher, delayMs: 0 },
    );

    expect(res).toEqual({ ok: true, text: '這是整理好的逐字稿。' });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe(`${GEMINI_API_BASE}/${GEMINI_MODEL_CANDIDATES[0]}:generateContent`);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      'x-goog-api-key': 'AIzaTestKey',
    });
    const parsed = JSON.parse(String(init?.body));
    expect(parsed.contents[0].parts[1]).toEqual({
      inlineData: { mimeType: 'audio/webm', data: 'AAAA' },
    });
  });

  it('404 換下一個候選成功;401 立即結束回 invalid_key', async () => {
    const fallbackFetcher = vi
      .fn<Fetcher>()
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '第二模型成功' }] } }] }), {
          status: 200,
        }),
      );
    const ok = await analyzeAudioWithGemini(
      { apiKey: 'k', audioBase64: 'AA', mimeType: 'audio/mp3', task: 'post' },
      { fetcher: fallbackFetcher, delayMs: 0 },
    );
    expect(ok).toEqual({ ok: true, text: '第二模型成功' });
    expect(fallbackFetcher).toHaveBeenCalledTimes(2);

    const badKeyFetcher = vi.fn<Fetcher>(async () => new Response('unauthorized', { status: 401 }));
    const err = await analyzeAudioWithGemini(
      { apiKey: 'bad', audioBase64: 'AA', mimeType: 'audio/mp3', task: 'transcribe' },
      { fetcher: badKeyFetcher, delayMs: 0 },
    );
    expect(err).toEqual({ ok: false, code: 'invalid_key' });
    expect(badKeyFetcher).toHaveBeenCalledTimes(1);
  });
});
