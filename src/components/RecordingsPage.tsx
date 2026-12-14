/**
 * 錄音記錄頁(V1 + V2):
 * - metadata 與純文字講稿落地;本工作階段音檔僅記憶體(播放/下載/Gemini AI 轉寫)
 * - 標題/說明/講稿皆可編輯;講稿可複製或透過 family:handoff:v1 一鍵送至文管庫/媒管庫
 * - AI 金鑰沿用 IA-D8 唯讀文管庫或本機設定,點擊結果彈出人審 Modal
 */
import { useEffect, useState } from 'react';
import { AI_COPY, AI_ERROR_COPY, NOTICE_COPY, RECORDS_COPY } from '../constants';
import { useVoiceAi } from '../hooks/useVoiceAi';
import type { HandoffTarget } from '../services/family/handoff';
import type { VoiceAiTask } from '../services/gemini/audioAi';
import { resolveActiveKey } from '../services/gemini/keyStore';
import type { RecordingMeta } from '../services/recordings';
import { AUDIO_KIND_EXT } from '../utils/audioKind';
import { buildDownloadFilename } from '../utils/downloadName';
import { formatBytes, formatDateTime, formatDuration } from '../utils/format';
import ConfirmModal from './ConfirmModal';
import VideoExportModal from './VideoExportModal';
import { VoiceAiKeyModal, VoiceAiResultModal } from './VoiceAiModals';

/** 本工作階段仍在記憶體的音檔(blob 供 Gemini AI 轉寫,url 供播放/下載)。 */
export interface SessionAudio {
  blob: Blob;
  url: string;
}

interface RecordingsPageProps {
  records: RecordingMeta[];
  sessions: Record<string, SessionAudio>;
  onPatch: (id: string, patch: { title?: string; note?: string; transcript?: string }) => void;
  onDelete: (id: string) => void;
  onSendToFamily: (target: HandoffTarget, text: string) => void;
  onNotice: (msg: string) => void;
}

function TranscriptEditor({
  recordId,
  value,
  onSave,
  onSendToFamily,
  onNotice,
}: {
  recordId: string;
  value: string;
  onSave: (next: string) => void;
  onSendToFamily: (target: HandoffTarget, text: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const handleCopy = async () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      onNotice(NOTICE_COPY.emptyTextHandoff);
      return;
    }
    try {
      await navigator.clipboard.writeText(trimmed);
      onNotice(NOTICE_COPY.copied);
    } catch {
      onNotice(NOTICE_COPY.copyFailed);
    }
  };

  return (
    <div style={{ marginTop: 10 }}>
      <label
        htmlFor={`transcript-${recordId}`}
        className="t-meta"
        style={{ display: 'block', marginBottom: 4, fontWeight: 'var(--weight-bold)', color: 'var(--text-sub)' }}
      >
        {RECORDS_COPY.transcriptLabel}
      </label>
      <textarea
        id={`transcript-${recordId}`}
        className="text-input"
        rows={4}
        value={draft}
        placeholder={RECORDS_COPY.transcriptPlaceholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== value) onSave(draft);
        }}
      />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        <button type="button" className="btn btn-outline" onClick={handleCopy}>
          {RECORDS_COPY.copyBtn}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            if (draft !== value) onSave(draft);
            onSendToFamily('text-message', draft);
          }}
        >
          {RECORDS_COPY.sendToTextBtn}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            if (draft !== value) onSave(draft);
            onSendToFamily('media-message', draft);
          }}
        >
          {RECORDS_COPY.sendToMediaBtn}
        </button>
      </div>
    </div>
  );
}

