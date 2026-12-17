import type { Intersection, Object3D, PerspectiveCamera } from 'three';
import { Raycaster, Vector2 } from 'three';

/**
 * 射线拾取：悬停高亮 + 点击选中。
 * - pointermove → onHover（同时切换 cursor）
 * - pointerup（与 pointerdown 位移 < 6px，避免拖拽误选）→ onSelect(null = 空白处）
 */
export class Picking {
  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private downAt: { x: number; y: number } | null = null;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly dom: HTMLElement,
    private readonly getTargets: () => Object3D[],
    private readonly resolve: (hit: Intersection) => string | null,
    private readonly onSelect: (parcelId: string | null) => void,
    private readonly onHover: (parcelId: string | null) => void,
  ) {
    dom.addEventListener('pointermove', this.handleMove);
    dom.addEventListener('pointerdown', this.handleDown);
    dom.addEventListener('pointerup', this.handleUp);
    dom.addEventListener('pointerleave', this.handleLeave);
  }

  private toNdc(e: PointerEvent): void {
    const rect = this.dom.getBoundingClientRect();
    this.ndc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  private pick(e: PointerEvent): string | null {
    this.toNdc(e);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.getTargets(), true);
    const first = hits[0];
    return first ? this.resolve(first) : null;
  }

  private handleMove = (e: PointerEvent): void => {
    const id = this.pick(e);
    this.dom.style.cursor = id ? 'pointer' : '';
    this.onHover(id);
  };

  private handleDown = (e: PointerEvent): void => {
    this.downAt = { x: e.clientX, y: e.clientY };
  };

  private handleUp = (e: PointerEvent): void => {
    const down = this.downAt;
    this.downAt = null;
    if (!down) return;
    const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (dist >= 6) return; // 拖拽旋转，不视为点击
    this.onSelect(this.pick(e));
  };

  private handleLeave = (): void => {
    this.dom.style.cursor = '';
    this.onHover(null);
  };

  dispose(): void {
    this.dom.removeEventListener('pointermove', this.handleMove);
    this.dom.removeEventListener('pointerdown', this.handleDown);
    this.dom.removeEventListener('pointerup', this.handleUp);
    this.dom.removeEventListener('pointerleave', this.handleLeave);
  }
}
