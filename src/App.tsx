import { useEffect, useMemo, useRef, useState } from 'react';
import { createDataSource } from './data/dataSource';
import { useEasyLandStore } from './state/store';
import { SceneManager } from './three/SceneManager';
import { isWebGLAvailable } from './utils/webgl';
import { Legend } from './ui/Legend';
import { ParcelInfoCard } from './ui/ParcelInfoCard';
import { ParcelList } from './ui/ParcelList';
import { Toolbar } from './ui/Toolbar';
import './App.css';

export default function App() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<SceneManager | null>(null);
  const [webglOk] = useState(() => isWebGLAvailable());

  const loading = useEasyLandStore((s) => s.loading);
  const error = useEasyLandStore((s) => s.error);
  const district = useEasyLandStore((s) => s.district);
  const buildings = useEasyLandStore((s) => s.buildings);
  const parcelsById = useEasyLandStore((s) => s.parcelsById);
  const buildingsPerParcel = useEasyLandStore((s) => s.buildingsPerParcel);
  const amenitiesByParcel = useEasyLandStore((s) => s.amenitiesByParcel);
  const selectedParcelId = useEasyLandStore((s) => s.selectedParcelId);
  const hoveredParcelId = useEasyLandStore((s) => s.hoveredParcelId);
  const layer = useEasyLandStore((s) => s.layer);
  const search = useEasyLandStore((s) => s.search);
  const landUseFilter = useEasyLandStore((s) => s.landUseFilter);
  const setLayer = useEasyLandStore((s) => s.setLayer);
  const setSearch = useEasyLandStore((s) => s.setSearch);
  const setLandUseFilter = useEasyLandStore((s) => s.setLandUseFilter);
  const selectParcel = useEasyLandStore((s) => s.selectParcel);
  const setHovered = useEasyLandStore((s) => s.setHovered);

  const parcels = useMemo(() => district?.parcels ?? [], [district]);

  // 搜索/筛选 → 命中列表（列表展示与场景淡化共用）
  const filteredParcels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parcels.filter(
      (p) =>
        (landUseFilter === 'all' || p.landUse === landUseFilter) &&
        (q === '' || p.name.toLowerCase().includes(q)),
    );
  }, [parcels, search, landUseFilter]);

  const filteredOutIds = useMemo(() => {
    if (filteredParcels.length === parcels.length) return new Set<string>();
    const keep = new Set(filteredParcels.map((p) => p.id));
    return new Set(parcels.filter((p) => !keep.has(p.id)).map((p) => p.id));
  }, [parcels, filteredParcels]);

  const availableUses = useMemo(() => {
    const uses = new Set(parcels.map((p) => p.landUse));
    return [...uses];
  }, [parcels]);

  // 1) 数据加载（DataSource 抽象：Phase 1 = Mock）
  useEffect(() => {
    let cancelled = false;
    const store = useEasyLandStore.getState();
    store.setLoading(true);
    const load = async () => {
      try {
        const ds = createDataSource();
        const districts = await ds.getDistricts();
        const first = districts[0];
        if (!first) throw new Error('没有可用区域数据');
        const buildingLists = await Promise.all(first.parcels.map((p) => ds.getBuildings(p.id)));
        if (!cancelled) store.setData(first, buildingLists.flat());
      } catch (e) {
        if (!cancelled) store.setError(e instanceof Error ? e.message : String(e));
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) 场景创建（数据就绪 + WebGL 可用后）
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !district || !webglOk) return;
    const manager = new SceneManager(el, {
      parcels: district.parcels,
      buildings,
      onParcelSelect: (id) => useEasyLandStore.getState().selectParcel(id),
      onParcelHover: (id) => useEasyLandStore.getState().setHovered(id),
    });
    managerRef.current = manager;
    // 应用当前图层（创建后同步初始状态）
    manager.setLayerMode(useEasyLandStore.getState().layer);
    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, [district, buildings, webglOk]);

  // 3) 选中状态 → 场景高亮
  useEffect(() => {
    managerRef.current?.setSelectedParcel(selectedParcelId);
  }, [selectedParcelId, district]);

  // 4) 悬停状态 → 场景高亮（场景 hover 也写入 store，形成双向）
  useEffect(() => {
    managerRef.current?.setHoveredParcel(hoveredParcelId);
  }, [hoveredParcelId, district]);

  // 5) 图层 → 场景着色
  useEffect(() => {
    managerRef.current?.setLayerMode(layer);
  }, [layer, district]);

  // 6) 搜索/筛选 → 场景淡化
  useEffect(() => {
    managerRef.current?.setFilteredOut(filteredOutIds);
  }, [filteredOutIds, district]);

  const selected = selectedParcelId ? (parcelsById[selectedParcelId] ?? null) : null;
  const selectedAmenities = selectedParcelId ? (amenitiesByParcel[selectedParcelId] ?? []) : [];

  const handleListSelect = (id: string) => {
    selectParcel(id);
    managerRef.current?.focusParcel(id);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>EasyLand · 宜居之地</h1>
        <span className="badge">{district ? district.name : '加载中…'}</span>
      </header>

      <main className="app-main">
        <div className="scene-wrap">
          <div ref={canvasRef} className="scene-container" data-testid="scene-container" />
          <Toolbar layer={layer} onLayerChange={setLayer} />
          <div className="scene-hint">拖拽旋转 · 滚轮缩放 · 右键平移 · 点击地块查看</div>

          {webglOk && loading && (
            <div className="overlay">
              <p>正在加载场景…</p>
            </div>
          )}
          {webglOk && error && (
            <div className="overlay error">
              <p>加载失败：{error}</p>
            </div>
          )}
          {!webglOk && (
            <div className="overlay error" data-testid="webgl-fallback">
              <p>当前浏览器不支持 WebGL，无法渲染 3D 场景。</p>
              <p>请使用最新版 Chrome / Edge / Firefox / Safari，并确认已开启硬件加速。</p>
            </div>
          )}
        </div>

        <aside className="panel">
          <ParcelInfoCard
            parcel={selected}
            buildingCount={selected ? (buildingsPerParcel[selected.id] ?? 0) : 0}
            amenities={selectedAmenities}
            onClear={() => selectParcel(null)}
          />
          <ParcelList
            parcels={filteredParcels}
            totalCount={parcels.length}
            selectedId={selectedParcelId}
            search={search}
            landUseFilter={landUseFilter}
            availableUses={availableUses}
            onSearch={setSearch}
            onFilterChange={setLandUseFilter}
            onHover={setHovered}
            onSelect={handleListSelect}
          />
          <Legend layer={layer} parcels={parcels} />
        </aside>
      </main>
    </div>
  );
}
