/**
 * 分享链接编解码（Phase 5 · 纯函数）。
 *
 * 把可分享的应用状态（选中地块、图层、筛选、对比集合）编码进 URL hash：
 *   #p=parcel-3&l=heat&f=residential&s=关键词&c=parcel-1,parcel-7
 *
 * 约定：
 * - 省略默认值（layer=landUse、filter=all、空搜索/选中/对比）
 * - 解码宽容：未知键/非法值一律忽略，不抛错（链接可能被截断或篡改）
 * - 中文经 URLSearchParams 自动百分号编码
 */

import type { LayerMode } from '../three/colors';
import { LAND_USES, type LandUse } from '../data/types';

export interface ShareState {
  parcelId: string | null;
  layer: LayerMode;
  search: string;
  landUseFilter: LandUse | 'all';
  compareIds: string[];
}

const LAYERS: LayerMode[] = ['landUse', 'amenity', 'transport', 'elevation', 'heat', 'isochrone'];

const SEARCH_MAX = 64;
const COMPARE_MAX = 3;

/** 编码为 hash 查询串（不含 #）；无可分享内容时返回空串 */
export function encodeShareState(state: Partial<ShareState>): string {
  const params = new URLSearchParams();
  if (state.parcelId) params.set('p', state.parcelId);
  if (state.layer && state.layer !== 'landUse') params.set('l', state.layer);
  const search = state.search?.trim();
  if (search) params.set('s', search.slice(0, SEARCH_MAX));
  if (state.landUseFilter && state.landUseFilter !== 'all') params.set('f', state.landUseFilter);
  if (state.compareIds && state.compareIds.length > 0) {
    params.set('c', state.compareIds.filter(Boolean).slice(0, COMPARE_MAX).join(','));
  }
  return params.toString();
}

/** 宽容解码：任何非法输入都得到可用的部分状态（绝不抛错） */
export function decodeShareState(hash: string): Partial<ShareState> {
  const out: Partial<ShareState> = {};
  try {
    const raw = hash.startsWith('#') ? hash.slice(1) : hash;
    if (!raw) return out;
    const params = new URLSearchParams(raw);

    const p = params.get('p');
    if (p) out.parcelId = p;

    const l = params.get('l');
    if (l && (LAYERS as string[]).includes(l)) out.layer = l as LayerMode;

    const s = params.get('s');
    if (s) out.search = s.slice(0, SEARCH_MAX);

    const f = params.get('f');
    if (f && (f === 'all' || (LAND_USES as string[]).includes(f))) {
      out.landUseFilter = f as LandUse | 'all';
    }

    const c = params.get('c');
    if (c) {
      const ids = c
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
        .slice(0, COMPARE_MAX);
      if (ids.length > 0) out.compareIds = ids;
    }
  } catch {
    // URLSearchParams 极少抛错；防御性吞掉
  }
  return out;
}

/** 生成完整分享 URL（origin + pathname + hash） */
export function buildShareUrl(state: Partial<ShareState>, base?: string): string {
  const location = typeof window !== 'undefined' ? window.location : undefined;
  const origin = base ?? (location ? `${location.origin}${location.pathname}` : '');
  const encoded = encodeShareState(state);
  return encoded ? `${origin}#${encoded}` : origin;
}
