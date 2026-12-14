/**
 * Gemini 金鑰存取(V-PLAN D6 / 家族 IA-D8 契約):本庫自有金鑰 + 唯讀文管庫金鑰。
 * - 本庫自有金鑰鍵:`voices-message:gemini-key`
 * - 來源偏好鍵:`voices-message:gemini-source`('own' | 'peer')
 * - 唯讀文管庫金鑰鍵:`text-message:gemini-key`(IA-D8 明文例外,永不寫入或清除)
 * 兩庫同源(`galen-chu.github.io`),金鑰只在瀏覽器、不經後端;共用即共用同一份 Gemini 配額。
 */
export const OWN_KEY_STORAGE = 'voices-message:gemini-key';
export const KEY_SOURCE_STORAGE = 'voices-message:gemini-source';
/** 文管庫的金鑰鍵(契約唯讀;勿寫入或清除)。 */
export const PEER_KEY_STORAGE = 'text-message:gemini-key';

export type GeminiKeySource = 'own' | 'peer';

export function loadOwnKey(): string {
  try {
    return localStorage.getItem(OWN_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function saveOwnKey(key: string): void {
  try {
    localStorage.setItem(OWN_KEY_STORAGE, key);
  } catch {
    // 隱私模式等情境靜默退回記憶體模式
  }
}

export function clearOwnKey(): void {
  try {
    localStorage.removeItem(OWN_KEY_STORAGE);
  } catch {
    // 同上
  }
}

/** 唯讀文管庫金鑰(IA-D8):使用當下才讀、不複製、永不寫入或清除。 */
export function loadPeerKey(): string {
  try {
    return localStorage.getItem(PEER_KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function getKeySource(): GeminiKeySource {
  try {
    return localStorage.getItem(KEY_SOURCE_STORAGE) === 'peer' ? 'peer' : 'own';
  } catch {
    return 'own';
  }
}

export function setKeySource(source: GeminiKeySource): void {
  try {
    localStorage.setItem(KEY_SOURCE_STORAGE, source);
  } catch {
    // 記不住來源即退回 own
  }
}

export function resolveActiveKey(): { key: string; source: GeminiKeySource } {
  const source = getKeySource();
  return { key: source === 'peer' ? loadPeerKey() : loadOwnKey(), source };
}
