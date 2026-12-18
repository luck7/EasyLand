import { describe, expect, it } from 'vitest';
import { computeLivabilityScores } from '../../src/data/livability';
import { computeAmenities } from '../../src/data/amenities';
import { mockDistrict } from '../../src/data/mockData';

describe('computeLivabilityScores (model v1)', () => {
  const amenities = computeAmenities(mockDistrict);
  const scores = computeLivabilityScores(mockDistrict, amenities);

  it('covers every parcel with total in 0–100', () => {
    expect(Object.keys(scores)).toHaveLength(mockDistrict.parcels.length);
    for (const s of Object.values(scores)) {
      expect(s.total).toBeGreaterThanOrEqual(0);
      expect(s.total).toBeLessThanOrEqual(100);
    }
  });

  it('is explainable: 3 weighted components that sum to the total', () => {
    for (const s of Object.values(scores)) {
      expect(s.components).toHaveLength(3);
      const weightSum = s.components.reduce((a, c) => a + c.weight, 0);
      expect(weightSum).toBeCloseTo(1, 5);
      const contributionSum = s.components.reduce((a, c) => a + c.score * c.weight, 0);
      expect(s.total).toBe(Math.round(contributionSum));
      for (const c of s.components) {
        expect(c.score).toBeGreaterThanOrEqual(0);
        expect(c.score).toBeLessThanOrEqual(100);
        expect(c.detail.length).toBeGreaterThan(0); // 计算依据可读
      }
    }
  });

  it('has the three ROADMAP-specified components with fixed weights', () => {
    const s = Object.values(scores)[0]!;
    const byKey = Object.fromEntries(s.components.map((c) => [c.key, c]));
    expect(byKey.amenity?.weight).toBe(0.4);
    expect(byKey.transport?.weight).toBe(0.3);
    expect(byKey.green?.weight).toBe(0.3);
    expect(byKey.amenity?.label).toBe('配套距离');
    expect(byKey.transport?.label).toBe('交通可达');
    expect(byKey.green?.label).toBe('绿化覆盖');
  });

  it('is deterministic', () => {
    const again = computeLivabilityScores(mockDistrict, amenities);
    expect(again).toEqual(scores);
  });
});
