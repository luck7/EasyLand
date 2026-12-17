import type { LandUse } from '../data/types';
import { LAND_USE_COLORS, LAND_USE_LABELS } from '../three/colors';
import type { LayerName } from '../state/store';

const LAYERS: { value: LayerName; label: string }[] = [
  { value: 'landUse', label: '地块用途' },
  { value: 'amenity', label: '配套设施' },
  { value: 'transport', label: '交通可达' },
  { value: 'elevation', label: '地形高程' },
];

const LEGEND_USES: LandUse[] = [
  'residential',
  'commercial',
  'park',
  'school',
  'hospital',
  'transport',
  'other',
];

interface LayerPanelProps {
  layer: LayerName;
  onLayerChange: (layer: LayerName) => void;
}

/** 图层切换（Phase 1 占位）+ 用地图例（与 3D 着色同源） */
export function LayerPanel({ layer, onLayerChange }: LayerPanelProps) {
  return (
    <section>
      <h2>图层</h2>
      <div className="layer-list">
        {LAYERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={layer === value ? 'active' : ''}
            onClick={() => onLayerChange(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <h2>图例</h2>
      <ul className="legend">
        {LEGEND_USES.map((use) => (
          <li key={use}>
            <span
              className="swatch"
              style={{ background: `#${LAND_USE_COLORS[use].toString(16).padStart(6, '0')}` }}
            />
            {LAND_USE_LABELS[use]}
          </li>
        ))}
      </ul>

      <p className="hint">拖拽旋转 · 滚轮缩放 · 右键平移 · 点击地块查看详情</p>
    </section>
  );
}
