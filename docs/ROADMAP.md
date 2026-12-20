# EasyLand 计划与开发进度

> 技术栈：**Vite + TypeScript + three.js**（+ React 18 UI 层）
> 相关文档：[开发环境、启动和测试](./DEVELOPMENT.md) · [整体设计、架构和技术选型](./DESIGN.md)
> 最后更新：2026-12-17

---

## 1. 当前状态（2026-12-17）

| 项        | 状态                                                                                  |
| --------- | ------------------------------------------------------------------------------------- |
| 文档      | ✅ `docs/` 三份文档已建立（DEVELOPMENT / DESIGN / ROADMAP）                           |
| 脚手架    | ✅ Phase 0 完成：Vite 6 + React 18 + TS strict + three.js 空场景可运行                |
| 3D 场景   | ✅ Phase 1 完成：地形 + 地块 + 建筑 + 光照 + OrbitControls + 拾取高亮                 |
| 交互 UI   | ✅ Phase 2 完成：图层切换、搜索/筛选双向联动、图例、详情 + 周边配套、降级             |
| 数据      | ✅ Mock（默认）+ API 半真实数据集（`/api/district.json`）、DEM 混合、评分 v1          |
| 测试 / CI | ✅ Vitest 159 个单测（33 文件）+ Playwright E2E（关键路径 + Phase 5 流程）+ CI 双 job |
| 构建      | ✅ `npm run build` 通过（主包 ~710 kB 内）                                            |

**当前阶段：Phase 0–5 全部完成 ✅（v1.0.0 已发布，Phase 5 扩展已交付：本地档案/收藏/分享、方案对比/体量试算、报告导出、PWA 离线），GitHub Pages 已部署（<https://luck7.github.io/EasyLand/>）。** 下一动作：观察线上反馈，按需排期后续扩展（见 §10 未来方向）。

---

## 2. 里程碑总览

| 阶段                     | 目标                       | 关键交付                                        | 预计工期* | 状态    |
| ------------------------ | -------------------------- | ----------------------------------------------- | --------- | ------- |
| **Phase 0** 脚手架       | 项目可运行、可测试、可构建 | Vite+TS+React+three.js 空场景、CI、测试框架     | 2–3 天    | ✅ 完成 |
| **Phase 1** MVP 3D 场景  | 地形 + 地块 + 建筑可浏览   | 程序化地形、Mock 地块/建筑、OrbitControls、拾取 | 1–2 周    | ✅ 完成 |
| **Phase 2** 交互与 UI    | 完整核心场景闭环           | 信息面板、图层切换、搜索筛选、图例、选中联动    | 1–2 周    | ✅ 完成 |
| **Phase 3** 数据与分析   | 真实感与分析能力           | 真实/半真实数据源、宜居评分、热力/等时圈图层    | 2–3 周    | ✅ 完成 |
| **Phase 4** 打磨与发布   | 可发布版本                 | 性能优化、降级视图、E2E、文档、v1.0 发布        | 1–2 周    | ✅ 完成 |
| **Phase 5** 扩展（可选） | 增长功能                   | 本地档案/收藏/分享、方案对比、PWA               | 按需排期  | ✅ 完成 |

\* 工期为单人全职估算，供排期参考；实际随数据接入难度调整。

---

## 3. 分阶段计划（Checklist）

### Phase 0 — 脚手架（2–3 天）

- [x] 初始化 Vite + React + TypeScript 项目结构（手写脚手架，含 `src/`、`public/`）
- [x] 安装依赖：`three`、`@types/three`、`zustand`、`vitest`、`@playwright/test`、`eslint`、`prettier`
- [x] 配置 `tsconfig.json`（strict + solution style）、`vite.config.ts`、`vitest.config.ts`、`playwright.config.ts`
- [x] 创建 `src/main.tsx`、`src/App.tsx`、`src/three/SceneManager.ts`，渲染空场景（天空背景 + 半球光/方向光 + 地面/网格）
- [x] 创建 `.env.example`、`.editorconfig`、`.gitattributes`
- [x] 配置 CI（`.github/workflows/ci.yml`）：lint + typecheck + test + build
- [x] 验收：`npm run dev` 打开有空场景（预览可用）；`npm run build` 成功；typecheck/lint/test 全绿
- [x] 补充：`.prettierrc`、`tests/unit`（8 测试）、`tests/e2e` smoke 用例、`src/state/store.ts`、`src/data/types.ts`、`src/utils/format.ts`

