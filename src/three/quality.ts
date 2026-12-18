/**
 * 质量分层（自适应 LOD）：按设备能力调节渲染档位。
 *
 * LOD 策略（Phase 4）：
 * - 地形几何细分（Terrain segments：96 / 128 / 180）— 远景细节层级
 * - 阴影贴图尺寸（1024 / 2048）— 光照细节层级
 * - 像素比 DPR 上限（1 / 1.5 / 2）与抗锯齿开关 — 填充率层级
 * - 建筑本就 InstancedMesh 单 draw call、地块为独立 Mesh（<500 无需合并）
 *
 * 纯函数、可注入（测试不依赖真实 navigator）。
 */

export type QualityTier = 'low' | 'mid' | 'high';

export interface QualitySettings {
  tier: QualityTier;
  /** renderer.setPixelRatio 上限 */
  dpr: number;
  /** 太阳阴影贴图边长 */
  shadowMapSize: number;
  /** 地形 PlaneGeometry 细分数 */
  terrainSegments: number;
  /** 抗锯齿（低端设备关闭以省填充率） */
  antialias: boolean;
}

export interface DeviceInfo {
  /** navigator.deviceMemory（GB，Chrome 系） */
  deviceMemory?: number;
  /** navigator.hardwareConcurrency */
  hardwareConcurrency?: number;
  /** window.devicePixelRatio */
  devicePixelRatio?: number;
}

/** 读取当前环境设备信息（jsdom/SSR 下字段可能缺失，走默认值） */
export function currentDeviceInfo(): DeviceInfo {
  const nav: Navigator | undefined = typeof navigator !== 'undefined' ? navigator : undefined;
  const mem = (nav as (Navigator & { deviceMemory?: number }) | undefined)?.deviceMemory;
  const winDpr = typeof window !== 'undefined' ? window.devicePixelRatio : undefined;
  return {
    deviceMemory: mem,
    hardwareConcurrency: nav?.hardwareConcurrency,
    devicePixelRatio: winDpr,
  };
}

/**
 * 设备 → 质量档位（纯函数）。
 * low：内存 ≤2GB 或核心 ≤2；mid：内存 ≤4GB 或核心 ≤4；其余 high。
 */
export function detectQuality(info: DeviceInfo = currentDeviceInfo()): QualitySettings {
  const mem = info.deviceMemory ?? 8;
  const cores = info.hardwareConcurrency ?? 8;
  const dpr = info.devicePixelRatio ?? 1;

  if (mem <= 2 || cores <= 2) {
    return { tier: 'low', dpr: 1, shadowMapSize: 1024, terrainSegments: 96, antialias: false };
  }
  if (mem <= 4 || cores <= 4) {
    return {
      tier: 'mid',
      dpr: Math.min(dpr, 1.5),
      shadowMapSize: 1024,
      terrainSegments: 128,
      antialias: true,
    };
  }
  return {
    tier: 'high',
    dpr: Math.min(dpr, 2),
    shadowMapSize: 2048,
    terrainSegments: 180,
    antialias: true,
  };
}
