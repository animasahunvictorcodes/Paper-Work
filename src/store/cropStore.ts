import { create } from 'zustand';
import { CropBox, DEFAULT_CROP_BOX } from '../utils/cropMath';

interface CropDraftStore {
  drafts: Record<number, CropBox>;
  getDraft: (pageIndex: number, committed?: CropBox) => CropBox;
  setDraft: (pageIndex: number, crop: CropBox) => void;
  setDraftAll: (pageCount: number, crop: CropBox) => void;
  clearDraft: (pageIndex: number) => void;
  clearAllDrafts: () => void;
}

export const useCropStore = create<CropDraftStore>((set, get) => ({
  drafts: {},
  getDraft: (pageIndex, committed) => {
    return get().drafts[pageIndex] || committed || { ...DEFAULT_CROP_BOX };
  },
  setDraft: (pageIndex, crop) => {
    set((state) => ({
      drafts: { ...state.drafts, [pageIndex]: crop },
    }));
  },
  setDraftAll: (pageCount, crop) => {
    const next: Record<number, CropBox> = {};
    for (let i = 0; i < pageCount; i++) {
      next[i] = { ...crop };
    }
    set({ drafts: next });
  },
  clearDraft: (pageIndex) => {
    set((state) => {
      const next = { ...state.drafts };
      delete next[pageIndex];
      return { drafts: next };
    });
  },
  clearAllDrafts: () => {
    set({ drafts: {} });
  },
}));
