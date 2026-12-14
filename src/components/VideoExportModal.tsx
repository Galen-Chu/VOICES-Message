/**
 * 音轉影片合成 Modal(V-PLAN V3,純前端零後端):
 * - 畫幅切換(9:16 Reels/Shorts、1:1 方形、16:9 YouTube)、4 種配色主題、選填封面圖
 * - 即時預覽 Canvas + 合成進度條 + 取消按鈕
 * - 合成完成後可預覽/下載影片,並一鍵把講稿送至媒管庫同時開啟媒管庫(#handoff)
 */
import { useEffect, useRef, useState } from 'react';
import { VIDEO_EXPORT_COPY } from '../constants';
import {
  drawAudioVideoFrame,
  exportAudioToVideo,
  videoExportSupported,
  type VideoExportResult,
} from '../services/videoExport';
import {
  VIDEO_PRESETS,
  VIDEO_THEMES,
  type VideoPresetKey,
  type VideoThemeKey,
} from '../utils/audioVideo';
import { buildDownloadFilename } from '../utils/downloadName';
import { formatBytes } from '../utils/format';

const MEDIA_HANDOFF_URL = 'https://galen-chu.github.io/MEDIA-Message/#handoff';

interface VideoExportModalProps {
  audioBlob: Blob;
  durationSec: number;
  initialTitle: string;
  initialSubtitle: string;
  handoffText: string;
  onSendToMedia: (text: string) => void;
  onClose: () => void;
}

const SAMPLE_PREVIEW_WAVE = new Uint8Array(
  Array.from({ length: 64 }, (_, i) => Math.round(90 + 130 * Math.abs(Math.sin(i * 0.45)))),
);

