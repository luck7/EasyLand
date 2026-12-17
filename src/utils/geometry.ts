/**
 * 平面几何工具
 * Phase 1 约定：坐标为局部米制 [x, z]（原点 = 区域中心），
 * Phase 3 接入真实经纬度时在此层做投影转换。
 */

export type Pt = [number, number];
export type Ring = Pt[];

/** 环是否闭合（首尾点相同） */
export function isClosedRing(ring: Ring): boolean {
  if (ring.length < 4) return false;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (!first || !last) return false;
  return first[0] === last[0] && first[1] === last[1];
}

/** 闭合环副本（无则补首点） */
export function closeRing(ring: Ring): Ring {
  if (ring.length === 0) return ring;
  return isClosedRing(ring) ? [...ring] : [...ring, ring[0]!];
}

/** 鞋带公式求面积（㎡，绝对值）；自动忽略闭合重复点 */
export function ringArea(ring: Ring): number {
  const pts = closeRing(ring);
  if (pts.length < 4) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i]!;
    const [x2, z2] = pts[i + 1]!;
    sum += x1 * z2 - x2 * z1;
  }
  return Math.abs(sum) / 2;
}

/** 多边形质心（面积加权；退化时退回顶点平均） */
export function polygonCentroid(ring: Ring): Pt {
  const pts = closeRing(ring);
  if (pts.length < 4) {
    const n = Math.max(pts.length, 1);
    const sx = pts.reduce((s, p) => s + p[0], 0);
    const sz = pts.reduce((s, p) => s + p[1], 0);
    return [sx / n, sz / n];
  }
  let a = 0;
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i]!;
    const [x2, z2] = pts[i + 1]!;
    const cross = x1 * z2 - x2 * z1;
    a += cross;
    cx += (x1 + x2) * cross;
    cz += (z1 + z2) * cross;
  }
  if (Math.abs(a) < 1e-9) {
    const n = pts.length - 1;
    return [cx / (3 * n) || 0, cz / (3 * n) || 0];
  }
  const inv = 1 / (3 * a);
  return [cx * inv, cz * inv];
}

/** 射线法判断点是否在多边形内 */
export function pointInPolygon(p: Pt, ring: Ring): boolean {
  const pts = closeRing(ring);
  const [px, pz] = p;
  let inside = false;
  for (let i = 0, j = pts.length - 2; i < pts.length - 1; j = i++) {
    const [xi, zi] = pts[i]!;
    const [xj, zj] = pts[j]!;
    const hit = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

/** 轴对齐包围盒 [minX, maxX, minZ, maxZ] */
export function ringBBox(ring: Ring): [number, number, number, number] {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return [minX, maxX, minZ, maxZ];
}
