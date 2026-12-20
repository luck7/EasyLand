import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from '../../src/ui/Toolbar';
import { Legend } from '../../src/ui/Legend';
import { ParcelList } from '../../src/ui/ParcelList';
import { ParcelInfoCard } from '../../src/ui/ParcelInfoCard';
import { mockParcels } from '../../src/data/mockData';
import { ProfileBar } from '../../src/ui/ProfileBar';
import { MassingPanel } from '../../src/ui/MassingPanel';
import { ComparePanel } from '../../src/ui/ComparePanel';
import { ExportMenu } from '../../src/ui/ExportMenu';

describe('Toolbar', () => {
  const base = {
    showBasemap: false,
    basemapAvailable: true,
    onBasemapToggle: vi.fn(),
  };

  it('renders six layer buttons and reports clicks', () => {
    const onChange = vi.fn();
    render(<Toolbar layer="landUse" onLayerChange={onChange} {...base} />);
    expect(screen.getByRole('button', { name: '地块用途' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '交通可达' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '宜居热力' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '等时圈' })).toBeInTheDocument();
    const active = screen.getByRole('button', { name: '地块用途' });
    expect(active).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: '地形高程' }));
    expect(onChange).toHaveBeenCalledWith('elevation');
  });

  it('toggles basemap and disables it when URL is not configured', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <Toolbar layer="landUse" onLayerChange={() => {}} {...base} onBasemapToggle={onToggle} />,
    );
    fireEvent.click(screen.getByRole('button', { name: '底图' }));
    expect(onToggle).toHaveBeenCalledWith(true);

    rerender(
      <Toolbar
        layer="landUse"
        onLayerChange={() => {}}
        {...base}
        basemapAvailable={false}
        onBasemapToggle={onToggle}
      />,
    );
    expect(screen.getByRole('button', { name: '底图' })).toBeDisabled();
  });
});

describe('Legend', () => {
  it('shows land-use swatches for landUse layer', () => {
    render(<Legend layer="landUse" parcels={mockParcels} />);
    expect(screen.getByText('居住')).toBeInTheDocument();
    expect(screen.getByText('医疗')).toBeInTheDocument();
  });

  it('shows a gradient with min/max for elevation layer', () => {
    render(<Legend layer="elevation" parcels={mockParcels} />);
    expect(screen.getByText(/高程/)).toBeInTheDocument();
    expect(screen.getAllByText(/m$/).length).toBeGreaterThanOrEqual(2); // min + max labels
    expect(document.querySelector('.gradient-bar')).not.toBeNull();
  });

  it('shows score range for amenity layer', () => {
    render(<Legend layer="amenity" parcels={mockParcels} />);
    expect(screen.getByText('0 分')).toBeInTheDocument();
    expect(screen.getByText('100 分')).toBeInTheDocument();
  });

  it('shows model score range for heat layer', () => {
    const scores = Object.fromEntries(
      mockParcels.map((p) => [p.id, { total: 61, components: [] }]),
    );
    render(<Legend layer="heat" parcels={mockParcels} scores={scores} />);
    expect(screen.getByText(/宜居热力/)).toBeInTheDocument();
    expect(screen.getAllByText('61 分').length).toBeGreaterThan(0); // min/max 相同文本
    expect(document.querySelector('.gradient-bar')).not.toBeNull();
  });

  it('shows isochrone bands', () => {
    render(<Legend layer="isochrone" parcels={mockParcels} />);
    expect(screen.getByText(/步行等时圈/)).toBeInTheDocument();
    expect(screen.getByText(/约 1 分钟/)).toBeInTheDocument();
    expect(screen.getByText(/约 3 分钟/)).toBeInTheDocument();
  });
});