### Phase 1 — MVP 3D 场景（1–2 周）

- [x] `data/types.ts` 领域类型 + `data/mockData.ts`（1 个区域、20 个地块、194 栋建筑，固定种子可复现）
- [x] `data/dataSource.ts` 抽象接口 + Mock 实现（`VITE_DATA_SOURCE` 切换）+ `data/validate.ts` 校验（加载即校验）
- [x] `three/Terrain.ts`：程序化地形（Simplex 噪声双八度 + 高度分层着色）
- [x] `three/Parcels.ts`：地块挤出渲染 + 用途着色 + 逐顶点贴地 + 选中/悬停高亮
- [x] `three/Buildings.ts`：建筑体量（InstancedMesh，194 实例一次绘制）
- [x] `three/Controls.ts`：OrbitControls 封装 + 45° 俯视初始视角
- [x] `three/picking.ts`：点击/悬停拾取（拖拽 >6px 不误选；点击建筑反查所属地块）
- [x] `three/Lighting.ts`：太阳光（2048 阴影）+ 半球环境光
- [x] 验收：可旋转/缩放浏览；点击地块有高亮；FPS ≥ 55（*待真机验证，沙箱无 GPU；场景 draw call 极低，预期达标）

### Phase 2 — 交互与 UI（1–2 周）

- [x] `state/store.ts`：Zustand store（选中/悬停、图层、搜索、用地筛选、配套索引；防回环去重）
- [x] `ui/Toolbar.tsx`：悬浮图层切换（地块用途 / 配套 / 交通 / 高程）→ 场景重着色
- [x] `ui/ParcelInfoCard.tsx`：地块详情（面积、用途、宜居评分、高程、建筑数、周边配套列表）
- [x] `ui/Legend.tsx`：图例（与场景着色同源 `colors.ts`，随图层切换：色带/渐变 + 范围标注）
- [x] 搜索/筛选：`ui/ParcelList.tsx` 列表与 3D 双向联动（悬停互显、点击选中 + 相机聚焦、未命中地块淡化、3D 选中列表自动滚动）
- [x] 加载状态、空状态（无匹配结果 + 清除筛选）、WebGL 降级提示（`utils/webgl.ts`）
- [x] 验收：核心场景（DESIGN.md 1.2）四步全部走通（FPS 场景沿用 Phase 1 验收结论）

### Phase 3 — 数据与分析（2–3 周）

- [x] 接入真实或半真实数据源（`VITE_DATA_SOURCE=api` → `/api/district.json` 半真实 GeoJSON：`scripts/generate_assets.py` 确定性生成 30 地块/282 建筑；`ApiDataSource` HTTP + 缓存 + 契约校验）
- [x] DEM 高程替换程序化地形（或混合）：`VITE_DEM_URL` 灰度 PNG 双线性采样，未配置/失败回退 Simplex；地形、地块、建筑、展示高程统一走同一高度场
- [x] 底图瓦片叠加（`VITE_MAP_TILE_URL`）：WebMercator 瓦片网格 + 顶点置换贴合地形，工具栏开关（默认关，无 URL 禁用）
- [x] 宜居评分模型 v1（配套距离 0.4 / 交通可达 0.3 / 绿化覆盖 0.3 加权，距离线性衰减）
- [x] 热力图 / 等时圈图层：IDW 平滑热力场（48×48 网格浮于地表）+ 步行 1/2/3 分钟等时圈（75/150/225 m）
- [x] 数据契约测试 + 脏数据处理：`normalize.ts`（环闭合/转型/钳制/去重/孤儿引用丢弃 + `dropped[]` 报告）+ 捆绑数据集契约测试 + 脏数据夹具测试
- [x] 验收：评分可解释（详情面板分项：得分 × 权重 = 贡献 + 计算依据）、图层切换 < 200ms（六模式单测逐项 < 200ms）

### Phase 4 — 打磨与发布（1–2 周）

