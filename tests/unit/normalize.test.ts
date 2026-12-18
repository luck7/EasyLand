import { describe, expect, it } from 'vitest';
import { applyHeightField, normalizeApiPayload, type ApiPayload } from '../../src/data/normalize';
import { mockDistrict } from '../../src/data/mockData';

function dirtyPayload(): ApiPayload {
  return {
    district: { id: 'd1', name: '脏数据区', center: [0, 0], radiusM: 100 },
    features: [
      // 1) 合法地块（环未闭合 → 应自动闭合）
      {
        kind: 'parcel',
        properties: {
          id: 'p1',
          name: '正常地块',
          landUse: 'residential',
          areaSqm: 1000,
          livabilityScore: 70,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [40, 0],
              [40, 25],
              [0, 25],
            ],
          ],
        },
      },
      // 2) 字符串数字 + 分数越界 → 应转型并钳制
      {
        kind: 'parcel',
        properties: {
          id: 'p2',
          name: '字符串数字',
          landUse: 'park',
          areaSqm: '2000',
          livabilityScore: 250,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [50, 0],
              [90, 0],
              [90, 30],
              [50, 30],
              [50, 0],
            ],
          ],
        },
      },
      // 3) 非法用地 → other；缺分 → 50
      {
        kind: 'parcel',
        properties: { id: 'p3', landUse: 'casino', livabilityScore: 'abc' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 40],
              [30, 40],
              [30, 70],
              [0, 40],
            ],
          ],
        },
      },
      // 4) 坐标坏 → 丢弃
      {
        kind: 'parcel',
        properties: { id: 'p-bad', name: '坏坐标' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              ['x', 1],
              [2, 2],
              [0, 0],
            ],
          ],
        },
      },
      // 5) id 重复 → 丢弃
      {
        kind: 'parcel',
        properties: { id: 'p1', name: '重复' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [10, 0],
              [10, 10],
              [0, 0],
            ],
          ],
        },
      },
      // 6) 合法建筑（floors 字符串、heightM 缺失 → 回退）
      {
        kind: 'building',
        properties: { id: 'b1', parcelId: 'p1', floors: '5', heightM: null },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [5, 5],
              [15, 5],
              [15, 12],
              [5, 12],
              [5, 5],
            ],
          ],
        },
      },
      // 7) 建筑引用不存在的地块 → 丢弃
      {
        kind: 'building',
        properties: { id: 'b2', parcelId: 'nope', floors: 3, heightM: 9.6 },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [5, 0],
              [5, 5],
              [0, 0],
            ],
          ],
        },
      },
      // 8) 未知 kind → 丢弃
      { kind: 'tree', properties: { id: 't1' }, geometry: { type: 'Point', coordinates: [0, 0] } },
    ],
  };
}

describe('normalizeApiPayload (dirty data handling)', () => {
  const result = normalizeApiPayload(dirtyPayload());

  it('keeps valid parcels and repairs unclosed rings', () => {
    const ids = result.district.parcels.map((p) => p.id);
    expect(ids).toContain('p1');
    expect(ids).toContain('p2');
    expect(ids).toContain('p3');
    const p1 = result.district.parcels.find((p) => p.id === 'p1')!;
    const ring = p1.geometry.ring;
    expect(ring[0]).toEqual(ring[ring.length - 1]); // 已闭合
  });

  it('coerces string numbers and clamps scores to 0–100', () => {
    const p2 = result.district.parcels.find((p) => p.id === 'p2')!;
    expect(p2.areaSqm).toBe(2000);
    expect(p2.livabilityScore).toBe(100); // 250 → 钳制
    const p3 = result.district.parcels.find((p) => p.id === 'p3')!;
    expect(p3.landUse).toBe('other'); // 未知用途回退
    expect(p3.livabilityScore).toBe(50); // 非法 → 中性默认
    expect(p3.areaSqm).toBe(450); // 缺 areaSqm → 鞋带公式推导（三角形 30×30/2）
  });

  it('drops invalid/duplicate/orphan features with a report', () => {
    expect(result.district.parcels.map((p) => p.id)).not.toContain('p-bad');
    expect(result.district.parcels.filter((p) => p.id === 'p1')).toHaveLength(1); // 重复被丢
    expect(result.buildings.map((b) => b.id)).toEqual(['b1']); // 孤儿 b2 被丢
    expect(result.dropped.length).toBeGreaterThanOrEqual(4);
    expect(result.dropped.join()).toMatch(/p-bad/);
    expect(result.dropped.join()).toMatch(/b2/);
  });

  it('repairs building floors/heightM', () => {
    const b1 = result.buildings[0]!;
    expect(b1.floors).toBe(5); // 字符串 → 5
    expect(b1.heightM).toBeCloseTo(5 * 3.2); // null → floors×3.2
  });

  it('recomputes elevationM from the active height field', () => {
    for (const p of result.district.parcels) {
      expect(Number.isFinite(p.elevationM)).toBe(true);
      expect(p.elevationM).toBeGreaterThanOrEqual(0);
      expect(p.elevationM).toBeLessThanOrEqual(20);
    }
  });
});

describe('applyHeightField', () => {
  it('overwrites elevations consistently with the given field', () => {
    const custom = () => 4.2;
    const out = applyHeightField(mockDistrict, custom);
    expect(out.parcels.every((p) => p.elevationM === 4.2)).toBe(true);
    // 不修改原对象
    expect(mockDistrict.parcels[0]!.elevationM).not.toBe(4.2);
  });
});
