import {
  COVERAGE_MAX,
  COVERAGE_MIN,
  FLOORS_MAX,
  FLOORS_MIN,
  computeMassing,
} from '../data/massing';
import type { LandParcel } from '../data/types';
import { formatArea } from '../utils/format';
import type { MassingState } from '../state/store';

interface MassingPanelProps {
  parcel: LandParcel;
  massing: MassingState;
  onChange: (partial: { coverageRatio?: number; floors?: number }) => void;
  onClose: () => void;
}

/**
 * 自定义体量试算（Phase 5）：密度/楼层滑杆 → 容积率、高度、总建面、人口估算。
 * 结果实时驱动 SceneManager 的 3D 预览盒（store.massing → App 同步）。
 */
export function MassingPanel({ parcel, massing, onChange, onClose }: MassingPanelProps) {
  const result = computeMassing(parcel.areaSqm, parcel.landUse, massing);

  return (
    <section data-testid="massing-panel" aria-label="体量试算">
      <h2>
        体量试算 <span className="count">{parcel.name}</span>
        <button type="button" className="link massing-close" onClick={onClose}>
          收起
        </button>
      </h2>

      <div className="massing-control">
        <label htmlFor="massing-coverage">
          建筑密度{' '}
          <output htmlFor="massing-coverage">{Math.round(result.coverageRatio * 100)}%</output>
        </label>
        <input
          id="massing-coverage"
          type="range"
          min={COVERAGE_MIN}
          max={COVERAGE_MAX}
          step={0.01}
          value={result.coverageRatio}
          onChange={(e) => onChange({ coverageRatio: Number(e.target.value) })}
        />
      </div>

      <div className="massing-control">
        <label htmlFor="massing-floors">
          楼层 <output htmlFor="massing-floors">{result.floors} 层</output>
        </label>
        <input
          id="massing-floors"
          type="range"
          min={FLOORS_MIN}
          max={FLOORS_MAX}
          step={1}
          value={result.floors}
          onChange={(e) => onChange({ floors: Number(e.target.value) })}
        />
      </div>

      <dl className="massing-results">
        <div>
          <dt>建筑高度</dt>
          <dd>{result.heightM} m</dd>
        </div>
        <div>
          <dt>容积率 FAR</dt>
          <dd>{result.far}</dd>
        </div>
        <div>
          <dt>单层建面</dt>
          <dd>{formatArea(result.floorAreaSqm)}</dd>
        </div>
        <div>
          <dt>总建筑面积</dt>
          <dd>{formatArea(result.totalBuiltSqm)}</dd>
        </div>
        <div>
          <dt>估算居住人口</dt>
          <dd>{result.estPopulation === null ? '—（非住宅）' : `约 ${result.estPopulation} 人`}</dd>
        </div>
      </dl>
      <p className="hint">估算口径：层高 3.2m、人均 30㎡；预览盒 footprint 按面积占比换算。</p>
    </section>
  );
}
