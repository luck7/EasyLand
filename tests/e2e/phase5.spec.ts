import { expect, test } from '@playwright/test';

/**
 * Phase 5 e2e（CI 真浏览器）：
 * 建档 → 收藏 → 对比 → 体量试算 → 分享链接/URL 同步 → 仅收藏过滤。
 * PWA 产物（sw.js / manifest）由构建断言与单元测试覆盖（dev server 不注册 SW）。
 */

test('phase 5: local profile, favorites, compare, massing, share link', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /EasyLand/ })).toBeVisible();
  await expect(page.getByTestId('scene-container')).toBeVisible();

  // 建立本地档案
  await page.getByLabel('档案昵称').fill('E2E');
  await page.getByRole('form', { name: '建立本地档案' }).getByRole('button').click();
  await expect(page.getByText('E2E')).toBeVisible();

  // 选中地块 → 收藏 → 列表星标 + 档案计数
  await page.getByRole('option').first().click();
  await expect(page.getByTestId('parcel-card')).toBeVisible();
  await page.getByRole('button', { name: '☆ 收藏' }).click();
  await expect(page.getByText('★ 1')).toBeVisible();
  await expect(page.getByLabel('已收藏').first()).toBeVisible();

  // URL 同步：选中后 hash 带 #p=
  await expect(page).toHaveURL(/#p=/);

  // 加入对比 → 对比面板出现
  await page.getByRole('button', { name: /加入对比/ }).click();
  await expect(page.getByTestId('compare-panel')).toBeVisible();
  await expect(page.getByTestId('compare-panel')).toContainText('宜居总分');

  // 体量试算：打开 → 拖楼层滑杆 → 数值联动
  await page.getByRole('button', { name: /体量试算/ }).click();
  const floors = page.getByRole('slider', { name: /楼层/ });
  await expect(page.getByTestId('massing-panel')).toBeVisible();
  await floors.fill('15');
  await expect(floors).toHaveValue('15');
  await expect(page.getByTestId('massing-panel')).toContainText('容积率');

  // 分享：链接展示且编码当前状态
  await page.getByRole('button', { name: /分享/ }).click();
  const shareInput = page.getByTestId('share-reveal').locator('input');
  await expect(shareInput).toHaveValue(/#p=.*/);

  // 仅收藏过滤：列表只剩 1 条
  await page.getByRole('button', { name: /仅收藏/ }).click();
  await expect(page.getByRole('option')).toHaveCount(1);
});

test('phase 5: share hash restores state on fresh load', async ({ page }) => {
  await page.goto('/#l=heat&f=park');
  await expect(page.getByRole('heading', { name: /EasyLand/ })).toBeVisible();
  // 图层与筛选从 hash 恢复
  await expect(page.getByRole('button', { name: '宜居热力' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: '绿地' })).toHaveAttribute('aria-pressed', 'true');
});
