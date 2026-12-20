import { beforeEach, describe, expect, it } from 'vitest';
import {
  STORAGE_KEYS,
  loadFavorites,
  loadJson,
  loadProfile,
  removeKey,
  saveFavorites,
  saveJson,
  saveProfile,
} from '../../src/utils/persist';

beforeEach(() => localStorage.clear());

describe('persist (defensive localStorage)', () => {
  it('loadJson/saveJson roundtrip', () => {
    saveJson('t', { a: 1 });
    expect(loadJson('t', { a: 0 })).toEqual({ a: 1 });
    expect(loadJson('missing', 42)).toBe(42);
  });

  it('bad JSON and validator rejection fall back', () => {
    localStorage.setItem('bad', '{oops');
    expect(loadJson('bad', 'fb')).toBe('fb');
    localStorage.setItem('str', '"not-a-number"');
    expect(loadJson('str', 7, (v) => (typeof v === 'number' ? v : 7))).toBe(7);
  });

  it('save/load profile with validation', () => {
    saveProfile({ name: '小林', createdAt: 123 });
    expect(loadProfile()).toEqual({ name: '小林', createdAt: 123 });
    saveProfile(null);
    expect(loadProfile()).toBeNull();
    // 坏数据
    localStorage.setItem(STORAGE_KEYS.profile, '{"name":5}');
    expect(loadProfile()).toBeNull();
  });

  it('favorites are scoped per profile name', () => {
    saveProfile({ name: '甲', createdAt: 1 });
    saveFavorites('甲', ['parcel-1']);
    saveFavorites(null, ['parcel-9']);
    expect(loadFavorites('甲')).toEqual(['parcel-1']);
    expect(loadFavorites(null)).toEqual(['parcel-9']);
    expect(loadFavorites('乙')).toEqual([]);
  });

  it('removeKey never throws', () => {
    expect(() => removeKey('nope')).not.toThrow();
  });
});
