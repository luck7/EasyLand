import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * SceneManager — three.js 场景生命周期管理（Phase 0 空场景）
 *
 * 职责：创建/销毁 renderer、scene、camera、controls 与动画循环。
 * 不依赖 React；UI 层通过命令接口与事件回调通信（见 docs/DESIGN.md）。
 * Phase 1 起将接入 Terrain / Parcels / Buildings / Lighting 等子模块。
 */
export class SceneManager {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private container: HTMLElement;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87b5d6);

    this.camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      2000,
    );
    this.camera.position.set(120, 90, 120);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minDistance = 20;
    this.controls.maxDistance = 600;
    this.controls.target.set(0, 0, 0);

    this.buildEmptyScene();
    this.resize();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.renderer.setAnimationLoop(() => this.tick());

    // Dev-only 调试入口（见 docs/DEVELOPMENT.md 第 9 节）
    if (import.meta.env.DEV) {
      (window as unknown as { __easyland?: unknown }).__easyland = {
        scene: this.scene,
        camera: this.camera,
        renderer: this.renderer,
      };
    }
  }

  /** Phase 0 空场景：地面 + 光照。Phase 1 替换为真实地形/地块。 */
  private buildEmptyScene(): void {
    // 地面（占位，后续由 Terrain 替换）
    const groundGeo = new THREE.PlaneGeometry(400, 400);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x9db98a });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 网格辅助（占位，Phase 1 移除或保留为调试）
    const grid = new THREE.GridHelper(400, 40, 0xffffff, 0xffffff);
    grid.material.transparent = true;
    grid.material.opacity = 0.15;
    grid.position.y = 0.1;
    this.scene.add(grid);

    // 光照：半球光（环境）+ 方向光（太阳，带阴影）
    const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x8a9a7b, 0.9);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(120, 160, 80);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -220;
    sun.shadow.camera.right = 220;
    sun.shadow.camera.top = 220;
    sun.shadow.camera.bottom = -220;
    sun.shadow.camera.far = 500;
    this.scene.add(sun);
  }

  private tick(): void {
    if (this.disposed) return;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /** 释放全部 WebGL 资源，避免 HMR/卸载时显存泄漏。 */
  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver?.disconnect();
    this.controls.dispose();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = (mesh as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (import.meta.env.DEV) {
      delete (window as unknown as { __easyland?: unknown }).__easyland;
    }
  }
}
