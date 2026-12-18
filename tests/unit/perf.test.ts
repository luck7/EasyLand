import { describe, expect, it } from 'vitest';
import {
  DRAW_CALL_BUDGET,
  auditDrawCalls,
  computeFps,
  formatAudit,
  readRenderInfo,
} from '../../src/three/perf';

describe('perf (draw calls audit)', () => {
  it('readRenderInfo extracts counters with safe defaults', () => {
    expect(readRenderInfo({ calls: 42, triangles: 123456 })).toEqual({
      calls: 42,
      triangles: 123456,
      points: 0,
      lines: 0,
    });
  });

  it('computeFps handles zero/negative elapsed', () => {
    expect(computeFps(60, 1000)).toBe(60);
    expect(computeFps(60, 0)).toBe(0);
    expect(computeFps(0, 500)).toBe(0);
  });

  it('auditDrawCalls enforces the budget', () => {
    expect(DRAW_CALL_BUDGET).toBeGreaterThan(0);
    expect(auditDrawCalls(12)).toBe('ok');
    expect(auditDrawCalls(DRAW_CALL_BUDGET)).toBe('ok');
    expect(auditDrawCalls(DRAW_CALL_BUDGET + 1)).toBe('over-budget');
  });

  it('formatAudit renders a parseable log line', () => {
    const line = formatAudit({ fps: 58, calls: 12, triangles: 90000, points: 0, lines: 0 });
    expect(line).toContain('fps=58');
    expect(line).toContain('calls=12');
    expect(line).toContain('[ok]');
    const bad = formatAudit({ fps: 30, calls: 500, triangles: 1, points: 0, lines: 0 });
    expect(bad).toContain('[over-budget]');
  });
});
