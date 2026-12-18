import { describe, expect, it } from 'vitest';
import fixture from '../../public/api/district.json';
import { normalizeApiPayload, type ApiPayload } from '../../src/data/normalize';
import { validateDataset } from '../../src/data/validate';

/**
 * 数据契约测试（Phase 3 #6）：捆绑的 API 数据集 public/api/district.json
 * 是 VITE_DATA_SOURCE=api 路径实际服务的文件，必须零丢弃通过规范化 + 校验。
 * 该文件由 scripts/generate_assets.py 确定性生成。
 */
describe('bundled API fixture contract', () => {
  const payload = fixture as unknown as ApiPayload;
  const result = normalizeApiPayload(payload);

  it('normalizes with zero drops (dataset is clean)', () => {
    expect(result.dropped).toEqual([]);
  });

  it('keeps all parcels and buildings from the generator', () => {
    expect(result.district.parcels).toHaveLength(30);
    expect(result.buildings).toHaveLength(282);
  });

  it('passes validateDataset (the API load path contract)', () => {
    expect(() => validateDataset(result.district, result.buildings)).not.toThrow();
  });

  it('has contract-shaped district metadata', () => {
    expect(result.district.id).toBe('district-api');
    expect(result.district.name).toBe('松林湾');
    expect(result.district.radiusM).toBeGreaterThan(0);
    expect(result.district.center).toHaveLength(2);
  });

  it('every parcel is renderable: closed ring, land use, score range, elevation', () => {
    for (const p of result.district.parcels) {
      const ring = p.geometry.ring;
      expect(ring[0]).toEqual(ring[ring.length - 1]);
      expect(ring.length).toBeGreaterThanOrEqual(4);
      expect(p.areaSqm).toBeGreaterThan(0);
      expect(p.livabilityScore).toBeGreaterThanOrEqual(0);
      expect(p.livabilityScore).toBeLessThanOrEqual(100);
      expect(Number.isFinite(p.elevationM)).toBe(true);
    }
  });

  it('every building references an existing parcel', () => {
    const ids = new Set(result.district.parcels.map((p) => p.id));
    expect(result.buildings.every((b) => ids.has(b.parcelId))).toBe(true);
  });
});
