import * as THREE from 'three';
import { heightField, type HeightAt } from '../utils/heightfield';
import type { LandParcel } from '../data/types';
import { LAND_USE_COLORS } from './colors';

const EXTRUDE_DEPTH = 0.5;
const SELECT_EMISSIVE = 0x666666;
const HOVER_EMISSIVE = 0x333333;

/**
 * 地块渲染：挤出多边形 + 用途着色，底部贴合地形（逐顶点高度偏移）。
 * 拾取目标带 userData.parcelId；选中/悬停通过 emissive 高亮。
 */
export class Parcels {
  readonly group = new THREE.Group();
  private readonly matById = new Map<string, THREE.MeshStandardMaterial>();
  private selectedId: string | null = null;
  private hoveredId: string | null = null;

  constructor(parcels: LandParcel[], heightAt: HeightAt = heightField) {
    this.group.name = 'parcels';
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
      this.matById.set(parcel.id, mat);
      this.group.add(mesh);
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
  }
}
