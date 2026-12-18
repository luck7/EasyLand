import * as THREE from 'three';

/** 光照：半球环境光 + 带阴影的太阳方向光 */
export class Lighting {
  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;

  constructor(scene: THREE.Scene, shadowMapSize = 2048) {
    this.hemi = new THREE.HemisphereLight(0xbfd9ff, 0x8a9a7b, 0.9);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff6e5, 1.7);
    this.sun.position.set(140, 180, 90);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    this.sun.shadow.camera.left = -240;
    this.sun.shadow.camera.right = 240;
    this.sun.shadow.camera.top = 240;
    this.sun.shadow.camera.bottom = -240;
    this.sun.shadow.camera.far = 600;
    this.sun.shadow.bias = -0.0004;
    scene.add(this.sun);
  }

  dispose(): void {
    this.hemi.removeFromParent();
    this.hemi.dispose();
    this.sun.removeFromParent();
    this.sun.dispose();
  }
}
