import { useEffect, useMemo, useRef, useState } from 'react';
import { createDataSource } from './data/dataSource';
import { loadDemHeightField } from './data/dem';
import { computeMassing } from './data/massing';
import { applyHeightField } from './data/normalize';
import { useEasyLandStore, type LayerName } from './state/store';
import { SceneManager } from './three/SceneManager';
import { LAND_USE_LABELS } from './three/colors';
import { buildShareUrl, decodeShareState, encodeShareState } from './utils/share';
import { downloadDataUrl } from './utils/download';
import { buildReportModel, reportToPng } from './utils/report';
import { heightField, type HeightAt } from './utils/heightfield';
import { isWebGLAvailable } from './utils/webgl';
import { ComparePanel, type CompareItem } from './ui/ComparePanel';
import { ExportMenu } from './ui/ExportMenu';
import { Legend } from './ui/Legend';
import { MassingPanel } from './ui/MassingPanel';
import { ParcelInfoCard } from './ui/ParcelInfoCard';
import { ParcelList } from './ui/ParcelList';
import { ProfileBar } from './ui/ProfileBar';
import { Toolbar } from './ui/Toolbar';
import './App.css';

/** DEM 栅格覆盖范围与高度映射（与程序化 heightField 同域，可无缝互换） */
const DEM_BOUNDS = {
  minX: -230,
  maxX: 230,
  minZ: -230,
  maxZ: 230,
  minH: 0.5,
  maxH: 15.5,
};

