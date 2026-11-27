import React from 'react';
import {
  Sparkles,
  Search,
  MoreHorizontal,
  PenTool,
  Shield,
  Download,
  Undo2,
  RotateCw,
  Maximize2,
  HelpCircle,
  Wrench,
  FileText,
  WifiOff,
  Minimize2,
  ScanText,
  Layers,
  Sliders,
  Smartphone,
  Keyboard,
  Trash2,
  Compass,
  VolumeX,
} from 'lucide-react';
import { ClipIconName } from '../../clip/types';

interface ClipIconProps {
  name?: ClipIconName;
  className?: string;
}

export const ClipIcon: React.FC<ClipIconProps> = ({
  name = 'sparkles',
  className = 'w-4 h-4 shrink-0',
}) => {
  switch (name) {
    case 'search':
      return <Search className={className} />;
    case 'menu':
      return <MoreHorizontal className={className} />;
    case 'pen':
      return <PenTool className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'export':
      return <Download className={className} />;
    case 'undo':
      return <Undo2 className={className} />;
    case 'rotate':
      return <RotateCw className={className} />;
    case 'fit':
      return <Maximize2 className={className} />;
    case 'help':
      return <HelpCircle className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'file':
      return <FileText className={className} />;
    case 'offline':
      return <WifiOff className={className} />;
    case 'compress':
      return <Minimize2 className={className} />;
    case 'scan':
      return <ScanText className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'sliders':
      return <Sliders className={className} />;
    case 'download':
      return <Smartphone className={className} />;
    case 'keyboard':
      return <Keyboard className={className} />;
    case 'trash':
      return <Trash2 className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'eye':
      return <VolumeX className={className} />;
    case 'sparkles':
    default:
      return <Sparkles className={className} />;
  }
};
