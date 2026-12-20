# EasyLand 开发指南

> 技术栈：**Vite + TypeScript + three.js**（+ React 18 构建 UI 层）
> 适用对象：首次接手 EasyLand 的开发者
> 相关文档：[整体设计与架构](./DESIGN.md) · [计划与开发进度](./ROADMAP.md)

---

## 1. 环境要求

| 工具    | 版本要求                              | 说明                                                                                          |
| ------- | ------------------------------------- | --------------------------------------------------------------------------------------------- |
| Node.js | **20 LTS 或 22 LTS**（推荐 22 LTS）   | Vite 6+ 要求 Node 18+，统一用 LTS 避免 CI/本地漂移                                            |
| npm     | 10+（随 Node 自带）                   | 本项目默认用 npm；如团队改用 pnpm，需在 `package.json` 的 `packageManager` 字段声明并全员统一 |
| Git     | 2.40+                                 | 克隆仓库、分支管理                                                                            |
| 浏览器  | 最新 Chrome / Edge / Firefox / Safari | 需支持 WebGL2；three.js 场景依赖 WebGL                                                        |
| 编辑器  | VS Code（推荐）                       | 建议装 ESLint、Prettier、Tailwind CSS IntelliSense（如启用 Tailwind）插件                     |

> ✅ Phase 0 脚手架已就绪（2026-12-17）：`package.json`、`vite.config.ts`、`src/` 等均已创建，本指南命令可直接使用。

---

## 2. 快速开始

```bash
# 1. 克隆仓库
git clone https://github.com/luck7/EasyLand.git
cd EasyLand

# 2. 安装依赖（首次 / package-lock.json 变更后）
npm install

# 3. 启动开发服务器（默认 http://localhost:5173）
npm run dev

# 4. 打开浏览器访问 http://localhost:5173
#    - 修改 src/ 下代码后 Vite HMR 自动热更新，无需手动刷新
#    - three.js 场景变更同样热更新；若场景状态异常，刷新页面即可重置
```

### 常用命令一览

| 命令                    | 用途                  | 备注                                                                     |
| ----------------------- | --------------------- | ------------------------------------------------------------------------ |
| `npm run dev`           | 启动开发服务器        | Vite dev，带 HMR，默认端口 5173                                          |
| `npm run build`         | 生产构建              | 先 `tsc -b` 类型检查，再 `vite build`，产物在 `dist/`                    |
| `npm run preview`       | 本地预览生产构建      | 构建后验证产物，默认端口 4173                                            |
| `npm run typecheck`     | 仅类型检查            | `tsc -b`（solution 风格配置；`tsc --noEmit` 会跳过引用项目），不产出文件 |
| `npm run lint`          | ESLint 检查           | 覆盖 `src/`、`tests/`                                                    |
| `npm run format`        | Prettier 格式化       | 提交前运行；CI 中用 `format:check` 校验                                  |
| `npm run test`          | 单元/组件测试（单次） | Vitest run 模式                                                          |
| `npm run test:watch`    | 单元/组件测试（监听） | 开发时使用                                                               |
| `npm run test:coverage` | 覆盖率报告            | 报告输出到 `coverage/`，阈值见第 6 节                                    |
| `npm run test:e2e`      | 端到端测试            | Playwright，需先 `npx playwright install` 安装浏览器                     |

> 约定：`package.json` 中的脚本名即上表，新增脚本时同步更新本表，避免文档与实际不一致。

---

## 3. 项目结构（脚手架完成后）

