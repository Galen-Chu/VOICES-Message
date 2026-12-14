/**
 * 聲管庫 Gemini 音訊 AI 狀態機(V2 / D6,鏡像媒管庫 useMediaAi):
 * - 支援逐字稿('transcribe')與社群貼文草稿('post')兩種任務
 * - AbortController 中止(aborted=已停止)
 * - 音檔 Blob 僅在記憶體轉 base64 直送 Google Gemini,絕不落地
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  analyzeAudioWithGemini,
  checkAudioEligible,
  type VoiceAiErrorCode,
  type VoiceAiTask,
} from '../services/gemini/audioAi';
import { resolveActiveKey } from '../services/gemini/keyStore';

export type VoiceAiHookErrorCode =
  | VoiceAiErrorCode
  | 'no_key'
  | 'peer_key_missing'
  | 'audio_empty'
  | 'audio_too_large';

export interface VoiceAiOutput {
  recordId: string;
  task: VoiceAiTask;
  text: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = typeof reader.result === 'string' ? reader.result : '';
      const comma = str.indexOf(',');
      resolve(comma >= 0 ? str.slice(comma + 1) : str);
    };
    reader.onerror = () => reject(new Error('read failed'));
    reader.readAsDataURL(blob);
  });
}

export function useVoiceAi() {
  const [busyRecordId, setBusyRecordId] = useState<string | null>(null);
  const [busyTask, setBusyTask] = useState<VoiceAiTask | null>(null);
  const [output, setOutput] = useState<VoiceAiOutput | null>(null);
  const [errorCode, setErrorCode] = useState<VoiceAiHookErrorCode | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clearOutput = useCallback(() => {
    setOutput(null);
    setErrorCode(null);
  }, []);

  const run = useCallback(
    async (opts: {
      recordId: string;
      blob: Blob;
      mime: string;
      task: VoiceAiTask;
      existingNote?: string;
    }): Promise<{ ok: true; text: string } | { ok: false; code: VoiceAiHookErrorCode }> => {
      const { key, source } = resolveActiveKey();
      if (!key.trim()) {
        const code: VoiceAiHookErrorCode = source === 'peer' ? 'peer_key_missing' : 'no_key';
        setErrorCode(code);
        return { ok: false, code };
      }

      const check = checkAudioEligible({ size: opts.blob.size });
      if (check) {
        setErrorCode(check);
        return { ok: false, code: check };
      }

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setBusyRecordId(opts.recordId);
      setBusyTask(opts.task);
      setErrorCode(null);

      try {
        const audioBase64 = await blobToBase64(opts.blob);
        if (ctrl.signal.aborted) {
          setErrorCode('aborted');
          return { ok: false, code: 'aborted' };
        }
        const res = await analyzeAudioWithGemini({
          apiKey: key.trim(),
          audioBase64,
          mimeType: opts.mime || opts.blob.type || 'audio/webm',
          task: opts.task,
          existingNote: opts.existingNote,
          signal: ctrl.signal,
        });
        if (!res.ok) {
          setErrorCode(res.code);
          return { ok: false, code: res.code };
        }
        setOutput({ recordId: opts.recordId, task: opts.task, text: res.text });
        return { ok: true, text: res.text };
      } catch {
        setErrorCode('unknown');
        return { ok: false, code: 'unknown' };
      } finally {
        if (abortRef.current === ctrl) {
          abortRef.current = null;
          setBusyRecordId(null);
          setBusyTask(null);
        }
      }
    },
    [],
  );

  return {
    busy: busyRecordId !== null,
    busyRecordId,
    busyTask,
    output,
    errorCode,
    run,
    stop,
    clearOutput,
  };
}
