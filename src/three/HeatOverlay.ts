import * as THREE from 'three';
import { heightField, type HeightAt } from '../utils/heightfield';

/**
 * 宜居热力图覆盖层：地块评分的平滑 IDW 插值场，
 * 以加色（AdditiveBlending）网格贴在地形上方。
 * 黑色 = 低值（加色无效果），红→黄 = 高值。
 */

export interface HeatSource {
  x: number;
  z: number;
  value: number; // 0–100
}

/** 纯函数：IDW 插值生成 resolution×resolution 热力网格（0–1 归一化） */
export function computeHeatGrid(
  sources: HeatSource[],
  resolution: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  power = 2,
): Float32Array {
  const grid = new Float32Array(resolution * resolution);
  if (sources.length === 0) return grid;
  const { minX, maxX, minZ, maxZ } = bounds;
  for (let j = 0; j < resolution; j++) {
    const z = minZ + ((maxZ - minZ) * j) / (resolution - 1);
    for (let i = 0; i < resolution; i++) {
      const x = minX + ((maxX - minX) * i) / (resolution - 1);
      let wSum = 0;
      let vSum = 0;
      for (const s of sources) {
        const d2 = (x - s.x) ** 2 + (z - s.z) ** 2;
        if (d2 < 1e-6) {
          vSum = s.value;
          wSum = 1;
          break;
        }
        const w = 1 / Math.pow(d2, power / 2);
        wSum += w;
        vSum += w * s.value;
      }
      grid[j * resolution + i] = wSum > 0 ? vSum / wSum : 0;
    }
  }
  return grid;
}

export class HeatOverlay {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.MeshBasicMaterial;

  constructor(
    sources: HeatSource[],
    heightAt: HeightAt = heightField,
    size = 460,
    resolution = 48,
  ) {
    const bounds = { minX: -size / 2, maxX: size / 2, minZ: -size / 2, maxZ: size / 2 };
    const grid = computeHeatGrid(sources, resolution, bounds);

    // 归一化（用实际值域，避免个别极值压暗整体）
    let min = Infinity;
    let max = -Infinity;
    for (const v of grid) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const span = Math.max(max - min, 1e-6);

    const geo = new THREE.PlaneGeometry(size, size, resolution - 1, resolution - 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    // 色带：黑 → 暗红 → 红 → 橙 → 黄（加色混合下黑=透明感）
    const ramp = [
      { t: 0, c: new THREE.Color(0x000000) },
      { t: 0.3, c: new THREE.Color(0x7f1d1d) },
      { t: 0.55, c: new THREE.Color(0xdc2626) },
      { t: 0.8, c: new THREE.Color(0xf59e0b) },
      { t: 1, c: new THREE.Color(0xfde047) },
    ];
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, heightAt(x, z) + 1.2); // 悬浮于地形上方

      const gi =
        Math.round(((z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * (resolution - 1)) *
          resolution +
        Math.round(((x - bounds.minX) / (bounds.maxX - bounds.minX)) * (resolution - 1));
      const t = Math.min(1, Math.max(0, ((grid[gi] ?? min) - min) / span));
      // 沿色带插值
      tmp.copy(ramp[0]!.c);
      for (let k = 1; k < ramp.length; k++) {
        const a = ramp[k - 1]!;
        const b = ramp[k]!;
        if (t <= b.t) {
          tmp.copy(a.c).lerp(b.c, (t - a.t) / Math.max(b.t - a.t, 1e-9));
          break;
        }
      }
      // 低值压暗（进一步避免低分区泛光）
      const dim = t < 0.15 ? t / 0.15 : 1;
      colors[i * 3] = tmp.r * dim;
      colors[i * 3 + 1] = tmp.g * dim;
      colors[i * 3 + 2] = tmp.b * dim;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'heat-overlay';
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
