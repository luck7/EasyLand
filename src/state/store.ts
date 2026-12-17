import { create } from 'zustand';

/**
 * 全局 UI 状态（Phase 0 最小版，Phase 2 扩展）
 * 选中地块、当前图层等只存在于此 store，场景与面板均为派生视图。
 */

export type LayerName = 'landUse' | 'amenity' | 'transport' | 'elevation';

interface EasyLandState {
  selectedParcelId: string | null;
  layer: LayerName;
  selectParcel: (id: string | null) => void;
  setLayer: (layer: LayerName) => void;
}

export const useEasyLandStore = create<EasyLandState>((set) => ({
  selectedParcelId: null,
  layer: 'landUse',
  selectParcel: (id) => set({ selectedParcelId: id }),
  setLayer: (layer) => set({ layer }),
}));
