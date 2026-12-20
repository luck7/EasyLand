interface ExportMenuProps {
  /** 场景截图可用（WebGL + SceneManager 就绪） */
  canSceneShot: boolean;
  /** 报告图片可用（数据就绪；运行环境支持 2D 画布时导出成功） */
  canReport: boolean;
  status: string | null;
  onExportReportPng: () => void;
  onExportSceneShot: () => void;
  onPrint: () => void;
}

/**
 * 导出菜单（Phase 5 · 导出报告）：
 * - 报告图片（canvas 2D → PNG）
 * - 场景截图（WebGL drawingBuffer → PNG）
 * - 打印 / 存 PDF（window.print + @media print；避免 jsPDF 的 CJK 字体成本）
 */
export function ExportMenu({
  canSceneShot,
  canReport,
  status,
  onExportReportPng,
  onExportSceneShot,
  onPrint,
}: ExportMenuProps) {
  return (
    <div className="export-menu" role="group" aria-label="导出">
      <button
        type="button"
        disabled={!canReport}
        onClick={onExportReportPng}
        title="导出报告为 PNG 图片"
      >
        报告图片
      </button>
      <button
        type="button"
        disabled={!canSceneShot}
        onClick={onExportSceneShot}
        title="导出 3D 场景截图 PNG"
      >
        场景截图
      </button>
      <button type="button" onClick={onPrint} title="打开打印对话框，可另存为 PDF">
        打印/PDF
      </button>
      {status && (
        <span className="export-status" role="status" aria-live="polite">
          {status}
        </span>
      )}
    </div>
  );
}
