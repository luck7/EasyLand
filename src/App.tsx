import { useEffect, useRef } from 'react';
import { createDataSource } from './data/dataSource';
import { useEasyLandStore } from './state/store';
import { SceneManager } from './three/SceneManager';
import { LayerPanel } from './ui/LayerPanel';
import { ParcelInfoCard } from './ui/ParcelInfoCard';
import './App.css';

export default function App() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<SceneManager | null>(null);

  const loading = useEasyLandStore((s) => s.loading);
  const error = useEasyLandStore((s) => s.error);
  const district = useEasyLandStore((s) => s.district);
  const buildings = useEasyLandStore((s) => s.buildings);
  const parcelsById = useEasyLandStore((s) => s.parcelsById);
  const buildingsPerParcel = useEasyLandStore((s) => s.buildingsPerParcel);
  const selectedParcelId = useEasyLandStore((s) => s.selectedParcelId);
  const layer = useEasyLandStore((s) => s.layer);
  const setLayer = useEasyLandStore((s) => s.setLayer);
  const selectParcel = useEasyLandStore((s) => s.selectParcel);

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

  // 2) 场景创建（数据就绪后）
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !district) return;
    const manager = new SceneManager(el, {
      parcels: district.parcels,
      buildings,
      onParcelSelect: (id) => useEasyLandStore.getState().selectParcel(id),
    });
    managerRef.current = manager;
    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, [district, buildings]);

  // 3) 选中状态 → 场景高亮
  useEffect(() => {
    managerRef.current?.setSelectedParcel(selectedParcelId);
  }, [selectedParcelId, district]);

  const selected = selectedParcelId ? (parcelsById[selectedParcelId] ?? null) : null;

  return (
    <div className="app">
      <header className="app-header">
        <h1>EasyLand · 宜居之地</h1>
        <span className="badge">{district ? district.name : '加载中…'}</span>
      </header>

      <main className="app-main">
        <div ref={canvasRef} className="scene-container" data-testid="scene-container">
          {loading && (
            <div className="overlay">
              <p>正在加载场景…</p>
            </div>
          )}
          {error && (
            <div className="overlay error">
              <p>加载失败：{error}</p>
            </div>
          )}
        </div>
        <aside className="panel">
          <ParcelInfoCard
            parcel={selected}
            buildingCount={selected ? (buildingsPerParcel[selected.id] ?? 0) : 0}
            onClear={() => selectParcel(null)}
          />
          <LayerPanel layer={layer} onLayerChange={setLayer} />
        </aside>
      </main>
    </div>
  );
}
