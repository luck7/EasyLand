import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HeatOverlay } from '../../src/three/HeatOverlay';
import { Isochrones, ISOCHRONE_BANDS } from '../../src/three/Isochrones';
import { TileLayer } from '../../src/three/TileLayer';

/** jsdom 安全的覆盖层类测试（WebGL 纹理上传不发生，仅构造/显隐/释放） */

describe('HeatOverlay (class)', () => {
  it('constructs a hidden additive mesh and disposes cleanly', () => {
    const overlay = new HeatOverlay(
      [
        { x: -50, z: 0, value: 80 },
        { x: 50, z: 0, value: 40 },
      ],
      () => 1,
    );
    expect(overlay.mesh.name).toBe('heat-overlay');
    expect(overlay.mesh.visible).toBe(false); // 默认隐藏
    expect(overlay.mesh.renderOrder).toBe(2); // 画在地块之上
    expect((overlay.mesh.material as THREE.Material).blending).toBe(THREE.AdditiveBlending);
    overlay.dispose();
    expect(overlay.mesh.geometry.isBufferGeometry).toBe(true);
  });
});

describe('Isochrones (class)', () => {
  it('builds three hidden bands and toggles visibility', () => {
    const iso = new Isochrones([0, 0], () => 0);
    expect(iso.group.visible).toBe(false); // 默认隐藏
    expect(iso.group.children).toHaveLength(ISOCHRONE_BANDS.length);
    iso.setVisible(true);
    expect(iso.group.visible).toBe(true);
    iso.setVisible(false);
    expect(iso.group.visible).toBe(false);
    iso.dispose();
    expect(iso.group.children.length).toBe(0);
  });
});

describe('TileLayer (class)', () => {
  it('constructs displaced tile meshes for a small bbox and disposes', () => {
    const bbox = { minX: -120, maxX: 120, minZ: -90, maxZ: 90 };
    const layer = new TileLayer(
      'https://tile.example/{z}/{x}/{y}.png',
      { lng: 18.0686, lat: 59.3293 },
      bbox,
      () => 2,
      4, // anisotropy 上限注入
    );
    expect(layer.group.name).toBe('tile-layer');
    expect(layer.group.children.length).toBeGreaterThan(0);
    expect(layer.group.children.length).toBeLessThanOrEqual(64); // 不至于整球
    const mesh = layer.group.children[0] as THREE.Mesh;
    expect(mesh.renderOrder).toBe(-1); // 垫底
    const mat = mesh.material as THREE.MeshStandardMaterial;
    expect(mat.map!.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(mat.map!.anisotropy).toBe(4); // 注入的上限生效
    layer.dispose();
    expect(layer.group.children.length).toBe(0);
  });
});
