import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

/**
 * Phase 5 关键路径（jsdom 集成）：
 * 建档 → 收藏 → 分享链接 → hash 恢复 → 对比 → 体量试算 → 导出降级。
 * 与 e2e 互补（沙箱无法跑浏览器；CI e2e 覆盖真实浏览器路径）。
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
import { useEasyLandStore } from '../../src/state/store';

function resetStore() {
  useEasyLandStore.setState({
    profile: null,
    favorites: [],
    favoritesOnly: false,
    compareIds: [],
    massing: null,
    selectedParcelId: null,
    layer: 'landUse',
    search: '',
    landUseFilter: 'all',
  });
  localStorage.clear();
}

async function renderLoaded() {
  render(<App />);
  await waitFor(() => expect(screen.getByText('晴川里')).toBeInTheDocument(), { timeout: 3000 });
}

beforeEach(() => {
  history.replaceState(null, '', window.location.pathname);
  resetStore();
});

describe('Phase 5 flow', () => {
  it('profile → favorite → star visible + export/report degrade gracefully', async () => {
    await renderLoaded();

    // 建档
    fireEvent.change(screen.getByLabelText('档案昵称'), { target: { value: '小林' } });
    fireEvent.submit(screen.getByRole('form', { name: '建立本地档案' }));
    expect(screen.getByText('小林')).toBeInTheDocument();

    // 选中 + 收藏 → 列表星标 + 档案计数
    const first = screen.getAllByRole('option')[0]!;
    fireEvent.click(first);
    await waitFor(() => expect(screen.getByTestId('parcel-card')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '☆ 收藏' }));
    await waitFor(() => expect(screen.getByText('★ 1')).toBeInTheDocument());
    expect(screen.getAllByLabelText('已收藏').length).toBeGreaterThan(0);

    // 分享 → 链接展示（jsdom 无剪贴板 → 手动复制提示）
    fireEvent.click(screen.getByRole('button', { name: /分享/ }));
    const reveal = await screen.findByTestId('share-reveal');
    const input = reveal.querySelector('input')!;
    expect(input.value).toMatch(/#p=parcel-\d+/); // 默认 layer/filter/search 省略不写
    expect(input.value).not.toContain('undefined');

    // 导出报告 PNG：jsdom 无 2D 画布 → 降级提示而非崩溃
    fireEvent.click(screen.getByRole('button', { name: '报告图片' }));
    await waitFor(() => expect(screen.getByText(/环境不支持图片画布/)).toBeInTheDocument());

    // 场景截图：mock 返回 null → 失败提示而非崩溃；打印走 window.print（jsdom 不实现但不抛到测试）
    fireEvent.click(screen.getByRole('button', { name: '场景截图' }));
    await waitFor(() => expect(screen.getByText(/截图失败/)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '打印/PDF' }));
  });

  it('compare up to 3 and massing panel drives results', async () => {
    await renderLoaded();
    const options = screen.getAllByRole('option');

    // 加入对比 2 块 → 面板出现
    fireEvent.click(options[0]!);
    await waitFor(() => expect(screen.getByTestId('parcel-card')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /加入对比/ }));
    fireEvent.click(options[1]!);
    await waitFor(() => expect(screen.getByTestId('parcel-card')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /加入对比/ }));
    await waitFor(() => expect(screen.getByTestId('compare-panel')).toBeInTheDocument());
    expect(screen.getByTestId('compare-panel')).toHaveTextContent('宜居总分');

    // 体量试算：打开 → 拖楼层 → 结果刷新
    fireEvent.click(screen.getByRole('button', { name: /体量试算/ }));
    const panel = await screen.findByTestId('massing-panel');
    expect(panel).toHaveTextContent('容积率');
    fireEvent.change(screen.getByRole('slider', { name: /楼层/ }), { target: { value: '20' } });
    await waitFor(() => expect(screen.getByRole('slider', { name: /楼层/ })).toHaveValue('20'));

    // 移出对比 → 面板仍显示其余 1 块；清空 → 收起
    fireEvent.click(screen.getAllByRole('button', { name: /移出对比/ })[0]!);
    await waitFor(() => expect(screen.getByTestId('compare-panel')).toHaveTextContent('1 / 3'));
    fireEvent.click(screen.getByRole('button', { name: '清空对比' }));
    await waitFor(() => expect(screen.queryByTestId('compare-panel')).not.toBeInTheDocument());
  });

  it('restores layer/filter/selection from share hash', async () => {
    history.replaceState(null, '', `${window.location.pathname}#p=parcel-4&l=heat&f=park`);
    await renderLoaded();

    // 图层与筛选恢复
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '宜居热力' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(screen.getByRole('button', { name: '绿地' })).toHaveAttribute('aria-pressed', 'true');
    // 选中恢复 → 详情卡片出现
    await waitFor(() => expect(screen.getByTestId('parcel-card')).toBeInTheDocument());
    expect(screen.getByTestId('parcel-card')).toHaveTextContent('地块 5 号');
  });

  it('URL sync writes state hash and clears when default', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: '等时圈' }));
    await waitFor(() => expect(window.location.hash).toContain('l=isochrone'));
    fireEvent.click(screen.getByRole('button', { name: '地块用途' }));
    await waitFor(() => expect(window.location.hash).not.toContain('l=isochrone'));
  });

  it('favorites-only chip filters the list', async () => {
    await renderLoaded();
    const first = screen.getAllByRole('option')[0]!;
    fireEvent.click(first);
    await waitFor(() => expect(screen.getByTestId('parcel-card')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '☆ 收藏' }));
    await waitFor(() => expect(screen.getAllByLabelText('已收藏')).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: /仅收藏/ }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /仅收藏/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});
