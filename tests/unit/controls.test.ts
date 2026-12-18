import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Controls } from '../../src/three/Controls';

/** OrbitControls 封装的 jsdom 可测部分：构造、初始视角、更新、释放 */
describe('Controls', () => {
  it('applies initial 45° aerial view and disposes cleanly', () => {
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
    const dom = document.createElement('div');
    const controls = new Controls(camera, dom);

    // 初始全景视角（45° 俯视）
    expect(camera.position.x).toBeGreaterThan(0);
    expect(camera.position.y).toBeGreaterThan(0);
    expect(controls.target.y).toBeCloseTo(6);

    camera.position.set(80, 60, 80);
    controls.target.set(10, 0, 10);
    controls.update();
    expect(controls.target.x).toBeCloseTo(10);

    controls.dispose();
  });
});
