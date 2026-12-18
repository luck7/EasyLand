/**
 * 渲染性能采样与 draw calls 审计（Phase 4）。
 *
 * - readRenderInfo：从 renderer.info.render 提取每帧绘制量（纯函数）
 * - computeFps：按帧数/耗时计算 FPS（纯函数）
 * - auditDrawCalls：对照预算给出审计结论（目标 < 100 calls/帧）
 * - formatAudit：日志格式化（dev 下由 SceneManager 周期打印）
 */

export interface RenderInfoSnapshot {
  fps: number;
  calls: number;
  triangles: number;
  points: number;
  lines: number;
}

/** draw calls 预算（万级对象目标 60 FPS 的保守阈值，见 DESIGN.md 4.3） */
export const DRAW_CALL_BUDGET = 100;

/** renderer.info.render 的最小结构（便于测试注入） */
export interface RenderCounters {
  calls: number;
  triangles: number;
  points?: number;
  lines?: number;
}

export function readRenderInfo(counters: RenderCounters): Omit<RenderInfoSnapshot, 'fps'> {
  return {
    calls: counters.calls,
    triangles: counters.triangles,
    points: counters.points ?? 0,
    lines: counters.lines ?? 0,
  };
}

export function computeFps(frames: number, elapsedMs: number): number {
  if (elapsedMs <= 0) return 0;
  return Math.round((frames * 1000) / elapsedMs);
}

export function auditDrawCalls(calls: number): 'ok' | 'over-budget' {
  return calls <= DRAW_CALL_BUDGET ? 'ok' : 'over-budget';
}

export function formatAudit(sample: RenderInfoSnapshot): string {
  return (
    `fps=${sample.fps} calls=${sample.calls} ` +
    `tris=${sample.triangles} pts=${sample.points} lines=${sample.lines} ` +
    `[${auditDrawCalls(sample.calls)}]`
  );
}
