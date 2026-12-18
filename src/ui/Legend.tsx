import { useMemo } from 'react';
import { polygonCentroid } from '../utils/geometry';
import type { LivabilityScore } from '../data/livability';
import type { LandParcel } from '../data/types';
import type { LayerName } from '../state/store';
import { GRADIENTS, LAND_USE_COLORS, LAND_USE_LABELS, gradientCss } from '../three/colors';
import { ISOCHRONE_BANDS } from '../three/Isochrones';

const ALL_USES = Object.keys(LAND_USE_LABELS) as (keyof typeof LAND_USE_LABELS)[];

interface LegendProps {
  layer: LayerName;
  parcels: LandParcel[];
  scores?: Record<string, LivabilityScore>;
}

/** 图例：颜色定义与 3D 着色同源（colors.ts），随图层切换变化 */
export function Legend({ layer, parcels, scores }: LegendProps) {
  const gradientInfo = useMemo(() => {
    if (layer === 'elevation') {
      const values = parcels.map((p) => p.elevationM);
      return {
        css: gradientCss(GRADIENTS.elevation),
        min: `${Math.min(...values).toFixed(1)} m`,
        max: `${Math.max(...values).toFixed(1)} m`,
        note: '地块高程',
      };
    }
    if (layer === 'amenity') {
      return {
        css: gradientCss(GRADIENTS.score),
        min: '0 分',
        max: '100 分',
        note: '宜居评分（配套设施代理）',
      };
    }
    if (layer === 'transport') {
      const dists = parcels.map((p) => {
        const [cx, cz] = polygonCentroid(p.geometry.ring);
        return Math.hypot(cx, cz);
      });
      return {
        css: gradientCss(GRADIENTS.distance),
        min: '0 m',
        max: `${Math.round(Math.max(...dists))} m`,
        note: '距中心距离（交通可达代理）',
      };
    }
    if (layer === 'heat') {
      const totals = parcels.map((p) => scores?.[p.id]?.total ?? p.livabilityScore);
      return {
        css: gradientCss(GRADIENTS.heat),
        min: `${Math.min(...totals)} 分`,
        max: `${Math.max(...totals)} 分`,
        note: '宜居热力（评分模型 v1 总分）',
      };
    }
    return null;
  }, [layer, parcels, scores]);

  if (layer === 'isochrone') {
    return (
      <section>
        <h2>图例 · 步行等时圈</h2>
        <ul className="legend">
          {ISOCHRONE_BANDS.map((b) => (
            <li key={b.minutes}>
              <span
                className="swatch"
                style={{ background: `#${b.color.toString(16).padStart(6, '0')}` }}
              />
              约 {b.minutes} 分钟（{b.radiusM} m）
            </li>
          ))}
        </ul>
        <p className="hint">以区域中心为起点，按 80 m/min 步行速度估算。</p>
      </section>
    );
  }

  if (layer === 'landUse') {
    return (
      <section>
        <h2>图例 · 地块用途</h2>
        <ul className="legend">
          {ALL_USES.map((use) => (
            <li key={use}>
              <span
                className="swatch"
                style={{ background: `#${LAND_USE_COLORS[use].toString(16).padStart(6, '0')}` }}
              />
              {LAND_USE_LABELS[use]}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (!gradientInfo) return null;

  return (
    <section>
      <h2>图例 · {gradientInfo.note}</h2>
      <div className="gradient-legend">
        <div className="gradient-bar" style={{ background: gradientInfo.css }} />
        <div className="gradient-labels">
          <span>{gradientInfo.min}</span>
          <span>{gradientInfo.max}</span>
        </div>
      </div>
    </section>
  );
}
