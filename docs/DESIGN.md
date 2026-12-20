# EasyLand 整体设计、架构和技术选型

> 产品名：**EasyLand · 宜居之地**
> 技术栈：**Vite + TypeScript + three.js**（+ React 18 UI 层）
> 相关文档：[开发环境、启动和测试](./DEVELOPMENT.md) · [计划与开发进度](./ROADMAP.md)

---

## 1. 产品愿景与定位

**EasyLand（宜居之地）** 是一个基于 Web 的 **3D 土地/宜居性可视化应用**：把地块、建筑、配套设施（学校、医院、公园、交通）以三维地形呈现，帮助用户直观理解一块土地「好不好住、值不值得」——地形、朝向、周边配套、交通可达性一目了然，而不是只看一张二维地图或一堆表格数据。

核心价值：**用 3D 场景降低土地/房产信息理解成本**，让非专业用户也能快速建立空间认知。

### 1.1 目标用户

| 用户              | 场景                                   |
| ----------------- | -------------------------------------- |
| 普通购房/租房用户 | 浏览目标区域，比较不同地块的配套与环境 |
| 房产/土地从业者   | 展示项目区位、讲解规划、做方案演示     |
| 城市规划/研究者   | 快速原型验证地形、体量、配套分析       |

### 1.2 核心场景（MVP）

1. 打开应用 → 加载 3D 地形与地块 → 旋转/缩放视角浏览区域。
2. 点击任一地块 → 侧边栏显示地块详情（面积、用途、配套评分）。
3. 切换图层（配套 / 交通 / 地形高程）→ 场景与图例同步变化。
4. 搜索/筛选地块 → 场景高亮命中结果，列表与 3D 选中态双向联动。

### 1.3 设计目标与非目标

**目标**

- 浏览器开箱即用，无需安装；首屏可交互时间 < 3s（中端网络）。
- 60 FPS 流畅交互（旋转、缩放、拾取），万级建筑/地块实例化渲染。
- 代码可维护：3D 层与 UI 层解耦，数据源可切换（Mock → 真实 API）。
- 中文优先（zh-CN），预留 i18n 扩展。

**非目标（MVP 不做）**

- 不做 GIS 专业分析（测绘级精度、CAD 导入）——那是专业 GIS 工具的领域。
- 不做后端/账号/支付系统——MVP 为纯前端 + Mock 数据，后端在后续阶段评估。
- 不做移动端原生 App——响应式 Web 优先，移动端保证可用而非完整体验。

---

## 2. 技术选型

| 层            | 选型                                                          | 理由                                                                                                                                      | 备选与取舍                                                                                           |
| ------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 构建工具      | **Vite 6+**                                                   | 启动与 HMR 极快，TS/ESM 原生支持，生态成熟；`vite build` 产物为静态文件，部署简单                                                         | Webpack：配置重、启动慢，无优势                                                                      |
| 语言          | **TypeScript 5（严格模式）**                                  | 地块/建筑等领域模型类型安全，three.js 自带类型定义，重构友好                                                                              | 纯 JS：3D 场景对象多，类型缺失易出错                                                                 |
| 3D 引擎       | **three.js (r160+)**                                          | WebGL 标准库，社区最大、文档全；地形、挤出体、实例化、阴影、拾取均原生支持                                                                | Babylon.js：功能全但生态/招聘面小；Cesium：为地球级 GIS 设计，过重且与「区域级宜居可视化」定位不匹配 |
| UI 框架       | **React 18 + TypeScript**                                     | 组件化 UI（工具栏、信息面板、图例）与 3D 画布天然分层；生态与人才储备最广                                                                 | Vue 3：同样优秀，若团队已有 Vue 经验可替换；纯 TS 无框架：MVP 可行，但 UI 复杂度上升后维护成本高     |
| 3D 与 UI 桥接 | **原生 three.js + SceneManager 类**（不用 React Three Fiber） | 场景生命周期、性能调优（InstancedMesh、对象池）需要细粒度控制；R3F 的声明式抽象在复杂场景下反而增加心智负担。UI 通过事件/store 与场景通信 | React Three Fiber：适合简单场景快速原型；本项目场景逻辑重，暂不采用，后续可评估                      |
| 状态管理      | **Zustand**                                                   | 轻量、无样板代码，与 React 集成简单；选中地块、图层、相机状态等 UI 状态足够用                                                             | Redux：样板多；React Context：高频更新（悬停拾取）易引发重渲染                                       |
| 3D 控件       | **OrbitControls**（three/examples）                           | 旋转/缩放/平移标准实现，支持阻尼与动画                                                                                                    | 自研控件：无必要                                                                                     |
| 样式          | **CSS Modules 或 Tailwind CSS**（二选一，脚手架时定）         | 与 React 配合好；Tailwind 适合快速 UI，CSS Modules 适合精细控制                                                                           | 全局 CSS：易污染；styled-components：运行时开销                                                      |
| 单元测试      | **Vitest**                                                    | 与 Vite 同生态，配置共享，速度快                                                                                                          | Jest：需额外桥接 Vite                                                                                |
| E2E 测试      | **Playwright**                                                | 多浏览器、WebGL 支持好、CI 友好                                                                                                           | Cypress：WebGL 场景支持弱于 Playwright                                                               |
| 代码质量      | **ESLint + Prettier + tsc**                                   | 静态检查 + 格式化 + 类型检查三件套，CI 门禁                                                                                               | —                                                                                                    |