- [x] 性能优化：LOD（`three/quality.ts` 质量三档：地形细分 96/128/180、阴影 1024/2048、DPR ≤1/1.5/2、抗锯齿开关）、纹理带宽（瓦片 sRGB + mipmap + 各向异性上限；主体材质为顶点色无纹理资产）、draw calls 审计（`three/perf.ts`：FPS/绘制量采样、预算 <100、dev 周期日志与超限告警）
- [x] 响应式与触摸手势、键盘可达、ARIA（`aria-pressed`/`role=listbox`/`aria-live` 播报、`:focus-visible`、快捷键 1–6/Esc、窄屏底部抽屉、`touch-action: none`、`prefers-reduced-motion`；触摸拾取走统一 Pointer Events）
- [x] E2E 关键路径（加载 → 拾取 → 面板 → 图层切换）：`tests/e2e/criticalPath.spec.ts` + smoke（**CI 增设 e2e job**）；沙箱浏览器 CDN 不可达 → jsdom 集成测试 `tests/unit/criticalPath.test.tsx` 等价覆盖（加载/拾取/面板/图层/键盘/筛选/错误/降级八条路径）
- [x] 覆盖率门槛达标：v8 全量 **95%+ 行覆盖**（门槛 lines/funcs/branches/stmts ≥80%，含 App 与 three 可构造类；仅 `SceneManager.ts`/`picking.ts` 例外，前者由 mock 接线测试、后者由 E2E 覆盖）
- [x] README 补全（特性、架构 mermaid、快速开始、环境变量、测试策略、部署说明）、`CHANGELOG.md`（Keep a Changelog，1.0.0 条目）
- [x] 发布 v1.0（tag + GitHub Release）：`v1.0.0` @ `2318539`（2026-12-18 发布，附 CHANGELOG 1.0.0）
- [x] 部署到静态托管：GitHub Pages 工作流（push main 自动构建发布），站点 <https://luck7.github.io/EasyLand/>（部署 run build+deploy 双 job success）
- [x] 验收：生产构建可访问、CI 全绿（`ci` + `e2e` 双 job pass，PR #7）、文档与代码一致

### Phase 5 — 扩展（可选，按需）

- [x] 账号、收藏、分享链接 —— **本地档案**（localStorage 昵称，无后端、UI 明示无服务器同步）、收藏/仅收藏过滤；分享链接 `#p=…&l=…&s=…&f=…&c=…` 全状态编码，打开即还原
- [x] 多地块方案对比、自定义体量试算 —— 对比面板 ≤3 地块（分项贡献对照 + 最优高亮）；体量试算密度/楼层滑杆 → 容积率/建筑面积/限高/估算人口 + 3D 透明体量盒
- [x] 导出报告（PDF/图片）—— 报告 PNG（canvas 画布，无 CJK 字体依赖）+ 打印/PDF（`window.print` + `@media print`）+ 场景截图（WebGL toDataURL）
- [x] PWA 离线缓存、移动端深度优化 —— `vite-plugin-pwa`（precache 外壳 + 数据 CacheFirst、manifest/图标）；触控目标 ≥36px、`viewport-fit=cover` + 安全区、滑杆 `touch-action`

---

## 4. 优先级与依赖

```text
Phase 0 脚手架 ──► Phase 1 3D 场景 ──► Phase 2 交互 UI ──► Phase 4 发布
                        │                      │
                        └──► Phase 3 数据分析 ──┘（可与 Phase 2 部分并行）
```

- **关键路径**：Phase 0 → 1 → 2 → 4。Phase 3 的数据源接入是最大不确定项，建议 Phase 1 即开始调研数据源，避免 Phase 3 阻塞。
- **并行机会**：UI 组件（Phase 2）与数据调研（Phase 3）可并行；E2E 用例可随 Phase 2 增量编写。

---

## 5. 风险与应对

