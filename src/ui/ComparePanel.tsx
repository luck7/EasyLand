import { LAND_USE_LABELS, landUseHex } from '../three/colors';
import { formatArea } from '../utils/format';

export interface CompareItem {
  id: string;
  name: string;
  landUse: keyof typeof LAND_USE_LABELS;
  score: number;
  components: { label: string; score: number; weight: number; contribution: number }[];
  areaSqm: number;
  buildingCount: number;
  amenityCount: number;
  elevationM: number;
}

interface ComparePanelProps {
  items: CompareItem[];
  onRemove: (id: string) => void;
  onClear: () => void;
  onSelect: (id: string) => void;
}

/** 多地块方案对比（Phase 5）：指标为行、地块为列，最高分列高亮 */
export function ComparePanel({ items, onRemove, onClear, onSelect }: ComparePanelProps) {
  if (items.length === 0) return null;
  const bestScore = Math.max(...items.map((i) => i.score));

  const metricRows: { label: string; render: (i: CompareItem) => string }[] = [
    { label: '用途', render: (i) => LAND_USE_LABELS[i.landUse] },
    { label: '宜居总分', render: (i) => `${i.score} 分` },
    ...(['配套距离', '交通可达', '绿化覆盖'] as const).map((label) => ({
      label: `· ${label}`,
      render: (i: CompareItem) => {
        const c = i.components.find((x) => x.label === label);
        return c ? `${c.score} × ${c.weight} = ${c.contribution}` : '—';
      },
    })),
    { label: '用地面积', render: (i) => formatArea(i.areaSqm) },
    { label: '地上建筑', render: (i) => `${i.buildingCount} 栋` },
    { label: '周边配套', render: (i) => `${i.amenityCount} 个` },
    { label: '平均高程', render: (i) => `${i.elevationM} m` },
  ];

  return (
    <section data-testid="compare-panel">
      <h2>
        方案对比 <span className="count">{items.length} / 3</span>
      </h2>
      {items.length < 2 && (
        <p className="hint">再从详情卡片「加入对比」1–2 块地块，即可并排比较。</p>
      )}
      <div className="compare-scroll">
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col">指标</th>
              {items.map((i) => (
                <th
                  key={i.id}
                  scope="col"
                  className={i.score === bestScore && items.length > 1 ? 'best' : ''}
                >
                  <span className="swatch" style={{ background: landUseHex(i.landUse) }} />
                  <button
                    type="button"
                    className="link"
                    onClick={() => onSelect(i.id)}
                    title="聚焦该地块"
                  >
                    {i.name}
                  </button>
                  <button
                    type="button"
                    className="compare-remove"
                    aria-label={`移出对比 ${i.name}`}
                    onClick={() => onRemove(i.id)}
                  >
                    ✕
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metricRows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                {items.map((i) => (
                  <td key={i.id}>{row.render(i)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="link" onClick={onClear}>
        清空对比
      </button>
    </section>
  );
}