describe('ParcelList', () => {
  const baseProps = {
    totalCount: 20,
    selectedId: null,
    search: '',
    landUseFilter: 'all' as const,
    availableUses: ['residential', 'park'] as const,
    onSearch: vi.fn(),
    onFilterChange: vi.fn(),
    onHover: vi.fn(),
    onSelect: vi.fn(),
  };

  it('renders filtered parcels with count', () => {
    render(<ParcelList {...baseProps} parcels={mockParcels.slice(0, 5)} />);
    expect(screen.getByText('5 / 20')).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(5); // role=option（listbox 模式）
  });

  it('emits select and hover events', () => {
    const onSelect = vi.fn();
    const onHover = vi.fn();
    render(
      <ParcelList
        {...baseProps}
        parcels={mockParcels.slice(0, 3)}
        onSelect={onSelect}
        onHover={onHover}
      />,
    );
    const item = screen.getAllByRole('option')[0]!;
    fireEvent.click(item);
    expect(onSelect).toHaveBeenCalledWith(mockParcels[0]!.id);
    fireEvent.mouseEnter(item);
    expect(onHover).toHaveBeenCalledWith(mockParcels[0]!.id);
    fireEvent.mouseLeave(item);
    expect(onHover).toHaveBeenCalledWith(null);
  });

  it('shows empty state with clear-filter action', () => {
    const onSearch = vi.fn();
    const onFilterChange = vi.fn();
    render(
      <ParcelList
        {...baseProps}
        parcels={[]}
        search="zzz"
        onSearch={onSearch}
        onFilterChange={onFilterChange}
      />,
    );
    expect(screen.getByTestId('list-empty')).toHaveTextContent('无匹配地块');
    fireEvent.click(screen.getByRole('button', { name: '清除筛选' }));
    expect(onSearch).toHaveBeenCalledWith('');
    expect(onFilterChange).toHaveBeenCalledWith('all');
  });
});

describe('ParcelInfoCard', () => {
  it('shows placeholder when nothing is selected', () => {
    render(<ParcelInfoCard parcel={null} buildingCount={0} amenities={[]} onClear={() => {}} />);
    expect(screen.getByText(/点击场景或列表中的地块/)).toBeInTheDocument();
  });

  it('shows parcel details, amenities and clears selection', () => {
    const onClear = vi.fn();
    const parcel = mockParcels[0]!;
    const amenities = [
      { parcelId: 'parcel-7', name: '柳影公园', landUse: 'park' as const, distanceM: 240 },
    ];
    render(
      <ParcelInfoCard parcel={parcel} buildingCount={13} amenities={amenities} onClear={onClear} />,
    );
    expect(screen.getByTestId('parcel-card')).toHaveTextContent(parcel.name);
    expect(screen.getByText(`${parcel.livabilityScore} / 100`)).toBeInTheDocument(); // 无模型 → 回退
    expect(screen.getByText('13 栋')).toBeInTheDocument();
    expect(screen.getByTestId('amenity-list')).toHaveTextContent('柳影公园');
    expect(screen.getByText('绿地 · 240 m')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '取消选中' }));
    expect(onClear).toHaveBeenCalled();
  });

  it('shows explainable score breakdown when model score is given', () => {
    const parcel = mockParcels[0]!;
    const score = {
      total: 72,
      components: [
        {
          key: 'amenity' as const,
          label: '配套距离',
          score: 80,
          weight: 0.4,
          contribution: 32,
          detail: '周边 4 个设施平均 120 m',
        },
        {
          key: 'transport' as const,
          label: '交通可达',
          score: 70,
          weight: 0.3,
          contribution: 21,
          detail: '最近地铁站 200 m',
        },
        {
          key: 'green' as const,
          label: '绿化覆盖',
          score: 63,
          weight: 0.3,
          contribution: 19,
          detail: '最近公园 240 m',
        },
      ],
    };
    render(
      <ParcelInfoCard
        parcel={parcel}
        buildingCount={5}
        amenities={[]}
        score={score}
        onClear={() => {}}
      />,
    );
    expect(screen.getByText('72 / 100')).toBeInTheDocument();
    const breakdown = screen.getByTestId('score-breakdown');
    expect(breakdown).toHaveTextContent('配套距离');
    expect(breakdown).toHaveTextContent('交通可达');
    expect(breakdown).toHaveTextContent('绿化覆盖');
    expect(breakdown).toHaveTextContent('80 × 0.4');
    expect(breakdown.querySelector('.score-row')!.getAttribute('title')).toContain(
      '周边 4 个设施平均 120 m',
    );
  });
});