```text
EasyLand/
├── docs/                     # 设计与开发文档（本目录）
│   ├── DEVELOPMENT.md        # 开发环境、启动和测试（本文）
│   ├── DESIGN.md             # 整体设计、架构和技术选型
│   └── ROADMAP.md            # 计划与开发进度
├── public/                   # 静态资源（不经构建处理，原样复制到 dist/）
│   ├── favicon.svg
│   └── textures/             # 地形/建筑贴图（按需）
├── src/
│   ├── main.tsx              # 应用入口：挂载 React、初始化 SceneManager
│   ├── App.tsx               # 顶层 UI 布局（工具栏、侧边栏、3D 画布容器）
│   ├── three/                # three.js 场景层（与 React 解耦，见 DESIGN.md）
│   │   ├── SceneManager.ts   # 场景生命周期：创建/销毁 renderer、scene、camera
│   │   ├── Terrain.ts        # 地形生成（高度图 / PlaneGeometry 变形）
│   │   ├── Parcels.ts        # 地块渲染（ExtrudeGeometry / InstancedMesh）
│   │   ├── Buildings.ts      # 建筑体量生成
│   │   ├── Lighting.ts       # 光照、阴影、天空
│   │   ├── Controls.ts       # OrbitControls 封装与相机动画
│   │   ├── HeatOverlay.ts   # 宜居热力场（IDW 网格 + 顶点着色平面）
│   │   ├── Isochrones.ts    # 步行等时圈（75/150/225m 贴地环）
│   │   ├── TileLayer.ts     # 底图瓦片（WebMercator + 置换贴合地形）
│   │   └── picking.ts        # 射线拾取：点击/悬停地块
│   ├── data/
│   │   ├── types.ts          # LandParcel / District / Building 等领域类型
│   │   ├── mockData.ts       # 确定性 Mock 数据（1 区域 / 20 地块 / ~194 建筑）
│   │   ├── amenities.ts      # 周边配套计算（最近设施 + 距离）
│   │   ├── validate.ts       # 数据校验（环闭合、评分范围、交叉引用）
│   │   ├── dataSource.ts     # 数据源抽象：Mock ↔ API 可切换
│   │   ├── apiDataSource.ts  # HTTP 数据源（fetch + 缓存 + 契约校验）
│   │   ├── normalize.ts      # 脏数据规范化（环闭合/转型/钳制/丢弃报告）
│   │   ├── livability.ts     # 宜居评分模型 v1（加权分项，可解释）
│   │   └── dem.ts            # DEM 采样（双线性）+ 加载胶水（失败回退）
│   ├── ui/                   # React 组件
│   │   ├── Toolbar.tsx       # 悬浮图层切换（用途/配套/交通/高程）
│   │   ├── Legend.tsx        # 图例（与场景着色同源 colors.ts，随图层变化）
│   │   ├── ParcelList.tsx    # 搜索/筛选列表（与 3D 双向联动）
│   │   └── ParcelInfoCard.tsx # 选中地块详情 + 周边配套
│   ├── state/                # UI 状态（Zustand，见 DESIGN.md）
│   │   └── store.ts
│   └── utils/
│       ├── geometry.ts       # 环面积 / 质心 / 点在多边形内
│       ├── heightfield.ts    # Simplex 噪声高度场（地形与落位共用）
│       ├── prng.ts           # 确定性伪随机（Mock 可复现）
│       ├── webgl.ts          # WebGL 可用性检测（降级提示）
│       └── format.ts         # 面积/价格等格式化
├── tests/
│   ├── unit/                 # Vitest 单元测试（utils、data、store）
│   └── e2e/                  # Playwright 端到端测试
├── index.html                # Vite 入口 HTML
├── package.json
├── tsconfig.json             # TS 严格模式（strict: true）
├── vite.config.ts
├── vitest.config.ts
├── playwright.config.ts
├── .env.example              # 环境变量模板（复制为 .env.local）
└── .editorconfig
```

**分层原则**：`three/` 只依赖 three.js 和 `data/types.ts`，不 import React；`ui/` 通过 `state/store.ts` 和 `SceneManager` 的事件接口与 3D 层通信。详见 [DESIGN.md](./DESIGN.md) 第 5–6 节。

---

## 4. 环境变量

复制模板并按需填写（`.env.local` 已被 `.gitignore` 忽略，**绝不提交真实密钥**）：

```bash
cp .env.example .env.local
```

