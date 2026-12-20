import { describe, expect, it } from 'vitest';
import { buildShareUrl, decodeShareState, encodeShareState } from '../../src/utils/share';

describe('share link codec', () => {
  it('roundtrips full state including Chinese search', () => {
    const state = {
      parcelId: 'parcel-3',
      layer: 'heat' as const,
      search: '晴川 学校',
      landUseFilter: 'residential' as const,
      compareIds: ['parcel-1', 'parcel-7'],
    };
    const hash = encodeShareState(state);
    expect(hash).not.toContain('#');
    expect(decodeShareState(hash)).toEqual(state);
    expect(decodeShareState(`#${hash}`)).toEqual(state); // 带 # 也可解
  });

  it('omits defaults so clean state encodes to empty string', () => {
    const hash = encodeShareState({
      parcelId: null,
      layer: 'landUse',
      search: '',
      landUseFilter: 'all',
      compareIds: [],
    });
    expect(hash).toBe('');
    expect(decodeShareState('')).toEqual({});
  });

  it('ignores unknown/invalid values instead of throwing', () => {
    const out = decodeShareState('#x=1&l=not-a-layer&f=casino&p=&s=');
    expect(out).toEqual({});
    expect(() => decodeShareState('%%%garbage&&&')).not.toThrow();
  });

  it('caps search length and compare count', () => {
    const out = decodeShareState(`#s=${'x'.repeat(200)}&c=a,b,c,d,e`);
    expect(out.search!.length).toBeLessThanOrEqual(64);
    expect(out.compareIds).toHaveLength(3);
  });

  it('builds absolute URL from base (jsdom location or override)', () => {
    const url = buildShareUrl({ parcelId: 'p1', layer: 'isochrone' });
    expect(url).toMatch(/^https?:\/\/[^/]+/);
    expect(url).toContain('#p=p1&l=isochrone');
    const custom = buildShareUrl({ parcelId: 'p2' }, 'https://example.com/EasyLand/');
    expect(custom).toBe('https://example.com/EasyLand/#p=p2');
  });
});
