import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

/**
 * E2E 关键路径替代（Phase 4 #3）：沙箱无法安装 Playwright 浏览器（CDN 不可达），
 * 关键路径以 jsdom 集成测试全量覆盖：加载 → 拾取(列表) → 面板 → 图层切换 → 键盘。
 * 真实浏览器 E2E 见 tests/e2e/criticalPath.spec.ts（CI 运行）。
 */
vi.mock('../../src/utils/webgl', () => ({ isWebGLAvailable: () => true }));
vi.mock('../../src/three/SceneManager', () => ({
  SceneManager: class {
    setSelectedParcel() {}
    setHoveredParcel() {}
    setLayerMode() {}
    setFilteredOut() {}
    setBasemap() {}
    setMassingPreview() {}
    captureScreenshot() {
      return null;
    }
    focusParcel() {}
    dispose() {}
  },
}));

import App from '../../src/App';

async function renderLoaded() {
  render(<App />);
  await waitFor(() => expect(screen.getByText('晴川里')).toBeInTheDocument(), { timeout: 3000 });
}

describe('critical path: load → pick → panel → layers', () => {
  it('loads, shows list, selects a parcel and reveals explainable score breakdown', async () => {
    await renderLoaded();

    // 列表可见（等价视图）
    const list = screen.getByRole('listbox', { name: '地块列表' });
    expect(list).toBeInTheDocument();
    const items = within_getOptions(list);
    expect(items.length).toBeGreaterThan(0);

    // 拾取：点击列表第一项（等价于 3D 点击，SceneManager 被 mock）
    fireEvent.click(items[0]!);
    await waitFor(() => expect(items[0]).toHaveAttribute('aria-selected', 'true'));

    // 面板：地块详情 + 评分分项（ROADMAP 验收：评分可解释）
    expect(screen.getByTestId('parcel-card')).toBeInTheDocument();
    const breakdown = screen.getByTestId('score-breakdown');
    expect(breakdown).toHaveTextContent('配套距离');
    expect(breakdown).toHaveTextContent('交通可达');
    expect(breakdown).toHaveTextContent('绿化覆盖');
  });

  it('switches layers via toolbar clicks and keeps aria-pressed in sync', async () => {
    await renderLoaded();

    const heatBtn = screen.getByRole('button', { name: '宜居热力' });
    expect(heatBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(heatBtn);
    await waitFor(() => expect(heatBtn).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByRole('button', { name: '地块用途' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    // 图例随图层变化（图例标题含热力注记，避开同名按钮）
    expect(screen.getByRole('heading', { name: /宜居热力/ })).toBeInTheDocument();

    // 等时圈图例
    fireEvent.click(screen.getByRole('button', { name: '等时圈' }));
    await waitFor(() => expect(screen.getByText(/步行等时圈/)).toBeInTheDocument());
  });

  it('supports keyboard: 1–6 switch layers, Esc clears selection', async () => {
    await renderLoaded();

    // 快捷键 5 → 热力
    fireEvent.keyDown(window, { key: '5' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '宜居热力' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );

    // 选中一项后 Esc 取消
    const items = within_getOptions(screen.getByRole('listbox', { name: '地块列表' }));
    fireEvent.click(items[0]!);
    await waitFor(() => expect(items[0]).toHaveAttribute('aria-selected', 'true'));
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(items[0]).toHaveAttribute('aria-selected', 'false'));
    expect(screen.queryByTestId('parcel-card')).not.toBeInTheDocument();
  });

  it('filters to empty state and recovers via clear', async () => {
    await renderLoaded();
    const search = screen.getByLabelText('搜索地块');
    fireEvent.change(search, { target: { value: '不存在的地块名xyz' } });
    await waitFor(() => expect(screen.getByTestId('list-empty')).toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('0 /'); // aria-live 播报结果数
    fireEvent.click(screen.getByRole('button', { name: '清除筛选' }));
    await waitFor(() => expect(screen.queryByTestId('list-empty')).not.toBeInTheDocument());
  });
});

/** 取 listbox 的 option 项（jsdom 无原生 role 查询辅助） */
function within_getOptions(list: HTMLElement): HTMLElement[] {
  return Array.from(list.querySelectorAll('[role="option"]'));
}