export default function App() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const managerRef = useRef<SceneManager | null>(null);
  const [webglOk] = useState(() => isWebGLAvailable());
  const [heightAt, setHeightAt] = useState<HeightAt | null>(null);
  const tileUrl = import.meta.env.VITE_MAP_TILE_URL || '';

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
  const showBasemap = useEasyLandStore((s) => s.showBasemap);
  const scoresByParcel = useEasyLandStore((s) => s.scoresByParcel);
  const setLayer = useEasyLandStore((s) => s.setLayer);
  const setSearch = useEasyLandStore((s) => s.setSearch);
  const setLandUseFilter = useEasyLandStore((s) => s.setLandUseFilter);
  const setBasemap = useEasyLandStore((s) => s.setBasemap);
  const selectParcel = useEasyLandStore((s) => s.selectParcel);
  const setHovered = useEasyLandStore((s) => s.setHovered);
  // Phase 5：本地档案 / 收藏 / 对比 / 试算
  const profile = useEasyLandStore((s) => s.profile);
  const favorites = useEasyLandStore((s) => s.favorites);
  const favoritesOnly = useEasyLandStore((s) => s.favoritesOnly);
  const compareIds = useEasyLandStore((s) => s.compareIds);
  const massing = useEasyLandStore((s) => s.massing);
  const setProfile = useEasyLandStore((s) => s.setProfile);
  const toggleFavorite = useEasyLandStore((s) => s.toggleFavorite);
  const setFavoritesOnly = useEasyLandStore((s) => s.setFavoritesOnly);
  const toggleCompare = useEasyLandStore((s) => s.toggleCompare);
  const clearCompare = useEasyLandStore((s) => s.clearCompare);
  const initMassing = useEasyLandStore((s) => s.initMassing);
  const updateMassing = useEasyLandStore((s) => s.updateMassing);
  const closeMassing = useEasyLandStore((s) => s.closeMassing);

  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const parcels = useMemo(() => district?.parcels ?? [], [district]);

  // 搜索/筛选 → 命中列表（列表展示与场景淡化共用）
  const filteredParcels = useMemo(() => {
    const q = search.trim().toLowerCase();
    const favSet = favoritesOnly ? new Set(favorites) : null;
    return parcels.filter(
      (p) =>
        (landUseFilter === 'all' || p.landUse === landUseFilter) &&
        (q === '' || p.name.toLowerCase().includes(q)) &&
        (!favSet || favSet.has(p.id)),
    );
  }, [parcels, search, landUseFilter, favoritesOnly, favorites]);

  const filteredOutIds = useMemo(() => {
    if (filteredParcels.length === parcels.length) return new Set<string>();
    const keep = new Set(filteredParcels.map((p) => p.id));
    return new Set(parcels.filter((p) => !keep.has(p.id)).map((p) => p.id));
  }, [parcels, filteredParcels]);

  const availableUses = useMemo(() => {
    const uses = new Set(parcels.map((p) => p.landUse));
    return [...uses];
  }, [parcels]);

  // 对比条目（≤3，来自 store.compareIds）
  const compareItems: CompareItem[] = useMemo(() => {
    const out: CompareItem[] = [];
    for (const id of compareIds) {
      const p = parcelsById[id];
      if (!p) continue;
      const sc = scoresByParcel[id];
      out.push({
        id,
        name: p.name,
        landUse: p.landUse,
        score: sc?.total ?? p.livabilityScore,
        components: sc
          ? sc.components.map((c) => ({
              label: c.label,
              score: c.score,
              weight: c.weight,
              contribution: c.contribution,
            }))
          : [],
        areaSqm: p.areaSqm,
        buildingCount: buildingsPerParcel[id] ?? 0,
        amenityCount: (amenitiesByParcel[id] ?? []).length,
        elevationM: p.elevationM,
      });
    }
    return out;
  }, [compareIds, parcelsById, scoresByParcel, buildingsPerParcel, amenitiesByParcel]);

  // 1) 数据加载（DataSource 抽象：Phase 1 = Mock）
  useEffect(() => {
    let cancelled = false;
    const store = useEasyLandStore.getState();
    store.setLoading(true);
    const load = async () => {
      try {
        // DEM 优先（VITE_DEM_URL），失败/未配置回退程序化高度场（混合策略）
        const dem = await loadDemHeightField(import.meta.env.VITE_DEM_URL, DEM_BOUNDS);
        const h = dem ?? heightField;
        const ds = createDataSource();
        const districts = await ds.getDistricts();
        const first = districts[0];
        if (!first) throw new Error('没有可用区域数据');
        const buildingLists = await Promise.all(first.parcels.map((p) => ds.getBuildings(p.id)));
        if (!cancelled) {
          setHeightAt(() => h);
          store.setData(applyHeightField(first, h), buildingLists.flat());
        }
      } catch (e) {
        if (!cancelled) store.setError(e instanceof Error ? e.message : String(e));
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) 场景创建（数据 + 高度场就绪 + WebGL 可用后）
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !district || !heightAt || !webglOk) return;
    const manager = new SceneManager(el, {
      parcels: district.parcels,
      buildings,
      heightAt,
      scores: useEasyLandStore.getState().scoresByParcel,
      onParcelSelect: (id) => useEasyLandStore.getState().selectParcel(id),
      onParcelHover: (id) => useEasyLandStore.getState().setHovered(id),
    });
    managerRef.current = manager;
    // 应用当前图层与底图开关（创建后同步初始状态）
    manager.setLayerMode(useEasyLandStore.getState().layer);
    const bm = useEasyLandStore.getState().showBasemap;
    manager.setBasemap(bm && tileUrl ? tileUrl : null);
    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, [district, buildings, heightAt, webglOk, tileUrl]);

  // 3) 选中状态 → 场景高亮
  useEffect(() => {
    managerRef.current?.setSelectedParcel(selectedParcelId);
  }, [selectedParcelId, district, heightAt]);

  // 4) 悬停状态 → 场景高亮（场景 hover 也写入 store，形成双向）
  useEffect(() => {
    managerRef.current?.setHoveredParcel(hoveredParcelId);
  }, [hoveredParcelId, district, heightAt]);

  // 5) 图层 → 场景着色
  useEffect(() => {
    managerRef.current?.setLayerMode(layer);
  }, [layer, district, heightAt]);

  // 6) 搜索/筛选 → 场景淡化
  useEffect(() => {
    managerRef.current?.setFilteredOut(filteredOutIds);
  }, [filteredOutIds, district, heightAt]);

  // 7) 底图开关 → 瓦片层（URL 未配置时保持关闭）
  useEffect(() => {
    managerRef.current?.setBasemap(showBasemap && tileUrl ? tileUrl : null);
  }, [showBasemap, tileUrl, district, heightAt]);

  // 8) 分享链接恢复（一次性）：hash → 选中/图层/筛选/对比
  const shareRestoredRef = useRef(false);
  useEffect(() => {
    if (shareRestoredRef.current) return;
    shareRestoredRef.current = true;
    const st = decodeShareState(window.location.hash);
    if (st.layer) setLayer(st.layer);
    if (st.landUseFilter) setLandUseFilter(st.landUseFilter);
    if (st.search) setSearch(st.search);
    for (const id of st.compareIds ?? []) toggleCompare(id);
    if (st.parcelId) selectParcel(st.parcelId);
  }, [setLayer, setLandUseFilter, setSearch, toggleCompare, selectParcel]);

  // 9) 状态 → URL（replaceState 不产生历史记录；全默认时清除 hash）
  useEffect(() => {
    try {
      const encoded = encodeShareState({
        parcelId: selectedParcelId,
        layer,
        search,
        landUseFilter,
        compareIds,
      });
      if (encoded) history.replaceState(null, '', `#${encoded}`);
      else if (window.location.hash) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // file:// 等受限环境忽略
    }
  }, [selectedParcelId, layer, search, landUseFilter, compareIds]);

  // 10) 体量试算 → 3D 预览盒
  useEffect(() => {
    if (massing && massing.parcelId === selectedParcelId) {
      managerRef.current?.setMassingPreview(massing.parcelId, {
        coverageRatio: massing.coverageRatio,
        heightM: massing.floors * 3.2,
      });
    } else {
      managerRef.current?.setMassingPreview(null);
    }
  }, [massing, selectedParcelId, district, heightAt]);

  // 键盘可达（Phase 4）：Esc 取消选中；1–6 切换图层（输入框聚焦时不拦截）
  useEffect(() => {
    const LAYERS: LayerName[] = [
      'landUse',
      'amenity',
      'transport',
      'elevation',
      'heat',
      'isochrone',
    ];
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === 'Escape') {
        if (useEasyLandStore.getState().selectedParcelId) selectParcel(null);
        return;
      }
      const idx = '123456'.indexOf(e.key);
      if (idx >= 0 && !e.metaKey && !e.ctrlKey && !e.altKey) setLayer(LAYERS[idx]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectParcel, setLayer]);

  const selected = selectedParcelId ? (parcelsById[selectedParcelId] ?? null) : null;
  const selectedAmenities = selectedParcelId ? (amenitiesByParcel[selectedParcelId] ?? []) : [];

  const handleListSelect = (id: string) => {
    selectParcel(id);
    managerRef.current?.focusParcel(id);
  };

  const selectedShareUrl = useMemo(
    () =>
      selected
        ? buildShareUrl({
            parcelId: selected.id,
            layer,
            search,
            landUseFilter,
            compareIds,
          })
        : null,
    [selected, layer, search, landUseFilter, compareIds],
  );

  // 报告模型（导出图片/打印共用）
  const reportModel = useMemo(() => {
    if (!district) return null;
    const scored = parcels.map((p) => scoresByParcel[p.id]?.total ?? p.livabilityScore);
    const avg = scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : 0;
    const near = selected ? amenitiesByParcel[selected.id]?.[0] : undefined;
    const massingForSelected =
      selected && massing && massing.parcelId === selected.id
        ? (() => {
            const m = computeMassing(selected.areaSqm, selected.landUse, massing);
            return {
              coverageRatio: m.coverageRatio,
              floors: m.floors,
              far: m.far,
              heightM: m.heightM,
              totalBuiltSqm: m.totalBuiltSqm,
            };
          })()
        : undefined;
    return buildReportModel(
      {
        profileName: profile?.name ?? null,
        districtName: district.name,
        parcelCount: parcels.length,
        buildingCount: buildings.length,
        avgScore: avg,
        selected: selected
          ? {
              name: selected.name,
              landUseLabel: LAND_USE_LABELS[selected.landUse],
              score: scoresByParcel[selected.id]?.total ?? selected.livabilityScore,
              components: (scoresByParcel[selected.id]?.components ?? []).map((c) => ({
                label: c.label,
                score: c.score,
                weight: c.weight,
                contribution: c.contribution,
              })),
              areaSqm: selected.areaSqm,
              buildingCount: buildingsPerParcel[selected.id] ?? 0,
              amenityCount: (amenitiesByParcel[selected.id] ?? []).length,
              nearestAmenity: near ? { name: near.name, distanceM: near.distanceM } : undefined,
              massing: massingForSelected,
            }
          : undefined,
        favorites: favorites
          .map((id) => {
            const p = parcelsById[id];
            if (!p) return null;
            return { name: p.name, score: scoresByParcel[id]?.total ?? p.livabilityScore };
          })
          .filter((x): x is { name: string; score: number } => x !== null),
        compare: compareItems.map((c) => ({
          name: c.name,
          score: c.score,
          areaSqm: c.areaSqm,
          buildingCount: c.buildingCount,
          landUseLabel: LAND_USE_LABELS[c.landUse],
        })),
      },
      new Date(),
    );
  }, [
    district,
    profile,
    parcels,
    buildings,
    selected,
    scoresByParcel,
    buildingsPerParcel,
    amenitiesByParcel,
    favorites,
    parcelsById,
    compareItems,
    massing,
  ]);

  const handleReportPng = () => {
    if (!reportModel) return;
    const url = reportToPng(reportModel);
    if (!url) {
      setExportStatus('环境不支持图片画布，请用「打印/PDF」导出');
      return;
    }
    downloadDataUrl(url, `EasyLand-报告-${Date.now()}.png`);
    setExportStatus('报告图片已导出');
  };

  const handleSceneShot = () => {
    const url = managerRef.current?.captureScreenshot() ?? null;
    if (!url) {
      setExportStatus('截图失败（场景未就绪）');
      return;
    }
    downloadDataUrl(url, `EasyLand-场景-${Date.now()}.png`);
    setExportStatus('场景截图已导出');
  };

  const handlePrint = () => {
    setExportStatus(null);
    window.print();
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>EasyLand · 宜居之地</h1>
        <span className="badge">{district ? district.name : '加载中…'}</span>
        <div className="header-spacer" />
        <ExportMenu
          canReport={!!district && !loading}
          canSceneShot={webglOk && !!district && !loading}
          status={exportStatus}
          onExportReportPng={handleReportPng}
          onExportSceneShot={handleSceneShot}
          onPrint={handlePrint}
        />
        <ProfileBar
          profile={profile}
          favoriteCount={favorites.length}
          onSetProfile={setProfile}
          onClearProfile={() => setProfile(null)}
        />
      </header>

      {/* 屏幕阅读器状态播报：加载/错误/结果数/选中（aria-live） */}
      <div className="sr-only" role="status" aria-live="polite">
        {loading
          ? '正在加载场景'
          : error
            ? `加载失败：${error}`
            : `${filteredParcels.length} / ${parcels.length} 个地块${selected ? `，已选中 ${selected.name}` : ''}`}
      </div>

      <main className="app-main">
        <div className="scene-wrap">
          <div
            ref={canvasRef}
            className="scene-container"
            data-testid="scene-container"
            role="img"
            aria-label={`${district ? district.name : '区域'} 3D 场景画布；等价操作请使用右侧地块列表`}
          />
          <Toolbar
            layer={layer}
            showBasemap={showBasemap}
            basemapAvailable={!!tileUrl}
            onLayerChange={setLayer}
            onBasemapToggle={setBasemap}
          />
          <div className="scene-hint">
            拖拽/单指旋转 · 滚轮/双指缩放 · 点击/轻点选中 · 快捷键 1–6 切图层 · Esc 取消选中
          </div>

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
            score={selectedParcelId ? scoresByParcel[selectedParcelId] : undefined}
            isFavorite={selectedParcelId ? favorites.includes(selectedParcelId) : false}
            isCompared={selectedParcelId ? compareIds.includes(selectedParcelId) : false}
            compareFull={
              !!selectedParcelId && !compareIds.includes(selectedParcelId) && compareIds.length >= 3
            }
            massingOpen={!!(selected && massing && massing.parcelId === selected.id)}
            shareUrl={selectedShareUrl}
            onToggleFavorite={() => selectedParcelId && toggleFavorite(selectedParcelId)}
            onToggleCompare={() => selectedParcelId && toggleCompare(selectedParcelId)}
            onToggleMassing={() => {
              if (!selected) return;
              if (massing && massing.parcelId === selected.id) closeMassing();
              else initMassing(selected.id);
            }}
            onClear={() => selectParcel(null)}
          />
          {selected && massing && massing.parcelId === selected.id && (
            <MassingPanel
              parcel={selected}
              massing={massing}
              onChange={updateMassing}
              onClose={closeMassing}
            />
          )}
          <ComparePanel
            items={compareItems}
            onRemove={toggleCompare}
            onClear={clearCompare}
            onSelect={handleListSelect}
          />
          <ParcelList
            parcels={filteredParcels}
            totalCount={parcels.length}
            selectedId={selectedParcelId}
            search={search}
            landUseFilter={landUseFilter}
            availableUses={availableUses}
            scores={scoresByParcel}
            favorites={favorites}
            favoritesOnly={favoritesOnly}
            onSearch={setSearch}
            onFilterChange={setLandUseFilter}
            onFavoritesOnlyChange={setFavoritesOnly}
            onHover={setHovered}
            onSelect={handleListSelect}
          />
          <Legend layer={layer} parcels={parcels} scores={scoresByParcel} />
        </aside>
      </main>
    </div>
  );
}