describe('ProfileBar (local profile)', () => {
  it('creates profile via form and shows name + favorite count', () => {
    const onSet = vi.fn();
    const { rerender } = render(
      <ProfileBar
        profile={null}
        favoriteCount={0}
        onSetProfile={onSet}
        onClearProfile={() => {}}
      />,
    );
    const input = screen.getByLabelText('档案昵称');
    fireEvent.change(input, { target: { value: '小林' } });
    fireEvent.submit(screen.getByRole('form', { name: '建立本地档案' }));
    expect(onSet).toHaveBeenCalledWith('小林');

    rerender(
      <ProfileBar
        profile={{ name: '小林' }}
        favoriteCount={3}
        onSetProfile={onSet}
        onClearProfile={() => {}}
      />,
    );
    expect(screen.getByText('小林')).toBeInTheDocument();
    expect(screen.getByText('★ 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '退出' }));
  });
});

describe('MassingPanel (体量试算)', () => {
  const parcel = mockParcels[0]!;
  const massing = { parcelId: parcel.id, coverageRatio: 0.35, floors: 6 };

  it('renders computed results and emits slider changes', () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    render(
      <MassingPanel parcel={parcel} massing={massing} onChange={onChange} onClose={onClose} />,
    );
    expect(screen.getByTestId('massing-panel')).toHaveTextContent('容积率');
    const floorsSlider = screen.getByRole('slider', { name: /楼层/ });
    const coverageSlider = screen.getByRole('slider', { name: /建筑密度/ });
    expect(floorsSlider).toBeInTheDocument();

    fireEvent.change(coverageSlider, { target: { value: '0.5' } });
    expect(onChange).toHaveBeenCalledWith({ coverageRatio: 0.5 });
    fireEvent.change(floorsSlider, { target: { value: '12' } });
    expect(onChange).toHaveBeenCalledWith({ floors: 12 });

    fireEvent.click(screen.getByRole('button', { name: '收起' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('shows non-residential population as dash', () => {
    const commercial = mockParcels.find((p) => p.landUse === 'commercial')!;
    render(
      <MassingPanel
        parcel={commercial}
        massing={{ parcelId: commercial.id, coverageRatio: 0.4, floors: 4 }}
        onChange={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.getByTestId('massing-panel')).toHaveTextContent('非住宅');
  });
});

describe('ComparePanel (方案对比)', () => {
  const items = [
    {
      id: 'p1',
      name: 'A 地块',
      landUse: 'residential' as const,
      score: 70,
      components: [{ label: '配套距离', score: 80, weight: 0.4, contribution: 32 }],
      areaSqm: 2000,
      buildingCount: 10,
      amenityCount: 3,
      elevationM: 8,
    },
    {
      id: 'p2',
      name: 'B 地块',
      landUse: 'park' as const,
      score: 90,
      components: [{ label: '配套距离', score: 60, weight: 0.4, contribution: 24 }],
      areaSqm: 3000,
      buildingCount: 0,
      amenityCount: 5,
      elevationM: 6,
    },
  ];

  it('renders metric table, highlights best score, emits remove/clear/select', () => {
    const onRemove = vi.fn();
    const onClear = vi.fn();
    const onSelect = vi.fn();
    render(
      <ComparePanel items={items} onRemove={onRemove} onClear={onClear} onSelect={onSelect} />,
    );

    expect(screen.getByTestId('compare-panel')).toHaveTextContent('宜居总分');
    expect(screen.getByText('80 × 0.4 = 32')).toBeInTheDocument();
    // 最高分列高亮
    const bestHeaders = document.querySelectorAll('thead th.best');
    expect(bestHeaders).toHaveLength(1);
    expect(bestHeaders[0]).toHaveTextContent('B 地块');

    fireEvent.click(screen.getByRole('button', { name: 'B 地块' }));
    expect(onSelect).toHaveBeenCalledWith('p2');
    fireEvent.click(screen.getByRole('button', { name: '移出对比 B 地块' }));
    expect(onRemove).toHaveBeenCalledWith('p2');
    fireEvent.click(screen.getByRole('button', { name: '清空对比' }));
    expect(onClear).toHaveBeenCalled();
  });

  it('returns null with no items and hints with single item', () => {
    const { rerender } = render(
      <ComparePanel items={[]} onRemove={() => {}} onClear={() => {}} onSelect={() => {}} />,
    );
    expect(screen.queryByTestId('compare-panel')).not.toBeInTheDocument();
    rerender(
      <ComparePanel
        items={[items[0]!]}
        onRemove={() => {}}
        onClear={() => {}}
        onSelect={() => {}}
      />,
    );
    expect(screen.getByTestId('compare-panel')).toHaveTextContent('再从详情卡片');
  });
});

describe('ExportMenu', () => {
  it('disables unavailable actions and reports status', () => {
    const noop = vi.fn();
    render(
      <ExportMenu
        canSceneShot={false}
        canReport={true}
        status="报告图片已导出"
        onExportReportPng={noop}
        onExportSceneShot={noop}
        onPrint={noop}
      />,
    );
    expect(screen.getByRole('button', { name: '报告图片' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '场景截图' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '打印/PDF' })).toBeEnabled();
    expect(screen.getByRole('status')).toHaveTextContent('报告图片已导出');
    fireEvent.click(screen.getByRole('button', { name: '报告图片' }));
    expect(noop).toHaveBeenCalled();
  });
});
