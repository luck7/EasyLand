import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    // 沙箱预览走随机子域名，需放开 host 校验（生产部署请改为具体域名白名单）
    allowedHosts: true,
    watch: {
      // 测试覆盖率报告不触发页面刷新
      ignored: ['**/coverage/**'],
    },
  },
  preview: {
    port: 4173,
    host: true,
  },
  build: {
    outDir: 'dist',
  },
});
