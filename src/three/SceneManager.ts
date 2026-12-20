import * as THREE from 'three';
import type { LivabilityScore } from '../data/livability';
import type { Building, LandParcel } from '../data/types';
import { polygonCentroid, ringBBox } from '../utils/geometry';
import { heightField, type HeightAt } from '../utils/heightfield';
import { Buildings } from './Buildings';
import { Controls } from './Controls';
import { HeatOverlay, type HeatSource } from './HeatOverlay';
import { Isochrones } from './Isochrones';
import { Lighting } from './Lighting';
import { Parcels } from './Parcels';
import { Terrain } from './Terrain';
import { TileLayer, type GeoAnchor } from './TileLayer';
import type { LayerMode } from './colors';
import {
  auditDrawCalls,
  computeFps,
  formatAudit,
  readRenderInfo,
  type RenderInfoSnapshot,
} from './perf';
import { currentDeviceInfo, detectQuality, type QualitySettings } from './quality';
import { Picking } from './picking';

export interface SceneManagerOptions {
  parcels: LandParcel[];
  buildings: Building[];
  heightAt?: HeightAt;
  /** 宜居评分模型 v1 结果（热力图数据源；缺省回退 mock 分值） */
  scores?: Record<string, LivabilityScore>;
  /** 底图地理锚点（局部原点 [0,0] 对应的经纬度） */
  geoAnchor?: GeoAnchor;
  /** 质量档位（缺省按当前设备自动探测，见 three/quality.ts） */
  quality?: QualitySettings;
  /** 点击地块（null = 点击空白处取消选中） */
  onParcelSelect?: (parcelId: string | null) => void;
  /** 悬停地块（null = 移出） */
  onParcelHover?: (parcelId: string | null) => void;
}

/**
 * SceneManager — three.js 场景生命周期管理（Phase 1：地形/地块/建筑/拾取）
 *
 * 职责：组装 Terrain / Parcels / Buildings / Controls / Lighting / Picking，
 * 驱动动画循环与资源释放。不依赖 React / Zustand：数据与选中状态由外部注入，
 * 通过回调上抛点击事件（见 docs/DESIGN.md 分层架构）。
 */
export class SceneManager {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: Controls;
  private readonly lighting: Lighting;
  private readonly terrain: Terrain;
  private readonly parcelsView: Parcels;
  private readonly buildingsView: Buildings;
  private readonly picking: Picking;
  private readonly heatOverlay: HeatOverlay;
  private readonly isochrones: Isochrones;
  private readonly container: HTMLElement;
  private readonly quality: QualitySettings;
  private readonly stats = { fps: 0, calls: 0, triangles: 0 };
  private lastAuditAt = 0;
  private readonly centroids = new Map<string, THREE.Vector3>();
  /** 地块 bbox：中心 + 边长（体量试算预览盒 footprint） */
  private readonly footprints = new Map<string, { cx: number; cz: number; w: number; d: number }>();
  private massingMesh: THREE.Mesh | null = null;
  private readonly heightAt: HeightAt;
  private readonly geoAnchor: GeoAnchor;
  private readonly tileBBox: { minX: number; maxX: number; minZ: number; maxZ: number };
  private tileLayer: TileLayer | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private focusGoal: { target: THREE.Vector3; camPos: THREE.Vector3 } | null = null;
  private disposed = false;
  private frames = 0;
  private lastFpsAt = performance.now();

