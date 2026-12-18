import { formatArea } from '../utils/format';
import type { AmenityRef } from '../data/amenities';
import type { LandParcel } from '../data/types';
import { LAND_USE_LABELS, landUseHex } from '../three/colors';

interface ParcelInfoCardProps {
  parcel: LandParcel | null;
  buildingCount: number;
  amenities: AmenityRef[];
  onClear: () => void;
}

/** 选中地块详情卡片：面积、用途、宜居评分、高程、建筑数、周边配套 */
export function ParcelInfoCard({ parcel, buildingCount, amenities, onClear }: ParcelInfoCardProps) {
  if (!parcel) {
    return (
      <section>
        <h2>地块详情</h2>
        <p className="hint">点击场景或列表中的地块查看详情。</p>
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

      <h2>周边配套</h2>
      {amenities.length === 0 ? (
        <p className="hint">暂无周边配套。</p>
      ) : (
        <ul className="amenity-list" data-testid="amenity-list">
          {amenities.map((a) => (
            <li key={a.parcelId}>
              <span className="swatch" style={{ background: landUseHex(a.landUse) }} />
              <span className="name">{a.name}</span>
              <span className="meta">
                {LAND_USE_LABELS[a.landUse]} · {a.distanceM} m
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
