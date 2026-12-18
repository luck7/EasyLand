import { polygonCentroid } from '../utils/geometry';
import type { District, LandUse } from './types';

/** 周边配套引用（由 Mock 数据推导，Phase 3 替换为真实 POI 数据） */

export interface AmenityRef {
  parcelId: string;
  name: string;
  landUse: LandUse;
  distanceM: number;
}

const AMENITY_USES: LandUse[] = ['school', 'hospital', 'park', 'transport'];

/**
 * 计算每个地块的周边配套：区域内最近的 N 个设施（学校/医院/绿地/交通）。
 * 距离为局部米制欧氏距离（质心到质心）。
 */
export function computeAmenities(district: District, limit = 4): Record<string, AmenityRef[]> {
  const facilities = district.parcels.filter((p) => AMENITY_USES.includes(p.landUse));
  const centroids = new Map(district.parcels.map((p) => [p.id, polygonCentroid(p.geometry.ring)]));

  const result: Record<string, AmenityRef[]> = {};
  for (const parcel of district.parcels) {
    const [ax, az] = centroids.get(parcel.id)!;
    result[parcel.id] = facilities
      .filter((f) => f.id !== parcel.id)
      .map((f) => {
        const [bx, bz] = centroids.get(f.id)!;
        return {
          parcelId: f.id,
          name: f.name,
          landUse: f.landUse,
          distanceM: Math.round(Math.hypot(bx - ax, bz - az)),
        };
      })
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, limit);
  }
  return result;
}