**版本策略**：Node 22 LTS、three.js 跟随最新稳定版（锁定 `package-lock.json`），依赖升级按月评估，破坏性升级单独 PR。

---

## 3. 系统架构

### 3.1 分层架构

```mermaid
flowchart TB
    subgraph Browser["浏览器"]
        subgraph UI["UI 层（React）"]
            Toolbar["工具栏 / 图层切换"]
            Panel["地块信息面板"]
            Legend["图例 / 搜索"]
        end
        subgraph State["状态层（Zustand）"]
            Store["store：选中地块、图层、筛选、相机"]
        end
        subgraph Scene["3D 场景层（three.js）"]
            SM["SceneManager<br/>renderer / scene / camera 生命周期"]
            Terrain["Terrain 地形"]
            Parcels["Parcels 地块"]
            Buildings["Buildings 建筑"]
            Picking["picking 射线拾取"]
            Lighting["Lighting 光照/阴影"]
        end
        subgraph Data["数据层"]
            DS["dataSource 抽象接口"]
            Mock["Mock 数据（开发期）"]
            API["真实 API（后续）"]
        end
    end
    UI <-->|订阅/派发| Store
    Store <-->|事件/命令| SM
    SM --> Terrain & Parcels & Buildings & Picking & Lighting
    DS --> Mock
    DS -.->|后续接入| API
    UI --> DS
```

**关键设计原则**

1. **3D 层不依赖 React**：`three/` 目录只 import three.js 与领域类型。React 卸载/重挂载不会销毁场景；场景通过 `SceneManager` 的命令接口（`selectParcel(id)`、`setLayer(name)`）和事件回调（`onParcelClick`）与 UI 通信。
2. **数据源可切换**：`dataSource.ts` 定义统一接口，`VITE_DATA_SOURCE=mock|api` 切换实现。UI 与场景层只依赖接口，不关心数据来自 Mock 还是网络。
3. **状态单一来源**：选中地块、当前图层、筛选条件只存在 Zustand store 中；场景高亮与面板内容都是 store 的派生视图，避免双向同步 bug。

### 3.2 目录与模块边界

见 [DEVELOPMENT.md](./DEVELOPMENT.md) 第 3 节项目结构。模块职责：

