import { expect, test } from '@playwright/test';

test('loads EasyLand and renders 3D canvas', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /EasyLand/ })).toBeVisible();
  await expect(page.getByTestId('scene-container')).toBeVisible();

  // WebGL canvas should be present inside the scene container
  const canvas = page.locator('[data-testid="scene-container"] canvas');
  await expect(canvas).toHaveCount(1);

  // Layer placeholder buttons are visible
  await expect(page.getByRole('button', { name: '地块用途' })).toBeVisible();
});
