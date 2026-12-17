/** 格式化工具（Phase 0：面积/价格，后续扩展） */

/** 面积格式化：< 10000 ㎡ 显示 ㎡，否则显示万㎡ */
export function formatArea(sqm: number): string {
  if (!Number.isFinite(sqm) || sqm < 0) return '—';
  if (sqm < 10000) return `${Math.round(sqm)} ㎡`;
  return `${(sqm / 10000).toFixed(2)} 万㎡`;
}

/** 价格格式化：元/㎡ */
export function formatPricePerSqm(yuan: number): string {
  if (!Number.isFinite(yuan) || yuan < 0) return '—';
  return `${Math.round(yuan).toLocaleString('zh-CN')} 元/㎡`;
}