| 模块                                | 职责                                                        | 不负责                  |
| ----------------------------------- | ----------------------------------------------------------- | ----------------------- |
| `three/SceneManager.ts`             | renderer/scene/camera 创建与销毁、动画循环、resize、dispose | 具体地形/地块生成算法   |
| `three/Terrain.ts`                  | 高度图生成、PlaneGeometry 变形、法线计算、材质              | 数据获取                |
| `three/Parcels.ts` / `Buildings.ts` | 地块挤出、建筑体量、InstancedMesh、颜色映射                 | UI 选中态（只接受命令） |
| `three/picking.ts`                  | Raycaster 拾取、悬停节流、点击判定                          | 选中状态存储            |
| `data/`                             | 类型定义、Mock、数据源抽象、数据校验                        | 渲染                    |
| `ui/`                               | 展示与交互组件                                              | 3D 对象操作             |
| `state/store.ts`                    | 全局 UI 状态与派生选择器                                    | 3D 场景对象             |

---

## 4. 3D 场景设计

### 4.1 场景构成

| 元素          | 实现方式                                                                  | 说明                                                                                                                  |
| ------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 地形          | `PlaneGeometry`（256×256 分段）+ 高度函数变形 + `computeVertexNormals`    | 高度场混合策略：`VITE_DEM_URL` 灰度图双线性采样优先，失败/未配置回退 Simplex；地形/地块/建筑/展示高程统一走同一高度场 |
| 热力图层      | `HeatOverlay`：IDW（幂 2）48×48 网格 → 顶点着色 `PlaneGeometry`           | 浮于地表 +1.2m，加色混合、renderOrder 2；数据源为评分模型 v1 总分（回退 `livabilityScore`）                           |
| 等时圈        | `Isochrones`：75/150/225m 三环（80 m/min ≈ 1/2/3 分钟）                   | 贴合高度场的环带 Mesh，自区域中心出发；与热力同为覆盖层（地块保留用途底色）                                           |
| 底图瓦片      | `TileLayer`：WebMercator XYZ 瓦片 → 按经纬度锚点置换的网格                | `VITE_MAP_TILE_URL` 留空则关闭；顶点按高度场置换贴合地形，renderOrder -1 垫底                                         |
| 地块          | `Shape`（多边形）→ `ExtrudeGeometry`（低高度）                            | 每个地块一个 Mesh；地块数 < 500 时可逐 Mesh，超过则合并/实例化                                                        |
| 建筑          | `BoxGeometry` + `InstancedMesh`                                           | 万级建筑用实例化，一次 draw call；颜色按用途/楼层映射                                                                 |
| 植被/配套图标 | `InstancedMesh`（树）+ Sprite（图标）                                     | 树用简单圆锥+圆柱合并几何；图标用 CanvasTexture Sprite                                                                |
| 光照          | `DirectionalLight`（太阳，带阴影）+ `HemisphereLight`（环境）+ 天空色背景 | 阴影贴图 2048，相机范围裁剪                                                                                           |
| 控件          | `OrbitControls`（阻尼、最大极角限制、缩放范围）                           | 支持右键平移、滚轮缩放、触摸手势                                                                                      |

### 4.2 拾取与交互

- `Raycaster` 从相机经鼠标 NDC 射线检测地块/建筑 Mesh。
- 悬停：节流至每帧一次，改变光标 + 轻微高亮（emissive）。
- 点击：派发 `onParcelClick(id)` → store 更新 `selectedParcelId` → 面板显示详情 + 场景高亮（描边或颜色加深）。
- 选中高亮用独立的 `LineSegments`（EdgesGeometry）避免修改原始材质。

### 4.3 性能策略

- **InstancedMesh + 合并几何**：建筑单 draw call；地块独立 Mesh（<500 无需合并）。
- **自适应 LOD（质量分层）**：`three/quality.ts` 按设备能力分 low/mid/high 三档，统一调节
  地形细分（96/128/180 段）、太阳阴影贴图（1024/2048）、像素比 DPR（≤1/1.5/2）与抗锯齿开关；
  低档设备自动降级保帧率。
- **draw calls 审计**：`three/perf.ts` 采样 `renderer.info`（fps/calls/triangles），
  预算 < 100 calls；dev 控制台周期输出、超限告警，`window.__easyland` 暴露实时样本。
- **纹理带宽**：主体材质为顶点色（无纹理资产）；底图瓦片 sRGB + mipmap + 各向异性上限（≤8，注入 renderer 能力值）。
- **渲染循环**：单 `setAnimationLoop`；复用临时向量/矩阵；`ResizeObserver` 按容器尺寸渲染。

