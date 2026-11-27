import React from 'react';
import { useEditorStore, EditorTool } from '../../store/editorStore';
import { iconMap } from '../common/iconMap';

interface PhoneBottomNavProps {
  onOpenMore: () => void;
  onSelectTool: (tool: EditorTool) => void;
}

export const PhoneBottomNav: React.FC<PhoneBottomNavProps> = ({
  onOpenMore,
  onSelectTool,
}) => {
  const { activeTool } = useEditorStore();

  const isMoreToolActive = ['compress', 'convert', 'crop', 'watermark', 'page-numbers'].includes(activeTool);

  const navItems = [
    {
      id: 'organize' as EditorTool,
      label: 'Pages',
      Icon: iconMap.organize,
    },
    {
      id: 'annotate' as EditorTool,
      label: 'Annotate',
      Icon: iconMap.annotate,
    },
    {
      id: 'sign' as EditorTool,
      label: 'Sign',
      Icon: iconMap.sign,
    },
    {
      id: 'edit-text' as EditorTool,
      label: 'Edit',
      Icon: iconMap.editText,
    },
    {
      id: 'redact' as EditorTool,
      label: 'Redact',
      Icon: iconMap.redact,
    },
  ];

  const MoreIcon = iconMap.more;

  return (
    <nav
      data-tour="phone-bottom-nav"
      aria-label="Mobile Studio Navigation"
      className="h-14 w-full bg-paper-100 dark:bg-paper-900 border-t border-paper-300 dark:border-paper-800 flex items-center justify-around px-1 shrink-0 z-30 select-none overflow-x-clip"
    >
      {navItems.map((item) => {
        const isActive = activeTool === item.id;
        const IconComponent = item.Icon;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTool(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`min-h-[48px] min-w-[48px] flex-1 flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-lg text-[12px] font-sans transition-colors relative ${
              isActive
                ? 'text-accent font-bold'
                : 'text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white font-medium'
            }`}
          >
            {/* Top Indicator Bar for Active Tool */}
            {isActive && (
              <span className="absolute top-0 inset-x-2 h-0.5 bg-accent rounded-full" />
            )}
            <IconComponent
              className="w-5 h-5 shrink-0 transition-transform"
              fill={isActive ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {/* Never truncated, minimum 12px sans-serif */}
            <span className="leading-tight text-[12px] font-sans whitespace-nowrap">{item.label}</span>
          </button>
        );
      })}

      {/* More Tools Button */}
      <button
        type="button"
        onClick={onOpenMore}
        aria-current={isMoreToolActive ? 'page' : undefined}
        className={`min-h-[48px] min-w-[48px] flex-1 flex flex-col items-center justify-center gap-0.5 py-1 px-0.5 rounded-lg text-[12px] font-sans transition-colors relative ${
          isMoreToolActive
            ? 'text-accent font-bold'
            : 'text-paper-700 dark:text-paper-300 hover:text-paper-950 dark:hover:text-white font-medium'
        }`}
        title="More tools"
        aria-label="More tools"
      >
        {isMoreToolActive && (
          <span className="absolute top-0 inset-x-2 h-0.5 bg-accent rounded-full" />
        )}
        <MoreIcon
          className="w-5 h-5 shrink-0 transition-transform"
          fill={isMoreToolActive ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
        <span className="leading-tight text-[12px] font-sans whitespace-nowrap">More</span>
      </button>
    </nav>
  );
};