  constructor(container: HTMLElement, options: SceneManagerOptions) {
    this.container = container;

    // 质量分层（自适应 LOD）：DPR / 抗锯齿 / 阴影 / 地形细分按设备分级
    this.quality = options.quality ?? detectQuality(currentDeviceInfo());

    // renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: this.quality.antialias });
    this.renderer.setPixelRatio(this.quality.dpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 背景：天空色
    this.scene.background = new THREE.Color(0x87b5d6);
    this.scene.fog = new THREE.Fog(0x87b5d6, 500, 1100);

    // camera
    this.camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      2000,
    );

    // 场景模块
    this.heightAt = options.heightAt ?? heightField;
    this.lighting = new Lighting(this.scene, this.quality.shadowMapSize);
    this.terrain = new Terrain(this.heightAt, 460, this.quality.terrainSegments);
    this.parcelsView = new Parcels(options.parcels, this.heightAt);
    this.buildingsView = new Buildings(options.buildings, options.parcels, this.heightAt);
    this.scene.add(this.terrain.mesh, this.parcelsView.group, this.buildingsView.mesh);

    // 分析图层：热力（评分模型 v1）+ 步行等时圈
    const heatSources: HeatSource[] = options.parcels.map((p) => {
      const [cx, cz] = polygonCentroid(p.geometry.ring);
      return { x: cx, z: cz, value: options.scores?.[p.id]?.total ?? p.livabilityScore };
    });
    this.heatOverlay = new HeatOverlay(heatSources, this.heightAt);
    const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
    for (const p of options.parcels) {
      const [cx, cz] = polygonCentroid(p.geometry.ring);
      bounds.minX = Math.min(bounds.minX, cx);
      bounds.maxX = Math.max(bounds.maxX, cx);
      bounds.minZ = Math.min(bounds.minZ, cz);
      bounds.maxZ = Math.max(bounds.maxZ, cz);
    }
    if (!Number.isFinite(bounds.minX))
      Object.assign(bounds, { minX: -150, maxX: 150, minZ: -100, maxZ: 100 });
    this.tileBBox = bounds;
    this.isochrones = new Isochrones([0, 0], this.heightAt); // 等时圈以区域中心（局部原点）为起点
    this.geoAnchor = options.geoAnchor ?? { lng: 18.0686, lat: 59.3293 };
    this.scene.add(this.heatOverlay.mesh, this.isochrones.group);

    // 相机控制 + 拾取
    this.controls = new Controls(this.camera, this.renderer.domElement);
    const onParcelSelect = options.onParcelSelect;
    const onParcelHover = options.onParcelHover;
    this.picking = new Picking(
      this.camera,
      this.renderer.domElement,
      () => [this.parcelsView.group, this.buildingsView.mesh],
      this.resolveHit,
      (id) => onParcelSelect?.(id),
      (id) => {
        this.parcelsView.setHovered(id);
        onParcelHover?.(id);
      },
    );

    // 聚焦动画：用户开始操作时取消
    for (const parcel of options.parcels) {
      const [cx, cz] = polygonCentroid(parcel.geometry.ring);
      this.centroids.set(parcel.id, new THREE.Vector3(cx, 0, cz));
      const [minX, minZ, maxX, maxZ] = ringBBox(parcel.geometry.ring);
      this.footprints.set(parcel.id, {
        cx: (minX + maxX) / 2,
        cz: (minZ + maxZ) / 2,
        w: Math.max(maxX - minX, 1),
        d: Math.max(maxZ - minZ, 1),
      });
    }
    this.renderer.domElement.addEventListener('pointerdown', this.cancelFocus);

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
        stats: this.stats,
      };
    }
  }

  /** 射线命中 → 地块 id：建筑实例反查所属地块；其余对象向上找 userData */
  private resolveHit = (hit: THREE.Intersection): string | null => {
    if (hit.object === this.buildingsView.mesh && hit.instanceId != null) {
      return this.buildingsView.buildingByInstance[hit.instanceId]?.parcelId ?? null;
    }
    let obj: THREE.Object3D | null = hit.object;
    while (obj) {
      const id = obj.userData.parcelId;
      if (typeof id === 'string') return id;
      obj = obj.parent;
    }
    return null;
  };

  /** 外部（UI store）同步选中状态 → 场景高亮 */
  setSelectedParcel(id: string | null): void {
    this.parcelsView.setSelected(id);
  }

  /** 外部（UI store）同步悬停状态 → 场景高亮 */
  setHoveredParcel(id: string | null): void {
    this.parcelsView.setHovered(id);
  }

  /** 图层着色模式（与 Legend 同源）；热力/等时圈切换覆盖层可见性 */
  setLayerMode(mode: LayerMode): void {
    this.parcelsView.setLayerMode(mode);
    this.heatOverlay.mesh.visible = mode === 'heat';
    this.isochrones.setVisible(mode === 'isochrone');
  }

  /**
   * 底图瓦片开关（VITE_MAP_TILE_URL）。url 为空 → 关闭；
   * 首次开启时按当前地形/范围构建瓦片层。
   */
  setBasemap(url: string | null): void {
    if (!url) {
      if (this.tileLayer) this.tileLayer.group.visible = false;
      return;
    }
    if (!this.tileLayer) {
      this.tileLayer = new TileLayer(
        url,
        this.geoAnchor,
        this.tileBBox,
        this.heightAt,
        this.renderer.capabilities.getMaxAnisotropy(),
      );
      this.scene.add(this.tileLayer.group);
    }
    this.tileLayer.group.visible = true;
  }

  /** 搜索/筛选拟合：不在集合内的地块淡化 */
  setFilteredOut(ids: ReadonlySet<string>): void {
    this.parcelsView.setFilteredOut(ids);
  }

  /** 相机飞向地块（列表点击触发；用户按下指针即取消） */
  focusParcel(id: string): void {
    const c = this.centroids.get(id);
    if (!c) return;
    const target = new THREE.Vector3(c.x, c.y + 2, c.z);
    const dir = this.camera.position.clone().sub(this.controls.target);
    const dist = Math.min(Math.max(dir.length() * 0.7, 70), 150);
    dir.normalize();
    this.focusGoal = { target, camPos: target.clone().addScaledVector(dir, dist) };
  }

  private cancelFocus = (): void => {
    this.focusGoal = null;
  };

  private tick(): void {
    if (this.disposed) return;

    if (this.focusGoal) {
      const k = 0.12;
      this.controls.target.lerp(this.focusGoal.target, k);
      this.camera.position.lerp(this.focusGoal.camPos, k);
      if (this.controls.target.distanceTo(this.focusGoal.target) < 0.5) this.focusGoal = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    this.frames++;
    const now = performance.now();
    if (now - this.lastFpsAt >= 1000) {
      this.stats.fps = computeFps(this.frames, now - this.lastFpsAt);
      const counters = readRenderInfo(this.renderer.info.render);
      this.stats.calls = counters.calls;
      this.stats.triangles = counters.triangles;
      this.frames = 0;
      this.lastFpsAt = now;

      // draw calls 审计：dev 下每 5s 输出一次（预算见 three/perf.ts）
      if (import.meta.env.DEV && now - this.lastAuditAt >= 5000) {
        this.lastAuditAt = now;
        console.debug('[EasyLand][perf]', formatAudit(this.getPerfSample()));
        if (auditDrawCalls(this.stats.calls) === 'over-budget') {
          console.warn('[EasyLand][perf] draw calls 超预算：', this.stats.calls);
        }
      }
    }
  }

  /** 当前渲染采样（fps / draw calls / 三角面），供调试入口与审计使用 */
  getPerfSample(): RenderInfoSnapshot {
    return { fps: this.stats.fps, ...readRenderInfo(this.renderer.info.render) };
  }

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /**
   * 体量试算 3D 预览：在地块上放置半透明盒子。
   * 尺寸 = bbox × √coverage（面积占比等价），高度 = 楼层 × 3.2，底面贴合高度场。
   */
  setMassingPreview(
    parcelId: string | null,
    opts?: { coverageRatio: number; heightM: number },
  ): void {
    if (!parcelId || !opts) {
      if (this.massingMesh) this.massingMesh.visible = false;
      return;
    }
    const fp = this.footprints.get(parcelId);
    if (!fp) {
      if (this.massingMesh) this.massingMesh.visible = false;
      return;
    }
    if (!this.massingMesh) {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const mat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      this.massingMesh = new THREE.Mesh(geo, mat);
      this.massingMesh.name = 'massing-preview';
      this.massingMesh.visible = false;
      this.massingMesh.renderOrder = 3;
      this.scene.add(this.massingMesh);
    }
    const scale = Math.sqrt(Math.min(0.6, Math.max(0.05, opts.coverageRatio)));
    const w = fp.w * scale;
    const d = fp.d * scale;
    const h = Math.max(opts.heightM, 0.5);
    const groundY = this.heightAt(fp.cx, fp.cz);
    this.massingMesh.scale.set(w, h, d);
    this.massingMesh.position.set(fp.cx, groundY + h / 2 + 0.1, fp.cz);
    this.massingMesh.visible = true;
  }

  /** 当前帧截图（先同步渲染再读 drawingBuffer，避免空帧）；不可用返回 null */
  captureScreenshot(): string | null {
    try {
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  /** 释放全部 WebGL 资源，避免 HMR/卸载时显存泄漏 */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.cancelFocus);
    this.picking.dispose();
    this.controls.dispose();
    this.parcelsView.dispose();
    this.buildingsView.dispose();
    this.heatOverlay.dispose();
    this.isochrones.dispose();
    this.tileLayer?.dispose();
    this.terrain.dispose();
    this.lighting.dispose();
    if (this.massingMesh) {
      this.massingMesh.geometry.dispose();
      (this.massingMesh.material as THREE.Material).dispose();
      this.massingMesh.removeFromParent();
      this.massingMesh = null;
    }
    this.scene.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (import.meta.env.DEV) {
      delete (window as unknown as { __easyland?: unknown }).__easyland;
    }
  }
}
