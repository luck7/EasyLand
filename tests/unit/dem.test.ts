import { describe, expect, it } from 'vitest';
import { loadDemHeightField, sampleHeightField } from '../../src/data/dem';

describe('sampleHeightField (bilinear)', () => {
  const bounds = { minX: 0, maxX: 100, minZ: 0, maxZ: 100, minH: 0, maxH: 255 };

  it('constant raster → constant height', () => {
    const data = new Uint8Array(4 * 4).fill(128);
    const h = sampleHeightField({ data, width: 4, height: 4 }, bounds);
    expect(h(0, 0)).toBeCloseTo(128, 5);
    expect(h(50, 50)).toBeCloseTo(128, 5);
    expect(h(100, 100)).toBeCloseTo(128, 5);
  });

  it('maps grayscale 0/255 to minH/maxH', () => {
    const data = new Uint8Array([0, 255, 0, 255]); // 2×2：左黑右白
    const h = sampleHeightField({ data, width: 2, height: 2 }, bounds);
    expect(h(0, 0)).toBeCloseTo(0, 5);
    expect(h(100, 0)).toBeCloseTo(255, 5);
    expect(h(50, 50)).toBeCloseTo(127.5, 5); // 双线性中点
  });

  it('clamps out-of-range coordinates', () => {
    const data = new Uint8Array([0, 255, 0, 255]);
    const h = sampleHeightField({ data, width: 2, height: 2 }, bounds);
    expect(h(-50, -50)).toBeCloseTo(0, 5);
    expect(h(500, 500)).toBeCloseTo(255, 5);
  });
});

describe('loadDemHeightField (graceful fallback)', () => {
  const bounds = { minX: 0, maxX: 1, minZ: 0, maxZ: 1, minH: 0, maxH: 1 };

  it('returns null when URL is not configured', async () => {
    expect(await loadDemHeightField(undefined, bounds)).toBeNull();
    expect(await loadDemHeightField('', bounds)).toBeNull();
    expect(await loadDemHeightField(null, bounds)).toBeNull();
  });

  it('returns null (never throws) when image cannot load/decode', async () => {
    // jsdom 不加载资源也不会触发 img 事件 → stub 一个立即报错的 Image
    const prev = globalThis.Image;
    globalThis.Image = class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => this.onerror?.());
      }
    } as unknown as typeof Image;
    try {
      const result = await loadDemHeightField('/dem/missing.png', bounds);
      expect(result).toBeNull();
    } finally {
      globalThis.Image = prev;
    }
  });
});
