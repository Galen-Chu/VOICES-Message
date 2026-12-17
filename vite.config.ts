/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 兩個獨立部署目標(2026-12-17,V-PLAN D9):
// - 預設(GitHub Pages,正式站):https://<user>.github.io/VOICES-Message/ 子路徑 → base '/VOICES-Message/',輸出 dist/
// - `--mode worker`(Cloudflare Workers 靜態資產,獨立站):https://voices-message.<子網域>.workers.dev/ 根路徑
//   → base '/',輸出 dist-worker/(見 package.json build:worker 與 wrangler.jsonc)
// 兩者產物分開,互不覆蓋;Pages 的 build/E2E/deploy.yml 完全不受 Worker 影響。
export default defineConfig(({ mode }) => ({
  base: mode === 'worker' ? '/' : '/VOICES-Message/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // 沿用文管庫實證:vitest 5 預設 forks pool 在 Windows 會隨機丟測試檔(改 threads 穩定)
    pool: 'threads',
  },
}));