| 变量                | 必填         | 说明                                                     | 示例                                                 |
| ------------------- | ------------ | -------------------------------------------------------- | ---------------------------------------------------- |
| `VITE_DATA_SOURCE`  | 否           | 数据源：`mock`（默认）或 `api`                           | `mock`                                               |
| `VITE_API_BASE_URL` | `api` 时必填 | 后端/数据服务地址（同源留空字符串即可）                  | `https://api.example.com`                            |
| `VITE_MAP_TILE_URL` | 否           | 底图瓦片 URL 模板；**留空则底图功能关闭**                | `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` |
| `VITE_DEM_URL`      | 否           | DEM 灰度高程图 URL；留空/加载失败回退程序化 Simplex 地形 | `/dem/terrain.png`                                   |

> Vite 只暴露以 `VITE_` 开头的变量到前端。任何变量一旦进入前端包即视为公开，**不得放服务端密钥**。

### 4.1 API 数据契约（`VITE_DATA_SOURCE=api`）

- 端点：`${VITE_API_BASE_URL}/api/district.json`（GET JSON；`ApiDataSource` 带内存缓存，加载后经 `normalize` + `validateDataset` 双重把关）。
- 捆绑数据集：`public/api/district.json`，由 `python3 scripts/generate_assets.py` **确定性**生成（30 地块 / 282 建筑，半真实布局）；`tests/unit/apiFixture.test.ts` 契约测试要求零丢弃通过校验。
- 形状（坐标为局部米制，原点 = 区域中心）：

```json
{
  "district": { "id": "district-api", "name": "松林湾", "center": [0, 0], "radiusM": 211 },
  "features": [
    {
      "kind": "parcel",
      "properties": {
        "id": "parcel-0",
        "name": "松林湾 1 号",
        "landUse": "residential",
        "areaSqm": 2744,
        "livabilityScore": 76
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [0, 0],
            [58, 0],
            [58, 48],
            [0, 48],
            [0, 0]
          ]
        ]
      }
    },
    {
      "kind": "building",
      "properties": { "id": "bld-0", "parcelId": "parcel-0", "floors": 6, "heightM": 19.2 },
      "geometry": {}
    }
  ]
}
```

- `kind` ∈ `parcel` | `building`（建筑含 `parcelId`、`floors`、`heightM`）；`landUse` ∈ `residential | commercial | park | school | hospital | transport | other`。
- 脏数据由 `src/data/normalize.ts` 规范化：环自动闭合、字符串数字转型、评分钳制 0–100、缺失面积用鞋带公式推导、`elevationM` 按当前高度场重算（与渲染地形一致）；无效/重复 `id`、坏坐标、孤儿建筑引用、未知 `kind` 进入 `dropped[]` 报告。

---

## 5. 开发约定

### 5.1 分支与提交

- 分支：`main` 为主干；功能分支用 `feat/<name>`，修复用 `fix/<name>`，文档用 `docs/<name>`。
- 提交信息：Conventional Commits，如 `feat: add parcel picking`、`fix: terrain normals`、`docs: add DEVELOPMENT.md`。
- 每个 PR 必须通过 CI（lint + typecheck + test + build），合并前自查：无 `console.log` 残留、无 TODO 未说明、无大文件误提交。

### 5.2 代码风格

- TypeScript **严格模式**（`strict: true`，`noUncheckedIndexedAccess` 建议开启）；禁止 `any` 滥用，必要时用 `unknown` + 类型守卫。
- ESLint + Prettier：提交前跑 `npm run lint && npm run format`；编辑器保存时自动格式化（`.editorconfig` 统一缩进/换行）。
- three.js 对象必须成对创建/销毁：`SceneManager.dispose()` 负责释放 geometry/material/texture 与 renderer，避免 HMR 或路由切换时显存泄漏。
- 命名：组件 PascalCase，函数/变量 camelCase，类型/接口 PascalCase，常量 UPPER_SNAKE_CASE。

### 5.3 性能基线（开发时自查）

