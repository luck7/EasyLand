import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/unit/**/*.{test,spec}.{ts,tsx}'],
    setupFiles: ['./tests/unit/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      // 例外：SceneManager（WebGLRenderer 构造需真 GPU，App 集成测试以 mock 覆盖接线）、
      // picking（射线拾取事件仿真由 CI e2e 覆盖）；其余 src/**（含 three 可构造类与 App）须 ≥80%
      exclude: [
        'src/main.tsx',
        'src/vite-env.d.ts',
        'src/**/*.css',
        'src/three/SceneManager.ts',
        'src/three/picking.ts',
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
