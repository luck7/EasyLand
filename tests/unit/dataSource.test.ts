import { describe, expect, it } from 'vitest';
import { MockDataSource, createDataSource } from '../../src/data/dataSource';
import { mockDistrict } from '../../src/data/mockData';

describe('MockDataSource', () => {
  const ds = new MockDataSource();

  it('returns the single district', async () => {
    const districts = await ds.getDistricts();
    expect(districts).toHaveLength(1);
    expect(districts[0]!.id).toBe(mockDistrict.id);
  });

  it('returns copies (caller mutation cannot corrupt module state)', async () => {
    const districts = await ds.getDistricts();
    districts[0]!.name = 'MUTATED';
    const again = await ds.getDistricts();
    expect(again[0]!.name).toBe('晴川里');
  });

  it('filters parcels by district id', async () => {
    const parcels = await ds.getParcels('district-1');
    expect(parcels).toHaveLength(20);
    const none = await ds.getParcels('no-such-district');
    expect(none).toEqual([]);
  });

  it('filters buildings by parcel id', async () => {
    const buildings = await ds.getBuildings('parcel-0');
    expect(buildings.length).toBeGreaterThan(0);
    expect(buildings.every((b) => b.parcelId === 'parcel-0')).toBe(true);
    expect(await ds.getBuildings('no-such-parcel')).toEqual([]);
  });
});

describe('createDataSource', () => {
  it('defaults to mock source', () => {
    expect(createDataSource()).toBeInstanceOf(MockDataSource);
  });
});
