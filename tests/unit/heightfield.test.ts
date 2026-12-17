import { describe, expect, it } from 'vitest';
import { createHeightField, heightField } from '../../src/utils/heightfield';

describe('heightfield', () => {
  it('is deterministic for the same seed', () => {
    const a = createHeightField(123);
    const b = createHeightField(123);
    const points: [number, number][] = [
      [0, 0],
      [50, -80],
      [-200, 130],
    ];
    for (const [x, z] of points) {
      expect(a(x, z)).toBe(b(x, z));
    }
  });

  it('different seeds produce different fields', () => {
    const a = createHeightField(1);
    const b = createHeightField(2);
    expect(a(10, 10)).not.toBe(b(10, 10));
  });

  it('keeps heights in a gentle range across the scene', () => {
    for (let x = -230; x <= 230; x += 46) {
      for (let z = -230; z <= 230; z += 46) {
        const y = heightField(x, z);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(20);
      }
    }
  });
});
