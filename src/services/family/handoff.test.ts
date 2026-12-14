import { describe, expect, it } from 'vitest';
import {
  HANDOFF_KEY,
  STALE_MS,
  parseHandoff,
  sendTextToFamily,
} from './handoff';

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

const NOW = 1_800_000_000_000;

describe('聲管庫家族交接寫入端(family:handoff:v1)', () => {
  it('可分別送往文管庫與媒管庫,且不覆蓋既有他庫項目', () => {
    const storage = fakeStorage();
    storage.setItem(
      HANDOFF_KEY,
      JSON.stringify({
        v: 1,
        items: [
          {
            id: 'old-text-to-media',
            from: 'text-message',
            to: 'media-message',
            kind: 'caption',
            text: '原本的文案',
            createdAt: NOW - 1000,
          },
        ],
      }),
    );

    const c1 = sendTextToFamily('text-message', '語音逐字稿 1', { storage, now: NOW, id: 'v1' });
    const c2 = sendTextToFamily('media-message', '影片說明 1', { storage, now: NOW, id: 'v2' });

    expect(c1).toBe(1);
    expect(c2).toBe(2); // 原本 1 筆 + 聲管庫送 1 筆
    const all = parseHandoff(storage.getItem(HANDOFF_KEY));
    expect(all.map((i) => ({ id: i.id, from: i.from, to: i.to }))).toEqual([
      { id: 'old-text-to-media', from: 'text-message', to: 'media-message' },
      { id: 'v1', from: 'voices-message', to: 'text-message' },
      { id: 'v2', from: 'voices-message', to: 'media-message' },
    ]);
  });

  it('自動剔除超過 7 天陳舊項目;空文字與寫入失敗回 null', () => {
    const storage = fakeStorage();
    storage.setItem(
      HANDOFF_KEY,
      JSON.stringify({
        v: 1,
        items: [
          {
            id: 'stale',
            from: 'voices-message',
            to: 'text-message',
            kind: 'caption',
            text: '過期',
            createdAt: NOW - STALE_MS - 1,
          },
        ],
      }),
    );

    expect(sendTextToFamily('text-message', '   ', { storage, now: NOW })).toBeNull();
    expect(sendTextToFamily('text-message', '新講稿', { storage, now: NOW, id: 'fresh' })).toBe(1);
    expect(parseHandoff(storage.getItem(HANDOFF_KEY)).map((i) => i.id)).toEqual(['fresh']);

    const full = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    };
    expect(sendTextToFamily('text-message', '滿了', { storage: full, now: NOW })).toBeNull();
  });
});
