import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiDataSource } from '../../src/data/apiDataSource';

const VALID_PAYLOAD = {
  district: { id: 'd-api', name: '接口区', center: [0, 0], radiusM: 100 },
  features: [
    {
      kind: 'parcel',
      properties: {
        id: 'p1',
        name: 'A 地块',
        landUse: 'residential',
        areaSqm: 800,
        livabilityScore: 66,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [40, 0],
            [40, 20],
            [0, 20],
            [0, 0],
          ],
        ],
      },
    },
    {
      kind: 'building',
      properties: { id: 'b1', parcelId: 'p1', floors: 3, heightM: 9.6 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [2, 2],
            [10, 2],
            [10, 8],
            [2, 8],
            [2, 2],
          ],
        ],
      },
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ApiDataSource', () => {
  it('loads, normalizes and validates via HTTP contract', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => structuredClone(VALID_PAYLOAD),
    });
    vi.stubGlobal('fetch', fetchMock);

    const ds = new ApiDataSource('https://api.example.com');
    const districts = await ds.getDistricts();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/district.json',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    );
    expect(districts).toHaveLength(1);
    expect(districts[0]!.id).toBe('d-api');
    expect(districts[0]!.parcels).toHaveLength(1);

    const buildings = await ds.getBuildings('p1');
    expect(buildings).toHaveLength(1);

    // 第二次调用命中缓存（不再 fetch）
    await ds.getDistricts();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('maps HTTP errors to readable messages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    const ds = new ApiDataSource('');
    await expect(ds.getDistricts()).rejects.toThrow(/503/);
  });

  it('maps network failures to readable messages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
    const ds = new ApiDataSource('');
    await expect(ds.getDistricts()).rejects.toThrow(/无法连接数据服务/);
  });

  it('fails the contract when dataset is invalid', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          district: { id: 'd', name: 'x', center: [0, 0], radiusM: 1 },
          features: [],
        }),
      }),
    );
    const ds = new ApiDataSource('');
    // 空地块 → validateDataset 报「没有地块」
    await expect(ds.getDistricts()).rejects.toThrow(/数据校验失败/);
  });
});
