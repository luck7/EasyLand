import { create } from 'zustand';
import type { AmenityRef } from '../data/amenities';
import { computeAmenities } from '../data/amenities';
import type { Building, District, LandParcel, LandUse } from '../data/types';
import type { LayerMode } from '../three/colors';

/**
 * 全局 UI 状态：数据索引、选中/悬停、图层、搜索筛选。
 * 场景与面板均为派生视图；选中/悬停通过本 store 双向同步。
 */

export type LayerName = LayerMode;

interface EasyLandState {
  // 数据
  district: District | null;
  buildings: Building[];
  parcelsById: Record<string, LandParcel>;
  buildingsPerParcel: Record<string, number>;
  amenitiesByParcel: Record<string, AmenityRef[]>;
  loading: boolean;
  error: string | null;
  // 交互
  selectedParcelId: string | null;
  hoveredParcelId: string | null;
  layer: LayerName;
  search: string;
  landUseFilter: LandUse | 'all';
  // actions
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setData: (district: District, buildings: Building[]) => void;
  selectParcel: (id: string | null) => void;
  setHovered: (id: string | null) => void;
  setLayer: (layer: LayerName) => void;
  setSearch: (search: string) => void;
  setLandUseFilter: (filter: LandUse | 'all') => void;
}

export const useEasyLandStore = create<EasyLandState>((set, get) => ({
  district: null,
  buildings: [],
  parcelsById: {},
  buildingsPerParcel: {},
  amenitiesByParcel: {},
  loading: true,
  error: null,
  selectedParcelId: null,
  hoveredParcelId: null,
  layer: 'landUse',
  search: '',
  landUseFilter: 'all',
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),
  setData: (district, buildings) => {
    const parcelsById: Record<string, LandParcel> = {};
    for (const p of district.parcels) parcelsById[p.id] = p;
    const buildingsPerParcel: Record<string, number> = {};
    for (const b of buildings)
      buildingsPerParcel[b.parcelId] = (buildingsPerParcel[b.parcelId] ?? 0) + 1;
    set({
      district,
      buildings,
      parcelsById,
      buildingsPerParcel,
      amenitiesByParcel: computeAmenities(district),
      loading: false, // 成功路径必须结束加载态，否则遮罩永驻并拦截指针事件
      error: null,
    });
  },
  selectParcel: (id) => set({ selectedParcelId: id }),
  setHovered: (id) => {
    if (get().hoveredParcelId === id) return; // 避免场景↔列表回环渲染
    set({ hoveredParcelId: id });
  },
  setLayer: (layer) => set({ layer }),
  setSearch: (search) => set({ search }),
  setLandUseFilter: (landUseFilter) => set({ landUseFilter }),
}));
