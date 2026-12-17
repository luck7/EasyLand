import { createNoise2D } from 'simplex-noise';
import { mulberry32 } from './prng';

/** 高度场函数：给定局部坐标 (x, z)，返回地形高度（米） */
export type HeightAt = (x: number, z: number) => number;

/**
 * 创建确定性程序化高度场（Simplex 噪声，双八度）。
 * 高度范围约 [0.5, 15.5]，缓坡为主，避免地块/建筑悬空或穿模过多。
 */
export function createHeightField(seed = 20261217): HeightAt {
  const noise = createNoise2D(mulberry32(seed));
  return (x, z) => {
    const broad = noise(x * 0.006, z * 0.006);
    const detail = noise(x * 0.02 + 100, z * 0.02 + 100);
    return 8 + broad * 6 + detail * 1.5;
  };
}

/** 应用级共享高度场（地形渲染、地块/建筑落位、Mock 高程保持一致） */
export const heightField: HeightAt = createHeightField();
