import { expect, test } from '@playwright/test';

/**
 * E2E 关键路径（Phase 4）：加载 → 拾取 → 面板 → 图层切换。
 * 运行于 CI（网络可用，Playwright 浏览器已安装）；沙箱本地以
 * tests/unit/criticalPath.test.tsx 等价覆盖（见 docs/DEVELOPMENT.md 6.2）。
 */
test.describe('critical path', () => {
  test('loads data and hides the loading overlay', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /EasyLand/ })).toBeVisible();
    // 加载完成后遮罩必须消失（loading:false 回归）
    await expect(page.getByText('正在加载场景…')).toBeHidden({ timeout: 15_000 });
    await expect(page.getByText('晴川里')).toBeVisible();
  });

  test('pick → panel: select parcel from list, panel shows score breakdown', async ({ page }) => {
    await page.goto('/');
    const first = page.locator('.parcel-list [role="option"]').first();
    await expect(first).toBeVisible({ timeout: 15_000 });
    await first.click();

    await expect(first).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('parcel-card')).toBeVisible();
    const breakdown = page.getByTestId('score-breakdown');
    await expect(breakdown).toBeVisible();
    await expect(breakdown).toContainText('配套距离');
    await expect(breakdown).toContainText('交通可达');
    await expect(breakdown).toContainText('绿化覆盖');
  });

  test('layer switching: toolbar click and keyboard shortcuts', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.parcel-list')).toBeVisible({ timeout: 15_000 });

    // 工具栏点击 → aria-pressed 同步 + 图例切换
    const heatBtn = page.getByRole('button', { name: '宜居热力' });
    await heatBtn.click();
    await expect(heatBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: /宜居热力/ })).toBeVisible();

    // 快捷键 6 → 等时圈
    await page.keyboard.press('6');
    await expect(page.getByRole('button', { name: '等时圈' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('heading', { name: /步行等时圈/ })).toBeVisible();

    // Esc 取消选中（先选中一项）
    await page.locator('.parcel-list [role="option"]').first().click();
    await expect(page.getByTestId('parcel-card')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('parcel-card')).toBeHidden();
  });

  test('search filter to empty state and recover', async ({ page }) => {
    await page.goto('/');
    const search = page.getByLabel('搜索地块');
    await expect(search).toBeVisible({ timeout: 15_000 });
    await search.fill('不存在的地块xyz');
    await expect(page.getByTestId('list-empty')).toBeVisible();
    await page.getByRole('button', { name: '清除筛选' }).click();
    await expect(page.getByTestId('list-empty')).toBeHidden();
  });
});
