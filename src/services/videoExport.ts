/**
 * 瀏覽器端音轉影片合成引擎(V-PLAN V3,零後端):
 * - Web Audio API(decodeAudioData + AudioBufferSourceNode + AnalyserNode + MediaStreamAudioDestinationNode)
 * - HTMLCanvasElement.captureStream(30) + MediaRecorder 合併音軌與畫布影像
 * - 音檔與產出影片全程僅存在瀏覽器記憶體,絕不落地、絕不經後端
 * - 誠實限制:MediaRecorder 為即時錄製,30 秒音檔約需 30 秒合成
 */
import {
  VIDEO_PRESETS,
  VIDEO_THEMES,
  computeBarHeights,
  computeCoverCrop,
  pickVideoRecorderMime,
  wrapCanvasText,
  type VideoPresetKey,
  type VideoThemeKey,
} from '../utils/audioVideo';
import { formatDuration } from '../utils/format';

export interface VideoRenderOptions {
  preset: VideoPresetKey;
  theme: VideoThemeKey;
  title: string;
  subtitle: string;
  coverImage: CanvasImageSource | null;
  coverSize: { width: number; height: number } | null;
}

export interface VideoExportResult {
  blob: Blob;
  mime: string;
  ext: 'mp4' | 'webm';
  durationSec: number;
}

/** 檢查瀏覽器是否具備純前端音轉影片能力(MediaRecorder + AudioContext + captureStream)。 */
export function videoExportSupported(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (typeof MediaRecorder === 'undefined') return false;
  const AudioCtx = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return false;
  const testCanvas = document.createElement('canvas');
  if (typeof testCanvas.captureStream !== 'function') return false;
  return pickVideoRecorderMime((m) => MediaRecorder.isTypeSupported(m)) !== null;
}