### 4.4 坐标系统

- 场景单位：1 单位 = 1 米（区域级尺度）。
- 经纬度 ↔ 场景坐标转换集中在 `utils/geo.ts`（等距圆柱投影近似，区域内误差可忽略），并配单测。
- Y 轴向上；相机初始位置俯视 45°，覆盖整个区域。

---

## 5. 数据模型

```ts
// src/data/types.ts（核心领域类型，节选）

export type LandUse =
  'residential' | 'commercial' | 'park' | 'school' | 'hospital' | 'transport' | 'other';

export interface GeoPolygon {
  /** 经纬度坐标环 [[lng, lat], ...] */
  ring: [number, number][];
}

export interface LandParcel {
  id: string;
  name: string;
  landUse: LandUse;
  /** 占地面积（㎡） */
  areaSqm: number;
  /** 容积率 / 建筑密度（按需） */
  floorAreaRatio?: number;
  /** 宜居评分 0–100（配套、交通、环境综合） */
  livabilityScore: number;
  /** 参考价格（元/㎡，按需） */
  pricePerSqm?: number;
  geometry: GeoPolygon;
  /** 地块平均高程（米） */
  elevationM: number;
}

export interface Building {
  id: string;
  parcelId: string;
  /** 楼层数 */
  floors: number;
  /** 占地轮廓（场景坐标或经纬度，按数据源定） */
  footprint: GeoPolygon;
  heightM: number;
}

export interface District {
  id: string;
  name: string;
  center: [number, number]; // [lng, lat]
  radiusM: number;
  parcels: LandParcel[];
}

/** 数据源统一接口：Mock 与 API 实现均须满足 */
export interface DataSource {
  getDistricts(): Promise<District[]>;
  getParcels(districtId: string): Promise<LandParcel[]>;
  getBuildings(parcelId: string): Promise<Building[]>;
}
```

**数据校验**：所有外部数据（Mock/API）进入场景前经 `data/validate.ts` 校验（必填字段、坐标合法性、面积 > 0），校验失败记录警告并跳过该条，不让脏数据打崩渲染。

**规范化（脏数据处理）**：API 载荷先经 `data/normalize.ts` —— 环自动闭合、数值字段转型、`livabilityScore` 钳制 0–100、缺失面积用鞋带公式推导、`elevationM` 按当前高度场重算（保证面板数值与渲染地形一致）；无效/重复 `id`、坏坐标、孤儿建筑引用进入 `dropped[]` 报告。

**宜居评分模型 v1**（`data/livability.ts`，每个地块可解释地得出 0–100 总分）：

| 分项     | 权重 | 计算                                                          |
| -------- | ---- | ------------------------------------------------------------- |
| 配套距离 | 0.4  | 最近 4 个设施平均距离 d，线性衰减 `score = (1 - d/300) × 100` |
| 交通可达 | 0.3  | 最近公交/地铁站点距离，`score = (1 - d/400) × 100`            |
| 绿化覆盖 | 0.3  | 最近公园距离，`score = (1 - d/350) × 100`                     |

总分 = round(Σ 分项得分 × 权重)。数据源提供 `livabilityScore` 时仅作回退/热力初值；详情面板展示分项（得分 × 权重 = 贡献 + 计算依据），兑现 ROADMAP「评分可解释」验收。

---

## 6. 数据流

```mermaid
sequenceDiagram
    participant U as 用户
    participant UI as React UI
    participant S as Zustand Store
    participant SM as SceneManager
    participant DS as DataSource

    U->>UI: 打开应用
    UI->>DS: getDistricts()
    DS-->>UI: District[]
    UI->>SM: loadDistrict(district)
    SM->>SM: 生成地形/地块/建筑
    U->>UI: 点击地块
    UI->>SM: picking 射线检测
    SM-->>S: onParcelClick(id)
    S-->>UI: selectedParcelId 更新
    UI->>UI: 信息面板显示详情
    U->>UI: 切换图层
    UI->>S: setLayer('transport')
    S->>SM: setLayer 命令
    SM->>SM: 重新着色/显隐配套
```

