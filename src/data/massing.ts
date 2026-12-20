/**
 * 自定义体量试算（Phase 5 · 纯函数）。
 *
 * 输入地块面积/用途 + 建筑密度（coverage）+ 楼层，推导：
 * - 建筑高度 heightM = floors × 3.2（与 Mock/生成器层高一致）
 * - 单层建筑面积 = areaSqm × coverage
 * - 总建筑面积 = 单层 × floors；容积率 FAR = coverage × floors
 * - 估算居住人口 = 总建筑面积 / 30（㎡/人，仅住宅；其余用途无意义 → null）
 *
 * 3D 预览盒 footprint：按 bbox 边长 × √coverage（面积占比等价换算，正方形近似）。
 */

import type { LandUse } from './types';

export const FLOOR_HEIGHT_M = 3.2;
export const COVERAGE_MIN = 0.05;
export const COVERAGE_MAX = 0.6;
export const FLOORS_MIN = 1;
export const FLOORS_MAX = 30;
/** 人均建筑面积假设（估算人口用） */
export const SQM_PER_PERSON = 30;

export interface MassingParams {
  coverageRatio: number;
  floors: number;
}

export interface MassingResult extends MassingParams {
  /** 单层建筑面积（㎡） */
  floorAreaSqm: number;
  /** 总建筑面积（㎡） */
  totalBuiltSqm: number;
  /** 容积率（总建面 / 用地面积 = coverage × floors） */
  far: number;
  /** 建筑高度（m） */
  heightM: number;
  /** 估算居住人口（仅住宅，其余 null） */
  estPopulation: number | null;
}

/** 数值矫正：NaN 回退中性默认，超界钳制，小数保留 */
export function clampMassing(coverageRatio: number, floors: number): MassingParams {
  const cov = Number.isFinite(coverageRatio)
    ? Math.min(COVERAGE_MAX, Math.max(COVERAGE_MIN, coverageRatio))
    : 0.35;
  const fl = Number.isFinite(floors)
    ? Math.round(Math.min(FLOORS_MAX, Math.max(FLOORS_MIN, floors)))
    : 6;
  return { coverageRatio: Math.round(cov * 1000) / 1000, floors: fl };
}

export function computeMassing(
  areaSqm: number,
  landUse: LandUse,
  params: MassingParams,
): MassingResult {
  const { coverageRatio, floors } = clampMassing(params.coverageRatio, params.floors);
  const floorAreaSqm = Math.round(areaSqm * coverageRatio);
  const totalBuiltSqm = Math.round(floorAreaSqm * floors);
  const far = Math.round(coverageRatio * floors * 100) / 100;
  const heightM = Math.round(floors * FLOOR_HEIGHT_M * 10) / 10;
  const estPopulation =
    landUse === 'residential' ? Math.round(totalBuiltSqm / SQM_PER_PERSON) : null;
  return { coverageRatio, floors, floorAreaSqm, totalBuiltSqm, far, heightM, estPopulation };
}

/** 3D 预览盒边长比例：√coverage（正方形面积占比等价） */
export function massingFootprintScale(coverageRatio: number): number {
  const { coverageRatio: cov } = clampMassing(coverageRatio, FLOORS_MIN);
  return Math.sqrt(cov);
}
