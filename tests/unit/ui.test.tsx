import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from '../../src/ui/Toolbar';
import { Legend } from '../../src/ui/Legend';
import { ParcelList } from '../../src/ui/ParcelList';
import { ParcelInfoCard } from '../../src/ui/ParcelInfoCard';
import { mockParcels } from '../../src/data/mockData';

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
