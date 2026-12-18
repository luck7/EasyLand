import type { LayerName } from '../state/store';

const LAYERS: { value: LayerName; label: string; title: string }[] = [
  { value: 'landUse', label: '地块用途', title: '按用地性质着色' },
  { value: 'amenity', label: '配套设施', title: '按宜居评分着色（配套设施代理）' },
  { value: 'transport', label: '交通可达', title: '按距中心距离着色（交通可达代理）' },
  { value: 'elevation', label: '地形高程', title: '按地块高程着色' },
];

interface ToolbarProps {
  layer: LayerName;
  onLayerChange: (layer: LayerName) => void;
}

/** 悬浮工具栏：图层切换（场景与图例同步变化） */
export function Toolbar({ layer, onLayerChange }: ToolbarProps) {
  return (
    <div className="toolbar" role="toolbar" aria-label="图层切换">
      {LAYERS.map(({ value, label, title }) => (
        <button
          key={value}
          type="button"
          title={title}
          className={layer === value ? 'active' : ''}
          onClick={() => onLayerChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
