/**
 * 家族文案交接寫入端(V2,契約 `family:handoff:v1`,與文管庫/媒管庫同源共用)。
 * 紅線:只交接純文字(講稿/逐字稿/草稿),音檔、token、Gemini key 絕不進入 `family:*`。
 */

export type FamilyProduct = 'text-message' | 'media-message' | 'voices-message';
export type HandoffTarget = 'text-message' | 'media-message';

export const THIS_PRODUCT: FamilyProduct = 'voices-message';
export const HANDOFF_KEY = 'family:handoff:v1';
export const HANDOFF_MAX_ITEMS = 20;
export const STALE_MS = 7 * 24 * 60 * 60 * 1000;

export interface HandoffItem {
  id: string;
  from: FamilyProduct;
  to: FamilyProduct;
  kind: 'caption';
  text: string;
  createdAt: number;
}

export interface FamilyStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isProduct(v: unknown): v is FamilyProduct {
  return v === 'text-message' || v === 'media-message' || v === 'voices-message';
}

function isHandoffItem(v: unknown): v is HandoffItem {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    isProduct(o.from) &&
    isProduct(o.to) &&
    o.kind === 'caption' &&
    typeof o.text === 'string' &&
    typeof o.createdAt === 'number' &&
    Number.isFinite(o.createdAt)
  );
}

export function parseHandoff(raw: string | null): HandoffItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.items)) return [];
    return parsed.items.filter(isHandoffItem);
  } catch {
    return [];
  }
}

export function pruneHandoff(items: HandoffItem[], now: number): HandoffItem[] {
  return items.filter((i) => now - i.createdAt <= STALE_MS);
}

function defaultStorage(): FamilyStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * 將講稿/貼文草稿 append 至 `family:handoff:v1` 送給文管庫或媒管庫。
 * 回傳目標產品目前待取用的筆數;寫入失敗(配額滿/隱私模式)回 null。
 */
export function sendTextToFamily(
  target: HandoffTarget,
  text: string,
  deps: { storage?: FamilyStorage | null; now?: number; id?: string } = {},
): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const storage = deps.storage === undefined ? defaultStorage() : deps.storage;
  if (!storage) return null;
  const now = deps.now ?? Date.now();
  const item: HandoffItem = {
    id: deps.id ?? crypto.randomUUID(),
    from: THIS_PRODUCT,
    to: target,
    kind: 'caption',
    text: trimmed,
    createdAt: now,
  };
  try {
    const existing = pruneHandoff(parseHandoff(storage.getItem(HANDOFF_KEY)), now);
    const next = [...existing, item].slice(-HANDOFF_MAX_ITEMS);
    storage.setItem(HANDOFF_KEY, JSON.stringify({ v: 1, items: next }));
    return next.filter((i) => i.to === target).length;
  } catch {
    return null;
  }
}