- 场景中建筑/树木等重复物体用 `InstancedMesh`，不要逐个 `Mesh`。
- 避免在 `requestAnimationFrame` 回调里分配新对象（复用临时向量/矩阵）。
- 贴图尺寸按需压缩（建议 ≤ 2048px），几何体合并静态部分。
- 目标：中端笔记本上 60 FPS；性能回归用浏览器 Performance 面板对比。
- **自适应 LOD（`src/three/quality.ts`）**：按 `deviceMemory`/`hardwareConcurrency` 分 low/mid/high 三档，
  自动调节地形细分（96/128/180）、阴影贴图（1024/2048）、DPR（≤1/1.5/2）与抗锯齿；不要绕过该模块硬编码渲染参数。
- **draw calls 审计（`src/three/perf.ts`）**：dev 下控制台每 5s 输出 `[EasyLand][perf] fps=… calls=… tris=…`，
  超过预算（100 calls）会 `console.warn`；调试入口 `window.__easyland` 暴露 `getPerfSample()`（见第 9 节）。

### 5.4 键盘与快捷键

- `1`–`6`：切换六个图层（输入框聚焦时不拦截）；`Esc`：取消选中。
- 地块列表为 `role=listbox`：`Tab` 聚焦条目，`Enter`/`Space` 选中，聚焦即场景联动悬停。
- 工具栏/筛选均为原生 `button` + `aria-pressed`；加载/错误/结果数/选中由 `aria-live=polite` 区域播报。

---

## 6. 测试

### 6.1 单元 / 组件测试（Vitest）

- 位置：`tests/unit/`，命名 `*.test.ts(x)`。
- 覆盖重点：`utils/geo.ts` 坐标转换、`utils/format.ts` 格式化、`data/` 数据校验、`state/store.ts` 状态逻辑、UI 组件交互（Testing Library）。
- three.js 渲染本身不做像素级单测；对场景逻辑做可测性设计（如把地形高度函数、拾取逻辑抽成纯函数单测）。
- 覆盖率门槛（CI）：行覆盖 ≥ 80%（`utils/`、`data/`、`state/`），UI 组件按关键路径覆盖。阈值写在 `vitest.config.ts` 的 `coverage.thresholds`。
- Phase 5 模块专测：`share.test.ts`（hash 编解码往返/容错/截断）、`persist.test.ts`（档案与收藏按 profile 分组）、`massing.test.ts`（试算公式与钳制）、`report.test.ts`（报告模型 + mock 2D canvas 绘制）、`phase5Flow.test.tsx`（建档→收藏→分享→hash 恢复→对比→试算→导出降级全链路）。

```bash
npm run test              # 单次运行
npm run test:watch        # 监听模式
npm run test:coverage     # 覆盖率报告
```

### 6.2 端到端测试（Playwright）

- 位置：`tests/e2e/`，命名 `*.spec.ts`：
  - `smoke.spec.ts` — 页面加载、画布（或 WebGL 降级提示）、工具栏可见
  - `criticalPath.spec.ts` — **加载 → 拾取 → 面板 → 图层切换** + 搜索空态恢复（ROADMAP 验收路径）
  - `phase5.spec.ts` — 本地档案 → 收藏 → 对比 → 体量试算滑杆 → 分享链接 → 仅收藏过滤；hash 恢复（图层/筛选）
- **CI**：`.github/workflows/ci.yml` 含独立 `e2e` job（`playwright install --with-deps chromium` 后运行）。
- WebGL 在 CI 无头环境走 SwiftShader；断言对降级路径兜底（canvas **或** `webgl-fallback`），不做像素级视觉断言。
- **沙箱/离线环境**：浏览器二进制 CDN 不可达时无法本地跑 e2e；以
  `tests/unit/criticalPath.test.tsx`（mock WebGL/SceneManager 的 jsdom 集成测试）等价覆盖
  加载/拾取/面板/图层/键盘/筛选/错误/降级八条关键路径，配合构建 + 模块 HTTP 200 核验。

```bash
npx playwright install chromium   # 首次安装浏览器（需网络可达 Playwright CDN）
npm run test:e2e
```

