import { describe, expect, it } from 'vitest';
import {
  buildMockDataset,
  mockBuildings,
  mockDistrict,
  mockParcels,
} from '../../src/data/mockData';
import { validateDataset } from '../../src/data/validate';
import { LAND_USE_COLORS } from '../../src/three/colors';

describe('mockData', () => {
  it('has 1 district, ~20 parcels, ~200 buildings', () => {
    expect(mockDistrict.id).toBe('district-1');
    expect(mockParcels).toHaveLength(20);
    expect(mockBuildings.length).toBeGreaterThanOrEqual(180);
    expect(mockBuildings.length).toBeLessThanOrEqual(220);
  });

  it('passes dataset validation', () => {
    expect(validateDataset(mockDistrict, mockBuildings)).toEqual([]);
  });

  it('has unique ids', () => {
    const parcelIds = new Set(mockParcels.map((p) => p.id));
    const buildingIds = new Set(mockBuildings.map((b) => b.id));
    expect(parcelIds.size).toBe(mockParcels.length);
    expect(buildingIds.size).toBe(mockBuildings.length);
  });

  it('every building references an existing parcel', () => {
    const parcelIds = new Set(mockParcels.map((p) => p.id));
    for (const b of mockBuildings) expect(parcelIds.has(b.parcelId)).toBe(true);
  });

  it('covers all land-use types', () => {
    const uses = new Set(mockParcels.map((p) => p.landUse));
    expect([...uses].sort()).toEqual([...Object.keys(LAND_USE_COLORS)].sort());
  });

  it('is deterministic across builds', () => {
    const a = buildMockDataset();
    const b = buildMockDataset();
    expect(a).toEqual(b);
  });

  it('parcel areas are positive and scores within 0-100', () => {
    for (const p of mockParcels) {
      expect(p.areaSqm).toBeGreaterThan(0);
      expect(p.livabilityScore).toBeGreaterThanOrEqual(0);
      expect(p.livabilityScore).toBeLessThanOrEqual(100);
    }
  });
});
