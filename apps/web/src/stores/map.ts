import { create } from 'zustand';
import type { BoundingBox, Coordinates } from '@zone/shared';

interface MapState {
  bbox: BoundingBox | null;
  /** Where the user clicked to drop a pin; null when no draft is active. */
  draftAt: Coordinates | null;
  setBbox: (b: BoundingBox) => void;
  startDraft: (c: Coordinates) => void;
  cancelDraft: () => void;
}

export const useMapStore = create<MapState>((set) => ({
  bbox: null,
  draftAt: null,
  setBbox: (b) => set({ bbox: b }),
  startDraft: (c) => set({ draftAt: c }),
  cancelDraft: () => set({ draftAt: null }),
}));
