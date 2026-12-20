import { useEffect, useState } from 'react';
import { formatArea } from '../utils/format';
import type { AmenityRef } from '../data/amenities';
import type { LivabilityScore } from '../data/livability';
import type { LandParcel } from '../data/types';
import { LAND_USE_LABELS, landUseHex } from '../three/colors';

interface ParcelInfoCardProps {
  parcel: LandParcel | null;
  buildingCount: number;
  amenities: AmenityRef[];
  /** 宜居评分模型 v1（含分项）；缺省时回退展示 mock 分值 */
  score?: LivabilityScore;
  isFavorite?: boolean;
  isCompared?: boolean;
  /** 对比集合已满（3）且当前未加入 → 禁用加入按钮 */
  compareFull?: boolean;
  /** 体量试算面板是否展开（当前地块） */
  massingOpen?: boolean;
  /** 分享链接（App 依据当前图层/筛选状态计算） */
  shareUrl?: string | null;
  onToggleFavorite?: () => void;
  onToggleCompare?: () => void;
  onToggleMassing?: () => void;
  onShare?: () => void;
  onClear: () => void;
}

/** 选中地块详情卡片：面积、用途、宜居评分（含分项解释）、高程、建筑数、周边配套 */
export function ParcelInfoCard({
  parcel,
  buildingCount,
  amenities,
  score,
  isFavorite = false,
  isCompared = false,
  compareFull = false,
  massingOpen = false,
  shareUrl = null,
  onToggleFavorite,
  onToggleCompare,
  onToggleMassing,
  onShare,
  onClear,
}: ParcelInfoCardProps) {
  // 分享回执（剪贴板在部分环境不可用 → 永远展示可手动复制的链接）
  const [shareInfo, setShareInfo] = useState<{ url: string; copied: boolean | null } | null>(null);
  useEffect(() => {
    setShareInfo(null); // 换选中地块后收起分享回执
  }, [parcel?.id]);

  const handleShare = () => {
    if (!shareUrl) return;
    onShare?.();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(shareUrl).then(
          () => setShareInfo({ url: shareUrl, copied: true }),
          () => setShareInfo({ url: shareUrl, copied: false }),
        );
        return;
      }
    } catch {
      // 落到手动复制
    }
    setShareInfo({ url: shareUrl, copied: null });
  };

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

        <div className="parcel-actions" role="group" aria-label="地块操作">
          <button
            type="button"
            aria-pressed={isFavorite}
            onClick={onToggleFavorite}
            title="收藏到本地档案"
          >
            {isFavorite ? '★ 已收藏' : '☆ 收藏'}
          </button>
          <button
            type="button"
            aria-pressed={isCompared}
            disabled={!isCompared && compareFull}
            onClick={onToggleCompare}
            title={compareFull && !isCompared ? '对比集合已满（最多 3 块）' : '加入方案对比'}
          >
            {isCompared ? '⇄ 移出对比' : '⇄ 加入对比'}
          </button>
          <button
            type="button"
            aria-pressed={massingOpen}
            disabled={!onToggleMassing}
            onClick={onToggleMassing}
            title="自定义密度/楼层试算"
          >
            ◧ 体量试算
          </button>
          <button
            type="button"
            disabled={!shareUrl}
            onClick={handleShare}
            title="生成含当前状态的分享链接"
          >
            ↗ 分享
          </button>
        </div>
        {shareInfo && (
          <div className="share-reveal" data-testid="share-reveal">
            <input
              type="text"
              readOnly
              value={shareInfo.url}
              aria-label="分享链接"
              onFocus={(e) => e.currentTarget.select()}
            />
            <span className="hint" role="status">
              {shareInfo.copied === true
                ? '已复制'
                : shareInfo.copied === false
                  ? '复制失败，请手动复制'
                  : '请手动复制'}
            </span>
          </div>
        )}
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
            <dt>宜居评分 v1</dt>
            <dd>{score ? score.total : parcel.livabilityScore} / 100</dd>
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

      {score && (
        <>
          <h2>评分分项（模型 v1）</h2>
          <div className="score-breakdown" data-testid="score-breakdown">
            {score.components.map((c) => (
              <div key={c.key} className="score-row" title={c.detail}>
                <span className="score-label">
                  {c.label}
                  <em>
                    {c.score} × {c.weight}
                  </em>
                </span>
                <span className="score-bar">
                  <i style={{ width: `${c.score}%` }} />
                </span>
                <span className="score-value">{c.contribution}</span>
              </div>
            ))}
            <p className="hint">总分 = Σ（分项得分 × 权重），悬停查看计算依据。</p>
          </div>
        </>
      )}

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
