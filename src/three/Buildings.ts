import * as THREE from 'three';
import { heightField, type HeightAt } from '../utils/heightfield';
import { ringBBox } from '../utils/geometry';
import { mulberry32, randomInRange } from '../utils/prng';
import type { Building, LandParcel } from '../data/types';
import { LAND_USE_COLORS } from './colors';

/**
 * 建筑体量：InstancedMesh 一次性渲染全部建筑（Phase 1 约 194 栋）。
 * 逐实例颜色按所属地块用途着色（带轻微明度抖动，避免呆板）。
 */
export class Buildings {
  readonly mesh: THREE.InstancedMesh;
  /** 实例下标 → 建筑（拾取时由 instanceId 反查） */
  readonly buildingByInstance: Building[];

  constructor(buildings: Building[], parcels: LandParcel[], heightAt: HeightAt = heightField) {
    const parcelsById = new Map(parcels.map((p) => [p.id, p]));
    const count = buildings.length;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.05 });
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(count, 1));
    this.mesh.name = 'buildings';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.count = count;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const rng = mulberry32(20261217);

    buildings.forEach((b, i) => {
      const [minX, maxX, minZ, maxZ] = ringBBox(b.footprint.ring);
      const w = maxX - minX;
      const d = maxZ - minZ;
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;
      const baseY = heightAt(cx, cz) - 0.25;

      dummy.position.set(cx, baseY + b.heightM / 2, cz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w, b.heightM, d);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);

      const landUse = parcelsById.get(b.parcelId)?.landUse ?? 'other';
      color
        .setHex(LAND_USE_COLORS[landUse])
        .offsetHSL(0, randomInRange(rng, -0.03, 0.03), randomInRange(rng, -0.08, 0.08));
      this.mesh.setColorAt(i, color);
    });

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (count > 0) this.mesh.computeBoundingSphere();
    this.buildingByInstance = buildings;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
