import type { HeightAt } from '../utils/heightfield';

/**
 * DEM 高程加载（Phase 3，或混合方案）
 *
 * 灰度高程栅格（PNG 等）→ 高度场：
 * - `sampleHeightField`：纯函数，双线性采样（完全可测）
 * - `loadDemHeightField`：图片加载胶水层；任何失败（未配置/网络/解码）
 *   返回 null，调用方回退到程序化 heightField（混合策略）
 *
 * 通过 VITE_DEM_URL 配置（如 /dem/terrain.png），未设置时直接走程序化地形。
 */

export interface RasterHeightField {
  /** 灰度像素（0–255），行优先 */
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

export interface RasterBounds {
  /** 栅格覆盖的局部米制范围 */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** 灰度 0 / 255 对应的高度（米） */
  minH: number;
  maxH: number;
}

/** 双线性采样：栅格 → HeightAt（越界时钳制到边缘） */
export function sampleHeightField(raster: RasterHeightField, bounds: RasterBounds): HeightAt {
  const { data, width, height } = raster;
  const { minX, maxX, minZ, maxZ, minH, maxH } = bounds;
  const spanH = maxH - minH;

  return (x, z) => {
    // 米制坐标 → 归一化 [0,1]
    const u = Math.min(1, Math.max(0, (x - minX) / (maxX - minX)));
    const v = Math.min(1, Math.max(0, (z - minZ) / (maxZ - minZ)));
    // 归一化 → 像素中心坐标
    const fx = u * (width - 1);
    const fz = v * (height - 1);
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const x1 = Math.min(x0 + 1, width - 1);
    const z1 = Math.min(z0 + 1, height - 1);
    const tx = fx - x0;
    const tz = fz - z0;

    const g = (px: number, pz: number) => data[pz * width + px]! / 255;
    const top = g(x0, z0) * (1 - tx) + g(x1, z0) * tx;
    const bottom = g(x0, z1) * (1 - tx) + g(x1, z1) * tx;
    const gray = top * (1 - tz) + bottom * tz;
    return minH + gray * spanH;
  };
}

/**
 * 从图片 URL 加载 DEM → HeightAt。
 * 失败（未配置、404、jsdom 无解码能力等）返回 null，绝不抛错。
 */
export async function loadDemHeightField(
  url: string | undefined | null,
  bounds: RasterBounds,
): Promise<HeightAt | null> {
  if (!url) return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      const timer = setTimeout(() => reject(new Error(`DEM 图片加载超时：${url}`)), 8000);
      el.onload = () => {
        clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        clearTimeout(timer);
        reject(new Error(`DEM 图片加载失败：${url}`));
      };
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx || canvas.width === 0 || canvas.height === 0) return null;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    // 取亮度通道（灰度 PNG 的 r=g=b；彩色图取平均）
    const gray = new Uint8Array(canvas.width * canvas.height);
    for (let i = 0; i < gray.length; i++) {
      const o = i * 4;
      gray[i] = Math.round((data[o]! + data[o + 1]! + data[o + 2]!) / 3);
    }
    return sampleHeightField({ data: gray, width: canvas.width, height: canvas.height }, bounds);
  } catch {
    return null;
  }
}
