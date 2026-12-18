import { describe, expect, it } from 'vitest';
import {
  lngLatToMeters,
  lngLatToTile,
  metersToLngLat,
  pickZoom,
  tileRangeForBBox,
  tileToLngLat,
  tileUrl,
} from '../../src/three/TileLayer';

const ANCHOR = { lng: 18.0686, lat: 59.3293 }; // 斯德哥尔摩

describe('tile math', () => {
  it('meters ↔ lng/lat roundtrip', () => {
    const [lng, lat] = metersToLngLat(155, -108, ANCHOR);
    const [x, z] = lngLatToMeters(lng, lat, ANCHOR);
    expect(x).toBeCloseTo(155, 6);
    expect(z).toBeCloseTo(-108, 6);
  });

  it('anchor maps to local origin', () => {
    const [lng, lat] = metersToLngLat(0, 0, ANCHOR);
    expect(lng).toBeCloseTo(ANCHOR.lng, 9);
    expect(lat).toBeCloseTo(ANCHOR.lat, 9);
  });

  it('world tile (z=0) spans the world', () => {
    const [lng, lat] = tileToLngLat(0, 0, 0);
    expect(lng).toBe(-180);
    expect(lat).toBeCloseTo(85.0511, 3);
  });

  it('lngLatToTile inverts tileToLngLat (NW corner)', () => {
    for (const z of [10, 14, 17]) {
      const t = { x: 532, y: 309 };
      const [lng, lat] = tileToLngLat(t.x, t.y, z);
      const back = lngLatToTile(lng + 0.0001, lat - 0.0001, z);
      expect(back).toEqual(t);
    }
  });

  it('pickZoom stays in valid range', () => {
    const z = pickZoom(ANCHOR, 300);
    expect(z).toBeGreaterThanOrEqual(0);
    expect(z).toBeLessThanOrEqual(19);
    // 目标瓦片越小 → zoom 越大
    expect(pickZoom(ANCHOR, 80)).toBeGreaterThan(pickZoom(ANCHOR, 800));
  });

  it('tileRangeForBBox is ordered and clamped', () => {
    const bbox = { minX: -155, maxX: 155, minZ: -120, maxZ: 120 };
    const zoom = pickZoom(ANCHOR, 300);
    const r = tileRangeForBBox(bbox, ANCHOR, zoom);
    expect(r.x0).toBeLessThanOrEqual(r.x1);
    expect(r.y0).toBeLessThanOrEqual(r.y1);
    const n = 2 ** zoom;
    expect(r.x0).toBeGreaterThanOrEqual(0);
    expect(r.x1).toBeLessThan(n);
    expect(r.y0).toBeGreaterThanOrEqual(0);
    expect(r.y1).toBeLessThan(n);
    // 覆盖范围应该是少量瓦片（不至于整球）
    expect((r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1)).toBeLessThanOrEqual(64);
  });

  it('expands URL templates', () => {
    expect(tileUrl('https://t.example/{z}/{x}/{y}.png', 14, 8891, 4822)).toBe(
      'https://t.example/14/8891/4822.png',
    );
    expect(tileUrl('https://{s}.t/{z}/{x}/{y}.png', 1, 0, 0, 'b')).toBe('https://b.t/1/0/0.png');
  });
});
