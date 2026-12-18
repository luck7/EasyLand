import { heightField, type HeightAt } from '../utils/heightfield';
import type { Building, District, GeoPolygon, LandParcel, LandUse } from './types';
import { ringArea } from '../utils/geometry';

/**
 * 数据规范化 / 脏数据处理（数据契约的第一道防线）
 *
 * 输入为 API 返回的宽松 JSON（EasyLand API 契约，见 docs/DEVELOPMENT.md）：
 * { district: {...}, features: [ {kind:'parcel'|'building', properties, geometry} ] }
 * geometry.coordinates 为 GeoJSON Polygon（[[ring]]）或裸 ring（[pt,...]），均可解析
 *
 * 处理能力：
 * - 坐标环自动闭合、缺失环/非有限坐标 → 丢弃该要素
 * - 数值字段强制转型（字符串数字 → number）
 * - livabilityScore 钳制到 0–100；floors 取整 ≥1；heightM 非法则回退 floors×3.2
 * - elevationM 统一按当前高度场重算（保证与渲染地形一致）
 * - id 缺失/重复 → 丢弃；建筑引用不存在的地块 → 丢弃
 * 返回 dropped 列表供日志/测试断言。
 */

export interface ApiFeature {
  kind: string; // 契约外的 kind 由 normalize 丢弃
  properties: Record<string, unknown>;
  geometry?: { type?: string; coordinates?: unknown };
}

export interface ApiPayload {
  district: {
    id?: unknown;
    name?: unknown;
    center?: unknown;
    radiusM?: unknown;
  };
  features: ApiFeature[];
}

export interface NormalizedDataset {
  district: District;
  buildings: Building[];
  dropped: string[];
}

const LAND_USES: LandUse[] = [
  'residential',
  'commercial',
  'park',
  'school',
  'hospital',
  'transport',
  'other',
];

function toNumber(v: unknown): number {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : NaN;
}

/** 提取外环：兼容 GeoJSON Polygon（coordinates = [ring, ...]）与裸 ring */
function extractRing(coords: unknown): [number, number][] | null {
  if (!Array.isArray(coords)) return null;
  const first = coords[0];
  const isNested = Array.isArray(first) && first.length > 0 && Array.isArray(first[0]);
  return toRing(isNested ? first : coords);
}

function toRing(coords: unknown): [number, number][] | null {
  if (!Array.isArray(coords)) return null;
  const ring: [number, number][] = [];
  for (const pt of coords) {
    if (!Array.isArray(pt) || pt.length < 2) return null;
    const x = toNumber(pt[0]);
    const z = toNumber(pt[1]);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    ring.push([x, z]);
  }
  if (ring.length < 3) return null;
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push([first[0], first[1]]); // 自动闭合
  return ring;
}

function landUseOf(v: unknown): LandUse {
  return LAND_USES.includes(v as LandUse) ? (v as LandUse) : 'other';
}

function clampScore(v: unknown): number {
  const n = toNumber(v);
  if (!Number.isFinite(n)) return 50; // 缺失 → 中性默认
  return Math.max(0, Math.min(100, Math.round(n)));
}

function withElevation(ring: [number, number][], heightAt: HeightAt): number {
  // 质心处高度（算术平均近似质心，避免再依赖 geometry 工具）
  const n = Math.max(ring.length - 1, 1);
  let x = 0;
  let z = 0;
  for (let i = 0; i < n; i++) {
    x += ring[i]![0];
    z += ring[i]![1];
  }
  return Math.round(heightAt(x / n, z / n) * 10) / 10;
}

/** 规范化 API payload → 领域数据集（含脏数据修复与丢弃统计） */
export function normalizeApiPayload(
  payload: ApiPayload,
  heightAt: HeightAt = heightField,
): NormalizedDataset {
  const dropped: string[] = [];

  const d = payload.district ?? {};
  const center = Array.isArray(d.center) ? d.center : [0, 0];
  const district: District = {
    id: typeof d.id === 'string' && d.id ? d.id : 'district-api',
    name: typeof d.name === 'string' && d.name ? d.name : '未命名区域',
    center: [toNumber(center[0]) || 0, toNumber(center[1]) || 0],
    radiusM: Math.max(0, toNumber(d.radiusM) || 0),
    parcels: [],
  };

  const parcelIds = new Set<string>();
  const buildings: Building[] = [];
  const rawBuildings: ApiFeature[] = [];

  for (const f of payload.features ?? []) {
    const p = f.properties ?? {};
    const id = typeof p.id === 'string' ? p.id : '';
    const ring = extractRing(f.geometry?.coordinates);

    if (f.kind === 'parcel') {
      if (!id || parcelIds.has(id) || !ring) {
        dropped.push(`parcel:${id || '(无 id)'}${ring ? '（id 重复/缺失）' : '（坐标无效）'}`);
        continue;
      }
      const parsedArea = toNumber(p.areaSqm);
      const areaSqm = Number.isFinite(parsedArea) && parsedArea > 0 ? parsedArea : ringArea(ring);
      const parcel: LandParcel = {
        id,
        name: typeof p.name === 'string' && p.name ? p.name : id,
        landUse: landUseOf(p.landUse),
        areaSqm: Math.round(areaSqm), // 缺失/非法时由环推导（鞋带公式）
        livabilityScore: clampScore(p.livabilityScore),
        geometry: { ring } as GeoPolygon,
        elevationM: withElevation(ring, heightAt),
      };
      if (!(parcel.areaSqm > 0)) {
        dropped.push(`parcel:${id}（面积无效，环退化）`);
        continue;
      }
      district.parcels.push(parcel);
      parcelIds.add(id);
    } else if (f.kind === 'building') {
      rawBuildings.push(f); // 等地块全部就绪后再处理交叉引用
    } else {
      dropped.push(`unknown:${id || '(无 id)'}`);
    }
  }

  for (const f of rawBuildings) {
    const p = f.properties ?? {};
    const id = typeof p.id === 'string' ? p.id : '';
    const parcelId = typeof p.parcelId === 'string' ? p.parcelId : '';
    const ring = extractRing(f.geometry?.coordinates);
    if (!id || !ring || !parcelIds.has(parcelId)) {
      dropped.push(`building:${id || '(无 id)'}（坐标无效或地块引用缺失）`);
      continue;
    }
    const floors = Math.max(1, Math.round(toNumber(p.floors) || 1));
    const rawH = toNumber(p.heightM);
    const heightM = Number.isFinite(rawH) && rawH > 0 ? rawH : Math.round(floors * 3.2 * 10) / 10;
    buildings.push({ id, parcelId, floors, heightM, footprint: { ring } as GeoPolygon });
  }

  return { district, buildings, dropped };
}

/**
 * 按当前高度场重算所有地块 elevationM（展示值与渲染地形保持一致）。
 * DEM 启用 / API 数据源 / Mock 三条路径统一在 App 加载后调用。
 */
export function applyHeightField(district: District, heightAt: HeightAt): District {
  return {
    ...district,
    parcels: district.parcels.map((p) => {
      const ring = p.geometry.ring;
      const n = Math.max(ring.length - 1, 1);
      let x = 0;
      let z = 0;
      for (let i = 0; i < n; i++) {
        x += ring[i]![0];
        z += ring[i]![1];
      }
      return { ...p, elevationM: Math.round(heightAt(x / n, z / n) * 10) / 10 };
    }),
  };
}
