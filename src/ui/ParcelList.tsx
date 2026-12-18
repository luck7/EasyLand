import { useEffect, useRef } from 'react';
import { LAND_USE_LABELS, landUseHex } from '../three/colors';
import type { LivabilityScore } from '../data/livability';
import type { LandParcel, LandUse } from '../data/types';

interface ParcelListProps {
  parcels: LandParcel[]; // 已筛选
  totalCount: number;
  selectedId: string | null;
  search: string;
  landUseFilter: LandUse | 'all';
  availableUses: readonly LandUse[];
  /** 宜居评分模型 v1（缺省回退 mock 分值） */
  scores?: Record<string, LivabilityScore>;
  onSearch: (q: string) => void;
  onFilterChange: (use: LandUse | 'all') => void;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}

/** 地块列表：搜索 + 用地筛选，与 3D 场景选中/悬停双向联动 */
export function ParcelList({
  parcels,
  totalCount,
  selectedId,
  search,
  landUseFilter,
  availableUses,
  scores,
  onSearch,
  onFilterChange,
  onHover,
  onSelect,
}: ParcelListProps) {
  const itemRefs = useRef(new Map<string, HTMLLIElement>());

  // 3D 中选中 → 列表滚动到可见
  useEffect(() => {
    if (!selectedId) return;
    itemRefs.current.get(selectedId)?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  const hasFilter = search.trim() !== '' || landUseFilter !== 'all';

  return (
    <section>
      <h2>
        地块列表{' '}
        <span className="count">
          {parcels.length} / {totalCount}
        </span>
      </h2>

      <input
        type="search"
        className="search-input"
        placeholder="搜索地块名称…"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        aria-label="搜索地块"
      />

      <div className="chips">
        <button
          type="button"
          className={landUseFilter === 'all' ? 'active' : ''}
          onClick={() => onFilterChange('all')}
        >
          全部
        </button>
        {availableUses.map((use) => (
          <button
            key={use}
            type="button"
            className={landUseFilter === use ? 'active' : ''}
            onClick={() => onFilterChange(landUseFilter === use ? 'all' : use)}
          >
            {LAND_USE_LABELS[use]}
          </button>
        ))}
      </div>

      {parcels.length === 0 ? (
        <div className="empty-state" data-testid="list-empty">
          <p>无匹配地块</p>
          {hasFilter && (
            <button
              type="button"
              className="link"
              onClick={() => {
                onSearch('');
                onFilterChange('all');
              }}
            >
              清除筛选
            </button>
          )}
        </div>
      ) : (
        <ul className="parcel-list">
          {parcels.map((p) => (
            <li
              key={p.id}
              ref={(el) => {
                if (el) itemRefs.current.set(p.id, el);
                else itemRefs.current.delete(p.id);
              }}
              className={p.id === selectedId ? 'active' : ''}
              onClick={() => onSelect(p.id)}
              onMouseEnter={() => onHover(p.id)}
              onMouseLeave={() => onHover(null)}
            >
              <span className="swatch" style={{ background: landUseHex(p.landUse) }} />
              <span className="name">{p.name}</span>
              <span className="score">{scores?.[p.id]?.total ?? p.livabilityScore} 分</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
