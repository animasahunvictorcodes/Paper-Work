import React from 'react';
import {
  LayoutGrid,
  Highlighter,
  PenLine,
  TextCursorInput,
  EyeOff,
  Minimize2,
  Repeat2,
  Crop,
  Droplet,
  Hash,
  LockOpen,
  PanelLeft,
  PanelRight,
  Undo2,
  Redo2,
  Search,
  CircleHelp,
  ListChecks,
  Settings,
  Download,
  FolderOpen,
  Clock,
  X,
  FileText,
  RotateCw,
  RotateCcw,
  Copy,
  Trash2,
  Plus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Volume2,
  VolumeX,
  Ellipsis,
  Scissors,
  Combine,
  Stamp,
  CheckSquare,
  ShieldAlert,
  ShieldCheck,
  Shield,
  Lock,
  GitCompare,
  Image,
  Images,
  Archive,
  Camera,
  ScanText,
  Bot,
  Sparkles,
  Eye,
  AlignLeft,
  CheckCircle,
  Upload,
} from 'lucide-react';

/**
 * Unified Icon Registry (P2.3)
 * Single source of truth for all toolbar and action icons.
 * Every distinct toolbar action is assigned a unique, semantic icon.
 */
export const iconMap = {
  // Core Toolbar Tools (P2.3 suggested set)
  organize: LayoutGrid,
  pages: LayoutGrid,
  rotate: RotateCw,
  split: Scissors,
  merge: Combine,
  annotate: Highlighter,
  sign: PenLine,
  editText: TextCursorInput,
  'edit-text': TextCursorInput,
  stamp: Stamp,
  'form-fill': CheckSquare,
  form: CheckSquare,
  'make-fillable': CheckSquare,
  redact: EyeOff,
  'smart-redact': ShieldAlert,
  'clean-doc': ShieldCheck,
  shield: Shield,
  protect: Lock,
  lock: Lock,
  compare: GitCompare,
  bates: Hash,
  'to-image': Image,
  'from-image': Images,
  'to-pdfa': Archive,
  scan: Camera,
  camera: Camera,
  ocr: ScanText,
  'ask-clip': Bot,
  sparkles: Sparkles,
  more: Ellipsis,
  compress: Minimize2,
  convert: Repeat2,
  crop: Crop,
  watermark: Droplet,
  pageNumbers: Hash,
  'page-numbers': Hash,
  unlock: LockOpen,
  eye: Eye,
  'eye-off': EyeOff,
  'align-left': AlignLeft,
  'check-circle': CheckCircle,
  upload: Upload,

  // Layout & Navigation Panels
  thumbnailsPanel: PanelLeft,
  propertiesPanel: PanelRight,
  changes: ListChecks,
  settings: Settings,

  // History & Navigation
  undo: Undo2,
  redo: Redo2,
  history: Clock,
  search: Search,
  help: CircleHelp,

  // Actions
  export: Download,
  openFile: FolderOpen,
  close: X,
  file: FileText,
  rotateCw: RotateCw,
  rotateCcw: RotateCcw,
  clone: Copy,
  delete: Trash2,
  add: Plus,
  confirm: Check,

  // Chevrons & Indicators
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  chevronUp: ChevronUp,

  // Sound
  soundOn: Volume2,
  soundOff: VolumeX,
} as const;

export type IconKey = keyof typeof iconMap;

export interface IconProps {
  name: IconKey;
  className?: string;
  size?: number;
  'aria-hidden'?: boolean;
}

export const AppIcon: React.FC<IconProps> = ({ name, className = 'w-4 h-4', size, 'aria-hidden': ariaHidden = true }) => {
  const IconComponent = iconMap[name];
  if (!IconComponent) return null;
  return <IconComponent className={className} size={size} aria-hidden={ariaHidden} />;
};
