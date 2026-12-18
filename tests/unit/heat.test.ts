import { describe, expect, it } from 'vitest';
import { computeHeatGrid } from '../../src/three/HeatOverlay';

describe('computeHeatGrid (IDW)', () => {
  const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };

  it('returns a resolution×resolution grid', () => {
    const grid = computeHeatGrid([{ x: 0, z: 0, value: 50 }], 16, bounds);
    expect(grid).toHaveLength(16 * 16);
  });

  it('zero sources → all zeros', () => {
    const grid = computeHeatGrid([], 8, bounds);
    expect([...grid].every((v) => v === 0)).toBe(true);
  });

  it('single source: IDW yields its value everywhere (weighted avg of one point)', () => {
    const grid = computeHeatGrid([{ x: 0, z: 0, value: 100 }], 21, bounds);
    const mid = 10 * 21 + 10; // 中心点索引
    expect(grid[mid]!).toBeCloseTo(100, 3);
    expect([...grid].every((v) => Math.abs(v - 100) < 1e-6)).toBe(true);
  });

  it('higher value near the strong source, lower near the weak one', () => {
    const grid = computeHeatGrid(
      [
        { x: -60, z: 0, value: 90 },
        { x: 60, z: 0, value: 10 },
      ],
      21,
      bounds,
    );
    const left = 10 * 21 + 4; // x ≈ -60
    const right = 10 * 21 + 16; // x ≈ +60
    expect(grid[left]!).toBeGreaterThan(grid[right]!);
    expect(grid[left]!).toBeGreaterThan(70);
    expect(grid[right]!).toBeLessThan(30);
  });

  it('two equal sources: midpoint ≈ average', () => {
    const grid = computeHeatGrid(
      [
        { x: -50, z: 0, value: 20 },
        { x: 50, z: 0, value: 80 },
      ],
      21,
      bounds,
    );
    const mid = 10 * 21 + 10;
    expect(grid[mid]!).toBeCloseTo(50, 0);
  });
});
