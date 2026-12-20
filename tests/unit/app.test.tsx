import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

// jsdom 无 WebGL：模拟检测通过 + 场景桩（否则 WebGLRenderer 构造会抛错）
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

describe('App integration', () => {
  it('shows loading overlay initially, then clears it once data arrives', async () => {
    render(<App />);
    // 初始：加载中遮罩可见
    expect(screen.getByText('正在加载场景…')).toBeInTheDocument();
    // 数据到达后遮罩必须消失（回归：setData 曾不清除 loading 导致遮罩永驻 + 吞掉指针事件）
    await waitFor(() => expect(screen.queryByText('正在加载场景…')).not.toBeInTheDocument(), {
      timeout: 3000,
    });
    expect(screen.getByText('晴川里')).toBeInTheDocument();
    expect(screen.queryByText(/加载失败/)).not.toBeInTheDocument();
  });

  it('renders toolbar, list and legend after load', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('晴川里')).toBeInTheDocument(), { timeout: 3000 });
    expect(screen.getByRole('toolbar', { name: '图层切换' })).toBeInTheDocument();
    expect(screen.getByLabelText('搜索地块')).toBeInTheDocument();
    expect(screen.getByText(/地块列表/)).toBeInTheDocument();
  });
});
