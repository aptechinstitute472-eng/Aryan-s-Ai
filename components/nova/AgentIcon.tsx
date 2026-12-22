'use client';

import {
  BarChart3,
  BookOpen,
  CalendarClock,
  Code2,
  Layers,
  Palette,
  PenTool,
  Search,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import type {AgentAccent, AgentIconKey} from '@/lib/nova/types';

interface AgentIconProps {
  icon: AgentIconKey;
  accent: AgentAccent;
  size?: 'sm' | 'md' | 'lg';
}

export function AgentIcon({icon, accent, size = 'md'}: AgentIconProps) {
  const boxSize =
    size === 'sm'
      ? 'h-8 w-8 rounded-md'
      : size === 'lg'
        ? 'h-11 w-11 rounded-lg'
        : 'h-9 w-9 rounded-md';
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';

  const colorClasses =
    accent === 'violet'
      ? 'bg-nova-secondary/15 text-nova-secondary-text border border-nova-secondary/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
      : 'bg-nova-accent/15 text-nova-accent-text border border-nova-accent/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]';

  const renderGlyph = () => {
    switch (icon) {
      case 'search':
        return <Search className={iconSize} />;
      case 'code':
        return <Code2 className={iconSize} />;
      case 'palette':
        return <Palette className={iconSize} />;
      case 'bar-chart':
        return <BarChart3 className={iconSize} />;
      case 'pen-tool':
        return <PenTool className={iconSize} />;
      case 'calendar':
        return <CalendarClock className={iconSize} />;
      case 'workflow':
        return <Workflow className={iconSize} />;
      case 'shield':
        return <ShieldCheck className={iconSize} />;
      case 'book-open':
        return <BookOpen className={iconSize} />;
      case 'layers':
        return <Layers className={iconSize} />;
    }
  };

  return (
    <div
      className={`shrink-0 flex items-center justify-center ${boxSize} ${colorClasses}`}
      aria-hidden="true"
    >
      {renderGlyph()}
    </div>
  );
}
