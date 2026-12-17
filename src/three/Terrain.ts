import * as THREE from 'three';
import { heightField, type HeightAt } from '../utils/heightfield';

/**
 * 程序化地形：Simplex 噪声高度场 + 高度分层顶点着色（沙地 → 草地 → 岩石）
 * Phase 3 接入真实 DEM 时替换本模块，保持 HeightAt 接口不变。
 */
export class Terrain {
  readonly mesh: THREE.Mesh;

  constructor(heightAt: HeightAt = heightField, size = 460, segments = 180) {
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const y = heightAt(pos.getX(i), pos.getZ(i));
      pos.setY(i, y);
      if (y < min) min = y;
      if (y > max) max = y;
    }

    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color(0xcbb88f);
    const cMid = new THREE.Color(0x7fa96b);
    const cHigh = new THREE.Color(0x8b8f96);
    const span = Math.max(max - min, 1e-6);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - min) / span;
      if (t < 0.6) tmp.copy(cLow).lerp(cMid, t / 0.6);
      else tmp.copy(cMid).lerp(cHigh, (t - 0.6) / 0.4);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'terrain';
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