### 6.3 测试策略总览

| 层级 | 工具                      | 目标                            | 运行时机              |
| ---- | ------------------------- | ------------------------------- | --------------------- |
| 单元 | Vitest                    | 纯函数、工具、状态逻辑          | 每次提交 / CI         |
| 组件 | Vitest + Testing Library  | UI 交互、面板状态               | 每次提交 / CI         |
| 集成 | Vitest（mock WebGL/场景） | 关键路径（加载→拾取→面板→图层） | 每次提交 / CI         |
| E2E  | Playwright                | 真实浏览器关键路径              | CI（e2e job）/ 发布前 |
| 手工 | 浏览器 + DevTools         | WebGL 渲染、性能、兼容性        | 每次里程碑            |

---

## 7. 构建与预览

```bash
npm run build     # 产物输出到 dist/
npm run preview   # 本地预览 dist/（http://localhost:4173）
```

- 构建产物为纯静态文件，可直接部署到任意静态托管（Nginx、对象存储、GitHub Pages 等）。
- **PWA 产物**（`vite-plugin-pwa`）：`dist/sw.js`（precache 应用外壳 + `easyland-data` 运行时缓存）、`dist/manifest.webmanifest`、`dist/registerSW.js`；dev 模式不注册 Service Worker。图标由 `python3 scripts/generate_icons.py` 确定性生成到 `public/icons/`（192/512/maskable）。
- 部署前检查：`dist/index.html` 可访问、静态资源相对路径正确、`.env` 生产变量通过托管平台注入而非打包进仓库。

---

## 8. 常见问题

| 现象                                         | 排查                                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `npm run dev` 端口被占用                     | `5173` 被占用时 Vite 会自动尝试下一个端口；或改 `vite.config.ts` 的 `server.port` / 用 `npm run dev -- --port 3000` |
| 页面空白 / WebGL 报错                        | 确认浏览器支持 WebGL2（`chrome://gpu`）；无头/远程环境需开启 GPU 或用 SwiftShader；查看控制台 `[EasyLand]` 前缀日志 |
| 修改 three.js 代码后场景不更新               | HMR 对 WebGL 状态恢复有限，刷新页面；检查 `SceneManager` 是否正确 dispose 后重建                                    |
| TypeScript 报错 `Cannot find module 'three'` | 未执行 `npm install`，或 `three` 未列入 `dependencies`；`@types/three` 随 three 自带类型，无需单独安装              |
| 贴图/模型 404                                | 静态资源放 `public/` 并用 `/textures/xxx.png` 引用；`src/assets` 里的资源用 import 引入                             |
| 构建后页面白屏                               | 检查 `base` 路径（子路径部署时设 `base: './'` 或对应子路径）、浏览器控制台资源 404                                  |
| 性能掉帧                                     | Performance 面板看 draw calls 与长任务；优先 InstancedMesh、合并几何、降低阴影贴图尺寸                              |

---

## 9. 调试技巧

- **日志**：统一用 `console.info('[EasyLand]', ...)` 前缀，方便过滤；生产构建自动剔除 `console.log`（`vite.config.ts` 的 `esbuild.drop`）。
- **three.js 调试**：`SceneManager` 暴露 `window.__easyland = { scene, camera, renderer }`（仅 dev 模式），可在控制台检查场景树、调用 `renderer.info.render` 看 draw calls。
- **拾取调试**：在 `picking.ts` 中临时开启射线可视化（`Raycaster` 辅助线），定位点击偏移问题。
- **坐标调试**：`utils/geo.ts` 的转换函数配单测，用已知经纬度/场景坐标对照。

---

## 10. 文档维护

- 新增脚本、环境变量、目录时，同步更新本文对应章节。
- 架构变更先更新 [DESIGN.md](./DESIGN.md)，再改代码；进度变化更新 [ROADMAP.md](./ROADMAP.md)。
- 文档与代码不一致视为 bug，PR 评审时一并检查。
