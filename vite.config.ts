import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  // 相对 base：同时适配根路径（本地 dev/preview）与子路径（GitHub Pages /EasyLand/）
  base: './',
  plugins: [
    react(),
    // PWA（Phase 5）：precache 应用外壳 + 数据 runtime 缓存；仅构建期生效（dev 不注册 SW）
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'EasyLand · 宜居之地',
        short_name: 'EasyLand',
        description: '3D 土地/宜居性可视化与分析工具',
        lang: 'zh-CN',
        theme_color: '#0ea5e9',
        background_color: '#f4f7fa',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            // 数据集/DEM：CacheFirst → 离线时用最近缓存
            urlPattern: /(api\/district\.json|dem\/.*\.png)/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'easyland-data',
              expiration: { maxEntries: 8, maxAgeSeconds: 7 * 24 * 3600 },
            },
          },
        ],
      },
    }),
  ],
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
