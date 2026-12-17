import { describe, expect, it } from 'vitest';
import { formatArea, formatPricePerSqm } from '../../src/utils/format';

describe('formatArea', () => {
  it('formats small areas in ㎡', () => {
    expect(formatArea(500)).toBe('500 ㎡');
  });

  it('formats large areas in 万㎡', () => {
    expect(formatArea(25000)).toBe('2.50 万㎡');
  });

  it('handles invalid input', () => {
    expect(formatArea(-1)).toBe('—');
    expect(formatArea(NaN)).toBe('—');
  });
});

describe('formatPricePerSqm', () => {
  it('formats price with thousand separator', () => {
    expect(formatPricePerSqm(35000)).toBe('35,000 元/㎡');
  });

  it('handles invalid input', () => {
    expect(formatPricePerSqm(-5)).toBe('—');
  });
});
