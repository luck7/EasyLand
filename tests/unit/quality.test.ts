import { describe, expect, it } from 'vitest';
import { currentDeviceInfo, detectQuality, type QualitySettings } from '../../src/three/quality';

describe('detectQuality (adaptive LOD tiers)', () => {
  it('low tier: ≤2GB memory or ≤2 cores → cheapest settings', () => {
    const lowMem: QualitySettings = detectQuality({
      deviceMemory: 2,
      hardwareConcurrency: 8,
      devicePixelRatio: 3,
    });
    expect(lowMem.tier).toBe('low');
    expect(lowMem.dpr).toBe(1);
    expect(lowMem.antialias).toBe(false);
    expect(lowMem.terrainSegments).toBeLessThan(100);

    const lowCores = detectQuality({ deviceMemory: 8, hardwareConcurrency: 2 });
    expect(lowCores.tier).toBe('low');
  });

  it('mid tier: ≤4GB or ≤4 cores → capped DPR, smaller shadows', () => {
    const mid = detectQuality({ deviceMemory: 4, hardwareConcurrency: 8, devicePixelRatio: 3 });
    expect(mid.tier).toBe('mid');
    expect(mid.dpr).toBe(1.5); // DPR 上限 1.5
    expect(mid.shadowMapSize).toBe(1024);
    expect(mid.antialias).toBe(true);
  });

  it('high tier: modern device → full settings, DPR capped at 2', () => {
    const high = detectQuality({ deviceMemory: 8, hardwareConcurrency: 16, devicePixelRatio: 3 });
    expect(high.tier).toBe('high');
    expect(high.dpr).toBe(2); // DPR 上限 2（视网膜屏省带宽）
    expect(high.shadowMapSize).toBe(2048);
    expect(high.terrainSegments).toBe(180);
    expect(high.antialias).toBe(true);
  });

  it('missing device info falls back to high (safe defaults for tests/jsdom)', () => {
    const q = detectQuality({});
    expect(q.tier).toBe('high');
    expect(q.dpr).toBeGreaterThanOrEqual(1);
  });

  it('currentDeviceInfo works in jsdom without throwing', () => {
    const info = currentDeviceInfo();
    expect(info).toBeDefined();
    // 默认参数路径（不传 info）同样可判定档位
    const q = detectQuality();
    expect(['low', 'mid', 'high']).toContain(q.tier);
    expect(q.dpr).toBeGreaterThanOrEqual(1);
    expect(q.terrainSegments).toBeGreaterThanOrEqual(96);
  });
});
