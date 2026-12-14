// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  KEY_SOURCE_STORAGE,
  OWN_KEY_STORAGE,
  PEER_KEY_STORAGE,
  clearOwnKey,
  getKeySource,
  loadOwnKey,
  loadPeerKey,
  resolveActiveKey,
  saveOwnKey,
  setKeySource,
} from './keyStore';

beforeEach(() => {
  localStorage.clear();
});

describe('聲管庫 Gemini 金鑰存取(IA-D8)', () => {
  it('預設來源為 own,讀寫清除只動 voices-message:gemini-key,不動文管庫鍵', () => {
    localStorage.setItem(PEER_KEY_STORAGE, 'peer-key');
    expect(getKeySource()).toBe('own');

    saveOwnKey('own-key');
    expect(loadOwnKey()).toBe('own-key');
    expect(resolveActiveKey()).toEqual({ key: 'own-key', source: 'own' });

    clearOwnKey();
    expect(loadOwnKey()).toBe('');
    expect(localStorage.getItem(PEER_KEY_STORAGE)).toBe('peer-key');
    expect(localStorage.getItem(OWN_KEY_STORAGE)).toBeNull();
  });

  it('來源切 peer 時唯讀文管庫金鑰;非法來源值防禦退回 own', () => {
    localStorage.setItem(PEER_KEY_STORAGE, 'shared-key');
    setKeySource('peer');
    expect(loadPeerKey()).toBe('shared-key');
    expect(resolveActiveKey()).toEqual({ key: 'shared-key', source: 'peer' });

    localStorage.setItem(KEY_SOURCE_STORAGE, 'corrupt');
    expect(getKeySource()).toBe('own');
  });
});
