import * as THREE from 'three';
import { heightField, type HeightAt } from '../utils/heightfield';

/**
 * 步行等时圈：以区域中心为起点的三条时间带（约 1 / 2 / 3 分钟，
 * 按 80 m/min 步行速度 → 80 / 160 / 240 m 半径），贴合地形渲染。
 */

export interface IsochroneBand {
  radiusM: number;
  minutes: number;
  color: number;
}

export const ISOCHRONE_BANDS: IsochroneBand[] = [
  { radiusM: 75, minutes: 1, color: 0x38bdf8 },
  { radiusM: 150, minutes: 2, color: 0x22c55e },
  { radiusM: 225, minutes: 3, color: 0xf59e0b },
];

export class Isochrones {
  readonly group = new THREE.Group();
  private readonly materials: THREE.MeshBasicMaterial[] = [];

  constructor(center: [number, number] = [0, 0], heightAt: HeightAt = heightField) {
    this.group.name = 'isochrones';
    for (const band of ISOCHRONE_BANDS) {
      const width = 10;
      const geo = new THREE.RingGeometry(Math.max(band.radiusM - width, 1), band.radiusM, 128);
      geo.rotateX(-Math.PI / 2);
      // 逐顶点贴地
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + center[0];
        const z = pos.getZ(i) + center[1];
        pos.setX(i, x);
        pos.setZ(i, z);
        pos.setY(i, heightAt(x, z) + 0.8);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();

      const mat = new THREE.MeshBasicMaterial({
        color: band.color,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `isochrone:${band.minutes}min`;
      mesh.renderOrder = 1;
      this.materials.push(mat);
      this.group.add(mesh);
    }
    this.group.visible = false;
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  dispose(): void {
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
    });
    for (const m of this.materials) m.dispose();
    this.materials.length = 0;
    this.group.clear();
  }
}
