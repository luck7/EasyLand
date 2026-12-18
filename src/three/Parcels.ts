import * as THREE from 'three';
import { heightField, type HeightAt } from '../utils/heightfield';
import { polygonCentroid } from '../utils/geometry';
import type { LandParcel } from '../data/types';
import { GRADIENTS, LAND_USE_COLORS, sampleGradient, type LayerMode } from './colors';

const EXTRUDE_DEPTH = 0.5;
const SELECT_EMISSIVE = 0x666666;
const HOVER_EMISSIVE = 0x333333;
const FILTERED_OPACITY = 0.12;

interface ParcelMeta {
  landUse: LandParcel['landUse'];
  score: number;
  elevation: number;
  distFromCenter: number;
}

/**
 * 地块渲染：挤出多边形 + 多图层着色，底部贴合地形（逐顶点高度偏移）。
 * - 图层模式：用途 / 配套评分 / 交通距离 / 高程（颜色与 Legend 同源）
 * - 选中/悬停 emissive 高亮；被搜索筛掉的地块淡化（opacity）
 */
export class Parcels {
  readonly group = new THREE.Group();
  private readonly meshById = new Map<string, THREE.Mesh>();
  private readonly matById = new Map<string, THREE.MeshStandardMaterial>();
  private readonly metaById = new Map<string, ParcelMeta>();
  private readonly elevationRange: [number, number];
  private readonly distanceRange: [number, number];
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private layerMode: LayerMode = 'landUse';
  private readonly filteredOut = new Set<string>();

  constructor(parcels: LandParcel[], heightAt: HeightAt = heightField) {
    this.group.name = 'parcels';

    let elevMin = Infinity;
    let elevMax = -Infinity;
    let distMax = 0;
    for (const p of parcels) {
      const [cx, cz] = polygonCentroid(p.geometry.ring);
      elevMin = Math.min(elevMin, p.elevationM);
      elevMax = Math.max(elevMax, p.elevationM);
      distMax = Math.max(distMax, Math.hypot(cx, cz));
      this.metaById.set(p.id, {
        landUse: p.landUse,
        score: p.livabilityScore,
        elevation: p.elevationM,
        distFromCenter: Math.hypot(cx, cz),
      });
    }
    this.elevationRange = [elevMin, elevMax];
    this.distanceRange = [0, Math.max(distMax, 1)];

    for (const parcel of parcels) {
      const shape = new THREE.Shape();
      const ring = parcel.geometry.ring;
      // Shape 用 (x, y) 表示 (x, z)；rotateX(-90°) 后世界 z = -shapeY
      ring.forEach(([x, z], idx) => {
        if (idx === 0) shape.moveTo(x, -z);
        else if (idx === ring.length - 1 && x === ring[0]![0] && z === ring[0]![1])
          return; // 跳过闭合重复点
        else shape.lineTo(x, -z);
      });

      const geo = new THREE.ExtrudeGeometry(shape, { depth: EXTRUDE_DEPTH, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);

      // 逐顶点贴地：y += heightAt(x, z)，顶面始终高出地面 EXTRUDE_DEPTH
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, pos.getY(i) + heightAt(pos.getX(i), pos.getZ(i)));
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        color: LAND_USE_COLORS[parcel.landUse],
        roughness: 0.85,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.parcelId = parcel.id;
      mesh.name = `parcel:${parcel.id}`;
      this.meshById.set(parcel.id, mesh);
      this.matById.set(parcel.id, mat);
      this.group.add(mesh);
    }
  }

  private colorFor(id: string): number {
    const meta = this.metaById.get(id);
    if (!meta) return LAND_USE_COLORS.other;
    switch (this.layerMode) {
      case 'landUse':
        return LAND_USE_COLORS[meta.landUse];
      case 'amenity':
        return sampleGradient(GRADIENTS.score, meta.score / 100);
      case 'transport': {
        const [dMin, dMax] = this.distanceRange;
        return sampleGradient(GRADIENTS.distance, (meta.distFromCenter - dMin) / (dMax - dMin));
      }
      case 'elevation': {
        const [eMin, eMax] = this.elevationRange;
        const span = Math.max(eMax - eMin, 1e-9);
        return sampleGradient(GRADIENTS.elevation, (meta.elevation - eMin) / span);
      }
      case 'heat':
      case 'isochrone':
        // 热力/等时圈模式下地块保持用途底色，由覆盖层负责表达
        return LAND_USE_COLORS[meta.landUse];
    }
  }

  /** 切换图层着色模式并整体重着色 */
  setLayerMode(mode: LayerMode): void {
    if (this.layerMode === mode) return;
    this.layerMode = mode;
    for (const [id, mat] of this.matById) mat.color.setHex(this.colorFor(id));
  }

  /** 搜索/筛选命中的地块保留，其余淡化（不隐藏，保持空间上下文） */
  setFilteredOut(ids: ReadonlySet<string>): void {
    if (ids.size === this.filteredOut.size && [...ids].every((i) => this.filteredOut.has(i)))
      return;
    this.filteredOut.clear();
    for (const id of ids) this.filteredOut.add(id);
    for (const [id, mat] of this.matById) {
      const dim = this.filteredOut.has(id);
      mat.transparent = dim;
      mat.opacity = dim ? FILTERED_OPACITY : 1;
      mat.depthWrite = !dim;
    }
  }

  getTargets(): THREE.Object3D[] {
    return [this.group];
  }

  setSelected(id: string | null): void {
    this.selectedId = id;
    this.applyHighlight();
  }

  setHovered(id: string | null): void {
    this.hoveredId = id;
    this.applyHighlight();
  }

  private applyHighlight(): void {
    for (const [id, mat] of this.matById) {
      const emissive =
        id === this.selectedId
          ? SELECT_EMISSIVE
          : id === this.hoveredId
            ? HOVER_EMISSIVE
            : 0x000000;
      mat.emissive.setHex(emissive);
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
    this.group.clear();
    this.meshById.clear();
    this.matById.clear();
    this.metaById.clear();
    this.filteredOut.clear();
  }
}
