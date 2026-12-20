import { describe, expect, it, vi } from 'vitest';
import { buildReportModel, reportToPng } from '../../src/utils/report';

const INPUT = {
  profileName: '小林',
  districtName: '晴川里',
  parcelCount: 20,
  buildingCount: 194,
  avgScore: 71,
  selected: {
    name: '晴川里 8 号',
    landUseLabel: '住宅',
    score: 76,
    components: [{ label: '配套距离', score: 80, weight: 0.4, contribution: 32 }],
    areaSqm: 2400,
    buildingCount: 13,
    amenityCount: 4,
    nearestAmenity: { name: '柳影公园', distanceM: 240 },
    massing: { coverageRatio: 0.35, floors: 6, far: 2.1, heightM: 19.2, totalBuiltSqm: 5040 },
  },
  favorites: [{ name: '晴川里 2 号', score: 88 }],
  compare: [
    { name: 'A', score: 76, areaSqm: 2400, buildingCount: 13, landUseLabel: '住宅' },
    { name: 'B', score: 82, areaSqm: 3100, buildingCount: 9, landUseLabel: '公园' },
  ],
};

describe('report model', () => {
  it('contains overview / selected / compare / favorites sections', () => {
    const m = buildReportModel(INPUT, new Date('2026-12-20T08:00:00+08:00'));
    expect(m.title).toContain('EasyLand');
    expect(m.generatedAt).toBeTruthy();
    const headings = m.sections.map((s) => s.heading);
    expect(headings).toContain('区域概览');
    expect(headings).toContain('选中地块');
    expect(headings.some((h) => h.startsWith('方案对比'))).toBe(true);
    expect(headings.some((h) => h.startsWith('收藏'))).toBe(true);

    const overview = m.sections.find((s) => s.heading === '区域概览')!;
    expect(overview.rows.find((r) => r.label === '区域')!.value).toBe('晴川里');
    expect(overview.rows.find((r) => r.label === '本地档案')!.value).toBe('小林');
  });

  it('selected section includes score components and massing line', () => {
    const m = buildReportModel(INPUT);
    const sel = m.sections.find((s) => s.heading === '选中地块')!;
    expect(sel.rows.some((r) => r.label.includes('配套距离'))).toBe(true);
    expect(sel.rows.some((r) => r.label === '试算方案')).toBe(true);
    expect(sel.rows.some((r) => r.label.includes('容积率'))).toBe(true);
  });

  it('omits optional sections when empty; handles missing profile', () => {
    const m = buildReportModel({ ...INPUT, profileName: null, favorites: [], compare: [] });
    expect(m.sections.map((s) => s.heading)).not.toContain('区域概览以下');
    expect(m.sections).toHaveLength(2); // 概览 + 选中
    const overview = m.sections[0]!;
    expect(overview.rows.find((r) => r.label === '本地档案')!.value).toContain('未建档');
  });

  it('drawReport/reportToPng return null without 2D canvas (jsdom)', () => {
    // jsdom 未实现 canvas 2D → 必须优雅降级而非抛错
    const m = buildReportModel(INPUT);
    expect(reportToPng(m)).toBeNull();
  });

  it('draws full report when a 2D context is available (mocked canvas)', () => {
    const m = buildReportModel(INPUT);
    const fillText = vi.fn();
    const ctx = {
      fillText,
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      closePath: vi.fn(),
      setLineDash: vi.fn(),
      measureText: vi.fn(() => ({ width: 42 })),
      font: '',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      textAlign: '',
      textBaseline: '',
      globalAlpha: 1,
    };
    const spyGet = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const spyDataUrl = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/png;base64,STUB');
    try {
      const url = reportToPng(m);
      expect(url).toBe('data:image/png;base64,STUB');
      const text = fillText.mock.calls.map((c) => String(c[0])).join('|');
      expect(text).toContain('EasyLand');
      expect(text).toContain('区域概览');
      expect(text).toContain('选中地块');
      expect(text).toContain('方案对比');
      expect(text).toContain('收藏');
      expect(text).toContain('小林');
    } finally {
      spyGet.mockRestore();
      spyDataUrl.mockRestore();
    }
  });
});
