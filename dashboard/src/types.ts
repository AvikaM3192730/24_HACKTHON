export type DatasetName = 'ps04' | 'sampleapp';

export type NodeType = 'database' | 'service' | 'api' | 'queue' | 'business_process';

export type CriticalityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type ChangeType =
  | 'Unavailable'
  | 'API incompatible'
  | 'Data incompatible'
  | 'Event incompatible'
  | 'Auth incompatible'
  | 'Schema incompatible';

export type RiskLevel = 'High' | 'Degraded' | 'Uncertain';

export type LinkKind = 'API' | 'Data' | 'Event' | 'Auth';
export type LinkStrength = 'Hard' | 'Soft' | 'Unknown';
export type LinkEvidence = 'Confirmed' | 'Inferred' | 'Declared';

export interface GraphNode {
  id: string;
  name: string;
  domain: string;
  type: NodeType;
  criticality: CriticalityLevel;
  version: string;
  owner: string;
  dependents: number;
  unsure: boolean;
  unsureReason: string | null;
}

export interface LinkTelemetry {
  calls: number;
  observations: number;
  errorRate: number;
  avgLatencyMs: number;
  lastSeen: string;
}

export interface GraphLink {
  source: string; // consumer
  target: string; // provider
  kind: LinkKind;
  strength: LinkStrength;
  evidence: LinkEvidence;
  unsure: boolean;
  unsureReason: string | null;
  telemetry: LinkTelemetry;
}

export interface GraphChange {
  id: string;
  component: string;
  type: ChangeType;
  urgency: CriticalityLevel;
  description: string;
}

export interface ScanNoteLinkRef {
  source: string;
  target: string;
  kind: LinkKind;
}

export interface ScanNote {
  previousScannedAt: string;
  addedNodes: string[];
  removedNodes: string[];
  addedLinks: ScanNoteLinkRef[];
  removedLinks: ScanNoteLinkRef[];
}

export interface GraphHistoryEntry {
  id: string;
  label: string;
  scannedAt: string;
  nodeCount: number;
  linkCount: number;
}

export interface GraphData {
  dataset: string;
  scannedAt: string;
  rules: Record<string, string>;
  nodes: GraphNode[];
  links: GraphLink[];
  changes: GraphChange[];
  scanNote: ScanNote;
  history: GraphHistoryEntry[];
}

export interface AffectedEntry {
  level: RiskLevel;
  distance: number; // hop number >= 1
  path: string[]; // [changedComponentId, ..., thisNodeId]
  confidence: number; // 0 - 1
  pathCount: number;
  linkCheck?: { confirmed: number; total: number };
}

export interface WhatIfResult {
  componentId: string;
  changeType: ChangeType;
  affected: Record<string, AffectedEntry>;
}

export interface ImpactSummary {
  High: number;
  Degraded: number;
  Uncertain: number;
  direct: number;
  indirect: number;
  total: number;
}

export interface MitigationItem {
  id: string;
  nodeId: string;
  text: string;
  level: RiskLevel | null;
}

export interface GraphFilters {
  search: string;
  level: RiskLevel | 'all';
  owner: string;
  onlyUnsure: boolean;
  hideUnaffected: boolean;
}
