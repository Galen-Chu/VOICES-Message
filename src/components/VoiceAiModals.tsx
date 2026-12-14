/**
 * V2 Gemini BYOK 金鑰設定 Modal 與 AI 轉寫結果人審 Modal(鏡像媒管庫 AiCaption.tsx)。
 * - Esc 關閉、role="dialog"、aria-modal="true"
 * - 嚴守 IA-D8:文管庫金鑰唯讀,永不寫入或清除
 */
import { useEffect, useState } from 'react';
import { AI_COPY, NOTICE_COPY } from '../constants';
import {
  clearOwnKey,
  getKeySource,
  loadOwnKey,
  loadPeerKey,
  saveOwnKey,
  setKeySource,
  type GeminiKeySource,
} from '../services/gemini/keyStore';
import type { VoiceAiTask } from '../services/gemini/audioAi';

interface KeyModalProps {
  onClose: () => void;
  onChanged: () => void;
  onNotice: (msg: string) => void;
}

export function VoiceAiKeyModal({ onClose, onChanged, onNotice }: KeyModalProps) {
  const [ownInput, setOwnInput] = useState(() => loadOwnKey());
  const [source, setSource] = useState<GeminiKeySource>(() => getKeySource());
  const peerAvailable = loadPeerKey().trim().length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleTogglePeer = (checked: boolean) => {
    const next: GeminiKeySource = checked ? 'peer' : 'own';
    setSource(next);
    setKeySource(next);
    onChanged();
  };

  const handleSave = () => {
    saveOwnKey(ownInput.trim());
    if (source === 'peer' && ownInput.trim()) {
      setSource('own');
      setKeySource('own');
    }
    onChanged();
    onNotice(AI_COPY.keySavedNotice);
  };

  const handleClear = () => {
    clearOwnKey();
    setOwnInput('');
    onChanged();
    onNotice(AI_COPY.keyClearedNotice);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-ai-key-title"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 40,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card" style={{ padding: 22, width: '100%', maxWidth: 460 }}>
        <h2 id="voice-ai-key-title" className="t-card-title" style={{ margin: '0 0 12px' }}>
          {AI_COPY.keyModalTitle}
        </h2>

        <label
          className="t-body"
          style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, cursor: 'pointer' }}
        >
          <input
            type="checkbox"
            checked={source === 'peer'}
            onChange={(e) => handleTogglePeer(e.target.checked)}
          />
          <span>{AI_COPY.keyPeerCheck}</span>
        </label>
        <div
          className="t-sub"
          style={{
            marginBottom: 14,
            color: peerAvailable ? 'var(--brand)' : 'var(--text-sub)',
          }}
        >
          {peerAvailable ? AI_COPY.keyPeerDetected : AI_COPY.keyPeerMissing}
        </div>

        <div style={{ marginBottom: 12 }}>
          <div className="field-label">{AI_COPY.keyOwnLabel}</div>
          <input
            type="password"
            className="text-input"
            value={ownInput}
            placeholder={AI_COPY.keyOwnPlaceholder}
            onChange={(e) => setOwnInput(e.target.value)}
            aria-label={AI_COPY.keyOwnLabel}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button type="button" className="btn btn-primary" onClick={handleSave}>
              {AI_COPY.keySave}
            </button>
            {ownInput && (
              <button type="button" className="btn btn-ghost" onClick={handleClear}>
                {AI_COPY.keyClear}
              </button>
            )}
          </div>
        </div>

        <ul style={{ margin: '0 0 14px', paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {AI_COPY.keyNotes.map((note) => (
            <li key={note} className="t-sub" style={{ color: 'var(--text-sub)' }}>
              {note}
            </li>
          ))}
        </ul>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {AI_COPY.close}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultModalProps {
  task: VoiceAiTask;
  initialText: string;
  onApply: (editedText: string) => void;
  onSendToText: (editedText: string) => void;
  onSendToMedia: (editedText: string) => void;
  onNotice: (msg: string) => void;
  onClose: () => void;
}

export function VoiceAiResultModal({
  task,
  initialText,
  onApply,
  onSendToText,
  onSendToMedia,
  onNotice,
  onClose,
}: ResultModalProps) {
  const [text, setText] = useState(initialText);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      onNotice(NOTICE_COPY.copied);
    } catch {
      onNotice(NOTICE_COPY.copyFailed);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-ai-result-title"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 40,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card" style={{ padding: 22, width: '100%', maxWidth: 580 }}>
        <h2 id="voice-ai-result-title" className="t-card-title" style={{ margin: '0 0 6px' }}>
          {task === 'transcribe' ? AI_COPY.resultTitleTranscribe : AI_COPY.resultTitlePost}
        </h2>
        <p className="t-sub" style={{ margin: '0 0 10px', color: 'var(--text-sub)' }}>
          {AI_COPY.resultHint}
        </p>
        <textarea
          className="text-input"
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label={task === 'transcribe' ? AI_COPY.resultTitleTranscribe : AI_COPY.resultTitlePost}
          style={{ marginBottom: 14 }}
        />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-outline" onClick={handleCopy}>
            {AI_COPY.copy}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              onSendToMedia(text);
              onClose();
            }}
          >
            {AI_COPY.sendToMedia}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              onSendToText(text);
              onClose();
            }}
          >
            {AI_COPY.sendToText}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onApply(text);
              onClose();
            }}
          >
            {AI_COPY.applyToTranscript}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {AI_COPY.close}
          </button>
        </div>
      </div>
    </div>
  );
}
