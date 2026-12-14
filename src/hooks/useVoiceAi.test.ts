// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVoiceAi } from './useVoiceAi';
import { analyzeAudioWithGemini } from '../services/gemini/audioAi';
import { PEER_KEY_STORAGE, saveOwnKey, setKeySource } from '../services/gemini/keyStore';

vi.mock('../services/gemini/audioAi', async () => {
  const actual = await vi.importActual<typeof import('../services/gemini/audioAi')>(
    '../services/gemini/audioAi',
  );
  return {
    ...actual,
    analyzeAudioWithGemini: vi.fn(),
  };
});

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('useVoiceAi', () => {
  it('無金鑰時不呼叫 API 並回 no_key;選 peer 但文管庫無金鑰回 peer_key_missing', async () => {
    const { result } = renderHook(() => useVoiceAi());
    const blob = new Blob(['audio'], { type: 'audio/webm' });

    let r1: Awaited<ReturnType<typeof result.current.run>> | undefined;
    await act(async () => {
      r1 = await result.current.run({ recordId: '1', blob, mime: 'audio/webm', task: 'transcribe' });
    });
    expect(r1).toEqual({ ok: false, code: 'no_key' });
    expect(analyzeAudioWithGemini).not.toHaveBeenCalled();

    setKeySource('peer');
    let r2: Awaited<ReturnType<typeof result.current.run>> | undefined;
    await act(async () => {
      r2 = await result.current.run({ recordId: '1', blob, mime: 'audio/webm', task: 'transcribe' });
    });
    expect(r2).toEqual({ ok: false, code: 'peer_key_missing' });
    expect(analyzeAudioWithGemini).not.toHaveBeenCalled();
  });

  it('有金鑰時轉 base64 呼叫 Gemini 並產出 output', async () => {
    localStorage.setItem(PEER_KEY_STORAGE, 'peer-secret');
    setKeySource('peer');
    vi.mocked(analyzeAudioWithGemini).mockResolvedValue({ ok: true, text: '整理好的逐字稿' });

    const { result } = renderHook(() => useVoiceAi());
    const blob = new Blob(['abc'], { type: 'audio/webm' });

    await act(async () => {
      const res = await result.current.run({
        recordId: 'rec-1',
        blob,
        mime: 'audio/webm;codecs=opus',
        task: 'transcribe',
        existingNote: '備註',
      });
      expect(res).toEqual({ ok: true, text: '整理好的逐字稿' });
    });

    expect(result.current.busy).toBe(false);
    expect(result.current.output).toEqual({
      recordId: 'rec-1',
      task: 'transcribe',
      text: '整理好的逐字稿',
    });
    expect(vi.mocked(analyzeAudioWithGemini).mock.calls[0]![0]).toMatchObject({
      apiKey: 'peer-secret',
      mimeType: 'audio/webm;codecs=opus',
      task: 'transcribe',
      existingNote: '備註',
    });
  });

  it('空音檔拒絕 audio_empty,不打 API', async () => {
    saveOwnKey('my-key');
    const { result } = renderHook(() => useVoiceAi());
    const empty = new Blob([], { type: 'audio/webm' });

    await act(async () => {
      const res = await result.current.run({ recordId: '1', blob: empty, mime: 'audio/webm', task: 'post' });
      expect(res).toEqual({ ok: false, code: 'audio_empty' });
    });
    expect(analyzeAudioWithGemini).not.toHaveBeenCalled();
  });
});