export default function RecordingsPage({
  records,
  sessions,
  onPatch,
  onDelete,
  onSendToFamily,
  onNotice,
}: RecordingsPageProps) {
  const ai = useVoiceAi();
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [videoExportId, setVideoExportId] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [, setKeyVersion] = useState(0);

  const pendingDelete = records.find((r) => r.id === pendingDeleteId) ?? null;
  const videoExportRecord = records.find((r) => r.id === videoExportId) ?? null;
  const videoExportSession = videoExportId ? sessions[videoExportId] ?? null : null;
  const activeKey = resolveActiveKey();
  const keyBadgeText = !activeKey.key.trim()
    ? AI_COPY.keySourceNone
    : activeKey.source === 'peer'
      ? AI_COPY.keySourcePeer
      : AI_COPY.keySourceOwn;

  const handleRunAi = async (record: RecordingMeta, session: SessionAudio, task: VoiceAiTask) => {
    const res = await ai.run({
      recordId: record.id,
      blob: session.blob,
      mime: record.mime,
      task,
      existingNote: record.note,
    });
    if (!res.ok) {
      onNotice(AI_ERROR_COPY[res.code]);
      if (res.code === 'no_key' || res.code === 'peer_key_missing') {
        setShowKeyModal(true);
      }
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="t-page-title">{RECORDS_COPY.pageTitle}</div>
          <div className="t-page-desc" style={{ margin: '4px 0 16px' }}>{RECORDS_COPY.pageDesc}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="pill pill-brand">{keyBadgeText}</span>
          <button type="button" className="btn btn-outline" onClick={() => setShowKeyModal(true)}>
            {AI_COPY.keyBtn}
          </button>
        </div>
      </div>

      <div
        className="t-sub"
        style={{
          padding: '10px 12px',
          borderRadius: 10,
          background: 'var(--surface-soft)',
          marginBottom: 16,
        }}
      >
        {RECORDS_COPY.honestTitle}:{RECORDS_COPY.honestDesc}
      </div>

      {records.length === 0 ? (
        <div className="card" style={{ padding: 22, textAlign: 'center' }}>
          <div className="t-sec-title" style={{ marginBottom: 6 }}>
            {RECORDS_COPY.emptyTitle}
          </div>
          <div className="t-sub">{RECORDS_COPY.emptyDesc}</div>
        </div>
      ) : (
        records.map((r) => {
          const session = sessions[r.id];
          const isThisBusy = ai.busyRecordId === r.id;
          return (
            <div key={r.id} className="card" style={{ padding: 16, marginBottom: 12 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                <input
                  className="text-input"
                  defaultValue={r.title}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v && v !== r.title) onPatch(r.id, { title: v });
                  }}
                  aria-label="錄音標題"
                  style={{ fontWeight: 'var(--weight-bold)', flex: 1 }}
                />
                {session && <span className="pill pill-brand">本工作階段</span>}
                <button type="button" className="btn btn-ghost" onClick={() => setPendingDeleteId(r.id)}>
                  {RECORDS_COPY.deleteBtn}
                </button>
              </div>
              <div className="t-sub t-num" style={{ marginBottom: 10 }}>
                {formatDateTime(r.createdAt)} · {RECORDS_COPY.kindLabel[r.kind]} · {formatDuration(r.durationSec)} ·{' '}
                {formatBytes(r.sizeBytes)}
              </div>
              {session ? (
                <>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
                    {/* eslint-disable-next-line jsx-a11y/media-has-caption -- 錄音無字幕軌,控制列自帶替代操作 */}
                    <audio controls src={session.url} style={{ flex: 1, minWidth: 240, height: 36 }} />
                    <a
                      className="btn btn-outline"
                      href={session.url}
                      download={buildDownloadFilename(r.title, AUDIO_KIND_EXT[r.kind])}
                    >
                      ⬇ {RECORDS_COPY.download}
                    </a>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={ai.busy}
                      onClick={() => void handleRunAi(r, session, 'transcribe')}
                    >
                      {isThisBusy && ai.busyTask === 'transcribe'
                        ? RECORDS_COPY.aiBusyTranscribe
                        : RECORDS_COPY.aiTranscribeBtn}
                    </button>
                    <button
                      type="button"
                      className="btn btn-accent"
                      disabled={ai.busy}
                      onClick={() => void handleRunAi(r, session, 'post')}
                    >
                      {isThisBusy && ai.busyTask === 'post'
                        ? RECORDS_COPY.aiBusyPost
                        : RECORDS_COPY.aiPostBtn}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={ai.busy}
                      onClick={() => setVideoExportId(r.id)}
                    >
                      {RECORDS_COPY.videoExportBtn}
                    </button>
                    {isThisBusy && (
                      <button type="button" className="btn btn-outline" onClick={ai.stop}>
                        {RECORDS_COPY.aiStopBtn}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="t-meta" style={{ marginBottom: 10 }}>
                  {RECORDS_COPY.audioUnavailable}
                </div>
              )}
              <input
                className="text-input"
                defaultValue={r.note}
                placeholder={RECORDS_COPY.notePlaceholder}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v !== r.note) onPatch(r.id, { note: v });
                }}
                aria-label="錄音說明"
              />
              <TranscriptEditor
                recordId={r.id}
                value={r.transcript ?? ''}
                onSave={(next) => onPatch(r.id, { transcript: next })}
                onSendToFamily={onSendToFamily}
                onNotice={onNotice}
              />
            </div>
          );
        })
      )}

      {showKeyModal && (
        <VoiceAiKeyModal
          onClose={() => setShowKeyModal(false)}
          onChanged={() => setKeyVersion((n) => n + 1)}
          onNotice={onNotice}
        />
      )}

      {ai.output && (
        <VoiceAiResultModal
          task={ai.output.task}
          initialText={ai.output.text}
          onApply={(edited) => {
            onPatch(ai.output!.recordId, { transcript: edited });
            onNotice(NOTICE_COPY.transcriptApplied);
          }}
          onSendToText={(edited) => {
            onPatch(ai.output!.recordId, { transcript: edited });
            onSendToFamily('text-message', edited);
          }}
          onSendToMedia={(edited) => {
            onPatch(ai.output!.recordId, { transcript: edited });
            onSendToFamily('media-message', edited);
          }}
          onNotice={onNotice}
          onClose={ai.clearOutput}
        />
      )}

      {videoExportRecord && videoExportSession && (
        <VideoExportModal
          audioBlob={videoExportSession.blob}
          durationSec={videoExportRecord.durationSec}
          initialTitle={videoExportRecord.title}
          initialSubtitle={videoExportRecord.note}
          handoffText={videoExportRecord.transcript ?? ''}
          onSendToMedia={(text) => onSendToFamily('media-message', text)}
          onClose={() => setVideoExportId(null)}
        />
      )}

      {pendingDelete && (
        <ConfirmModal
          title={RECORDS_COPY.confirmDeleteTitle}
          desc={RECORDS_COPY.confirmDeleteDesc}
          confirmLabel={RECORDS_COPY.confirmDelete}
          cancelLabel={RECORDS_COPY.confirmCancel}
          onConfirm={() => {
            onDelete(pendingDelete.id);
            setPendingDeleteId(null);
          }}
          onCancel={() => setPendingDeleteId(null)}
        />
      )}
    </div>
  );
}
