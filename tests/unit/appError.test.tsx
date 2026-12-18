import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// 数据源抛错 → 加载失败遮罩 + aria-live 播报（Phase 4：错误路径覆盖）
vi.mock('../../src/utils/webgl', () => ({ isWebGLAvailable: () => true }));
vi.mock('../../src/three/SceneManager', () => ({
  SceneManager: class {
    setSelectedParcel() {}
    setHoveredParcel() {}
    setLayerMode() {}
    setFilteredOut() {}
    setBasemap() {}
    focusParcel() {}
    dispose() {}
  },
}));
vi.mock('../../src/data/dataSource', () => ({
  createDataSource: () => ({
    getDistricts: async () => {
      throw new Error('ECONNREFUSED 数据服务不可达');
    },
    getBuildings: async () => [],
  }),
}));

import App from '../../src/App';

describe('App error path', () => {
  it('shows failure overlay and polite status message', async () => {
    render(<App />);
    // 遮罩 + aria-live 播报均含「加载失败」→ 断言数量
    await waitFor(() => expect(screen.getAllByText(/加载失败/).length).toBeGreaterThanOrEqual(2), {
      timeout: 3000,
    });
    expect(screen.getAllByText(/ECONNREFUSED/).length).toBeGreaterThanOrEqual(2); // 遮罩 + 播报
    expect(screen.getByRole('status')).toHaveTextContent('加载失败'); // 播报区
    // 加载遮罩必须结束（loading:false 由 setError 保证）
    expect(screen.queryByText('正在加载场景…')).not.toBeInTheDocument();
  });
});
