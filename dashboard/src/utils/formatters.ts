import type {
  AffectedEntry,
  ChangeType,
  CriticalityLevel,
  GraphChange,
  GraphData,
  GraphLink,
  GraphNode,
  ImpactSummary,
  MitigationItem,
  NodeType,
  RiskLevel,
  WhatIfResult,
} from '../types';

export const CHANGE_TYPES: ChangeType[] = [
  'Unavailable',
  'API incompatible',
  'Data incompatible',
  'Event incompatible',
  'Auth incompatible',
  'Schema incompatible',
];

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  database: 'Database',
  service: 'Service',
  api: 'API Endpoint',
  queue: 'Event Queue',
  business_process: 'Business Process',
};

export type VisualRiskState = 'Changed' | RiskLevel | 'Unaffected';

export const LEVEL_PLAIN_LABELS: Record<
  RiskLevel,
  { friendly: string; short: string; tooltip: string }
> = {
  High: {
    friendly: 'Will very likely break',
    short: 'Likely to break',
    tooltip:
      'Official level: High — hard dependency directly or transitively exposed to this change.',
  },
  Degraded: {
    friendly: 'May run slower or partly fail',
    short: 'May degrade',
    tooltip:
      'Official level: Degraded — softer or partial dependency that may see errors or slowdowns.',
  },
  Uncertain: {
    friendly: 'We are not sure, check by hand',
    short: 'Uncertain',
    tooltip:
      'Official level: Uncertain — inferred links or missing trace data prevent a confident guarantee.',
  },
};

export const SIMPLE_CHANGE_OPTIONS: {
  type: ChangeType;
  label: string;
  tooltip: string;
}[] = [
  {
    type: 'Unavailable',
    label: 'It stops working',
    tooltip: 'Official change type: Unavailable',
  },
  {
    type: 'API incompatible',
    label: 'Its interface changes',
    tooltip: 'Official change type: API incompatible',
  },
  {
    type: 'Data incompatible',
    label: 'Its data format changes',
    tooltip: 'Official change type: Data incompatible',
  },
  {
    type: 'Event incompatible',
    label: 'Its messages change',
    tooltip: 'Official change type: Event incompatible',
  },
  {
    type: 'Auth incompatible',
    label: 'Its login rules change',
    tooltip: 'Official change type: Auth incompatible',
  },
  {
    type: 'Schema incompatible',
    label: 'Its database layout changes',
    tooltip: 'Official change type: Schema incompatible',
  },
];

export function getRiskVisuals(state: VisualRiskState): {
  hex: string;
  outlineHex: string;
  label: string;
  friendlyLabel: string;
  tooltip: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
  isDashed: boolean;
} {
  switch (state) {
    case 'Changed':
      return {
        hex: '#2563EB',
        outlineHex: '#1D4ED8',
        label: 'Changed',
        friendlyLabel: 'Starting point',
        tooltip: 'The component you are changing.',
        textClass: 'text-blue-700 dark:text-blue-300',
        bgClass: 'bg-blue-50 dark:bg-blue-950/60',
        borderClass: 'border-blue-600 dark:border-blue-500',
        isDashed: false,
      };
    case 'High':
      return {
        hex: '#DC2626',
        outlineHex: '#B91C1C',
        label: 'High',
        friendlyLabel: LEVEL_PLAIN_LABELS.High.friendly,
        tooltip: LEVEL_PLAIN_LABELS.High.tooltip,
        textClass: 'text-red-700 dark:text-red-300',
        bgClass: 'bg-red-50 dark:bg-red-950/55',
        borderClass: 'border-red-600 dark:border-red-500',
        isDashed: false,
      };
    case 'Degraded':
      return {
        hex: '#F59E0B',
        outlineHex: '#D97706',
        label: 'Degraded',
        friendlyLabel: LEVEL_PLAIN_LABELS.Degraded.friendly,
        tooltip: LEVEL_PLAIN_LABELS.Degraded.tooltip,
        textClass: 'text-amber-700 dark:text-amber-300',
        bgClass: 'bg-amber-50 dark:bg-amber-950/55',
        borderClass: 'border-amber-500 dark:border-amber-400',
        isDashed: false,
      };
    case 'Uncertain':
      return {
        hex: '#64748B',
        outlineHex: '#475569',
        label: 'Uncertain',
        friendlyLabel: LEVEL_PLAIN_LABELS.Uncertain.friendly,
        tooltip: LEVEL_PLAIN_LABELS.Uncertain.tooltip,
        textClass: 'text-slate-700 dark:text-slate-300',
        bgClass: 'bg-slate-100 dark:bg-slate-800/75',
        borderClass: 'border-slate-500 dark:border-slate-400',
        isDashed: true,
      };
    case 'Unaffected':
    default:
      return {
        hex: '#CBD5E1',
        outlineHex: '#94A3B8',
        label: 'Not affected',
        friendlyLabel: 'Not affected',
        tooltip: 'Not reached by this change.',
        textClass: 'text-slate-500 dark:text-slate-400',
        bgClass: 'bg-slate-50 dark:bg-slate-900/50',
        borderClass: 'border-slate-300 dark:border-slate-700',
        isDashed: false,
      };
  }
}

export function getCriticalityRing(criticality: CriticalityLevel): {
  ringClass: string;
  scale: number;
  label: string;
} {
  switch (criticality) {
    case 'Critical':
      return {
        ringClass:
          'ring-2 ring-slate-900/20 dark:ring-white/25 ring-offset-2 ring-offset-white dark:ring-offset-slate-950',
        scale: 1.03,
        label: 'Critical',
      };
    case 'High':
      return {
        ringClass:
          'ring-1 ring-slate-700/20 dark:ring-slate-300/20 ring-offset-1 ring-offset-white dark:ring-offset-slate-950',
        scale: 1.0,
        label: 'High',
      };
    case 'Medium':
      return {
        ringClass: '',
        scale: 0.98,
        label: 'Medium',
      };
    case 'Low':
    default:
      return {
        ringClass: '',
        scale: 0.95,
        label: 'Low',
      };
  }
}

