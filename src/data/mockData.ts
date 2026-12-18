import { heightField } from '../utils/heightfield';
import { mulberry32, randomInRange } from '../utils/prng';
import { polygonCentroid, ringArea } from '../utils/geometry';
import type { Building, District, GeoPolygon, LandParcel, LandUse } from './types';

/**
 * Mock 数据集（确定性生成，固定种子 → 每次运行完全一致）
 * 规模：1 个区域、20 个地块、约 194 栋建筑（Phase 1 验收要求）
 * 坐标：局部米制，原点为区域中心，范围约 310m × 216m。
 */

const COLS = 5;
const CELL_W = 62;
const CELL_H = 54;
const GRID_SEED = 42;

/** 5×4 用地布局（固定设计，保证覆盖全部 landUse 类型） */
const LAND_USE_LAYOUT: LandUse[][] = [
  ['residential', 'residential', 'school', 'residential', 'commercial'],
  ['residential', 'park', 'residential', 'residential', 'commercial'],
  ['transport', 'residential', 'residential', 'other', 'residential'],
  ['hospital', 'residential', 'park', 'residential', 'commercial'],
];

const BUILDINGS_PER_USE: Record<LandUse, number> = {
  residential: 13,
  commercial: 10,
  park: 0,
  school: 4,
  hospital: 3,
  transport: 6,
  other: 8,
};

const FLOORS_RANGE: Record<LandUse, [number, number]> = {
  residential: [2, 8],
  commercial: [4, 16],
  park: [1, 1],
  school: [2, 3],
  hospital: [4, 8],
  transport: [1, 2],
  other: [2, 5],
};

const SCORE_RANGE: Record<LandUse, [number, number]> = {
  residential: [62, 88],
  commercial: [55, 78],
  park: [75, 94],
  school: [70, 90],
  hospital: [64, 86],
  transport: [52, 74],
  other: [50, 72],
};

export interface MockDataset {
  district: District;
  parcels: LandParcel[];
  buildings: Building[];
}

/** 生成完整的 Mock 数据集 */
export function buildMockDataset(seed = GRID_SEED): MockDataset {
  const rng = mulberry32(seed);
  const rows = LAND_USE_LAYOUT.length;

  // 1) 网格节点（抖动共享 → 相邻地块共享边界，像真实地籍）
  const width = COLS * CELL_W;
  const height = rows * CELL_H;
  const nodes: { x: number; z: number }[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: { x: number; z: number }[] = [];
    for (let i = 0; i <= COLS; i++) {
      const jitterX = i === 0 || i === COLS ? 0 : randomInRange(rng, -5, 5);
      const jitterZ = j === 0 || j === rows ? 0 : randomInRange(rng, -5, 5);
      row.push({
        x: -width / 2 + i * CELL_W + jitterX,
        z: -height / 2 + j * CELL_H + jitterZ,
      });
    }
    nodes.push(row);
  }

  // 2) 地块（公共设施用可读名称，其余为编号）
  const FACILITY_NAMES: Record<string, string[]> = {
    school: ['晴川小学'],
    hospital: ['晴川社区医院'],
    park: ['柳影公园', '中央公园'],
    transport: ['晴川地铁站'],
  };
  const parcels: LandParcel[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < COLS; i++) {
      const landUse = LAND_USE_LAYOUT[j]![i]!;
      const seq = j * COLS + i;
      const ring: [number, number][] = [
        [nodes[j]![i]!.x, nodes[j]![i]!.z],
        [nodes[j]![i + 1]!.x, nodes[j]![i + 1]!.z],
        [nodes[j + 1]![i + 1]!.x, nodes[j + 1]![i + 1]!.z],
        [nodes[j + 1]![i]!.x, nodes[j + 1]![i]!.z],
      ];
      const geometry: GeoPolygon = { ring: [...ring, ring[0]!] };
      const [cx, cz] = polygonCentroid(ring);
      const [scoreMin, scoreMax] = SCORE_RANGE[landUse];
      const facilityPool = FACILITY_NAMES[landUse];
      const name = facilityPool?.length ? facilityPool.shift()! : `地块 ${seq + 1} 号`;
      parcels.push({
        id: `parcel-${seq}`,
        name,
        landUse,
        areaSqm: Math.round(ringArea(ring)),
        livabilityScore: Math.round(randomInRange(rng, scoreMin, scoreMax)),
        geometry,
        elevationM: Math.round(heightField(cx, cz) * 10) / 10,
      });
    }
  }

  // 3) 建筑：地块内网格槽位落位（确定性、保证不重叠、全部成功）
  const buildings: Building[] = [];
  let buildingSeq = 0;
  const HALF_W = CELL_W / 2 - 9;
  const HALF_D = CELL_H / 2 - 9;
  for (const parcel of parcels) {
    const count = BUILDINGS_PER_USE[parcel.landUse];
    if (count === 0) continue;
    const floorsRange = FLOORS_RANGE[parcel.landUse];
    const cols = Math.max(1, Math.ceil(Math.sqrt((count * HALF_W * 2) / (HALF_D * 2))));
    const rows = Math.ceil(count / cols);
    const slotW = (HALF_W * 2) / cols;
    const slotD = (HALF_D * 2) / rows;
    const [pcx, pcz] = polygonCentroid(parcel.geometry.ring);

    for (let k = 0; k < count; k++) {
      const col = k % cols;
      const row = Math.floor(k / cols);
      const cx = pcx - HALF_W + slotW * (col + 0.5) + randomInRange(rng, -1, 1);
      const cz = pcz - HALF_D + slotD * (row + 0.5) + randomInRange(rng, -1, 1);
      const w = randomInRange(rng, 6, Math.max(6.5, Math.min(13, slotW - 4)));
      const d = randomInRange(rng, 6, Math.max(6.5, Math.min(11, slotD - 4)));
      const ring: [number, number][] = [
        [cx - w / 2, cz - d / 2],
        [cx + w / 2, cz - d / 2],
        [cx + w / 2, cz + d / 2],
        [cx - w / 2, cz + d / 2],
      ];
      const floors = Math.round(randomInRange(rng, floorsRange[0], floorsRange[1]));
      buildings.push({
        id: `bld-${buildingSeq++}`,
        parcelId: parcel.id,
        floors,
        footprint: { ring: [...ring, ring[0]!] },
        heightM: Math.round(floors * 3.2 * 10) / 10,
      });
    }
  }

  const district: District = {
    id: 'district-1',
    name: '晴川里',
    center: [0, 0],
    radiusM: Math.round(Math.hypot(width / 2, height / 2)),
    parcels,
  };

  return { district, parcels, buildings };
}

const dataset = buildMockDataset();

export const mockDistrict = dataset.district;
export const mockParcels = dataset.parcels;
export const mockBuildings = dataset.buildings;
