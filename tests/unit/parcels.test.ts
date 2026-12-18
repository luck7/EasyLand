import { describe, expect, it } from 'vitest';
import { Parcels } from '../../src/three/Parcels';
import { mockParcels } from '../../src/data/mockData';
import type { LayerMode } from '../../src/three/colors';

describe('Parcels (layer switching & filtering)', () => {
  const MODES: LayerMode[] = ['landUse', 'amenity', 'transport', 'elevation', 'heat', 'isochrone'];

  it('switches every layer mode in < 200ms (ROADMAP Phase 3 验收)', () => {
    const view = new Parcels(mockParcels);
    try {
      for (const mode of MODES) {
        const t0 = performance.now();
        view.setLayerMode(mode);
        const dt = performance.now() - t0;
        expect(dt, `layer ${mode} took ${dt.toFixed(1)}ms`).toBeLessThan(200);
      }
    } finally {
      view.dispose();
    }
  });

  it('recolors materials when switching layers', () => {
    const view = new Parcels(mockParcels);
    try {
      const first = view.getTargets()[0]!.children[0] as unknown as {
        material: { color: { getHex(): number } };
      };
      const landUseColor = first.material.color.getHex();
      view.setLayerMode('elevation');
      expect(first.material.color.getHex()).not.toBe(landUseColor);
      view.setLayerMode('landUse');
      expect(first.material.color.getHex()).toBe(landUseColor);
    } finally {
      view.dispose();
    }
  });

  it('dims filtered-out parcels and restores them', () => {
    const view = new Parcels(mockParcels);
    try {
      const keep = new Set([mockParcels[0]!.id]);
      const out = new Set(mockParcels.slice(1).map((p) => p.id));
      view.setFilteredOut(out);
      const children = view.getTargets()[0]!.children as unknown as {
        material: { opacity: number; transparent: boolean };
      }[];
      expect(children[0]!.material.opacity).toBe(1);
      expect(children[1]!.material.opacity).toBeLessThan(1);
      view.setFilteredOut(keep);
      expect(children[1]!.material.opacity).toBe(1);
    } finally {
      view.dispose();
    }
  });

  it('applies selection and hover emissive highlights', () => {
    const view = new Parcels(mockParcels);
    try {
      const mesh = view.getTargets()[0]!.children[0] as unknown as {
        material: { emissive: { getHex(): number } };
      };
      view.setSelected(mockParcels[0]!.id);
      const sel = mesh.material.emissive.getHex();
      expect(sel).not.toBe(0);
      view.setHovered(mockParcels[1]!.id);
      view.setSelected(null);
      expect(mesh.material.emissive.getHex()).toBe(0); // 选中清除后首块无高亮
      view.setHovered(null);
    } finally {
      view.dispose();
    }
  });
});
