import { describe, expect, it } from 'vitest';
import {
  COVERAGE_MAX,
  FLOOR_HEIGHT_M,
  FLOORS_MAX,
  clampMassing,
  computeMassing,
  massingFootprintScale,
} from '../../src/data/massing';

describe('massing (体量试算)', () => {
  it('computes derived metrics with documented formulas', () => {
    const r = computeMassing(2000, 'residential', { coverageRatio: 0.4, floors: 10 });
    expect(r.floorAreaSqm).toBe(800); // 2000 × 0.4
    expect(r.totalBuiltSqm).toBe(8000);
    expect(r.far).toBe(4); // 0.4 × 10
    expect(r.heightM).toBeCloseTo(10 * FLOOR_HEIGHT_M, 5);
    expect(r.estPopulation).toBe(Math.round(8000 / 30));
  });

  it('non-residential has no population estimate', () => {
    const r = computeMassing(1000, 'commercial', { coverageRatio: 0.5, floors: 4 });
    expect(r.estPopulation).toBeNull();
  });

  it('clamps out-of-range params', () => {
    const r = computeMassing(1000, 'park', { coverageRatio: 9, floors: -3 });
    expect(r.coverageRatio).toBe(COVERAGE_MAX);
    expect(r.floors).toBe(1);
    const c = clampMassing(Number.NaN, Number.NaN);
    expect(c.coverageRatio).toBeGreaterThan(0);
    expect(c.floors).toBeGreaterThanOrEqual(1);
    expect(computeMassing(1000, 'other', { coverageRatio: 0.1, floors: 999 }).floors).toBe(
      FLOORS_MAX,
    );
  });

  it('footprint scale is √coverage within bounds', () => {
    expect(massingFootprintScale(0.25)).toBeCloseTo(0.5);
    expect(massingFootprintScale(0.35)).toBeCloseTo(Math.sqrt(0.35));
    expect(massingFootprintScale(10)).toBeCloseTo(Math.sqrt(COVERAGE_MAX));
  });
});
