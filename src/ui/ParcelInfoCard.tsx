import { formatArea } from '../utils/format';
import type { LandParcel } from '../data/types';
import { LAND_USE_LABELS, landUseHex } from '../three/colors';

interface ParcelInfoCardProps {
  parcel: LandParcel | null;
  buildingCount: number;
  onClear: () => void;
}

/** 选中地块详情卡片 */
export function ParcelInfoCard({ parcel, buildingCount, onClear }: ParcelInfoCardProps) {
  if (!parcel) {
    return (
      <section>
        <h2>地块详情</h2>
        <p className="hint">点击场景中的任意地块查看信息。</p>
      </section>
    );
  }

  return (
    <section>
      <h2>地块详情</h2>
      <div className="parcel-card" data-testid="parcel-card">
        <div className="parcel-title">
          <span className="swatch" style={{ background: landUseHex(parcel.landUse) }} />
          <strong>{parcel.name}</strong>
          <button type="button" className="link" onClick={onClear}>
            取消选中
          </button>
        </div>
        <dl>
          <div>
            <dt>用途</dt>
            <dd>{LAND_USE_LABELS[parcel.landUse]}</dd>
          </div>
          <div>
            <dt>面积</dt>
            <dd>{formatArea(parcel.areaSqm)}</dd>
          </div>
          <div>
            <dt>宜居评分</dt>
            <dd>{parcel.livabilityScore} / 100</dd>
          </div>
          <div>
            <dt>高程</dt>
            <dd>{parcel.elevationM} m</dd>
          </div>
          <div>
            <dt>建筑数</dt>
            <dd>{buildingCount} 栋</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
