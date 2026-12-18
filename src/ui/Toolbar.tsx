import type { LayerName } from '../state/store';

const LAYERS: { value: LayerName; label: string; title: string }[] = [
  { value: 'landUse', label: '地块用途', title: '按用地性质着色' },
  { value: 'amenity', label: '配套设施', title: '按宜居评分着色（配套设施代理）' },
  { value: 'transport', label: '交通可达', title: '按距中心距离着色（交通可达代理）' },
  { value: 'elevation', label: '地形高程', title: '按地块高程着色' },
  { value: 'heat', label: '宜居热力', title: '评分模型 v1 的 IDW 平滑热力场' },
  { value: 'isochrone', label: '等时圈', title: '从区域中心出发的步行 1/2/3 分钟圈' },
];

interface ToolbarProps {
  layer: LayerName;
  showBasemap: boolean;
  basemapAvailable: boolean;
  onLayerChange: (layer: LayerName) => void;
  onBasemapToggle: (show: boolean) => void;
}

/** 悬浮工具栏：图层切换（场景与图例同步变化）+ 底图开关 */
export function Toolbar({
  layer,
  showBasemap,
  basemapAvailable,
  onLayerChange,
  onBasemapToggle,
}: ToolbarProps) {
  return (
    <div className="toolbar" role="toolbar" aria-label="图层切换">
      {LAYERS.map(({ value, label, title }) => (
        <button
          key={value}
          type="button"
          title={title}
          aria-pressed={layer === value}
          className={layer === value ? 'active' : ''}
          onClick={() => onLayerChange(value)}
        >
          {label}
        </button>
      ))}
      <span className="toolbar-divider" aria-hidden="true" />
      <button
        type="button"
        title={
          basemapAvailable
            ? '叠加 OpenStreetMap 风格底图瓦片（VITE_MAP_TILE_URL）'
            : '未配置 VITE_MAP_TILE_URL，无法加载底图'
        }
        aria-pressed={showBasemap}
        className={showBasemap ? 'active' : ''}
        disabled={!basemapAvailable}
        onClick={() => onBasemapToggle(!showBasemap)}
      >
        底图
      </button>
    </div>
  );
}
