import { isClosedRing, ringArea } from '../utils/geometry';
import type { Building, District, LandParcel } from './types';

/** 数据校验：返回错误列表（空数组 = 通过） */

export class DataValidationError extends Error {
  constructor(public readonly errors: string[]) {
    super(`数据校验失败（${errors.length} 处）：\n${errors.join('\n')}`);
    this.name = 'DataValidationError';
  }
}

function validateRing(ring: [number, number][], label: string): string[] {
  const errors: string[] = [];
  if (ring.length < 4) {
    errors.push(`${label}: 坐标环至少需要 4 个点（含闭合点），实际 ${ring.length}`);
    return errors;
  }
  if (!isClosedRing(ring)) errors.push(`${label}: 坐标环未闭合（首尾点不一致）`);
  for (const pt of ring) {
    if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
      errors.push(`${label}: 存在非有限坐标 [${pt[0]}, ${pt[1]}]`);
      break;
    }
  }
  const area = ringArea(ring);
  if (area <= 0) errors.push(`${label}: 面积必须为正，实际 ${area}`);
  return errors;
}

export function validateParcel(p: LandParcel): string[] {
  const errors: string[] = [];
  if (!p.id) errors.push('parcel: 缺少 id');
  if (!p.name) errors.push(`${p.id}: 缺少 name`);
  if (!Number.isFinite(p.areaSqm) || p.areaSqm <= 0)
    errors.push(`${p.id}: areaSqm 必须为正，实际 ${p.areaSqm}`);
  if (!Number.isFinite(p.livabilityScore) || p.livabilityScore < 0 || p.livabilityScore > 100)
    errors.push(`${p.id}: livabilityScore 必须在 0–100，实际 ${p.livabilityScore}`);
  if (!Number.isFinite(p.elevationM)) errors.push(`${p.id}: elevationM 非有限数`);
  errors.push(...validateRing(p.geometry.ring, p.id || 'parcel'));
  return errors;
}

export function validateBuilding(b: Building, parcelIds: Set<string>): string[] {
  const errors: string[] = [];
  if (!b.id) errors.push('building: 缺少 id');
  if (!parcelIds.has(b.parcelId)) errors.push(`${b.id}: 关联地块 ${b.parcelId} 不存在`);
  if (!Number.isFinite(b.floors) || b.floors < 1)
    errors.push(`${b.id}: floors 必须 ≥ 1，实际 ${b.floors}`);
  if (!Number.isFinite(b.heightM) || b.heightM <= 0)
    errors.push(`${b.id}: heightM 必须为正，实际 ${b.heightM}`);
  errors.push(...validateRing(b.footprint.ring, b.id || 'building'));
  return errors;
}

export function validateDistrict(d: District): string[] {
  const errors: string[] = [];
  if (!d.id) errors.push('district: 缺少 id');
  if (!d.name) errors.push('district: 缺少 name');
  if (d.parcels.length === 0) errors.push(`${d.id}: 没有地块`);
  const ids = new Set<string>();
  for (const p of d.parcels) {
    if (ids.has(p.id)) errors.push(`地块 id 重复：${p.id}`);
    ids.add(p.id);
    errors.push(...validateParcel(p));
  }
  return errors;
}

/** 校验完整数据集（区域 + 全部建筑，含交叉引用） */
export function validateDataset(district: District, buildings: Building[]): string[] {
  const errors = validateDistrict(district);
  const parcelIds = new Set(district.parcels.map((p) => p.id));
  const bldIds = new Set<string>();
  for (const b of buildings) {
    if (bldIds.has(b.id)) errors.push(`建筑 id 重复：${b.id}`);
    bldIds.add(b.id);
    errors.push(...validateBuilding(b, parcelIds));
  }
  return errors;
}

/** 校验失败时抛出 DataValidationError */
export function assertValidDataset(district: District, buildings: Building[]): void {
  const errors = validateDataset(district, buildings);
  if (errors.length > 0) throw new DataValidationError(errors);
}
