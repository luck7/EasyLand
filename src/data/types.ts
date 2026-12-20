/**
 * 领域类型（Phase 0 占位，Phase 1 完善）
 * 完整设计见 docs/DESIGN.md 第 5 节。
 */

export type LandUse =
  'residential' | 'commercial' | 'park' | 'school' | 'hospital' | 'transport' | 'other';

/** 合法用地类型（校验与筛选共用） */
export const LAND_USES: LandUse[] = [
  'residential',
  'commercial',
  'park',
  'school',
  'hospital',
  'transport',
  'other',
];

export interface GeoPolygon {
  /** 经纬度坐标环 [[lng, lat], ...] */
  ring: [number, number][];
}

export interface LandParcel {
  id: string;
  name: string;
  landUse: LandUse;
  areaSqm: number;
  livabilityScore: number;
  geometry: GeoPolygon;
  elevationM: number;
}

export interface Building {
  id: string;
  parcelId: string;
  floors: number;
  footprint: GeoPolygon;
  heightM: number;
}

export interface District {
  id: string;
  name: string;
  center: [number, number];
  radiusM: number;
  parcels: LandParcel[];
}

/** 数据源统一接口：Mock 与 API 实现均须满足 */
export interface DataSource {
  getDistricts(): Promise<District[]>;
  getParcels(districtId: string): Promise<LandParcel[]>;
  getBuildings(parcelId: string): Promise<Building[]>;
}
