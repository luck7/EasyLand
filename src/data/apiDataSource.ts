import type { Building, DataSource, District, LandParcel } from './types';
import { normalizeApiPayload, type ApiPayload } from './normalize';
import { assertValidDataset } from './validate';

/**
 * API 数据源（Phase 3）：HTTP 拉取 + 规范化 + 契约校验。
 *
 * 端点：`${VITE_API_BASE_URL || ''}/api/district.json`
 * 仓库内置半真实样例数据集（public/api/district.json，GeoJSON 风格），
 * 也可指向任何满足同一契约的真实后端（契约见 docs/DEVELOPMENT.md）。
 * 任何契约违规都会抛 DataValidationError，由 UI 展示为「加载失败」。
 */
export class ApiDataSource implements DataSource {
  private cache: { district: District; buildings: Building[] } | null = null;

  constructor(private readonly baseUrl: string = import.meta.env.VITE_API_BASE_URL ?? '') {}

  private async load(): Promise<{ district: District; buildings: Building[] }> {
    if (this.cache) return this.cache;
    const url = `${this.baseUrl}/api/district.json`;
    let res: Response;
    try {
      res = await fetch(url, { headers: { Accept: 'application/json' } });
    } catch (e) {
      throw new Error(`无法连接数据服务：${url}（${e instanceof Error ? e.message : String(e)}）`);
    }
    if (!res.ok) throw new Error(`数据服务返回 ${res.status}：${url}`);
    const payload = (await res.json()) as ApiPayload;
    const { district, buildings, dropped } = normalizeApiPayload(payload);
    // 丢弃统计进控制台，便于排查上游数据质量
    if (dropped.length > 0)
      console.warn(`[ApiDataSource] 已丢弃 ${dropped.length} 个无效要素`, dropped);
    assertValidDataset(district, buildings);
    this.cache = { district, buildings };
    return this.cache;
  }

  async getDistricts(): Promise<District[]> {
    const { district } = await this.load();
    return [structuredClone(district)];
  }

  async getParcels(districtId: string): Promise<LandParcel[]> {
    const { district } = await this.load();
    if (district.id !== districtId) return [];
    return structuredClone(district.parcels);
  }

  async getBuildings(parcelId: string): Promise<Building[]> {
    const { buildings } = await this.load();
    return structuredClone(buildings.filter((b) => b.parcelId === parcelId));
  }
}
