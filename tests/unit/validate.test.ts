import { describe, expect, it } from 'vitest';
import { mockBuildings, mockDistrict } from '../../src/data/mockData';
import {
  DataValidationError,
  assertValidDataset,
  validateBuilding,
  validateParcel,
} from '../../src/data/validate';
import type { Building, LandParcel } from '../../src/data/types';

const baseParcel: LandParcel = {
  id: 'p1',
  name: '测试地块',
  landUse: 'residential',
  areaSqm: 1000,
  livabilityScore: 70,
  elevationM: 8,
  geometry: {
    ring: [
      [0, 0],
      [40, 0],
      [40, 25],
      [0, 25],
      [0, 0],
    ],
  },
};

const baseBuilding: Building = {
  id: 'b1',
  parcelId: 'p1',
  floors: 3,
  heightM: 9.6,
  footprint: {
    ring: [
      [0, 0],
      [10, 0],
      [10, 8],
      [0, 8],
      [0, 0],
    ],
  },
};

describe('validate', () => {
  it('accepts a valid dataset', () => {
    expect(() => assertValidDataset(mockDistrict, mockBuildings)).not.toThrow();
    expect(validateParcel(baseParcel)).toEqual([]);
    expect(validateBuilding(baseBuilding, new Set(['p1']))).toEqual([]);
  });

  it('rejects unclosed / tiny rings', () => {
    const open = { ...baseParcel, geometry: { ring: baseParcel.geometry.ring.slice(0, 4) } };
    expect(validateParcel(open).join()).toMatch(/未闭合/);

    const tiny = { ...baseParcel, geometry: { ring: [[0, 0]] as [number, number][] } };
    expect(validateParcel(tiny).join()).toMatch(/至少需要 4 个点/);
  });

  it('rejects out-of-range livability score', () => {
    expect(validateParcel({ ...baseParcel, livabilityScore: 120 }).join()).toMatch(/0–100/);
    expect(validateParcel({ ...baseParcel, livabilityScore: -1 }).join()).toMatch(/0–100/);
  });

  it('rejects non-positive area', () => {
    expect(validateParcel({ ...baseParcel, areaSqm: 0 }).join()).toMatch(/areaSqm 必须为正/);
  });

  it('rejects buildings pointing at missing parcels', () => {
    expect(validateBuilding(baseBuilding, new Set(['other'])).join()).toMatch(/不存在/);
  });

  it('throws DataValidationError from assertValidDataset', () => {
    const badDistrict = {
      ...mockDistrict,
      parcels: [{ ...mockDistrict.parcels[0]!, livabilityScore: 999 }],
    };
    expect(() => assertValidDataset(badDistrict, mockBuildings)).toThrow(DataValidationError);
  });
});
