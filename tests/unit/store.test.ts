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
      amenitiesByParcel: {},
      scoresByParcel: {},
      loading: true,
      error: null,
      selectedParcelId: null,
      hoveredParcelId: null,
      layer: 'landUse',
      search: '',
      landUseFilter: 'all',
      showBasemap: false,
    });
  });

  it('defaults to landUse layer, no selection, empty filter', () => {
    const s = useEasyLandStore.getState();
    expect(s.layer).toBe('landUse');
    expect(s.selectedParcelId).toBeNull();
    expect(s.hoveredParcelId).toBeNull();
    expect(s.search).toBe('');
    expect(s.landUseFilter).toBe('all');
    expect(s.loading).toBe(true);
  });

  it('setData indexes parcels, counts buildings and computes amenities', () => {
    useEasyLandStore.getState().setData(mockDistrict, mockBuildings);
    const s = useEasyLandStore.getState();
    expect(Object.keys(s.parcelsById)).toHaveLength(20);
    const total = Object.values(s.buildingsPerParcel).reduce((a, b) => a + b, 0);
    expect(total).toBe(mockBuildings.length);
    expect(Object.keys(s.amenitiesByParcel)).toHaveLength(20);
    expect(Object.keys(s.scoresByParcel)).toHaveLength(20); // 评分模型 v1
    expect(s.scoresByParcel['parcel-0']!.components).toHaveLength(3);
    expect(s.error).toBeNull();
  });

  it('setData clears loading (regression: loading overlay used to stick forever)', () => {
    expect(useEasyLandStore.getState().loading).toBe(true); // initial
    useEasyLandStore.getState().setData(mockDistrict, mockBuildings);
    expect(useEasyLandStore.getState().loading).toBe(false);
  });

  it('selects and clears a parcel', () => {
    useEasyLandStore.getState().selectParcel('p1');
    expect(useEasyLandStore.getState().selectedParcelId).toBe('p1');
    useEasyLandStore.getState().selectParcel(null);
    expect(useEasyLandStore.getState().selectedParcelId).toBeNull();
  });

  it('setHovered ignores duplicate values (prevents scene<->list loops)', () => {
    let notified = 0;
    const unsub = useEasyLandStore.subscribe(() => notified++);
    useEasyLandStore.getState().setHovered('p1');
    const after = notified;
    useEasyLandStore.getState().setHovered('p1'); // same value → no notify
    expect(notified).toBe(after);
    useEasyLandStore.getState().setHovered(null);
    expect(notified).toBeGreaterThan(after);
    unsub();
  });

  it('toggles basemap', () => {
    useEasyLandStore.getState().setBasemap(true);
    expect(useEasyLandStore.getState().showBasemap).toBe(true);
    useEasyLandStore.getState().setBasemap(false);
    expect(useEasyLandStore.getState().showBasemap).toBe(false);
  });

  it('switches layer, search and land-use filter', () => {
    const s = useEasyLandStore.getState();
    s.setLayer('transport');
    s.setSearch('公园');
    s.setLandUseFilter('park');
    const after = useEasyLandStore.getState();
    expect(after.layer).toBe('transport');
    expect(after.search).toBe('公园');
    expect(after.landUseFilter).toBe('park');
  });

  it('setLoading / setError', () => {
    useEasyLandStore.getState().setLoading(false);
    expect(useEasyLandStore.getState().loading).toBe(false);
    useEasyLandStore.getState().setError('boom');
    expect(useEasyLandStore.getState().error).toBe('boom');
    expect(useEasyLandStore.getState().loading).toBe(false);
  });
});
