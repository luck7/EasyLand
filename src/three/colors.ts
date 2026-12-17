import type { LandUse } from '../data/types';

/** 用地颜色与中文标签（3D 着色与 UI 图例共用，保证一致） */

export const LAND_USE_COLORS: Record<LandUse, number> = {
  residential: 0xf4a261,
  commercial: 0xe76f51,
  park: 0x6ab04c,
  school: 0xf9ca24,
  hospital: 0xeb4d4b,
  transport: 0x4834d4,
  other: 0x95a5a6,
};

export const LAND_USE_LABELS: Record<LandUse, string> = {
  residential: '居住',
  commercial: '商业',
  park: '绿地',
  school: '学校',
  hospital: '医疗',
  transport: '交通',
  other: '其他',
};

export function landUseHex(landUse: LandUse): string {
  return `#${LAND_USE_COLORS[landUse].toString(16).padStart(6, '0')}`;
}
