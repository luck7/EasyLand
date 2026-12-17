import { describe, expect, it } from 'vitest';
import { useEasyLandStore } from '../../src/state/store';

describe('useEasyLandStore', () => {
  it('defaults to landUse layer and no selection', () => {
    const s = useEasyLandStore.getState();
    expect(s.layer).toBe('landUse');
    expect(s.selectedParcelId).toBeNull();
  });

  it('selects and clears a parcel', () => {
    useEasyLandStore.getState().selectParcel('p1');
    expect(useEasyLandStore.getState().selectedParcelId).toBe('p1');
    useEasyLandStore.getState().selectParcel(null);
    expect(useEasyLandStore.getState().selectedParcelId).toBeNull();
  });

  it('switches layer', () => {
    useEasyLandStore.getState().setLayer('transport');
    expect(useEasyLandStore.getState().layer).toBe('transport');
  });
});