---

## 7. UI/UX 设计原则

- **布局**：左侧工具栏（图层/筛选）+ 右侧信息面板（地块详情）+ 中央 3D 画布 + 底部图例。面板可折叠，保证 3D 视野。
- **视觉**：浅色地形 + 低饱和建筑 + 高饱和选中态；图层颜色与图例严格一致（色盲友好配色，避免仅靠红绿区分）。
- **反馈**：所有交互即时反馈（悬停高亮、点击选中、加载骨架屏）；空状态（无地块/无结果）有明确提示。
- **可访问性**：键盘可达（Tab/Enter/Space 选中列表项、快捷键 `1–6` 切图层、`Esc` 取消选中、`:focus-visible` 焦点环）、ARIA（`role=toolbar`/`listbox`/`option`、`aria-pressed`、`aria-live=polite` 状态播报）、对比度 ≥ 4.5:1；3D 画布提供列表视图作为等价替代（`role=img` + 文本标注）。
- **响应式**：桌面优先；窄屏时面板改为底部抽屉，触摸手势（单指旋转、双指缩放）可用。

---

## 8. 兼容性、安全与隐私

- **本地档案隐私（Phase 5）**：昵称/收藏/试算状态仅存于浏览器 `localStorage`（键前缀 `easyland:v1:`），**不上传、无服务器同步**，清站点数据即消失；分享链接只编码视图状态（选中/图层/搜索/筛选/对比 ID），不含任何个人数据。

| 维度     | 策略                                                                                   |
| -------- | -------------------------------------------------------------------------------------- |
| 浏览器   | Chrome/Edge/Firefox/Safari 最新版；WebGL2 不可用时显示降级提示页（说明 + 列表视图）    |
| 降级     | WebGL 失败 → 2D 列表/卡片视图兜底，核心信息不丢失                                      |
| 安全     | 前端不存密钥；API 响应做校验；`VITE_` 变量视为公开；后续接入真实数据时做脱敏与权限控制 |
| 隐私     | MVP 无账号、无追踪；如后续加统计，需在 README/隐私说明中披露                           |
| 依赖安全 | `npm audit` 纳入 CI；three.js/React 等核心依赖锁定版本                                 |

---

## 9. 测试策略（摘要）

完整说明见 [DEVELOPMENT.md](./DEVELOPMENT.md) 第 6 节。设计要点：

- 场景逻辑可测性：地形高度函数、坐标转换、拾取判定抽为纯函数单测；渲染只做 E2E 冒烟（画布存在、非空像素）。
- 数据层：Mock 数据与校验逻辑单测覆盖；API 接入后加契约测试。
- 性能：里程碑验收含 FPS 基线（中端笔记本 ≥ 55 FPS）。

---

## 10. 未来扩展方向

- 更多真实数据源（政府公开 GIS、实时公交到站）；瓦片与 DEM 服务换用生产级 CDN。
- 评分模型 v2（POI 权重分级、噪声/日照因子、按季节变化）。
- ~~方案对比、体量试算 / 账号收藏分享导出 / 移动端 + PWA~~ → **Phase 5 已交付**（本地档案、分享 hash、对比面板、试算盒、报告导出、PWA 离线）。
- 若需真账号体系：接后端（OAuth + 云数据库）再把本地档案迁移为登录态——当前刻意保持零后端。

---

## 11. 架构决策记录（ADR 摘要）

| 决策     | 结论                     | 原因                                       |
| -------- | ------------------------ | ------------------------------------------ |
| 3D 引擎  | three.js 原生，不用 R3F  | 场景控制与性能调优需要细粒度 API           |
| UI 框架  | React 18                 | 生态与团队技能；与 Vue 差距不大，选生态    |
| 状态管理 | Zustand                  | 轻量、与 React 集成好、避免 Context 重渲染 |
| 数据源   | 抽象接口 + Mock 先行     | 前端不阻塞于后端/数据接入                  |
| 渲染策略 | InstancedMesh + 合并几何 | 万级对象下保持 60 FPS                      |
