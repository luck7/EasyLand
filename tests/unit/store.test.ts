import { beforeEach, describe, expect, it } from 'vitest';
import { useEasyLandStore } from '../../src/state/store';
import { mockBuildings, mockDistrict } from '../../src/data/mockData';

describe('useEasyLandStore', () => {
  beforeEach(() => {
    useEasyLandStore.setState({
      district: null,
      buildings: [],
      parcelsById: {},
      buildingsPerParcel: {},
      loading: true,
      error: null,
      selectedParcelId: null,
      layer: 'landUse',
    });
  });

  it('defaults to landUse layer and no selection', () => {
    const s = useEasyLandStore.getState();
    expect(s.layer).toBe('landUse');
    expect(s.selectedParcelId).toBeNull();
    expect(s.loading).toBe(true);
  });

  it('setData indexes parcels and counts buildings per parcel', () => {
    useEasyLandStore.getState().setData(mockDistrict, mockBuildings);
    const s = useEasyLandStore.getState();
    expect(Object.keys(s.parcelsById)).toHaveLength(20);
    const total = Object.values(s.buildingsPerParcel).reduce((a, b) => a + b, 0);
    expect(total).toBe(mockBuildings.length);
    expect(s.error).toBeNull();
  });

  it('selects and clears a parcel', () => {
    useEasyLandStore.getState().selectParcel('p1');
    expect(useEasyLandStore.getState().selectedParcelId).toBe('p1');
    useEasyLandStore.getState().selectParcel(null);
    expect(useEasyLandStore.getState().selectedParcelId).toBeNull();
  });

  it('switches layer', () => {
    useEasyLandStore.getState().setLayer('transport');
    expect(useEasyLandStore.getState().layer).toBe('transport');
  });

  it('setLoading / setError', () => {
    useEasyLandStore.getState().setLoading(false);
    expect(useEasyLandStore.getState().loading).toBe(false);
    useEasyLandStore.getState().setError('boom');
    expect(useEasyLandStore.getState().error).toBe('boom');
    expect(useEasyLandStore.getState().loading).toBe(false);
  });
});
