import type { AmenityRef } from './amenities';
import type { District, LandParcel } from './types';

/**
 * 宜居评分模型 v1 — 可解释的加权评分
 *
 * 三个分项（ROADMAP Phase 3 指定）：
 * - 配套距离（0.40）：周边 4 个设施平均距离，线性衰减
 * - 交通可达（0.30）：最近交通设施（地铁站）距离，线性衰减
 * - 绿化覆盖（0.30）：最近公园距离，线性衰减
 *
 * 每个分项 score ∈ [0, 100]，total = Σ(weight × score)，四舍五入。
 * 分项与贡献值全部返回给 UI，保证「评分可解释」验收。
 */

export interface ScoreComponent {
  key: 'amenity' | 'transport' | 'green';
  label: string;
  /** 分项得分 0–100 */
  score: number;
  /** 权重 */
  weight: number;
  /** 加权贡献 = score × weight */
  contribution: number;
  /** 人类可读的计算依据 */
  detail: string;
}

export interface LivabilityScore {
  total: number;
  components: ScoreComponent[];
}

const WEIGHTS: Record<ScoreComponent['key'], number> = {
  amenity: 0.4,
  transport: 0.3,
  green: 0.3,
};

const LABELS: Record<ScoreComponent['key'], string> = {
  amenity: '配套距离',
  transport: '交通可达',
  green: '绿化覆盖',
};

/** 距离衰减：d=0 → 100 分，d≥range → 0 分 */
function distanceScore(d: number, range: number): number {
  if (!Number.isFinite(d) || d <= 0) return d === 0 ? 100 : 0;
  return Math.round(Math.max(0, Math.min(100, (1 - d / range) * 100)));
}

function centroidOf(parcel: LandParcel): [number, number] {
  const ring = parcel.geometry.ring;
  const n = Math.max(ring.length - 1, 1); // 闭合环去掉重复点
  let x = 0;
  let z = 0;
  for (let i = 0; i < n; i++) {
    x += ring[i]![0];
    z += ring[i]![1];
  }
  return [x / n, z / n];
}

function dist(a: [number, number], b: [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/**
 * 计算整个区域所有地块的评分。
 * @param district 目标区域
 * @param amenitiesByParcel 由 data/amenities.ts 计算的周边配套索引
 */
export function computeLivabilityScores(
  district: District,
  amenitiesByParcel: Record<string, AmenityRef[]>,
): Record<string, LivabilityScore> {
  const centroids = new Map(district.parcels.map((p) => [p.id, centroidOf(p)]));
  const transports = district.parcels.filter((p) => p.landUse === 'transport');
  const parks = district.parcels.filter((p) => p.landUse === 'park');

  const result: Record<string, LivabilityScore> = {};
  for (const parcel of district.parcels) {
    const c = centroids.get(parcel.id)!;

    // 1) 配套距离：4 个最近设施平均距离（衰减范围 300m）
    const nearby = amenitiesByParcel[parcel.id] ?? [];
    const avgDist =
      nearby.length > 0 ? nearby.reduce((s, a) => s + a.distanceM, 0) / nearby.length : 500; // 无配套 → 按超出范围处理
    const amenityScore = distanceScore(avgDist, 300);

    // 2) 交通可达：最近地铁站距离（衰减范围 400m）
    const nearestTransport =
      transports.length > 0
        ? Math.min(...transports.map((t) => dist(c, centroids.get(t.id)!)))
        : 999;
    const transportScore = distanceScore(nearestTransport, 400);

    // 3) 绿化覆盖：最近公园距离（衰减范围 350m）
    const nearestPark =
      parks.length > 0 ? Math.min(...parks.map((p) => dist(c, centroids.get(p.id)!))) : 999;
    const greenScore = distanceScore(nearestPark, 350);

    const raw: { key: ScoreComponent['key']; score: number; detail: string }[] = [
      {
        key: 'amenity',
        score: amenityScore,
        detail: `周边 ${nearby.length} 个设施平均 ${Math.round(avgDist)} m`,
      },
      {
        key: 'transport',
        score: transportScore,
        detail: `最近地铁站 ${Math.round(nearestTransport)} m`,
      },
      { key: 'green', score: greenScore, detail: `最近公园 ${Math.round(nearestPark)} m` },
    ];

    const components: ScoreComponent[] = raw.map(({ key, score, detail }) => ({
      key,
      label: LABELS[key],
      score,
      weight: WEIGHTS[key],
      contribution: Math.round(score * WEIGHTS[key] * 10) / 10,
      detail,
    }));
    const total = Math.round(components.reduce((s, c2) => s + c2.score * c2.weight, 0));

    result[parcel.id] = { total, components };
  }
  return result;
}
