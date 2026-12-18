import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Buildings } from '../../src/three/Buildings';
import { Lighting } from '../../src/three/Lighting';
import { Terrain } from '../../src/three/Terrain';
import { mockBuildings, mockParcels } from '../../src/data/mockData';

/** jsdom 可构造的场景模块（不含 WebGLRenderer 的 SceneManager）——构造/资源释放覆盖 */

describe('Terrain', () => {
  it('builds a displaced plane and disposes', () => {
    const t = new Terrain(undefined, 460, 96); // 低档位细分
    expect(t.mesh.geometry.type).toBe('PlaneGeometry');
    const pos = t.mesh.geometry.attributes.position!;
    expect(pos.count).toBeGreaterThan(0);
    expect(t.mesh.receiveShadow).toBe(true);
    t.dispose();
    expect(t.mesh.parent).toBeNull();
  });
});

describe('Lighting', () => {
  it('adds hemisphere + shadow sun with configurable map size', () => {
    const scene = new THREE.Scene();
    const l = new Lighting(scene, 1024);
    expect(scene.children).toHaveLength(2);
    const sun = scene.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as
      THREE.DirectionalLight | undefined;
    expect(sun?.shadow.mapSize.x).toBe(1024); // 质量分层注入
    l.dispose();
    expect(scene.children).toHaveLength(0);
  });
});

describe('Buildings (InstancedMesh)', () => {
  it('creates one instance per building with parcel back-reference', () => {
    const view = new Buildings(mockBuildings, mockParcels);
    expect(view.mesh.count).toBe(mockBuildings.length);
    expect(view.buildingByInstance).toHaveLength(mockBuildings.length);
    expect(view.buildingByInstance[0]?.parcelId).toBeTruthy();
    view.dispose();
    expect(view.mesh.parent).toBeNull();
  });
});
