import {
  Briefcase,
  Database,
  Globe,
  Layers,
  Server,
} from 'lucide-react';
import type { NodeType } from '../types';

interface NodeTypeIconProps {
  type: NodeType;
  className?: string;
}

export function NodeTypeIcon({ type, className = 'w-4 h-4' }: NodeTypeIconProps) {
  switch (type) {
    case 'database':
      return <Database className={className} />;
    case 'service':
      return <Server className={className} />;
    case 'api':
      return <Globe className={className} />;
    case 'queue':
      return <Layers className={className} />;
    case 'business_process':
      return <Briefcase className={className} />;
    default:
      return <Server className={className} />;
  }
}
