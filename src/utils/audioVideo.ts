/**
 * 音轉影片純邏輯(V-PLAN V3,零後端,node 環境可測):
 * - 畫幅預設(9:16 Reels/Shorts、1:1 方形、16:9 橫式)
 * - 主題配色(僅用於 Canvas 繪製,不觸碰 CSS token)
 * - 封面圖 cover 裁切幾何、CJK 文字換行、頻譜長條計算、MediaRecorder MIME 探測
 */

export type VideoPresetKey = 'shorts' | 'square' | 'landscape';

export interface VideoPreset {
  key: VideoPresetKey;
  label: string;
  width: number;
  height: number;
}

export const VIDEO_PRESETS: Record<VideoPresetKey, VideoPreset> = {
  shorts: { key: 'shorts', label: '9:16 直式（Reels / Shorts）', width: 720, height: 1280 },
  square: { key: 'square', label: '1:1 方形（IG / FB 動態）', width: 720, height: 720 },
  landscape: { key: 'landscape', label: '16:9 橫式（YouTube）', width: 1280, height: 720 },
};

export type VideoThemeKey = 'forest' | 'midnight' | 'warm' | 'paper';

export interface VideoTheme {
  key: VideoThemeKey;
  label: string;
  bgTop: string;
  bgBottom: string;
  text: string;
  subText: string;
  barColor: string;
  barGlow: string;
}

export const VIDEO_THEMES: Record<VideoThemeKey, VideoTheme> = {
  forest: {
    key: 'forest',
    label: '森綠（品牌）',
    bgTop: '#10261b',
    bgBottom: '#1c3e2b',
    text: '#f5f7f4',
    subText: '#c0d6c6',
    barColor: '#6cbd7f',
    barGlow: 'rgba(108, 189, 127, 0.35)',
  },
  midnight: {
    key: 'midnight',
    label: '深海藍',
    bgTop: '#121826',
    bgBottom: '#1e2a44',
    text: '#f5f7fb',
    subText: '#b8c4dc',
    barColor: '#69a6ff',
    barGlow: 'rgba(105, 166, 255, 0.35)',
  },
  warm: {
    key: 'warm',
    label: '暖暮棕',
    bgTop: '#241c17',
    bgBottom: '#3c2c21',
    text: '#fbf7f2',
    subText: '#dac8b8',
    barColor: '#e7d24e',
    barGlow: 'rgba(231, 210, 78, 0.35)',
  },
  paper: {
    key: 'paper',
    label: '淺紙白',
    bgTop: '#f7f7f5',
    bgBottom: '#eae8e2',
    text: '#1a1917',
    subText: '#5a574f',
    barColor: '#167839',
    barGlow: 'rgba(22, 120, 57, 0.22)',
  },
};

export interface VideoRecorderChoice {
  mime: string;
  ext: 'mp4' | 'webm';
}

const VIDEO_MIME_CANDIDATES: ReadonlyArray<VideoRecorderChoice> = [
  { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
  { mime: 'video/mp4', ext: 'mp4' },
  { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
  { mime: 'video/webm', ext: 'webm' },
];

/** 依瀏覽器 MediaRecorder 支援度挑選影片輸出格式(優先 MP4,其次 WebM)。 */
export function pickVideoRecorderMime(
  isTypeSupported: (mime: string) => boolean,
): VideoRecorderChoice | null {
  for (const c of VIDEO_MIME_CANDIDATES) {
    try {
      if (isTypeSupported(c.mime)) return c;
    } catch {
      // 忽略瀏覽器對未知 codec 拋錯
    }
  }
  return null;
}

/**
 * 計算 object-fit: cover 置中裁切矩形(從原圖裁出與目標畫布同比例的區域,絕不變形)。
 */
export function computeCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): { sx: number; sy: number; sw: number; sh: number } {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { sx: 0, sy: 0, sw: Math.max(1, srcW), sh: Math.max(1, srcH) };
  }
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  if (srcRatio > dstRatio) {
    const sw = srcH * dstRatio;
    return { sx: (srcW - sw) / 2, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / dstRatio;
  return { sx: 0, sy: (srcH - sh) / 2, sw: srcW, sh };
}

/**
 * CJK 友善文字折行(不依賴 canvas.measureText 的純邏輯近似:全形計 2 單位、半形計 1 單位)。
 * 超出行數上限時於末行補「…」。
 */
export function wrapCanvasText(text: string, maxUnitsPerLine: number, maxLines: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || maxUnitsPerLine <= 0 || maxLines <= 0) return [];

  const lines: string[] = [];
  let current = '';
  let units = 0;

  const charUnits = (ch: string): number => (ch.codePointAt(0)! > 0xff ? 2 : 1);

  for (const ch of clean) {
    const u = charUnits(ch);
    if (units + u > maxUnitsPerLine && current.length > 0) {
      lines.push(current.trim());
      if (lines.length === maxLines) {
        const last = lines[maxLines - 1]!;
        lines[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : `${last}…`;
        return lines;
      }
      current = ch === ' ' ? '' : ch;
      units = ch === ' ' ? 0 : u;
    } else {
      current += ch;
      units += u;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.slice(0, maxLines);
}

/**
 * 將 FFT 頻率陣列(0–255)壓縮為對稱視覺波形高度陣列(barCount 根)。
 * 無音訊或靜音時回傳微幅基底高度(minHeight)。
 */
export function computeBarHeights(
  freqData: ArrayLike<number>,
  barCount: number,
  maxHeight: number,
  minHeight = 8,
): number[] {
  if (barCount <= 0) return [];
  const half = Math.ceil(barCount / 2);
  const usableBins = Math.max(1, Math.min(freqData.length, Math.floor(freqData.length * 0.65)));
  const halfHeights: number[] = [];

  for (let i = 0; i < half; i++) {
    const start = Math.floor((i * usableBins) / half);
    const end = Math.max(start + 1, Math.floor(((i + 1) * usableBins) / half));
    let sum = 0;
    let count = 0;
    for (let b = start; b < end && b < freqData.length; b++) {
      sum += freqData[b] ?? 0;
      count++;
    }
    const avg = count > 0 ? sum / count / 255 : 0;
    const h = Math.round(minHeight + Math.pow(avg, 1.15) * Math.max(0, maxHeight - minHeight));
    halfHeights.push(Math.min(maxHeight, Math.max(minHeight, h)));
  }

  // 對稱展開(中間能量高、兩側漸收)
  const left = [...halfHeights].reverse();
  const right = barCount % 2 === 1 ? halfHeights.slice(1) : halfHeights;
  return [...left, ...right].slice(0, barCount);
}
