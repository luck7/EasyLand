import { mockBuildings, mockDistrict } from './mockData';
import type { Building, DataSource, District, LandParcel } from './types';
import { assertValidDataset } from './validate';

/**
 * 数据源抽象（接口定义见 types.ts 的 DataSource）
 * Phase 1：Mock 实现；Phase 3：API 实现。
 * 通过 VITE_DATA_SOURCE=mock|api 切换（createDataSource 工厂）。
 */
export class MockDataSource implements DataSource {
  constructor() {
    // 加载即校验，数据问题尽早暴露
    assertValidDataset(mockDistrict, mockBuildings);
  }

  async getDistricts(): Promise<District[]> {
    return [structuredClone(mockDistrict)];
  }

  async getParcels(districtId: string): Promise<LandParcel[]> {
    if (districtId !== mockDistrict.id) return [];
    return structuredClone(mockDistrict.parcels);
  }

  async getBuildings(parcelId: string): Promise<Building[]> {
    return structuredClone(mockBuildings.filter((b) => b.parcelId === parcelId));
  }
}

export function createDataSource(): DataSource {
  const kind = import.meta.env.VITE_DATA_SOURCE ?? 'mock';
  if (kind === 'api') {
    throw new Error('API 数据源将在 Phase 3 实现，当前请使用 VITE_DATA_SOURCE=mock');
  }
  return new MockDataSource();
}
