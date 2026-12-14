/**
 * 編發器頁(V1 錄音 + V2 本地音檔匯入與錄前講稿大綱):
 * - MediaRecorder 狀態機 UI(idle/starting/recording ⇄ paused/error)+ 誠實降級
 * - 本地音檔匯入(僅記憶體,絕不落地;自動探測時長,失敗退 0)
 * - 錄音大綱/提詞講稿(選填,停止錄音或匯入時自動帶入該筆記錄的講稿欄)
 */
import { useState } from 'react';
import { RECORDER_ERROR_COPY, REC_COPY } from '../constants';
import { recorderSupported, useRecorder, type RecordingResult } from '../hooks/useRecorder';
import { formatDuration } from '../utils/format';

interface RecordPageProps {
  onRecordingDone: (result: RecordingResult, initialTranscript: string) => void;
  onImportAudio: (file: File, durationSec: number, initialTranscript: string) => void;
}

/** 透過暫時 object URL 探測本地音檔時長(秒);不支援或失敗安全退回 0。 */
function probeAudioDuration(file: File): Promise<number> {
  if (typeof Audio === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return Promise.resolve(0);
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;
    const finish = (sec: number) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(sec) && sec > 0 ? sec : 0);
    };
    const timer = window.setTimeout(() => finish(0), 2500);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(0);
    };
    audio.src = url;
  });
}

export default function RecordPage({ onRecordingDone, onImportAudio }: RecordPageProps) {
  const rec = useRecorder();
  const [supported] = useState(() => recorderSupported());
  const [script, setScript] = useState('');

  const statusLabel =
    rec.status === 'recording'
      ? REC_COPY.statusRecording
      : rec.status === 'paused'
        ? REC_COPY.statusPaused
        : REC_COPY.statusIdle;

  const onStop = async () => {
    const result = await rec.stop();
    if (result) {
      onRecordingDone(result, script.trim());
      setScript('');
    }
  };

  const handleImport = async (file: File) => {
    const durationSec = await probeAudioDuration(file);
    onImportAudio(file, durationSec, script.trim());
    setScript('');
  };

  return (
    <div>
      <div className="t-page-title">{REC_COPY.pageTitle}</div>
      <div className="t-page-desc" style={{ margin: '4px 0 20px' }}>{REC_COPY.pageDesc}</div>

      <div className="card" style={{ padding: 22, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <span
            className="t-sec-title"
            style={{
              color: rec.status === 'recording' ? 'var(--error)' : 'var(--text-sub)',
            }}
          >
            {statusLabel}
          </span>
          <span className="t-stat t-num" aria-label="已錄時間">
            {formatDuration(rec.elapsed)}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          {supported && (
            <>
              {(rec.status === 'idle' || rec.status === 'starting') && (
                <button type="button" className="btn btn-primary" onClick={rec.start} disabled={rec.status === 'starting'}>
                  {rec.status === 'starting' ? REC_COPY.startingBtn : `🎙️ ${REC_COPY.startBtn}`}
                </button>
              )}
              {(rec.status === 'recording' || rec.status === 'paused') && (
                <>
                  <button type="button" className="btn btn-outline" onClick={rec.status === 'paused' ? rec.resume : rec.pause}>
                    {rec.status === 'paused' ? `▶️ ${REC_COPY.resumeBtn}` : `⏸ ${REC_COPY.pauseBtn}`}
                  </button>
                  <button type="button" className="btn btn-accent" onClick={onStop}>
                    ⏹ {REC_COPY.stopBtn}
                  </button>
                </>
              )}
            </>
          )}

          {(rec.status === 'idle' || rec.status === 'error') && (
            <label
              className="btn btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
            >
              {REC_COPY.importBtn}
              <input
                type="file"
                accept="audio/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) void handleImport(picked);
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>

        <div className="t-meta" style={{ marginTop: 10 }}>
          {REC_COPY.importHint}
        </div>

        {!supported && (
          <div
            role="alert"
            className="t-sub"
            style={{
              marginTop: 14,
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--surface-soft)',
              color: 'var(--text-sub)',
            }}
          >
            <strong style={{ color: 'var(--text-main)' }}>{REC_COPY.errorTitle}:</strong>
            {RECORDER_ERROR_COPY['not-supported']}
          </div>
        )}

        {rec.status === 'error' && rec.errorCode && (
          <div
            role="alert"
            className="t-sub"
            style={{
              marginTop: 14,
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--surface-soft)',
              color: 'var(--text-sub)',
            }}
          >
            <strong style={{ color: 'var(--text-main)' }}>{REC_COPY.errorTitle}:</strong>
            {RECORDER_ERROR_COPY[rec.errorCode]}{' '}
            <button type="button" className="btn btn-ghost" onClick={rec.start} style={{ marginLeft: 6 }}>
              {REC_COPY.retryBtn}
            </button>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 18, marginBottom: 16 }}>
        <label htmlFor="pre-record-script" className="field-label" style={{ display: 'block', marginBottom: 6 }}>
          {REC_COPY.scriptLabel}
        </label>
        <textarea
          id="pre-record-script"
          className="text-input"
          rows={5}
          value={script}
          placeholder={REC_COPY.scriptPlaceholder}
          onChange={(e) => setScript(e.target.value)}
        />
      </div>

      <div
        className="t-sub"
        style={{
          padding: '10px 12px',
          borderRadius: 10,
          background: 'var(--surface-soft)',
        }}
      >
        🔒 {REC_COPY.honestNote}
      </div>
    </div>
  );
}