export const SCHEMA_NOTE_TEXT =
  'Schema changes are treated like Data changes because the rules do not define Schema. If it also reaches other contract types, more components could be exposed.';

export function isLinkUnsure(link: GraphLink): boolean {
  return Boolean(link.unsure || link.evidence === 'Inferred' || link.strength === 'Unknown');
}

export function isMissingLinkTelemetry(link: GraphLink): boolean {
  if (!link.telemetry) return true;
  return (
    (link.telemetry.calls ?? 0) === 0 &&
    (link.telemetry.observations ?? 0) === 0 &&
    !link.telemetry.lastSeen
  );
}

export function formatShortDate(iso: string): string {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatPathWords(pathIds: string[], nodeMap: Map<string, GraphNode>): string {
  if (!pathIds || pathIds.length === 0) return 'Direct change';
  return pathIds.map((id) => nodeMap.get(id)?.name ?? id).join(' -> ');
}

export function formatFriendlyScenarioTitle(
  change: GraphChange,
  nodeMap: Map<string, GraphNode>
): string {
  const compName = nodeMap.get(change.component)?.name ?? change.component;
  const actionMap: Record<ChangeType, string> = {
    Unavailable: `${compName} goes down`,
    'API incompatible': `${compName} API breaks`,
    'Data incompatible': `${compName} data format changes`,
    'Event incompatible': `${compName} event format changes`,
    'Auth incompatible': `${compName} auth rules change`,
    'Schema incompatible': `${compName} schema changes`,
  };
  return actionMap[change.type] ?? `${compName}: ${change.type}`;
}

export function buildPlainSummarySentence(summary: ImpactSummary): string {
  if (summary.total === 0) {
    return 'Nothing is exposed by this change. That means safe for this type of change, not risk-free.';
  }
  const noun = summary.total === 1 ? 'component' : 'components';
  return `${summary.total} ${noun} could be affected: ${summary.High} will likely break, ${summary.Degraded} may degrade, ${summary.Uncertain} ${
    summary.Uncertain === 1 ? 'is' : 'are'
  } uncertain.`;
}

export function buildSimpleTrafficSentence(summary: ImpactSummary): string {
  if (summary.total === 0) {
    return 'Nothing is exposed by this change. That means safe for this type of change, not risk-free.';
  }
  const noun = summary.total === 1 ? 'thing' : 'things';
  return `${summary.total} ${noun} could be affected. ${summary.High} will likely break, ${summary.Degraded} may slow down, ${summary.Uncertain} we are not sure about.`;
}

export function buildSimpleOneLineReason(
  node: GraphNode,
  entry: AffectedEntry,
  nodeMap: Map<string, GraphNode>,
  targetName: string
): string {
  if (entry.level === 'Uncertain') {
    return `Connected to ${targetName} (${entry.distance} ${entry.distance === 1 ? 'step' : 'steps'} away) through a link that is only inferred or unknown.`;
  }
  if (entry.distance === 1) {
    return `Directly depends on ${targetName}.`;
  }
  const parentId = entry.path[entry.path.length - 2];
  const parentName = (parentId && nodeMap.get(parentId)?.name) || targetName;
  if (entry.level === 'High') {
    return `Reached through ${parentName} (${entry.distance} steps away).`;
  }
  return `Uses ${parentName} indirectly (${entry.distance} steps away).`;
}

export function buildSimpleCheckSuggestion(
  node: GraphNode,
  entry: AffectedEntry | null,
  mitigations: MitigationItem[],
  isTarget: boolean
): string {
  if (isTarget) {
    return `Run checks on ${node.name} before shipping this update.`;
  }
  if (!entry) {
    return `No special check needed for this change.`;
  }
  if (entry.level === 'Uncertain') {
    return `Ask ${node.owner} to verify by hand whether ${node.name} still relies on this connection.`;
  }
  if (entry.level === 'High') {
    return `Test ${node.name} together with ${node.owner} and keep a rollback plan ready.`;
  }
  return `Run a quick smoke check on ${node.name} with ${node.owner}.`;
}

export function buildUncertainExplanation(
  graph: GraphData | null,
  result: WhatIfResult | null,
  summary: ImpactSummary
): string {
  if (!graph || !result) return 'Pick a change, then press Analyze to see what could break.';
  if (summary.Uncertain === 0) {
    return 'All exposed components have confirmed telemetry on their dependency links.';
  }

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const affectedIds = Object.keys(result.affected);
  const uncertainNodes = affectedIds
    .filter((id) => result.affected[id].level === 'Uncertain')
    .map((id) => nodeMap.get(id))
    .filter(Boolean) as GraphNode[];

  const reasons = new Set<string>();
  for (const n of uncertainNodes) {
    if (n.unsureReason) reasons.add(n.unsureReason);
  }
  for (const l of graph.links) {
    if (isLinkUnsure(l) && (affectedIds.includes(l.source) || affectedIds.includes(l.target))) {
      if (l.unsureReason) reasons.add(l.unsureReason);
    }
  }

  const reasonSnippet =
    reasons.size > 0
      ? Array.from(reasons).slice(0, 2).join(' ')
      : 'Inferred links or missing trace data.';

  return `${summary.Uncertain} ${
    summary.Uncertain === 1 ? 'component is' : 'components are'
  } uncertain: ${reasonSnippet}`;
}

export function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