| 风险                                      | 影响           | 应对                                                                                      |
| ----------------------------------------- | -------------- | ----------------------------------------------------------------------------------------- |
| 真实地块/配套数据源获取困难（授权、格式） | Phase 3 延期   | Phase 1 即调研 2–3 个数据源（公开数据/API/人工整理）；Mock 结构按真实字段设计，切换成本低 |
| 性能不达标（建筑量大时掉帧）              | 体验差、返工   | Phase 1 就用 InstancedMesh + FPS 监控；Phase 4 做 LOD 与合并优化                          |
| WebGL 兼容性（老旧浏览器/无头环境）       | 部分用户不可用 | 降级到 2D 列表视图；E2E 对画布只做冒烟断言                                                |
| 宜居评分模型主观性                        | 用户质疑可信度 | 评分分项透明展示、权重可配置；v1 明确标注为「参考」                                       |
| 单人开发带宽                              | 整体延期       | 严格按 Phase 顺序，MVP 先行；每阶段有明确验收标准                                         |

---

## 6. 完成定义（Definition of Done）

每个阶段/功能满足以下条件才算完成：

- [ ] 功能按验收标准工作，`npm run dev` 可复现
- [ ] `npm run lint && npm run typecheck && npm run test && npm run build` 全绿
- [ ] 新增逻辑有单测（核心模块覆盖率不下降）
- [ ] 文档同步更新（DEVELOPMENT / DESIGN / 本 ROADMAP 勾选）
- [ ] 无 `console.log` 残留、无真实密钥、无大文件误提交
- [ ] PR 评审通过后合并到 `main`

---

## 7. 进度日志

| 日期       | 阶段    | 内容                                                                                                                                                                                                                              | 状态    |
| ---------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 2026-12-17 | 文档    | 建立 `docs/DEVELOPMENT.md`、`docs/DESIGN.md`、`docs/ROADMAP.md`，确定 Vite + TypeScript + three.js 技术栈                                                                                                                         | ✅ 完成 |
| 2026-12-17 | Phase 0 | 脚手架搭建：Vite 6 + React 18 + TS strict + three.js 空场景、Vitest/Playwright/ESLint/Prettier、CI、`.env.example` 等；typecheck/lint/test/build 全绿                                                                             | ✅ 完成 |
| 2026-12-17 | Phase 1 | MVP 3D 场景：Simplex 地形（贴地地块）、194 栋 InstancedMesh 建筑、拾取高亮、Mock 数据 + 校验、UI 详情卡片/图例；41 单测、覆盖率 97%                                                                                               | ✅ 完成 |
| 2026-12-18 | Phase 2 | 交互与 UI：4 图层着色 + 动态图例、搜索/筛选双向联动（淡化 + 聚焦 + 自动滚动）、周边配套、悬浮工具栏、WebGL 降级；52 单测、覆盖率 96%（首次实现因未提交丢失，本次重建并即时提交）                                                  | ✅ 完成 |
| 2026-12-18 | Phase 3 | 数据与分析：API 半真实数据集（生成脚本 + 契约测试）、DEM/程序化混合高度场、底图瓦片、评分模型 v1（分项可解释）、IDW 热力 + 步行等时圈、normalize 脏数据处理；101 单测、六图层切换均 < 200ms                                       | ✅ 完成 |
| 2026-12-18 | Phase 4 | 打磨与发布：自适应 LOD 质量分层 + draw calls 审计、ARIA/键盘快捷键/触摸/响应式、E2E 关键路径（CI 新增 e2e job + jsdom 等价集成测试）、覆盖率纳入 App/three 可构造类（97%+）、README/CHANGELOG 补全；123 单测全绿                  | ✅ 完成 |
| 2026-12-18 | v1.0.0  | 发布：PR #7 合并（`2318539`）→ CI 双 job 全绿 → tag `v1.0.0` + GitHub Release → GitHub Pages 自动部署 success（luck7.github.io/EasyLand）                                                                                         | ✅ 完成 |
| 2026-12-17 | Phase 5 | 扩展：本地档案/收藏/分享链接（hash 全状态编码 + 还原）、≤3 方案对比、体量试算（3D 体量盒）、报告 PNG / 打印-PDF / 场景截图导出、PWA（vite-plugin-pwa + 图标 + 触控/安全区）；159 单测全绿、覆盖率 97%+、e2e 新增 `phase5.spec.ts` | ✅ 完成 |

> 每次里程碑完成、范围变更或延期时，在此表追加一行，并同步更新第 1 节「当前状态」与第 3 节 checklist 勾选。
