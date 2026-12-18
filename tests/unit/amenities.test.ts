import { describe, expect, it } from 'vitest';
import { computeAmenities } from '../../src/data/amenities';
import { mockDistrict, mockParcels } from '../../src/data/mockData';

describe('computeAmenities', () => {
  const amenities = computeAmenities(mockDistrict);

  it('covers every parcel', () => {
    expect(Object.keys(amenities)).toHaveLength(mockParcels.length);
  });

  it('only lists facility parcels (school/hospital/park/transport), never self', () => {
    const facilityUses = new Set(['school', 'hospital', 'park', 'transport']);
    const byId = new Map(mockParcels.map((p) => [p.id, p]));
    for (const [parcelId, list] of Object.entries(amenities)) {
      for (const a of list) {
        expect(a.parcelId).not.toBe(parcelId);
        expect(facilityUses.has(byId.get(a.parcelId)!.landUse)).toBe(true);
        expect(a.name).toBe(byId.get(a.parcelId)!.name);
      }
    }
  });

  it('returns up to 4 nearest, sorted by distance', () => {
    for (const list of Object.values(amenities)) {
      expect(list.length).toBeLessThanOrEqual(4);
      const distances = list.map((a) => a.distanceM);
      expect(distances).toEqual([...distances].sort((a, b) => a - b));
      expect(distances.every((d) => d >= 0)).toBe(true);
    }
  });

  it('a facility parcel lists other facilities', () => {
    const school = mockParcels.find((p) => p.landUse === 'school')!;
    expect(amenities[school.id]!.length).toBeGreaterThan(0);
  });
});
