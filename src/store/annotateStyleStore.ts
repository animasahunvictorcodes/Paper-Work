import { create } from 'zustand';

export type StampPresetOption =
  | 'APPROVED'
  | 'CONFIDENTIAL'
  | 'DRAFT'
  | 'FINAL'
  | 'PAID'
  | 'VOID'
  | 'URGENT'
  | 'CUSTOM';

export type AnnotationFontChoice = 'sans-serif' | 'serif';

interface AnnotateStyleState {
  fontFamily: AnnotationFontChoice;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline';
  stampPreset: StampPresetOption;
  customStampText: string;
  editingTextId: string | null;
  setFontFamily: (family: AnnotationFontChoice) => void;
  setFontWeight: (weight: 'normal' | 'bold') => void;
  setFontStyle: (style: 'normal' | 'italic') => void;
  setTextDecoration: (dec: 'none' | 'underline') => void;
  setStampPreset: (preset: StampPresetOption) => void;
  setCustomStampText: (text: string) => void;
  setEditingTextId: (id: string | null) => void;
}

export const STAMP_PRESETS: { label: StampPresetOption; color: string }[] = [
  { label: 'APPROVED', color: '#16a34a' },
  { label: 'CONFIDENTIAL', color: '#dc2626' },
  { label: 'DRAFT', color: '#d97706' },
  { label: 'FINAL', color: '#2563eb' },
  { label: 'PAID', color: '#059669' },
  { label: 'VOID', color: '#7f1d1d' },
  { label: 'URGENT', color: '#ea580c' },
  { label: 'CUSTOM', color: '#7c3aed' },
];

export const useAnnotateStyleStore = create<AnnotateStyleState>((set) => ({
  fontFamily: 'sans-serif',
  fontWeight: 'normal',
  fontStyle: 'normal',
  textDecoration: 'none',
  stampPreset: 'APPROVED',
  customStampText: 'REVIEWED',
  editingTextId: null,
  setFontFamily: (fontFamily) => set({ fontFamily }),
  setFontWeight: (fontWeight) => set({ fontWeight }),
  setFontStyle: (fontStyle) => set({ fontStyle }),
  setTextDecoration: (textDecoration) => set({ textDecoration }),
  setStampPreset: (stampPreset) => set({ stampPreset }),
  setCustomStampText: (customStampText) => set({ customStampText }),
  setEditingTextId: (editingTextId) => set({ editingTextId }),
}));
