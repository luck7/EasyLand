/**
 * 导出报告（Phase 5）。
 *
 * - buildReportModel：把应用状态折叠为可打印的结构化模型（纯函数，单测覆盖）
 * - drawReport：模型 → 画布 2D 绘制 → PNG dataURL（胶水层；jsdom 无 2D 上下文时返回 null）
 *
 * PDF 路线决策：不引入 jsPDF（CJK 字体嵌入成本高、包体大），
 * 「存 PDF」走浏览器打印（window.print + @media print 样式），保真且零依赖。
 */

export interface ReportRow {
  label: string;
  value: string;
}

export interface ReportSection {
  heading: string;
  rows: ReportRow[];
}

export interface ReportModel {
  title: string;
  subtitle: string;
  generatedAt: string;
  sections: ReportSection[];
}

export interface CompareRow {
  name: string;
  score: number;
  areaSqm: number;
  buildingCount: number;
  landUseLabel: string;
}

export interface ReportInput {
  profileName?: string | null;
  districtName: string;
  parcelCount: number;
  buildingCount: number;
  avgScore: number;
  selected?: {
    name: string;
    landUseLabel: string;
    score: number;
    components: { label: string; score: number; weight: number; contribution: number }[];
    areaSqm: number;
    buildingCount: number;
    amenityCount: number;
    nearestAmenity?: { name: string; distanceM: number };
    massing?: {
      coverageRatio: number;
      floors: number;
      far: number;
      heightM: number;
      totalBuiltSqm: number;
    };
  };
  favorites: { name: string; score: number }[];
  compare: CompareRow[];
}

function fmt(n: number): string {
  return Number.isFinite(n) ? Math.round(n).toLocaleString('zh-CN') : '—';
}

/** 折叠为报告模型（纯函数；now 可注入便于测试） */
export function buildReportModel(input: ReportInput, now = new Date()): ReportModel {
  const sections: ReportSection[] = [];

  sections.push({
    heading: '区域概览',
    rows: [
      { label: '区域', value: input.districtName },
      { label: '地块 / 建筑', value: `${fmt(input.parcelCount)} / ${fmt(input.buildingCount)}` },
      { label: '平均宜居分', value: `${fmt(input.avgScore)} / 100` },
      { label: '本地档案', value: input.profileName ?? '未建档（设备本地）' },
    ],
  });

  if (input.selected) {
    const s = input.selected;
    const rows: ReportRow[] = [
      { label: '名称', value: s.name },
      { label: '用途', value: s.landUseLabel },
      { label: '宜居评分', value: `${fmt(s.score)} / 100` },
      ...s.components.map((c) => ({
        label: `  ${c.label}`,
        value: `${c.score} × ${c.weight} = ${c.contribution}`,
      })),
      { label: '用地面积', value: `${fmt(s.areaSqm)} ㎡` },
      { label: '地上建筑', value: `${fmt(s.buildingCount)} 栋` },
      { label: '周边配套', value: `${fmt(s.amenityCount)} 个` },
    ];
    if (s.nearestAmenity) {
      rows.push({
        label: '最近配套',
        value: `${s.nearestAmenity.name} · ${fmt(s.nearestAmenity.distanceM)} m`,
      });
    }
    if (s.massing) {
      rows.push(
        {
          label: '试算方案',
          value: `密度 ${Math.round(s.massing.coverageRatio * 100)}% × ${s.massing.floors} 层`,
        },
        { label: '  容积率 / 高度', value: `${s.massing.far} / ${s.massing.heightM} m` },
        { label: '  总建筑面积', value: `${fmt(s.massing.totalBuiltSqm)} ㎡` },
      );
    }
    sections.push({ heading: '选中地块', rows });
  }

  if (input.compare.length > 0) {
    sections.push({
      heading: `方案对比（${input.compare.length}）`,
      rows: input.compare.map((c) => ({
        label: c.name,
        value: `${c.landUseLabel} · ${c.score} 分 · ${fmt(c.areaSqm)} ㎡ · ${fmt(c.buildingCount)} 栋`,
      })),
    });
  }

  if (input.favorites.length > 0) {
    sections.push({
      heading: `收藏（${input.favorites.length}）`,
      rows: input.favorites.map((f) => ({ label: f.name, value: `${f.score} 分` })),
    });
  }

  return {
    title: 'EasyLand 宜居分析报告',
    subtitle: `区域：${input.districtName}`,
    generatedAt: now.toLocaleString('zh-CN', { hour12: false }),
    sections,
  };
}

/**
 * 报告模型 → 画布 PNG。返回 null 表示环境不支持 2D 画布（jsdom 等），
 * 调用方据此降级（提示走打印导出）。
 */
export function drawReport(model: ReportModel, width = 880): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  const lineH = 26;
  const padX = 40;
  const headH = 96;
  const totalRows = model.sections.reduce((a, s) => a + s.rows.length, 0);
  // 高度预算：头部 + 起始留白 + 每分区（标题行+分隔线+间距 ≈ 56）+ 行高 + 页脚
  const height = headH + 30 + model.sections.length * 56 + totalRows * lineH + 72;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 背景
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  // 头部
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, width, headH);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, "PingFang SC", sans-serif';
  ctx.fillText(model.title, padX, 42);
  ctx.font = '14px system-ui, "PingFang SC", sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(`${model.subtitle} · 生成于 ${model.generatedAt}`, padX, 70);

  // 分区
  let y = headH + 30;
  for (const section of model.sections) {
    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 17px system-ui, "PingFang SC", sans-serif';
    ctx.fillText(section.heading, padX, y);
    y += 8;
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    y += 22;

    ctx.font = '14px system-ui, "PingFang SC", sans-serif';
    for (const row of section.rows) {
      ctx.fillStyle = '#64748b';
      ctx.fillText(row.label, padX + 8, y);
      ctx.fillStyle = '#1a2a3a';
      ctx.fillText(row.value, padX + 240, y);
      y += lineH;
    }
    y += 10; // 分区间距
  }

  // 页脚
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px system-ui, "PingFang SC", sans-serif';
  ctx.fillText('EasyLand · 本报告为工具估算参考，不构成规划依据', padX, height - 24);

  return canvas;
}

/** 生成可下载的 dataURL；画布不可用时返回 null */
export function reportToPng(model: ReportModel): string | null {
  const canvas = drawReport(model);
  if (!canvas) return null;
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
