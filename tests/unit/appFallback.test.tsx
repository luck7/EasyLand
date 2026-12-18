import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// WebGL 不可用 → 降级提示 + 列表仍可用（Phase 4：降级路径覆盖）
vi.mock('../../src/utils/webgl', () => ({ isWebGLAvailable: () => false }));
vi.mock('../../src/three/SceneManager', () => ({ SceneManager: class {} }));

import App from '../../src/App';

describe('App WebGL fallback', () => {
  it('shows fallback guidance instead of the 3D scene, list stays usable', async () => {
    render(<App />);
    expect(screen.getByTestId('webgl-fallback')).toBeInTheDocument();
    expect(screen.getByText(/不支持 WebGL/)).toBeInTheDocument();
    // 不显示 3D 加载遮罩（不会永远“加载中”）
    expect(screen.queryByText('正在加载场景…')).not.toBeInTheDocument();
    // 列表作为等价视图仍渲染
    await screen.findByRole('listbox', { name: '地块列表' }, { timeout: 3000 });
  });
});
