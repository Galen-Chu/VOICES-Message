import { describe, expect, it } from 'vitest';
import {
  VIDEO_PRESETS,
  computeBarHeights,
  computeCoverCrop,
  pickVideoRecorderMime,
  wrapCanvasText,
} from './audioVideo';

describe('VIDEO_PRESETS 與 MIME 挑選', () => {
  it('三種畫幅比例正確(9:16、1:1、16:9)', () => {
    expect(VIDEO_PRESETS.shorts).toMatchObject({ width: 720, height: 1280 });
    expect(VIDEO_PRESETS.square).toMatchObject({ width: 720, height: 720 });
    expect(VIDEO_PRESETS.landscape).toMatchObject({ width: 1280, height: 720 });
  });

  it('優先挑 MP4,否則退 WebM,皆不支援回 null', () => {
    expect(pickVideoRecorderMime((m) => m === 'video/mp4')).toEqual({ mime: 'video/mp4', ext: 'mp4' });
    expect(pickVideoRecorderMime((m) => m.startsWith('video/webm'))).toEqual({
      mime: 'video/webm;codecs=vp9,opus',
      ext: 'webm',
    });
    expect(pickVideoRecorderMime(() => false)).toBeNull();
  });
});

describe('computeCoverCrop', () => {
  it('寬圖套進直式畫布:裁切左右、保留完整高度', () => {
    const crop = computeCoverCrop(1600, 900, 720, 1280);
    expect(crop.sy).toBe(0);
    expect(crop.sh).toBe(900);
    expect(crop.sw).toBeCloseTo(900 * (720 / 1280), 4);
    expect(crop.sx).toBeCloseTo((1600 - crop.sw) / 2, 4);
  });

  it('直圖套進橫式畫布:裁切上下、保留完整寬度', () => {
    const crop = computeCoverCrop(900, 1600, 1280, 720);
    expect(crop.sx).toBe(0);
    expect(crop.sw).toBe(900);
    expect(crop.sh).toBeCloseTo(900 / (1280 / 720), 4);
    expect(crop.sy).toBeCloseTo((1600 - crop.sh) / 2, 4);
  });
});

describe('wrapCanvasText', () => {
  it('依全形 2 單位、半形 1 單位換行,超行數補刪節號', () => {
    expect(wrapCanvasText('早安自媒體筆記', 8, 3)).toEqual(['早安自媒', '體筆記']);
    expect(wrapCanvasText('一二三四五六七八九十', 6, 2)).toEqual(['一二三', '四五…']);
    expect(wrapCanvasText('   ', 10, 2)).toEqual([]);
  });
});

describe('computeBarHeights', () => {
  it('產生對稱波形且落在 [minHeight, maxHeight] 內', () => {
    const silent = computeBarHeights(new Uint8Array(64), 16, 120, 10);
    expect(silent).toHaveLength(16);
    expect(silent.every((h) => h === 10)).toBe(true);

    const loud = new Uint8Array(64).fill(255);
    const bars = computeBarHeights(loud, 15, 120, 10);
    expect(bars).toHaveLength(15);
    expect(bars[0]).toBe(bars[14]);
    expect(Math.max(...bars)).toBe(120);
  });
});
