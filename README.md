# EasyLand · 宜居之地

基于 Web 的 **3D 土地/宜居性可视化应用**：程序化地形 + 地块/建筑体量 + 宜居评分模型 v1 + 热力/等时圈分析图层 + 底图瓦片叠加，开箱即用、零后端依赖。

> 技术栈：**Vite 6 + React 18 + TypeScript (strict) + three.js + Zustand + Vitest + Playwright**

<!-- TODO(发布时附图)：3D 场景总览 / 评分分项面板 / 热力图层截图，见 GitHub Release 附件 -->

## 功能特性

- **3D 场景**：混合高度场地形（`VITE_DEM_URL` 灰度 DEM 优先，Simplex 程序化回退）、挤出地块、InstancedMesh 建筑、太阳阴影
- **六图层切换**：地块用途 / 配套设施 / 交通可达 / 地形高程 / **宜居热力**（IDW 平滑场）/ **步行等时圈**（1/2/3 分钟）
- **宜居评分模型 v1**：配套距离 0.4 + 交通可达 0.3 + 绿化覆盖 0.3 加权；详情面板展示**分项（得分 × 权重 = 贡献）与计算依据**，评分可解释
- **数据源可切换**：内置确定性 Mock（默认）或 HTTP API（`/api/district.json` 半真实数据集，含脏数据规范化与契约校验）
- **底图瓦片**：`VITE_MAP_TILE_URL` 配置后可叠加 WebMercator 瓦片（顶点置换贴合地形）
- **交互**：射线拾取（点击/悬停/拖拽防误触）、列表 ↔ 场景四向联动、相机聚焦动画、搜索/用地筛选
- **可达性与响应式**：ARIA（toolbar/listbox/aria-pressed/aria-live 播报）、键盘快捷键（`1–6` 切图层、`Esc` 取消选中）、触摸手势、窄屏底部面板、`prefers-reduced-motion`
- **性能自适应**：按设备分三档 LOD（地形细分 / 阴影贴图 / DPR / 抗锯齿），dev 下 draw calls 审计日志
- **本地档案与收藏**：昵称级本地档案（localStorage，**无服务器同步**）、收藏地块、仅收藏过滤
- **分享与对比**：状态分享链接（`#p=…` hash 可还原选中/图层/筛选/对比）、≤3 地块方案对比表、**体量试算**（密度/楼层滑杆 + 3D 体量预览盒）
- **导出与 PWA**：报告 PNG（画布绘制）/ 打印-PDF（`@media print`）/ 场景截图；PWA 离线缓存（precache 应用外壳 + 数据 CacheFirst）与移动端触控/安全区优化

## 快速开始

```bash
git clone https://github.com/luck7/EasyLand.git && cd EasyLand
npm install
npm run dev          # http://localhost:5173
```

### 常用命令

| 命令                    | 说明                                                     |
| ----------------------- | -------------------------------------------------------- |
| `npm run dev`           | 开发服务器（HMR）                                        |
| `npm run build`         | 类型检查 + 生产构建 → `dist/`                            |
| `npm run preview`       | 本地预览构建产物（:4173）                                |
| `npm run typecheck`     | `tsc -b` 全量类型检查                                    |
| `npm run lint`          | ESLint                                                   |
| `npm run test`          | Vitest 单元/组件/集成测试                                |
| `npm run test:coverage` | 覆盖率（核心模块门槛 ≥ 80%）                             |
| `npm run test:e2e`      | Playwright E2E（需先 `npx playwright install chromium`） |

## 环境变量（`.env.local`）

| 变量                | 说明                                                                            | 默认   |
| ------------------- | ------------------------------------------------------------------------------- | ------ |
| `VITE_DATA_SOURCE`  | `mock`（内置数据）或 `api`（HTTP 数据契约）                                     | `mock` |
| `VITE_API_BASE_URL` | API 模式下的服务地址（同源可留空）                                              | —      |
| `VITE_MAP_TILE_URL` | 底图瓦片 URL 模板（如 `https://{s}.tile…/{z}/{x}/{y}.png`）；**留空则底图关闭** | 关闭   |
| `VITE_DEM_URL`      | DEM 灰度高程图 URL；留空/失败回退程序化地形                                     | 回退   |

> 详见 [开发指南 · 环境变量](./docs/DEVELOPMENT.md#4-环境变量) 与 [API 数据契约](./docs/DEVELOPMENT.md#41-api-数据契约vite_data_sourceapi)。

## 架构

```mermaid
flowchart LR
  subgraph UI["React UI 层 (src/ui + src/App)"]
    TB[Toolbar] --> ST[(Zustand store)]
    LG[Legend] --> ST
    PL[ParcelList] --> ST
    PI[ParcelInfoCard] --> ST
  end
  subgraph DATA["数据层 (src/data)"]
    DS[Mock / API DataSource] --> NZ[normalize 脏数据处理] --> VL[validate 契约]
    LV[livability 评分 v1] --> ST
    DEM[dem 高度场采样]
  end
  subgraph SCENE["three.js 场景层 (src/three)"]
    SM[SceneManager] --> TR[Terrain] & PA[Parcels] & BL[Buildings]
    SM --> HO[HeatOverlay] & ISO[Isochrones] & TL[TileLayer]
    SM --> Q[quality 自适应 LOD + perf 审计]
  end
  DS --> UI
  VL --> SM
  DEM --> SM
  ST -- layer/selection 命令 --> SM
  SM -- 事件回调 --> ST
```

分层原则与决策见 [整体设计](./docs/DESIGN.md)。

## 测试策略

- **单元/组件/集成**（Vitest + jsdom）：数据契约、评分模型、脏数据规范化、状态、UI、**关键路径集成测试**（`tests/unit/criticalPath.test.tsx`，mock WebGL/SceneManager）
- **E2E**（Playwright，`tests/e2e/`）：加载 → 拾取 → 面板 → 图层切换 + 冒烟；**CI 自动运行**（`.github/workflows/ci.yml` 的 `e2e` job）
- 覆盖率门槛（v8）：lines/functions/branches/statements **≥ 80%**（`vitest.config.ts`）；仅 `SceneManager.ts`（需真实 WebGL）与 `picking.ts`（事件仿真由 E2E 覆盖）例外

## 部署

**当前线上部署：[GitHub Pages](https://luck7.github.io/EasyLand/)**（合并到 main 由 `.github/workflows/deploy-pages.yml` 自动构建发布）。

构建产物为纯静态文件，也可部署到任意静态托管（Nginx / 对象存储 / Vercel / Netlify）：

```bash
npm run build          # 产物 → dist/
npm run preview        # 本地验证
```

- 部署前确认 `dist/index.html` 可访问、资源为相对路径
- 生产环境变量通过托管平台注入（`VITE_*` 构建时打包，**不含任何服务端密钥**）

## 文档

| 文档                              | 内容                                                             |
| --------------------------------- | ---------------------------------------------------------------- |
| [开发指南](./docs/DEVELOPMENT.md) | 开发环境、启动命令、项目结构、测试、环境变量、API 契约、常见问题 |
| [整体设计](./docs/DESIGN.md)      | 产品愿景、技术选型、分层架构、3D 场景设计、数据模型与数据流      |
| [计划与进度](./docs/ROADMAP.md)   | 分阶段里程碑（Phase 0–5）、Checklist、风险与完成定义             |
| [变更日志](./CHANGELOG.md)        | 版本发布记录（Keep a Changelog）                                 |

## License

[MIT](./LICENSE)
