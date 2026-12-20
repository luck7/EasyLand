/**
 * localStorage 持久化（Phase 5 · 防御性封装）。
 *
 * - 所有读写 try/catch：隐私模式/配额满/无 API 环境一律静默降级
 * - 读取时校验反序列化结果（坏 JSON → 回退默认值）
 * - 命名空间 easyland:v1:，按档案名分隔收藏集合
 */

const NS = 'easyland:v1';

export const STORAGE_KEYS = {
  profile: `${NS}:profile`,
  /** 收藏按本地档案分组；未建档时落在 device 组 */
  favorites: (profileName?: string | null) => `${NS}:fav:${profileName ?? 'device'}`,
} as const;

export function loadJson<T>(key: string, fallback: T, validate?: (v: unknown) => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validate) return validate(parsed);
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 配额/隐私模式：放弃持久化，不影响会话内使用
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // 同上
  }
}

export interface Profile {
  name: string;
  createdAt: number;
}

function isProfile(v: unknown): v is Profile {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as Profile).name === 'string' &&
    (v as Profile).name.trim() !== '' &&
    typeof (v as Profile).createdAt === 'number'
  );
}

export function loadProfile(): Profile | null {
  return loadJson<Profile | null>(STORAGE_KEYS.profile, null, (v) => (isProfile(v) ? v : null));
}

export function saveProfile(profile: Profile | null): void {
  if (profile) saveJson(STORAGE_KEYS.profile, profile);
  else removeKey(STORAGE_KEYS.profile);
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

export function loadFavorites(profileName?: string | null): string[] {
  return loadJson<string[]>(STORAGE_KEYS.favorites(profileName), [], (v) =>
    isStringArray(v) ? v : [],
  );
}

export function saveFavorites(profileName: string | null, favorites: string[]): void {
  saveJson(STORAGE_KEYS.favorites(profileName), favorites);
}
