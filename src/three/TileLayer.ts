import * as THREE from 'three';
import { heightField, type HeightAt } from '../utils/heightfield';

/**
 * 底图瓦片叠加（VITE_MAP_TILE_URL，未配置时整个功能关闭）
 *
 * 我们的场景是局部米制坐标，真实瓦片是 WGS84 Web-Mercator。
 * 通过一个地理锚点（区域中心的经纬度）做米制 ↔ 经纬度换算，
 * 再按标准 slippy-tile 公式计算 z/x/y，把每块瓦片放成
 * 贴合地形的纹理平面。纯数学部分（bbox/瓦片范围/URL）全部可单测。
 */

export interface GeoAnchor {
  /** 区域中心经纬度（局部坐标原点 [0,0] 对应处） */
  lng: number;
  lat: number;
}

export interface MetersBBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const EARTH_CIRCUMFERENCE = 40075016.68557849; // Web Mercator 世界周长（米）
const DEG = Math.PI / 180;

/** 米制局部坐标 → 经纬度 */
export function metersToLngLat(x: number, z: number, anchor: GeoAnchor): [number, number] {
  const dLat = z / 111320;
  const dLng = x / (111320 * Math.cos(anchor.lat * DEG));
  return [anchor.lng + dLng, anchor.lat + dLat];
}

/** 经纬度 → 米制局部坐标 */
export function lngLatToMeters(lng: number, lat: number, anchor: GeoAnchor): [number, number] {
  const z = (lat - anchor.lat) * 111320;
  const x = (lng - anchor.lng) * 111320 * Math.cos(anchor.lat * DEG);
  return [x, z];
}

/** 瓦片 x/y → 该瓦片西南角经纬度 */
export function tileToLngLat(x: number, y: number, z: number): [number, number] {
  const n = 2 ** z;
  return [(x / n) * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / DEG];
}

/** 经纬度 → 瓦片 x/y（向下取整） */
export function lngLatToTile(lng: number, lat: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = Math.max(-85.05112878, Math.min(85.05112878, lat)) * DEG;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x: Math.max(0, Math.min(n - 1, x)), y: Math.max(0, Math.min(n - 1, y)) };
}

/** 选择缩放级别：使瓦片边长 ≈ 目标米数（默认区域半宽的一半） */
export function pickZoom(anchor: GeoAnchor, targetTileMeters: number): number {
  const metersPerPixel = targetTileMeters / 256;
  const z = Math.log2((EARTH_CIRCUMFERENCE * Math.cos(anchor.lat * DEG)) / metersPerPixel) - 8;
  return Math.max(0, Math.min(19, Math.round(z)));
}

/** 覆盖 bbox 所需的瓦片范围（含边界钳制） */
export function tileRangeForBBox(
  bbox: MetersBBox,
  anchor: GeoAnchor,
  zoom: number,
): { x0: number; x1: number; y0: number; y1: number } {
  const n = 2 ** zoom;
  const [lngMin, latMin] = metersToLngLat(bbox.minX, bbox.minZ, anchor);
  const [lngMax, latMax] = metersToLngLat(bbox.maxX, bbox.maxZ, anchor);
  const a = lngLatToTile(lngMin, latMax, zoom); // 西北（屏幕上方）
  const b = lngLatToTile(lngMax, latMin, zoom); // 东南
  return {
    x0: Math.max(0, Math.min(a.x, b.x)),
    x1: Math.min(n - 1, Math.max(a.x, b.x)),
    y0: Math.max(0, Math.min(a.y, b.y)),
    y1: Math.min(n - 1, Math.max(a.y, b.y)),
  };
}

/** 展开瓦片 URL 模板：{z}/{x}/{y}/{s} */
export function tileUrl(template: string, z: number, x: number, y: number, s = 'abc'): string {
  return template
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
    .replace('{s}', s[Math.floor(Math.random() * s.length)] ?? 'a');
}

export class TileLayer {
  readonly group = new THREE.Group();
  private readonly materials: THREE.MeshStandardMaterial[] = [];
  private readonly textures: THREE.Texture[] = [];
  private disposed = false;

  constructor(
    template: string,
    anchor: GeoAnchor,
    bbox: MetersBBox,
    heightAt: HeightAt = heightField,
    /** 各向异性上限（由 renderer.capabilities.getMaxAnisotropy() 注入） */
    maxAnisotropy = 8,
  ) {
    this.group.name = 'tile-layer';
    const target = Math.max((bbox.maxX - bbox.minX) / 4, 150);
    const zoom = pickZoom(anchor, target);
    const range = tileRangeForBBox(bbox, anchor, zoom);
    const loader = new THREE.TextureLoader();

    for (let ty = range.y0; ty <= range.y1; ty++) {
      for (let tx = range.x0; tx <= range.x1; tx++) {
        // 瓦片四角的局部米制坐标
        const [lngNW, latNW] = tileToLngLat(tx, ty, zoom);
        const [lngSE, latSE] = tileToLngLat(tx + 1, ty + 1, zoom);
        const [x0, z1] = lngLatToMeters(lngNW, latNW, anchor); // 西北 → x 小, z 大
        const [x1, z0] = lngLatToMeters(lngSE, latSE, anchor); // 东南

        const w = x1 - x0;
        const d = z1 - z0;
        if (!Number.isFinite(w) || !Number.isFinite(d) || w <= 0 || d <= 0) continue;

        const geo = new THREE.PlaneGeometry(w, d, 8, 8);
        geo.rotateX(-Math.PI / 2);
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i) + (x0 + x1) / 2;
          const z = pos.getZ(i) + (z0 + z1) / 2;
          pos.setX(i, x);
          pos.setZ(i, z);
          pos.setY(i, heightAt(x, z) + 0.3); // 贴地，位于地块之下
        }
        pos.needsUpdate = true;
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({
          map: loader.load(tileUrl(template, zoom, tx, ty), undefined, undefined, () => {
            /* 瓦片加载失败：保留白底，不影响交互 */
          }),
          roughness: 1,
          metalness: 0,
          transparent: true,
          opacity: 0.9,
        });
        // 纹理带宽优化：sRGB + mipmap（默认开启）+ 各向异性过滤上限
        mat.map!.colorSpace = THREE.SRGBColorSpace;
        mat.map!.anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));

        const mesh = new THREE.Mesh(geo, mat);
        mesh.receiveShadow = false;
        mesh.renderOrder = -1; // 画在地块/建筑之下
        this.materials.push(mat);
        this.textures.push(mat.map!);
        this.group.add(mesh);
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.traverse((obj) => (obj as THREE.Mesh).geometry?.dispose());
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.materials.length = 0;
    this.textures.length = 0;
    this.group.clear();
  }
}
