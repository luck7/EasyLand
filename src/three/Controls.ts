import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * OrbitControls 封装：阻尼、俯仰/距离限制、初始视角。
 * Phase 2 可扩展为飞行模式 / 关注点动画。
 */
export class Controls {
  private readonly controls: OrbitControls;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minDistance = 20;
    this.controls.maxDistance = 700;
    this.setInitialView(camera);
  }

  /** 45° 俯视全景：能看到整个区域与地形起伏 */
  setInitialView(camera: THREE.PerspectiveCamera): void {
    camera.position.set(160, 130, 160);
    this.controls.target.set(0, 6, 0);
    this.controls.update();
  }

  /** 视线目标点（只读引用，供聚焦动画读写） */
  get target(): THREE.Vector3 {
    return this.controls.target;
  }

  update(): void {
    this.controls.update();
  }

  dispose(): void {
    this.controls.dispose();
  }
}
