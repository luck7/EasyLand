import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LayerPanel } from '../../src/ui/LayerPanel';
import { ParcelInfoCard } from '../../src/ui/ParcelInfoCard';
import { mockParcels } from '../../src/data/mockData';

describe('LayerPanel', () => {
  it('renders four layer buttons and a legend', () => {
    render(<LayerPanel layer="landUse" onLayerChange={() => {}} />);
    expect(screen.getByRole('button', { name: '地块用途' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '交通可达' })).toBeInTheDocument();
    expect(screen.getByText('图例')).toBeInTheDocument();
    expect(screen.getByText('居住')).toBeInTheDocument();
  });

  it('marks the active layer and reports clicks', () => {
    const onChange = vi.fn();
    render(<LayerPanel layer="transport" onLayerChange={onChange} />);
    const active = screen.getByRole('button', { name: '交通可达' });
    expect(active).toHaveClass('active');
    fireEvent.click(screen.getByRole('button', { name: '地形高程' }));
    expect(onChange).toHaveBeenCalledWith('elevation');
  });
});

describe('ParcelInfoCard', () => {
  it('shows placeholder when nothing is selected', () => {
    render(<ParcelInfoCard parcel={null} buildingCount={0} onClear={() => {}} />);
    expect(screen.getByText(/点击场景中的任意地块/)).toBeInTheDocument();
  });

  it('shows parcel details and clears selection', () => {
    const onClear = vi.fn();
    const parcel = mockParcels[0]!;
    render(<ParcelInfoCard parcel={parcel} buildingCount={13} onClear={onClear} />);
    expect(screen.getByTestId('parcel-card')).toHaveTextContent(parcel.name);
    expect(screen.getByText(`${parcel.livabilityScore} / 100`)).toBeInTheDocument();
    expect(screen.getByText('13 栋')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '取消选中' }));
    expect(onClear).toHaveBeenCalled();
  });
});
