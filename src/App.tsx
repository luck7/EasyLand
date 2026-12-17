import { useEffect, useRef } from 'react';
import { SceneManager } from './three/SceneManager';
import { useEasyLandStore } from './state/store';
import './App.css';

export default function App() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const layer = useEasyLandStore((s) => s.layer);
  const setLayer = useEasyLandStore((s) => s.setLayer);

  useEffect(() => {
    if (!canvasRef.current) return;
    const manager = new SceneManager(canvasRef.current);
    return () => manager.dispose();
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>EasyLand · 宜居之地</h1>
        <span className="badge">Phase 0 · 空场景</span>
      </header>

      <main className="app-main">
        <div ref={canvasRef} className="scene-container" data-testid="scene-container" />
        <aside className="panel">
          <h2>图层（占位）</h2>
          <p className="hint">Phase 1 接入地形/地块后，此处切换真实图层。</p>
          <div className="layer-list">
            {(
              [
                ['landUse', '地块用途'],
                ['amenity', '配套设施'],
                ['transport', '交通可达'],
                ['elevation', '地形高程'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={layer === value ? 'active' : ''}
                onClick={() => setLayer(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="hint">拖拽旋转 · 滚轮缩放 · 右键平移</p>
        </aside>
      </main>
    </div>
  );
}