/** 繪製單幀波形與封面畫面(可供預覽與即時錄製共用)。 */
export function drawAudioVideoFrame(
  ctx: CanvasRenderingContext2D,
  opts: VideoRenderOptions,
  freqData: ArrayLike<number>,
  elapsedSec: number,
  totalSec: number,
): void {
  const preset = VIDEO_PRESETS[opts.preset];
  const theme = VIDEO_THEMES[opts.theme];
  const { width: w, height: h } = preset;

  // 1. 背景漸層
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 2. 選填封面圖(置中裁切 + 柔和暗角遮罩確保文字可讀)
  if (opts.coverImage && opts.coverSize) {
    const crop = computeCoverCrop(opts.coverSize.width, opts.coverSize.height, w, h);
    ctx.drawImage(opts.coverImage, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
    ctx.fillStyle = opts.theme === 'paper' ? 'rgba(247, 247, 245, 0.72)' : 'rgba(10, 14, 12, 0.56)';
    ctx.fillRect(0, 0, w, h);
  }

  // 3. 標題與副標
  const isVertical = opts.preset === 'shorts';
  const titleSize = isVertical ? 44 : 42;
  const subSize = isVertical ? 26 : 24;
  const maxUnits = isVertical ? 24 : opts.preset === 'square' ? 24 : 40;
  const titleLines = wrapCanvasText(opts.title || '語音筆記', maxUnits, 3);
  const subLines = wrapCanvasText(opts.subtitle, Math.round(maxUnits * 1.35), 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.text;
  ctx.font = `700 ${titleSize}px "Noto Sans TC", system-ui, sans-serif`;

  const titleStartY = isVertical ? h * 0.28 : h * 0.26;
  const lineStep = titleSize * 1.32;
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, w / 2, titleStartY + idx * lineStep);
  });

  if (subLines.length > 0) {
    ctx.fillStyle = theme.subText;
    ctx.font = `500 ${subSize}px "Noto Sans TC", system-ui, sans-serif`;
    const subStartY = titleStartY + titleLines.length * lineStep + 22;
    subLines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, subStartY + idx * (subSize * 1.35));
    });
  }

  // 4. 對稱動態波形長條
  const barCount = opts.preset === 'landscape' ? 36 : 28;
  const waveWidth = w * 0.78;
  const maxBarH = isVertical ? 220 : 165;
  const bars = computeBarHeights(freqData, barCount, maxBarH, 12);
  const slotW = waveWidth / barCount;
  const barW = Math.max(6, Math.floor(slotW * 0.58));
  const centerY = isVertical ? h * 0.62 : h * 0.64;
  const startX = (w - waveWidth) / 2;

  ctx.save();
  ctx.shadowColor = theme.barGlow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = theme.barColor;
  bars.forEach((barH, idx) => {
    const x = startX + idx * slotW + (slotW - barW) / 2;
    const y = centerY - barH / 2;
    const radius = Math.min(barW / 2, barH / 2);
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, radius);
    ctx.fill();
  });
  ctx.restore();

  // 5. 底部進度條與時間標記
  const progressY = h * 0.86;
  const progressW = w * 0.68;
  const progressX = (w - progressW) / 2;
  const ratio = totalSec > 0 ? Math.min(1, Math.max(0, elapsedSec / totalSec)) : 0;

  ctx.fillStyle = theme.barGlow;
  ctx.beginPath();
  ctx.roundRect(progressX, progressY, progressW, 8, 4);
  ctx.fill();

  ctx.fillStyle = theme.barColor;
  ctx.beginPath();
  ctx.roundRect(progressX, progressY, Math.max(8, progressW * ratio), 8, 4);
  ctx.fill();

  ctx.fillStyle = theme.subText;
  ctx.font = `600 22px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillText(`${formatDuration(elapsedSec)} / ${formatDuration(totalSec)}`, w / 2, progressY + 38);
}

/**
 * 將記憶體中的音檔 Blob 合成為帶動態波形的影片檔(Canvas + Web Audio + MediaRecorder)。
 */
export async function exportAudioToVideo(opts: {
  audioBlob: Blob;
  canvas: HTMLCanvasElement;
  render: VideoRenderOptions;
  signal?: AbortSignal;
  onProgress?: (fraction: number) => void;
}): Promise<VideoExportResult> {
  const choice = pickVideoRecorderMime((m) => MediaRecorder.isTypeSupported(m));
  if (!choice) throw new Error('此瀏覽器不支援影片錄製編碼');

  const AudioCtx = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) throw new Error('此瀏覽器不支援 Web Audio API');

  const preset = VIDEO_PRESETS[opts.render.preset];
  opts.canvas.width = preset.width;
  opts.canvas.height = preset.height;
  const ctx = opts.canvas.getContext('2d');
  if (!ctx) throw new Error('無法取得 Canvas 繪圖上下文');

  const audioCtx = new AudioCtx();
  let rafId = 0;
  let recorder: MediaRecorder | null = null;
  let source: AudioBufferSourceNode | null = null;
  let canvasStream: MediaStream | null = null;

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    try {
      source?.stop();
    } catch {
      // ignore
    }
    canvasStream?.getTracks().forEach((t) => t.stop());
    void audioCtx.close().catch(() => {});
  };

  try {
    const rawBuf = await opts.audioBlob.arrayBuffer();
    if (opts.signal?.aborted) throw new Error('已取消合成');
    const audioBuffer = await audioCtx.decodeAudioData(rawBuf.slice(0));
    if (opts.signal?.aborted) throw new Error('已取消合成');

    const durationSec = Math.max(0.5, audioBuffer.duration);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.78;
    const freqData = new Uint8Array(analyser.frequencyBinCount);

    const dest = audioCtx.createMediaStreamDestination();
    source = audioCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(analyser);
    analyser.connect(dest);

    canvasStream = opts.canvas.captureStream(30);
    const combined = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ]);

    const chunks: Blob[] = [];
    recorder = new MediaRecorder(combined, {
      mimeType: choice.mime,
      videoBitsPerSecond: 2_500_000,
    });
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const finished = new Promise<Blob>((resolve, reject) => {
      if (!recorder) return reject(new Error('recorder missing'));
      recorder.onerror = () => reject(new Error('影片合成過程中發生編碼錯誤'));
      recorder.onstop = () => {
        if (opts.signal?.aborted) {
          reject(new Error('已取消合成'));
          return;
        }
        resolve(new Blob(chunks, { type: choice.mime }));
      };
    });

    const onAbort = () => {
      try {
        source?.stop();
      } catch {
        // ignore
      }
      if (recorder && recorder.state !== 'inactive') recorder.stop();
    };
    opts.signal?.addEventListener('abort', onAbort, { once: true });

    const startedAt = performance.now();
    const renderLoop = () => {
      const elapsed = Math.min(durationSec, (performance.now() - startedAt) / 1000);
      analyser.getByteFrequencyData(freqData);
      drawAudioVideoFrame(ctx, opts.render, freqData, elapsed, durationSec);
      opts.onProgress?.(Math.min(0.99, elapsed / durationSec));
      rafId = requestAnimationFrame(renderLoop);
    };

    source.onended = () => {
      if (rafId) cancelAnimationFrame(rafId);
      drawAudioVideoFrame(ctx, opts.render, new Uint8Array(freqData.length), durationSec, durationSec);
      opts.onProgress?.(1);
      if (recorder && recorder.state !== 'inactive') recorder.stop();
    };

    recorder.start(250);
    source.start(0);
    renderLoop();

    const blob = await finished;
    opts.signal?.removeEventListener('abort', onAbort);
    return { blob, mime: choice.mime, ext: choice.ext, durationSec };
  } finally {
    cleanup();
  }
}
