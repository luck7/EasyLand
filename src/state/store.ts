import { create } from 'zustand';
import type { Building, District, LandParcel } from '../data/types';

/**
 * 全局 UI 状态（Phase 2 扩展图层/筛选）
 * 数据与选中状态只存在于此 store，场景与面板均为派生视图。
 */

export type LayerName = 'landUse' | 'amenity' | 'transport' | 'elevation';

interface EasyLandState {
  // 数据
  district: District | null;
  buildings: Building[];
  parcelsById: Record<string, LandParcel>;
  buildingsPerParcel: Record<string, number>;
  loading: boolean;
  error: string | null;
  // 交互
  selectedParcelId: string | null;
  layer: LayerName;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setData: (district: District, buildings: Building[]) => void;
  selectParcel: (id: string | null) => void;
  setLayer: (layer: LayerName) => void;
}

export const useEasyLandStore = create<EasyLandState>((set) => ({
  district: null,
  buildings: [],
  parcelsById: {},
  buildingsPerParcel: {},
  loading: true,
  error: null,
  selectedParcelId: null,
  layer: 'landUse',
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),
  setData: (district, buildings) => {
    const parcelsById: Record<string, LandParcel> = {};
    for (const p of district.parcels) parcelsById[p.id] = p;
    const buildingsPerParcel: Record<string, number> = {};
    for (const b of buildings)
      buildingsPerParcel[b.parcelId] = (buildingsPerParcel[b.parcelId] ?? 0) + 1;
    set({ district, buildings, parcelsById, buildingsPerParcel, error: null });
  },
  selectParcel: (id) => set({ selectedParcelId: id }),
  setLayer: (layer) => set({ layer }),
}));
