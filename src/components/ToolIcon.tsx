import { Compass, Globe, Layers, Sparkles, Video, Wand2 } from 'lucide-react';
import type { ToolIconKey } from '../shared/types';

export function ToolIcon({
  iconKey,
  className = 'w-6 h-6',
}: {
  iconKey: ToolIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'video':
      return <Video className={className} aria-hidden="true" />;
    case 'layers':
      return <Layers className={className} aria-hidden="true" />;
    case 'wand':
      return <Wand2 className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'compass':
    default:
      return <Compass className={className} aria-hidden="true" />;
  }
}