export default function VideoExportModal({
  audioBlob,
  durationSec,
  initialTitle,
  initialSubtitle,
  handoffText,
  onSendToMedia,
  onClose,
}: VideoExportModalProps) {
  const [supported] = useState(() => videoExportSupported());
  const [preset, setPreset] = useState<VideoPresetKey>('shorts');
  const [theme, setTheme] = useState<VideoThemeKey>('forest');
  const [title, setTitle] = useState(initialTitle);
  const [subtitle, setSubtitle] = useState(initialSubtitle);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverImg, setCoverImg] = useState<HTMLImageElement | null>(null);

  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(VideoExportResult & { url: string }) | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // 卸載或關閉時中止合成並釋放記憶體 URL
  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (coverUrl) URL.revokeObjectURL(coverUrl);
      if (result) URL.revokeObjectURL(result.url);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只於卸載清最後一次資源
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !rendering) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, rendering]);

  // 預覽 Canvas(未錄製時隨參數即時更新靜態構圖)
  useEffect(() => {
    if (rendering || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const p = VIDEO_PRESETS[preset];
    canvas.width = p.width;
    canvas.height = p.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawAudioVideoFrame(
      ctx,
      {
        preset,
        theme,
        title,
        subtitle,
        coverImage: coverImg,
        coverSize: coverImg ? { width: coverImg.naturalWidth, height: coverImg.naturalHeight } : null,
      },
      SAMPLE_PREVIEW_WAVE,
      durationSec * 0.35,
      Math.max(1, durationSec),
    );
  }, [preset, theme, title, subtitle, coverImg, durationSec, rendering]);

  const handlePickCover = (file: File) => {
    if (coverUrl) URL.revokeObjectURL(coverUrl);
    const nextUrl = URL.createObjectURL(file);
    setCoverUrl(nextUrl);
    const img = new Image();
    img.onload = () => setCoverImg(img);
    img.onerror = () => {
      URL.revokeObjectURL(nextUrl);
      setCoverUrl(null);
      setCoverImg(null);
    };
    img.src = nextUrl;
  };

  const handleClearCover = () => {
    if (coverUrl) URL.revokeObjectURL(coverUrl);
    setCoverUrl(null);
    setCoverImg(null);
  };

  const handleRender = async () => {
    if (!canvasRef.current || rendering) return;
    if (result) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }
    setError(null);
    setProgress(0);
    setRendering(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const exported = await exportAudioToVideo({
        audioBlob,
        canvas: canvasRef.current,
        render: {
          preset,
          theme,
          title,
          subtitle,
          coverImage: coverImg,
          coverSize: coverImg ? { width: coverImg.naturalWidth, height: coverImg.naturalHeight } : null,
        },
        signal: ctrl.signal,
        onProgress: setProgress,
      });
      setResult({ ...exported, url: URL.createObjectURL(exported.blob) });
    } catch (err) {
      if (!ctrl.signal.aborted) {
        setError(err instanceof Error ? err.message : VIDEO_EXPORT_COPY.failedFallback);
      }
    } finally {
      abortRef.current = null;
      setRendering(false);
    }
  };

  const handleCancelRender = () => {
    abortRef.current?.abort();
  };

  const handleSendAndOpenMedia = () => {
    const text = handoffText.trim() || [title.trim(), subtitle.trim()].filter(Boolean).join('\n');
    if (text) onSendToMedia(text);
    window.open(MEDIA_HANDOFF_URL, '_blank', 'noopener,noreferrer');
  };

  const presetMeta = VIDEO_PRESETS[preset];
  const previewMaxWidth = preset === 'shorts' ? 190 : preset === 'square' ? 230 : 320;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-export-title"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 45,
        overflowY: 'auto',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !rendering) onClose();
      }}
    >
      <div className="card" style={{ padding: 22, width: '100%', maxWidth: 680, maxHeight: '92vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <h2 id="video-export-title" className="t-card-title" style={{ margin: 0 }}>
            {VIDEO_EXPORT_COPY.modalTitle}
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={rendering}>
            {VIDEO_EXPORT_COPY.close}
          </button>
        </div>
        <p className="t-sub" style={{ margin: '0 0 14px', color: 'var(--text-sub)' }}>
          {VIDEO_EXPORT_COPY.honestNote}
        </p>

        {!supported ? (
          <div
            role="alert"
            className="t-sub"
            style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--surface-soft)', color: 'var(--error)' }}
          >
            {VIDEO_EXPORT_COPY.unsupported}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 280px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div className="field-label">{VIDEO_EXPORT_COPY.presetLabel}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(Object.keys(VIDEO_PRESETS) as VideoPresetKey[]).map((key) => {
                    const active = preset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={rendering}
                        aria-pressed={active}
                        onClick={() => setPreset(key)}
                        className="t-sub"
                        style={{
                          fontWeight: active ? 'var(--weight-bold)' : 'var(--weight-medium)',
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: `1px solid ${active ? 'transparent' : 'var(--border-3)'}`,
                          background: active ? 'var(--pill-brand-bg)' : 'var(--card)',
                          color: active ? 'var(--brand)' : 'var(--text-sub)',
                        }}
                      >
                        {VIDEO_PRESETS[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="field-label">{VIDEO_EXPORT_COPY.themeLabel}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(Object.keys(VIDEO_THEMES) as VideoThemeKey[]).map((key) => {
                    const active = theme === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={rendering}
                        aria-pressed={active}
                        onClick={() => setTheme(key)}
                        className="t-sub"
                        style={{
                          fontWeight: active ? 'var(--weight-bold)' : 'var(--weight-medium)',
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: `1px solid ${active ? 'transparent' : 'var(--border-3)'}`,
                          background: active ? 'var(--pill-brand-bg)' : 'var(--card)',
                          color: active ? 'var(--brand)' : 'var(--text-sub)',
                        }}
                      >
                        {VIDEO_THEMES[key].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="field-label">{VIDEO_EXPORT_COPY.titleLabel}</div>
                <input
                  type="text"
                  className="text-input"
                  value={title}
                  disabled={rendering}
                  onChange={(e) => setTitle(e.target.value)}
                  aria-label={VIDEO_EXPORT_COPY.titleLabel}
                />
              </div>

              <div>
                <div className="field-label">{VIDEO_EXPORT_COPY.subtitleLabel}</div>
                <input
                  type="text"
                  className="text-input"
                  value={subtitle}
                  disabled={rendering}
                  placeholder={VIDEO_EXPORT_COPY.subtitlePlaceholder}
                  onChange={(e) => setSubtitle(e.target.value)}
                  aria-label={VIDEO_EXPORT_COPY.subtitleLabel}
                />
              </div>

              <div>
                <div className="field-label">{VIDEO_EXPORT_COPY.coverLabel}</div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label className="btn btn-outline" style={{ cursor: rendering ? 'not-allowed' : 'pointer' }}>
                    {VIDEO_EXPORT_COPY.coverPick}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={rendering}
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handlePickCover(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {coverImg && (
                    <button type="button" className="btn btn-ghost" onClick={handleClearCover} disabled={rendering}>
                      {VIDEO_EXPORT_COPY.coverClear}
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                {!rendering ? (
                  <button type="button" className="btn btn-primary" onClick={() => void handleRender()}>
                    {result ? VIDEO_EXPORT_COPY.reRenderBtn : VIDEO_EXPORT_COPY.renderBtn}
                  </button>
                ) : (
                  <button type="button" className="btn btn-outline" onClick={handleCancelRender}>
                    {VIDEO_EXPORT_COPY.cancelBtn}
                  </button>
                )}
              </div>

              {rendering && (
                <div>
                  <div className="t-sub t-num" style={{ marginBottom: 4 }}>
                    {VIDEO_EXPORT_COPY.rendering(Math.round(progress * 100))}
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={Math.round(progress * 100)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    style={{ height: 6, borderRadius: 3, background: 'var(--border-3)', overflow: 'hidden' }}
                  >
                    <div
                      style={{
                        width: `${Math.round(progress * 100)}%`,
                        height: '100%',
                        background: 'var(--brand-fill)',
                      }}
                    />
                  </div>
                </div>
              )}

              {error && (
                <div role="alert" className="t-sub" style={{ color: 'var(--error)' }}>
                  {error}
                </div>
              )}
            </div>

            <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <div className="t-meta">{VIDEO_EXPORT_COPY.previewLabel(presetMeta.width, presetMeta.height)}</div>
              <canvas
                ref={canvasRef}
                style={{
                  width: previewMaxWidth,
                  height: 'auto',
                  borderRadius: 12,
                  border: '1px solid var(--border-3)',
                  display: 'block',
                }}
              />
            </div>
          </div>
        )}

        {result && (
          <div
            style={{
              marginTop: 16,
              paddingTop: 14,
              borderTop: '1px solid var(--border-2)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div className="t-item-title">
              {VIDEO_EXPORT_COPY.doneTitle(result.ext.toUpperCase(), formatBytes(result.blob.size))}
            </div>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption -- 語音合成波形影片不含外掛字幕軌 */}
            <video
              controls
              src={result.url}
              style={{ maxWidth: '100%', maxHeight: 240, borderRadius: 10, background: '#000' }}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a
                className="btn btn-primary"
                href={result.url}
                download={buildDownloadFilename(title || 'voice-video', result.ext)}
              >
                ⬇ {VIDEO_EXPORT_COPY.downloadBtn(result.ext.toUpperCase())}
              </a>
              <button type="button" className="btn btn-accent" onClick={handleSendAndOpenMedia}>
                {VIDEO_EXPORT_COPY.handoffMediaBtn}
              </button>
            </div>
            <div className="t-meta">{VIDEO_EXPORT_COPY.handoffMediaHint}</div>
          </div>
        )}
      </div>
    </div>
  );
}
