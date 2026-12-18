import type { LandUse } from '../data/types';

/** 用地颜色与中文标签（3D 着色与 UI 图例共用，保证一致） */

export const LAND_USE_COLORS: Record<LandUse, number> = {
  residential: 0xf4a261,
  commercial: 0xe76f51,
  park: 0x6ab04c,
  school: 0xf9ca24,
  hospital: 0xeb4d4b,
  transport: 0x4834d4,
  other: 0x95a5a6,
};

export const LAND_USE_LABELS: Record<LandUse, string> = {
  residential: '居住',
  commercial: '商业',
  park: '绿地',
  school: '学校',
  hospital: '医疗',
  transport: '交通',
  other: '其他',
};

export function landUseHex(landUse: LandUse): string {
  return `#${LAND_USE_COLORS[landUse].toString(16).padStart(6, '0')}`;
}

/** 图层着色模式（与 store 的 LayerName 结构一致） */
export type LayerMode = 'landUse' | 'amenity' | 'transport' | 'elevation' | 'heat' | 'isochrone';

export interface GradientStop {
  t: number;
  color: number;
}

/** 渐变色带：场景着色与图例渲染共用同一定义 */
export const GRADIENTS: Record<'elevation' | 'score' | 'distance' | 'heat', GradientStop[]> = {
  // 高程：低地绿 → 中坡黄 → 高地褐
  elevation: [
    { t: 0, color: 0x6ba368 },
    { t: 0.5, color: 0xc9b458 },
    { t: 1, color: 0x8b7355 },
  ],
  // 宜居评分（配套设施代理）：低分红 → 中黄 → 高绿
  score: [
    { t: 0, color: 0xe74c3c },
    { t: 0.5, color: 0xf1c40f },
    { t: 1, color: 0x2ecc71 },
  ],
  // 距中心距离（交通可达代理）：近绿 → 远灰
  distance: [
    { t: 0, color: 0x27ae60 },
    { t: 1, color: 0x95a5a6 },
  ],
  // 宜居热力（评分模型 v1 总分）：低 → 高（蓝 → 红 → 黄）
  heat: [
    { t: 0, color: 0x1e3a8a },
    { t: 0.4, color: 0xdc2626 },
    { t: 0.7, color: 0xf59e0b },
    { t: 1, color: 0xfde047 },
  ],
};

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

/** 按 t ∈ [0,1] 在色带上取样，返回十进制颜色 */
export function sampleGradient(stops: GradientStop[], t: number): number {
  const x = Math.min(1, Math.max(0, t));
  if (stops.length === 0) return 0xffffff;
  const first = stops[0]!;
  if (x <= first.t) return first.color;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!;
    const b = stops[i]!;
    if (x <= b.t) {
      const span = Math.max(b.t - a.t, 1e-9);
      const k = (x - a.t) / span;
      const ca = hexToRgb(a.color);
      const cb = hexToRgb(b.color);
      const r = Math.round(ca[0] + (cb[0] - ca[0]) * k);
      const g = Math.round(ca[1] + (cb[1] - ca[1]) * k);
      const bl = Math.round(ca[2] + (cb[2] - ca[2]) * k);
      return (r << 16) | (g << 8) | bl;
    }
  }
  return stops[stops.length - 1]!.color;
}

/** 色带 → CSS linear-gradient 字符串（图例用） */
export function gradientCss(stops: GradientStop[]): string {
  const parts = stops.map(
    (s) => `#${s.color.toString(16).padStart(6, '0')} ${Math.round(s.t * 100)}%`,
  );
  return `linear-gradient(90deg, ${parts.join(', ')})`;
}
