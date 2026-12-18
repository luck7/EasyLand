import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from '../../src/ui/Toolbar';
import { Legend } from '../../src/ui/Legend';
import { ParcelList } from '../../src/ui/ParcelList';
import { ParcelInfoCard } from '../../src/ui/ParcelInfoCard';
import { mockParcels } from '../../src/data/mockData';

describe('Toolbar', () => {
  it('renders four layer buttons and reports clicks', () => {
    const onChange = vi.fn();
    render(<Toolbar layer="landUse" onLayerChange={onChange} />);
    expect(screen.getByRole('button', { name: '地块用途' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '交通可达' })).toBeInTheDocument();
    const active = screen.getByRole('button', { name: '地块用途' });
    expect(active).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: '地形高程' }));
    expect(onChange).toHaveBeenCalledWith('elevation');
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
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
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
    const item = screen.getAllByRole('listitem')[0]!;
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
    expect(screen.getByText(`${parcel.livabilityScore} / 100`)).toBeInTheDocument();
    expect(screen.getByText('13 栋')).toBeInTheDocument();
    expect(screen.getByTestId('amenity-list')).toHaveTextContent('柳影公园');
    expect(screen.getByText('绿地 · 240 m')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '取消选中' }));
    expect(onClear).toHaveBeenCalled();
  });
});
