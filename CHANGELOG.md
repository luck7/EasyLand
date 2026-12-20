# 变更日志

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### 新增（Phase 5 · 扩展）

- 本地档案（localStorage 昵称级，无服务器同步）+ 收藏地块 + 仅收藏过滤；收藏/试算/对比随档案分组持久化
- 状态分享链接：`#p=…&l=…&s=…&f=…&c=…` 全量编码（默认值省略、搜索 64 字符/对比 3 条截断），打开页面即还原
- 方案对比面板：≤3 地块分项贡献对照（得分 × 权重 = 贡献）、最优列高亮
- 体量试算：建筑密度/楼层滑杆 → 容积率、估算人口、限高提示 + 3D 透明体量预览盒（√覆盖占地、层高 3.2 m）
- 导出：报告 PNG（canvas 画布绘制，中文系统字体）、打印/PDF（`@media print`）、场景截图（WebGL `toDataURL`）
- PWA：`vite-plugin-pwa`（precache 应用外壳、数据 CacheFirst、manifest + 192/512/maskable 图标）、移动端触控目标与刘海安全区优化
- 测试：+36（share/persist/massing/report/store/UI/phase5Flow 全链路），e2e 新增 `phase5.spec.ts`

### 新增（Phase 4 · 打磨与发布）

- 自适应 LOD 质量分层（`three/quality.ts`）：按设备内存/核心数调节地形细分、阴影贴图、DPR、抗锯齿
- draw calls 审计（`three/perf.ts`）：FPS/绘制量采样、预算告警（< 100 calls）、dev 周期日志
- 可达性：ARIA（`aria-pressed`/`role=listbox`/`aria-live` 状态播报）、键盘快捷键（`1–6` 切图层、`Esc` 取消选中）、`:focus-visible`
- 响应式与触摸：窄屏底部抽屉细化、`touch-action: none`、`prefers-reduced-motion`
- E2E 关键路径（`tests/e2e/criticalPath.spec.ts`）+ CI e2e job；jsdom 关键路径集成测试等价覆盖
- README 全面补全（架构图、环境变量、测试策略、部署说明）

## [1.0.0] - 2026-12-18

### 新增

- **Phase 0 · 脚手架**：Vite 6 + React 18 + TypeScript strict + three.js、Vitest/Playwright/ESLint/Prettier、CI 流水线
- **Phase 1 · MVP 3D 场景**：程序化 Simplex 地形（贴地地块）、InstancedMesh 建筑、射线拾取、Mock 数据 + 加载即校验、详情卡片/图例
- **Phase 2 · 交互与 UI**：六图层着色 + 动态图例、搜索/用地筛选与 3D 双向联动（淡化 + 聚焦 + 自动滚动）、周边配套计算、悬浮工具栏、WebGL 降级提示
- **Phase 3 · 数据与分析**：
  - 宜居评分模型 v1（配套距离 0.4 / 交通可达 0.3 / 绿化覆盖 0.3，距离线性衰减），详情面板分项可解释
  - API 数据源（`/api/district.json` 契约 + `normalize` 脏数据规范化 + `dropped[]` 报告）与确定性生成脚本
  - DEM 混合高度场（`VITE_DEM_URL` 双线性采样，失败回退程序化地形）
  - 底图瓦片叠加（`VITE_MAP_TILE_URL`，WebMercator + 顶点置换贴合地形）
  - 宜居热力图层（IDW 48×48 顶点色场）与步行等时圈（75/150/225 m）

### 修复

- 加载遮罩永驻：`setData` 补 `loading:false`，遮罩层 `pointer-events: none` 防御（PR #5）

[Unreleased]: https://github.com/luck7/EasyLand/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/luck7/EasyLand/releases/tag/v1.0.0
