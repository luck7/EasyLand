import { describe, expect, it } from 'vitest';
import {
  closeRing,
  isClosedRing,
  pointInPolygon,
  polygonCentroid,
  ringArea,
  ringBBox,
} from '../../src/utils/geometry';

const SQUARE: [number, number][] = [
  [0, 0],
  [4, 0],
  [4, 3],
  [0, 3],
  [0, 0],
];

describe('geometry utils', () => {
  it('detects closed rings', () => {
    expect(isClosedRing(SQUARE)).toBe(true);
    expect(isClosedRing(SQUARE.slice(0, 4))).toBe(false);
    expect(isClosedRing([[0, 0]])).toBe(false);
  });

  it('closes open rings', () => {
    const closed = closeRing(SQUARE.slice(0, 4));
    expect(closed).toHaveLength(5);
    expect(closed[4]).toEqual([0, 0]);
  });

  it('computes area with shoelace formula', () => {
    expect(ringArea(SQUARE)).toBe(12);
    // 闭合重复点不影响结果
    expect(ringArea([...SQUARE, [0, 0]])).toBe(12);
    expect(ringArea([[0, 0]])).toBe(0);
  });

  it('computes centroid of a square', () => {
    const [cx, cz] = polygonCentroid(SQUARE);
    expect(cx).toBeCloseTo(2);
    expect(cz).toBeCloseTo(1.5);
  });

  it('tests point-in-polygon', () => {
    expect(pointInPolygon([2, 1.5], SQUARE)).toBe(true);
    expect(pointInPolygon([5, 5], SQUARE)).toBe(false);
    expect(pointInPolygon([2, 4], SQUARE)).toBe(false);
  });

  it('computes bounding box', () => {
    expect(ringBBox(SQUARE)).toEqual([0, 4, 0, 3]);
  });
});
