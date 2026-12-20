import { create } from 'zustand';
import type { AmenityRef } from '../data/amenities';
import { computeAmenities } from '../data/amenities';
import type { LivabilityScore } from '../data/livability';
import { computeLivabilityScores } from '../data/livability';
import { clampMassing, type MassingParams } from '../data/massing';
import type { Building, District, LandParcel, LandUse } from '../data/types';
import type { LayerMode } from '../three/colors';
import {
  loadFavorites,
  loadProfile,
  saveFavorites,
  saveProfile,
  type Profile,
} from '../utils/persist';

/**
 * 全局 UI 状态：数据索引、评分模型结果、选中/悬停、图层、搜索筛选、底图，
 * 以及 Phase 5 本地档案/收藏/对比/体量试算。
 * 场景与面板均为派生视图；选中/悬停通过本 store 双向同步。
 * 档案与收藏持久化到 localStorage（防御性封装见 utils/persist.ts）。
 */

export type LayerName = LayerMode;

/** 对比集合上限（ROADMAP：多地块方案对比） */
export const COMPARE_MAX = 3;

/** 体量试算会话状态（选中地块 + 密度/楼层参数） */
export interface MassingState extends MassingParams {
  parcelId: string;
}

interface EasyLandState {
  // 数据
  district: District | null;
  buildings: Building[];
  parcelsById: Record<string, LandParcel>;
  buildingsPerParcel: Record<string, number>;
  amenitiesByParcel: Record<string, AmenityRef[]>;
  /** 宜居评分模型 v1（分项可解释） */
  scoresByParcel: Record<string, LivabilityScore>;
  loading: boolean;
  error: string | null;
  // 交互
  selectedParcelId: string | null;
  hoveredParcelId: string | null;
  layer: LayerName;
  search: string;
  landUseFilter: LandUse | 'all';
  showBasemap: boolean;
  // Phase 5：本地档案 / 收藏 / 对比 / 试算
  profile: Profile | null;
  favorites: string[];
  favoritesOnly: boolean;
  compareIds: string[];
  massing: MassingState | null;
  // actions
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setData: (district: District, buildings: Building[]) => void;
  selectParcel: (id: string | null) => void;
  setHovered: (id: string | null) => void;
  setLayer: (layer: LayerName) => void;
  setSearch: (search: string) => void;
  setLandUseFilter: (filter: LandUse | 'all') => void;
  setBasemap: (show: boolean) => void;
  setProfile: (name: string | null) => void;
  toggleFavorite: (id: string) => void;
  setFavoritesOnly: (only: boolean) => void;
  toggleCompare: (id: string) => void;
  clearCompare: () => void;
  initMassing: (parcelId: string) => void;
  updateMassing: (partial: Partial<MassingParams>) => void;
  closeMassing: () => void;
}

const initialProfile = loadProfile();

export const useEasyLandStore = create<EasyLandState>((set, get) => ({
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
  profile: initialProfile,
  favorites: loadFavorites(initialProfile?.name),
  favoritesOnly: false,
  compareIds: [],
  massing: null,
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),
  setData: (district, buildings) => {
    const parcelsById: Record<string, LandParcel> = {};
    for (const p of district.parcels) parcelsById[p.id] = p;
    const buildingsPerParcel: Record<string, number> = {};
    for (const b of buildings)
      buildingsPerParcel[b.parcelId] = (buildingsPerParcel[b.parcelId] ?? 0) + 1;
    const amenitiesByParcel = computeAmenities(district);
    set({
      district,
      buildings,
      parcelsById,
      buildingsPerParcel,
      amenitiesByParcel,
      scoresByParcel: computeLivabilityScores(district, amenitiesByParcel),
      loading: false, // 成功路径必须结束加载态，否则遮罩永驻并拦截指针事件
      error: null,
    });
  },
  selectParcel: (id) =>
    set((state) => ({
      selectedParcelId: id,
      // 换选中/取消选中即收起试算；重复点同一地块保留
      massing: id === state.selectedParcelId ? state.massing : null,
    })),
  setHovered: (id) => {
    if (get().hoveredParcelId === id) return; // 避免场景↔列表回环渲染
    set({ hoveredParcelId: id });
  },
  setLayer: (layer) => set({ layer }),
  setSearch: (search) => set({ search }),
  setLandUseFilter: (landUseFilter) => set({ landUseFilter }),
  setBasemap: (showBasemap) => set({ showBasemap }),

  setProfile: (name) => {
    const trimmed = name?.trim() ? name.trim() : null;
    const profile: Profile | null = trimmed
      ? { name: trimmed, createdAt: get().profile?.createdAt ?? Date.now() }
      : null;
    saveProfile(profile);
    const favorites = loadFavorites(profile?.name); // 收藏集合随档案切换
    saveFavorites(profile?.name ?? null, favorites);
    set({ profile, favorites });
  },
  toggleFavorite: (id) => {
    const cur = get().favorites;
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    saveFavorites(get().profile?.name ?? null, next);
    set({ favorites: next });
  },
  setFavoritesOnly: (favoritesOnly) => set({ favoritesOnly }),
  toggleCompare: (id) => {
    const cur = get().compareIds;
    if (cur.includes(id)) {
      set({ compareIds: cur.filter((x) => x !== id) });
      return;
    }
    if (cur.length >= COMPARE_MAX) return; // 上限 3：忽略新加入（UI 有提示）
    set({ compareIds: [...cur, id] });
  },
  clearCompare: () => set({ compareIds: [] }),
  initMassing: (parcelId) => set({ massing: { parcelId, coverageRatio: 0.35, floors: 6 } }),
  updateMassing: (partial) => {
    const cur = get().massing;
    if (!cur) return;
    const merged = clampMassing(
      partial.coverageRatio ?? cur.coverageRatio,
      partial.floors ?? cur.floors,
    );
    set({ massing: { ...cur, ...merged } });
  },
  closeMassing: () => set({ massing: null }),
}));
