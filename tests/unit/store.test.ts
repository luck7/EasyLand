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
      profile: null,
      favorites: [],
      favoritesOnly: false,
      compareIds: [],
      massing: null,
    });
    localStorage.clear(); // Phase 5 持久化隔离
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

  it('local profile: set persists, clear removes, favorites switch per profile', () => {
    const st = useEasyLandStore.getState();
    st.setProfile('小林');
    expect(useEasyLandStore.getState().profile?.name).toBe('小林');
    expect(localStorage.getItem('easyland:v1:profile')).toContain('小林');

    useEasyLandStore.getState().toggleFavorite('parcel-1');
    useEasyLandStore.getState().toggleFavorite('parcel-2');
    expect(useEasyLandStore.getState().favorites).toEqual(['parcel-1', 'parcel-2']);
    expect(localStorage.getItem('easyland:v1:fav:小林')).toContain('parcel-2');

    useEasyLandStore.getState().setProfile('访客');
    expect(useEasyLandStore.getState().favorites).toEqual([]);
    useEasyLandStore.getState().setProfile('小林');
    expect(useEasyLandStore.getState().favorites).toEqual(['parcel-1', 'parcel-2']);

    useEasyLandStore.getState().setProfile(null);
    expect(useEasyLandStore.getState().profile).toBeNull();
    expect(localStorage.getItem('easyland:v1:profile')).toBeNull();
  });

  it('toggleFavorite dedupes and toggles off', () => {
    useEasyLandStore.getState().toggleFavorite('p1');
    useEasyLandStore.getState().toggleFavorite('p1');
    expect(useEasyLandStore.getState().favorites).toEqual([]);
    useEasyLandStore.getState().toggleFavorite('p1');
    expect(useEasyLandStore.getState().favorites).toEqual(['p1']);
  });

  it('favoritesOnly is a plain toggle', () => {
    useEasyLandStore.getState().setFavoritesOnly(true);
    expect(useEasyLandStore.getState().favoritesOnly).toBe(true);
  });

  it('compare caps at 3 and supports remove/clear', () => {
    const st = useEasyLandStore.getState();
    st.toggleCompare('a');
    st.toggleCompare('b');
    st.toggleCompare('c');
    st.toggleCompare('d'); // 超限忽略
    expect(useEasyLandStore.getState().compareIds).toEqual(['a', 'b', 'c']);
    st.toggleCompare('a');
    expect(useEasyLandStore.getState().compareIds).toEqual(['b', 'c']);
    st.toggleCompare('d');
    expect(useEasyLandStore.getState().compareIds).toEqual(['b', 'c', 'd']);
    useEasyLandStore.getState().clearCompare();
    expect(useEasyLandStore.getState().compareIds).toEqual([]);
  });

  it('massing: init/update clamps; selection change closes, same selection keeps', () => {
    const st = useEasyLandStore.getState();
    st.selectParcel('parcel-1');
    st.initMassing('parcel-1');
    expect(useEasyLandStore.getState().massing).toMatchObject({
      parcelId: 'parcel-1',
      coverageRatio: 0.35,
      floors: 6,
    });

    useEasyLandStore.getState().updateMassing({ floors: 999, coverageRatio: 0.9 });
    expect(useEasyLandStore.getState().massing!.floors).toBe(30);
    expect(useEasyLandStore.getState().massing!.coverageRatio).toBe(0.6);

    useEasyLandStore.getState().selectParcel('parcel-1'); // 同地块保留
    expect(useEasyLandStore.getState().massing).not.toBeNull();
    useEasyLandStore.getState().selectParcel('parcel-2'); // 换地块收起
    expect(useEasyLandStore.getState().massing).toBeNull();
    expect(() => useEasyLandStore.getState().updateMassing({ floors: 3 })).not.toThrow();
    useEasyLandStore.getState().initMassing('parcel-2');
    useEasyLandStore.getState().closeMassing();
    expect(useEasyLandStore.getState().massing).toBeNull();
  });
});
