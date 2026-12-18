import { expect, test } from '@playwright/test';

test('loads EasyLand and renders 3D canvas', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /EasyLand/ })).toBeVisible();
  await expect(page.getByTestId('scene-container')).toBeVisible();

  // WebGL canvas 或降级提示（CI 无 GPU 时 SwiftShader 失败的兜底路径）
  const canvas = page.locator('[data-testid="scene-container"] canvas');
  const fallback = page.getByTestId('webgl-fallback');
  await expect(canvas.or(fallback)).toBeVisible();

  // 图层按钮可见
  await expect(page.getByRole('button', { name: '地块用途' })).toBeVisible();
});
