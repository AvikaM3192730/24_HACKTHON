import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Download,
  HelpCircle,
  Info,
  Maximize2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { linkCheckLabel } from '../adapter';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AffectedEntry,
  GraphData,
  GraphLink,
  GraphNode,
  ImpactSummary,
  MitigationItem,
  RiskLevel,
  WhatIfResult,
} from '../types';
import {
  SCHEMA_NOTE_TEXT,
  SIMPLE_CHANGE_OPTIONS,
  buildSimpleCheckSuggestion,
  buildSimpleOneLineReason,
  buildSimpleTrafficSentence,
  formatPathWords,
  getCriticalityRing,
  getRiskVisuals,
  isLinkUnsure,
  isMissingLinkTelemetry,
  type VisualRiskState,
} from '../utils/formatters';
import { CountUpNumber } from './CountUpNumber';
import { NodeTypeIcon } from './NodeTypeIcon';

interface SimpleResultViewProps {
  graph: GraphData | null;
  result: WhatIfResult | null;
  summary: ImpactSummary;
  mitigations: MitigationItem[];
  onBackToWizard: () => void;
  onGoAdvanced: () => void;
  onDownloadReport: () => void;
  isDark: boolean;
}

const NODE_W = 196;
const NODE_H = 68;
const COL_STEP = 278;
const ROW_STEP = 96;
const WORLD_PAD_X = 48;
const WORLD_PAD_Y = 76;

interface PositionedNode {
  node: GraphNode;
  colIndex: number;
  isUnaffectedBucket: boolean;
  x: number;
  y: number;
}

interface ColumnMeta {
  colIndex: number;
  title: string;
  count: number;
  hopValue: number | null;
  x: number;
}

const TRAFFIC_CARDS: {
  level: RiskLevel | 'All';
  label: string;
  tooltip: string;
  dotColor: string;
  textColor: string;
  idleClasses: string;
  activeClasses: string;
}[] = [
  {
    level: 'All',
    label: 'All affected',
    tooltip: 'Everything this change could reach',
    dotColor: 'bg-[#4F46E5]',
    textColor: 'text-indigo-700 dark:text-indigo-300',
    idleClasses:
      'border-indigo-200 dark:border-indigo-900/70 bg-white dark:bg-indigo-950/35 shadow-md shadow-indigo-100 hover:-translate-y-0.5 hover:shadow-lg hover:border-indigo-300',
    activeClasses:
      'border-[#4F46E5] bg-indigo-50 dark:bg-indigo-950/60 ring-4 ring-indigo-500/25 shadow-lg shadow-indigo-200',
  },
  {
    level: 'High',
    label: 'Will likely break',
    tooltip: 'Official level: High',
    dotColor: 'bg-[#DC2626]',
    textColor: 'text-red-700 dark:text-red-300',
    idleClasses:
      'border-red-200 dark:border-red-900/70 bg-white dark:bg-red-950/35 shadow-md shadow-red-100 hover:-translate-y-0.5 hover:shadow-lg hover:border-red-300',
    activeClasses:
      'border-[#DC2626] bg-red-50 dark:bg-red-950/60 ring-4 ring-red-500/25 shadow-lg shadow-red-200',
  },
  {
    level: 'Degraded',
    label: 'May slow down',
    tooltip: 'Official level: Degraded',
    dotColor: 'bg-[#F59E0B]',
    textColor: 'text-amber-700 dark:text-amber-300',
    idleClasses:
      'border-amber-200 dark:border-amber-900/70 bg-white dark:bg-amber-950/35 shadow-md shadow-amber-100 hover:-translate-y-0.5 hover:shadow-lg hover:border-amber-300',
    activeClasses:
      'border-[#F59E0B] bg-amber-50 dark:bg-amber-950/60 ring-4 ring-amber-500/25 shadow-lg shadow-amber-200',
  },
  {
    level: 'Uncertain',
    label: 'Not sure',
    tooltip: 'Official level: Uncertain. Check these by hand.',
    dotColor: 'bg-slate-600',
    textColor: 'text-slate-700 dark:text-slate-200',
    idleClasses:
      'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 shadow-md shadow-slate-200 hover:-translate-y-0.5 hover:shadow-lg hover:border-slate-400 border-dashed',
    activeClasses:
      'border-slate-600 bg-slate-100 dark:bg-slate-800 ring-4 ring-slate-400/30 shadow-lg shadow-slate-300 border-dashed',
  },
];

export function SimpleResultView({
  graph,
  result,
  summary,
  mitigations,
  onBackToWizard,
  onGoAdvanced,
  onDownloadReport,
  isDark,
}: SimpleResultViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<RiskLevel | 'All' | null>(
    null
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 880, height: 420 });
  const [transform, setTransform] = useState({ x: 20, y: 16, scale: 0.9 });
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [fitFlash, setFitFlash] = useState(false);
  const panRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 60 && height > 60) {
          setViewportSize({
            width: Math.floor(width),
            height: Math.floor(height),
          });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const nodes = graph?.nodes ?? [];
  const links = graph?.links ?? [];
  const targetId = result?.componentId ?? '';
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const targetName = nodeMap.get(targetId)?.name ?? targetId;

  const plainChangeLabel =
    SIMPLE_CHANGE_OPTIONS.find((o) => o.type === result?.changeType)?.label ??
    result?.changeType ??
    '';

  // Filtered list when clicking one of the 3 large cards
  const filteredCategoryList = useMemo(() => {
    if (!selectedCategory || !result?.affected) return [];
    return Object.entries(result.affected)
      .filter(([, entry]) => selectedCategory === 'All' || entry.level === selectedCategory)
      .map(([id, entry]) => {
        const node = nodeMap.get(id);
        if (!node) return null;
        return {
          id,
          node,
          entry,
          reason: buildSimpleOneLineReason(node, entry, nodeMap, targetName),
        };
      })
      .filter(Boolean) as {
      id: string;
      node: GraphNode;
      entry: AffectedEntry;
      reason: string;
    }[];
  }, [selectedCategory, result, nodeMap, targetName]);

  // Layered left-to-right graph layout
  const layout = useMemo(() => {
    if (nodes.length === 0) {
      return {
        positionedNodes: [] as PositionedNode[],
        positionedMap: new Map<string, PositionedNode>(),
        columns: [] as ColumnMeta[],
        worldWidth: 600,
        worldHeight: 340,
      };
    }

    const affected = result?.affected ?? {};
    const hopBuckets = new Map<number, GraphNode[]>();
    const unaffectedNodes: GraphNode[] = [];

    for (const n of nodes) {
      if (n.id === targetId) {
        const list = hopBuckets.get(0) ?? [];
        list.push(n);
        hopBuckets.set(0, list);
      } else if (affected[n.id]) {
        const visualHop = Math.min(3, affected[n.id].distance);
        const list = hopBuckets.get(visualHop) ?? [];
        list.push(n);
        hopBuckets.set(visualHop, list);
      } else {
        unaffectedNodes.push(n);
      }
    }

    const sortedHops = Array.from(hopBuckets.keys()).sort((a, b) => a - b);
    const colArrays: {
      colIndex: number;
      hopValue: number | null;
      nodes: GraphNode[];
    }[] = [];

    for (const h of sortedHops) {
      const list = hopBuckets.get(h) ?? [];
      if (list.length > 0) {
        colArrays.push({
          colIndex: colArrays.length,
          hopValue: h,
          nodes: [...list],
        });
      }
    }

    const levelOrder: Record<string, number> = {
      High: 0,
      Uncertain: 1,
      Degraded: 2,
    };
    for (const col of colArrays) {
      col.nodes.sort((a, b) => {
        const la = affected[a.id]?.level;
        const lb = affected[b.id]?.level;
        const ra = la ? levelOrder[la] ?? 9 : 0;
        const rb = lb ? levelOrder[lb] ?? 9 : 0;
        if (ra !== rb) return ra - rb;
        return a.name.localeCompare(b.name);
      });
    }

    const incoming = new Map<string, string[]>();
    const outgoing = new Map<string, string[]>();
    for (const l of links) {
      const outList = outgoing.get(l.target) ?? [];
      outList.push(l.source);
      outgoing.set(l.target, outList);

      const inList = incoming.get(l.source) ?? [];
      inList.push(l.target);
      incoming.set(l.source, inList);
    }

    const nodeColLookup = new Map<string, number>();
    colArrays.forEach((c) =>
      c.nodes.forEach((n) => nodeColLookup.set(n.id, c.colIndex))
    );

    const getRowIndexMap = () => {
      const m = new Map<string, number>();
      for (const c of colArrays) c.nodes.forEach((n, idx) => m.set(n.id, idx));
      return m;
    };

    for (let pass = 0; pass < 4; pass++) {
      for (let ci = 1; ci < colArrays.length; ci++) {
        const rowMap = getRowIndexMap();
        const col = colArrays[ci];
        const scored = col.nodes.map((n, origIdx) => {
          const parents = (incoming.get(n.id) ?? []).filter(
            (pid) => (nodeColLookup.get(pid) ?? 999) < col.colIndex
          );
          if (parents.length === 0) return { n, score: origIdx };
          const avg =
            parents.reduce(
              (sum, pid) => sum + (rowMap.get(pid) ?? origIdx),
              0
            ) / parents.length;
          return { n, score: avg };
        });
        scored.sort((a, b) => a.score - b.score);
        col.nodes = scored.map((s) => s.n);
      }

      for (let ci = colArrays.length - 2; ci >= 0; ci--) {
        const rowMap = getRowIndexMap();
        const col = colArrays[ci];
        const scored = col.nodes.map((n, origIdx) => {
          const children = (outgoing.get(n.id) ?? []).filter(
            (cid) => (nodeColLookup.get(cid) ?? -1) > col.colIndex
          );
          if (children.length === 0) return { n, score: origIdx };
          const avg =
            children.reduce(
              (sum, cid) => sum + (rowMap.get(cid) ?? origIdx),
              0
            ) / children.length;
          return { n, score: avg };
        });
        scored.sort((a, b) => a.score - b.score);
        col.nodes = scored.map((s) => s.n);
      }
    }


    const maxRows = Math.max(1, ...colArrays.map((c) => c.nodes.length));
    const maxColHeight = maxRows * NODE_H + (maxRows - 1) * (ROW_STEP - NODE_H);

    const positionedNodes: PositionedNode[] = [];
    const positionedMap = new Map<string, PositionedNode>();
    const columns: ColumnMeta[] = [];

    const colTitle = (hopVal: number | null) => {
      if (hopVal === null) return 'Not affected';
      if (hopVal === 0) return 'Changed';
      if (hopVal === 1) return '1 step away';
      if (hopVal === 2) return '2 steps away';
      return '3+ steps away';
    };

    colArrays.forEach((col, visualColIdx) => {
      const extraGap = col.hopValue === null && visualColIdx > 0 ? 32 : 0;
      const colX = WORLD_PAD_X + visualColIdx * COL_STEP + extraGap;

      const count = col.nodes.length;
      const colHeight =
        count * NODE_H + Math.max(0, count - 1) * (ROW_STEP - NODE_H);
      const startY = WORLD_PAD_Y + (maxColHeight - colHeight) / 2;

      columns.push({
        colIndex: visualColIdx,
        title: colTitle(col.hopValue),
        count,
        hopValue: col.hopValue,
        x: colX,
      });

      col.nodes.forEach((node, rowIdx) => {
        const x = colX;
        const y = startY + rowIdx * ROW_STEP;
        const pNode: PositionedNode = {
          node,
          colIndex: visualColIdx,
          isUnaffectedBucket: col.hopValue === null,
          x,
          y,
        };
        positionedNodes.push(pNode);
        positionedMap.set(node.id, pNode);
      });
    });

    const hiddenCount = unaffectedNodes.length;
    const hiddenX = (columns[columns.length - 1]?.x ?? WORLD_PAD_X) + COL_STEP;
    const lastColX = hiddenCount > 0 ? hiddenX : columns[columns.length - 1]?.x ?? WORLD_PAD_X;
    const worldWidth = lastColX + NODE_W + WORLD_PAD_X;
    const worldHeight = WORLD_PAD_Y + maxColHeight + 48;

    return {
      positionedNodes,
      positionedMap,
      columns,
      worldWidth,
      worldHeight,
      hiddenCount,
      hiddenX,
    };
  }, [nodes, links, result, targetId]);

  const handleFit = useCallback(() => {
    const { worldWidth, worldHeight } = layout;
    if (worldWidth <= 0 || worldHeight <= 0) return;
    const padW = Math.max(180, viewportSize.width - 32);
    const padH = Math.max(180, viewportSize.height - 32);
    const scale = Math.min(
      1.02,
      Math.max(0.1, Math.min(padW / worldWidth, padH / worldHeight))
    );
    const x = (viewportSize.width - worldWidth * scale) / 2;
    const y = Math.max(12, (viewportSize.height - worldHeight * scale) / 2);
    setTransform({ x, y, scale });
  }, [layout, viewportSize]);

  useEffect(() => {
    handleFit();
  }, [handleFit]);

  const selectedPathSet = useMemo(() => {
    if (!selectedNodeId || !result?.affected[selectedNodeId]) return null;
    const path = result.affected[selectedNodeId].path;
    const nodeIds = new Set(path);
    const pairKeys = new Set<string>();
    for (let i = 0; i < path.length - 1; i++) {
      pairKeys.add(`${path[i]}::${path[i + 1]}`);
    }
    return { nodeIds, pairKeys };
  }, [selectedNodeId, result]);

  const routedLinks = useMemo(() => {
    const out: {
      key: string;
      link: GraphLink;
      pathD: string;
      isOnPath: boolean;
      dstLevel?: RiskLevel;
    }[] = [];

    for (const l of links) {
      const fromNode = layout.positionedMap.get(l.target);
      const toNode = layout.positionedMap.get(l.source);
      if (!fromNode || !toNode) continue;

      const x1 = fromNode.x + NODE_W;
      const y1 = fromNode.y + NODE_H / 2;
      const x2 = toNode.x;
      const y2 = toNode.y + NODE_H / 2;
      const colDelta = toNode.colIndex - fromNode.colIndex;

      let pathD = '';
      if (colDelta === 1) {
        const cOffset = Math.max(40, Math.abs(x2 - x1) * 0.48);
        pathD = `M ${x1} ${y1} C ${x1 + cOffset} ${y1}, ${x2 - cOffset} ${y2}, ${x2} ${y2}`;
      } else if (colDelta > 1) {
        const goAbove = (y1 + y2) / 2 < layout.worldHeight / 2;
        const arch = (goAbove ? -1 : 1) * (48 + (colDelta - 2) * 24);
        const cy = (y1 + y2) / 2 + arch;
        pathD = `M ${x1} ${y1} C ${x1 + (x2 - x1) * 0.32} ${cy}, ${x1 + (x2 - x1) * 0.68} ${cy}, ${x2} ${y2}`;
      } else {
        const sx = fromNode.x + NODE_W / 2;
        const sy = fromNode.y;
        const dx = toNode.x + NODE_W / 2;
        const dy = toNode.y;
        const archTop = Math.min(sy, dy) - 44;
        pathD = `M ${sx} ${sy} C ${sx} ${archTop}, ${dx} ${archTop}, ${dx} ${dy}`;
      }

      out.push({
        key: `${l.source}::${l.target}`,
        link: l,
        pathD,
        isOnPath: Boolean(selectedPathSet?.pairKeys.has(`${l.target}::${l.source}`)),
        dstLevel: result?.affected[l.source]?.level,
      });
    }

    return out;
  }, [links, layout, selectedPathSet, result]);

  // Traffic-light badge computation (emoji-free)
  const trafficBadge = (() => {
    if (summary.total === 0) {
      return {
        label: 'Safe for this change',
        icon: ShieldCheck,
        classes:
          'bg-green-100 dark:bg-green-950/60 text-green-800 dark:text-green-200 border-green-300 dark:border-green-800',
      };
    }
    if (summary.High > 0) {
      return {
        label: 'High risk',
        icon: AlertOctagon,
        classes:
          'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-200 border-red-300 dark:border-red-800',
      };
    }
    if (summary.Degraded > 0) {
      return {
        label: 'Some risk',
        icon: AlertTriangle,
        classes:
          'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-800',
      };
    }
    return {
      label: 'Check needed',
      icon: HelpCircle,
      classes:
        'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700',
    };
  })();

  const BadgeIcon = trafficBadge.icon;
  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) ?? null : null;
  const selectedEntry =
    selectedNodeId && result?.affected
      ? result.affected[selectedNodeId] ?? null
      : null;

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gradient-to-br from-indigo-50 via-slate-50 to-white dark:from-[#0B1020] dark:via-[#080E1A] dark:to-[#080E1A]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* ==================== TOP TRAFFIC-LIGHT ANSWER ==================== */}
        <section
          className={`rounded-2xl border shadow-xs p-6 space-y-4 ${
            summary.total === 0
              ? 'bg-green-50/70 dark:bg-green-950/30 border-green-200 dark:border-green-800/70'
              : 'bg-white dark:bg-[#0B1222] border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-base font-semibold ${trafficBadge.classes}`}
            >
              <BadgeIcon className="w-5 h-5 shrink-0" />
              {trafficBadge.label}
            </span>
            <span className="text-base text-slate-600 dark:text-slate-300">
              {targetName} · {plainChangeLabel}
            </span>
          </div>

          <p className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {buildSimpleTrafficSentence(summary)}
          </p>

          {summary.total === 0 && (
            <p className="text-base text-slate-600 dark:text-slate-300">
              Other parts of your system do not depend on this change, so you can keep checking other updates or review the map below.
            </p>
          )}

          {result?.changeType === 'Schema incompatible' && (
            <div className="p-3 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2 leading-relaxed">
              <Info className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400 shrink-0 mt-0.5" />
              <span className="flex-1">{SCHEMA_NOTE_TEXT}</span>
              <span
                title={SCHEMA_NOTE_TEXT}
                aria-label={SCHEMA_NOTE_TEXT}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0 mt-0.5"
              >
                <HelpCircle className="w-4 h-4" />
              </span>
            </div>
          )}
        </section>

        {/* ==================== THREE LARGE COUNT CARDS ==================== */}
        {summary.total > 0 && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {TRAFFIC_CARDS.map((card) => {
                const count = card.level === 'All' ? summary.total : summary[card.level];
                const isSelected = selectedCategory === card.level;

                return (
                  <button
                    key={card.level}
                    type="button"
                    onClick={() =>
                      setSelectedCategory((prev) =>
                        prev === card.level ? null : card.level
                      )
                    }
                    aria-pressed={isSelected}
                    className={`min-h-[96px] p-5 rounded-2xl border-2 text-left transition-all duration-150 active:translate-y-0 cursor-pointer flex items-center justify-between gap-4 ${
                      isSelected ? card.activeClasses : card.idleClasses
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-3 h-3 rounded-full shrink-0 ${card.dotColor}`}
                        />
                        <span
                          className={`text-base font-semibold ${card.textColor}`}
                        >
                          {card.label}
                        </span>
                        <span
                          title={card.tooltip}
                          aria-label={card.tooltip}
                          onClick={(e) => e.stopPropagation()}
                          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <HelpCircle className="w-4 h-4" />
                        </span>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400 pl-5">
                        {isSelected ? 'Showing list below' : 'Click to see list'}
                      </p>
                    </div>
                    <CountUpNumber
                      value={count}
                      className={`font-mono text-3xl font-bold shrink-0 ${card.textColor}`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Filtered Simple List when a Card is Clicked */}
            {selectedCategory && (
              <div className="rounded-3xl bg-white dark:bg-[#0B1222] border border-indigo-100 dark:border-slate-800 shadow-lg shadow-indigo-100/70 dark:shadow-none p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {
                      TRAFFIC_CARDS.find((c) => c.level === selectedCategory)
                        ?.label
                    }{' '}
                    ({filteredCategoryList.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                    className="min-h-[40px] px-3 text-base font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline"
                  >
                    Hide list
                  </button>
                </div>

                {filteredCategoryList.length === 0 ? (
                  <p className="text-base text-slate-500 dark:text-slate-400">
                    None in this group.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredCategoryList.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedNodeId(item.id)}
                        className="w-full py-3.5 px-2 text-left hover:bg-slate-50 dark:hover:bg-slate-900/60 rounded-lg transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                            {item.node.name}
                          </div>
                          <div className="text-base text-slate-600 dark:text-slate-300">
                            {item.reason}
                          </div>
                          {item.entry.linkCheck && item.entry.linkCheck.total > 0 && (
                            <div className="text-sm text-slate-500 dark:text-slate-400">
                              {linkCheckLabel(item.entry.linkCheck)}
                            </div>
                          )}
                        </div>
                        <div className="text-base text-slate-500 dark:text-slate-400 shrink-0">
                          Owner: {item.node.owner}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* ==================== LAYERED GRAPH + PERMANENT LEGEND ==================== */}
        <section className="rounded-3xl bg-white dark:bg-[#0B1222] border border-indigo-100 dark:border-slate-800 shadow-lg shadow-indigo-100/70 dark:shadow-none overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              How the change reaches other parts (click any box)
            </h3>
            <button
              type="button"
              onClick={() => {
                setFitFlash(true);
                handleFit();
                window.setTimeout(() => setFitFlash(false), 1100);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
              Fit to screen
            </button>
          </div>

          <div
            ref={canvasRef}
            onMouseDown={(e) => {
              if (e.button !== 0) return;
              if ((e.target as HTMLElement).closest('[data-simple-node="true"]'))
                return;
              panRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                origX: transform.x,
                origY: transform.y,
                moved: false,
              };
            }}
            onMouseMove={(e) => {
              if (!panRef.current.active) return;
              const dx = e.clientX - panRef.current.startX;
              const dy = e.clientY - panRef.current.startY;
              if (Math.hypot(dx, dy) > 4) panRef.current.moved = true;
              setTransform((t) => ({
                ...t,
                x: panRef.current.origX + dx,
                y: panRef.current.origY + dy,
              }));
            }}
            onMouseUp={() => {
              if (panRef.current.active && !panRef.current.moved) {
                setSelectedNodeId(null);
              }
              panRef.current.active = false;
            }}
            onMouseLeave={() => {
              panRef.current.active = false;
            }}
            className={`relative w-full h-[380px] sm:h-[430px] overflow-hidden select-none cursor-grab active:cursor-grabbing ${
              isDark ? 'saas-canvas-dark' : 'saas-canvas-light'
            }`}
          >
            {fitFlash && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-indigo-600 text-white text-sm font-medium shadow pointer-events-none">
                View reset to fit
              </div>
            )}
            <div
              style={{
                transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
                transformOrigin: '0 0',
                width: layout.worldWidth,
                height: layout.worldHeight,
              }}
              className={`relative transition-transform ease-out ${fitFlash ? 'duration-500' : 'duration-75'}`}
            >
              {/* Columns */}
              {layout.columns.map((col) => {
                const isUnaffected = col.hopValue === null;
                return (
                  <div
                    key={`simple-col-${col.colIndex}`}
                    style={{
                      left: col.x - 12,
                      top: 16,
                      width: NODE_W + 24,
                      height: layout.worldHeight - 28,
                    }}
                    className={`absolute rounded-2xl border pointer-events-none ${
                      isUnaffected
                        ? 'bg-slate-100/65 dark:bg-slate-900/30 border-dashed border-slate-300 dark:border-slate-700/70 opacity-75'
                        : 'bg-slate-50/75 dark:bg-slate-900/45 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="px-3.5 pt-2.5 pb-2 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          col.hopValue === 0
                            ? 'text-[#4F46E5] dark:text-indigo-400'
                            : isUnaffected
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {col.title}
                      </span>
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {col.count}
                      </span>
                    </div>
                  </div>
                );
              })}

              {(layout.hiddenCount ?? 0) > 0 && (
                <div
                  style={{ left: layout.hiddenX ?? 0, top: 70, width: NODE_W, height: NODE_H }}
                  className="absolute rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-100/80 dark:bg-slate-800/60 flex flex-col items-center justify-center text-slate-500 dark:text-slate-300 pointer-events-none"
                >
                  <span className="text-lg font-semibold">{layout.hiddenCount} not affected</span>
                  <span className="text-xs">hidden to keep the map clear</span>
                </div>
              )}

              {/* SVG Edges */}
              <svg
                width={layout.worldWidth}
                height={layout.worldHeight}
                className="absolute inset-0 overflow-visible pointer-events-none"
              >
                <defs>
                  {[
                    { id: 's-arrow-blue', color: '#4F46E5' },
                    { id: 's-arrow-red', color: '#DC2626' },
                    { id: 's-arrow-amber', color: '#F59E0B' },
                    { id: 's-arrow-gray', color: '#64748B' },
                    { id: 's-arrow-slate', color: '#94A3B8' },
                  ].map((m) => (
                    <marker
                      key={m.id}
                      id={m.id}
                      viewBox="0 0 10 10"
                      refX="8.5"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={m.color} />
                    </marker>
                  ))}
                </defs>

                {routedLinks.map((rl) => {
                  const unsure = isLinkUnsure(rl.link);
                  let stroke = isDark ? '#475569' : '#94A3B8';
                  let marker = 's-arrow-slate';

                  if (rl.isOnPath) {
                    stroke = '#4F46E5';
                    marker = 's-arrow-blue';
                  } else if (rl.dstLevel === 'High') {
                    stroke = '#DC2626';
                    marker = 's-arrow-red';
                  } else if (rl.dstLevel === 'Degraded') {
                    stroke = '#F59E0B';
                    marker = 's-arrow-amber';
                  } else if (unsure || rl.dstLevel === 'Uncertain') {
                    stroke = '#64748B';
                    marker = 's-arrow-gray';
                  }

                  const opacity = selectedPathSet
                    ? rl.isOnPath
                      ? 0.96
                      : 0.14
                    : 0.65;

                  return (
                    <path
                      key={rl.key}
                      d={rl.pathD}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={rl.isOnPath ? 2.6 : 1.8}
                      strokeDasharray={unsure ? '6 4' : undefined}
                      strokeOpacity={opacity}
                      markerEnd={`url(#${marker})`}
                    />
                  );
                })}
              </svg>

              {/* Node Cards */}
              {layout.positionedNodes.map((pNode) => {
                const { node } = pNode;
                const entry = result?.affected[node.id];
                const isTarget = node.id === targetId;

                const visualState: VisualRiskState = isTarget
                  ? 'Changed'
                  : entry
                  ? entry.level
                  : 'Unaffected';

                const visuals = getRiskVisuals(visualState);
                const crit = getCriticalityRing(node.criticality);
                const isSelected = selectedNodeId === node.id;

                const matchesCat =
                  !selectedCategory ||
                  isTarget ||
                  selectedCategory === 'All' ||
                  entry?.level === selectedCategory;

                const isDimmed =
                  (selectedPathSet && !selectedPathSet.nodeIds.has(node.id)) ||
                  !matchesCat;

                const shortStatus = isTarget
                  ? 'Changed'
                  : entry?.level === 'High'
                  ? 'Likely break'
                  : entry?.level === 'Degraded'
                  ? 'May slow'
                  : entry?.level === 'Uncertain'
                  ? 'Not sure'
                  : 'Safe';

                return (
                  <button
                    key={node.id}
                    type="button"
                    data-simple-node="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNodeId(node.id);
                    }}
                    style={{
                      left: pNode.x,
                      top: pNode.y,
                      width: NODE_W,
                      height: NODE_H,
                      opacity: isDimmed
                        ? 0.25
                        : pNode.isUnaffectedBucket
                        ? 0.72
                        : 1,
                    }}
                    className={`absolute text-left rounded-xl px-3 py-2 flex items-center gap-2.5 border shadow-xs transition-all cursor-pointer ${
                      visuals.bgClass
                    } ${visuals.borderClass} ${
                      visuals.isDashed ? 'border-dashed border-2' : ''
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#4F46E5] ring-offset-2 ring-offset-white dark:ring-offset-slate-950 shadow-md'
                        : crit.ringClass
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white/90 dark:bg-slate-900/80 border ${visuals.borderClass}`}
                    >
                      <NodeTypeIcon
                        type={node.type}
                        className={`w-4 h-4 ${visuals.textClass}`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {node.name}
                      </div>
                      <div
                        className={`text-xs font-medium truncate ${visuals.textClass}`}
                      >
                        {shortStatus}
                      </div>
                    </div>

                    {visualState === 'Uncertain' && (
                      <span
                        title="Official level: Uncertain"
                        className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-slate-600 text-white border-2 border-white dark:border-slate-950 flex items-center justify-center text-xs font-bold"
                      >
                        ?
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Short Plain-Language Box when Clicking a Node */}
          {selectedNode && (() => {
            const pathHasMissingTelemetry = Boolean(
              selectedEntry &&
                selectedEntry.path.some((id, idx, arr) => {
                  const nextId = arr[idx + 1];
                  if (!nextId) return false;
                  const l = links.find(
                    (edge) => edge.target === id && edge.source === nextId
                  );
                  return l ? isMissingLinkTelemetry(l) : false;
                })
            );

            return (
              <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-indigo-50/60 dark:bg-indigo-950/30 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2 text-base">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-semibold text-lg text-slate-900 dark:text-slate-100">
                      {selectedNode.name}
                    </span>
                    {pathHasMissingTelemetry && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300">
                        no call data
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">
                    <span className="font-semibold">Why: </span>
                    {selectedNode.id === targetId
                      ? 'This is the part you are changing.'
                      : selectedEntry
                      ? formatPathWords(selectedEntry.path, nodeMap)
                      : 'Not connected to this change.'}
                  </p>
                  <p className="text-slate-700 dark:text-slate-200">
                    <span className="font-semibold">Who to tell: </span>
                    {selectedNode.owner}
                  </p>
                  <p className="text-slate-700 dark:text-slate-200">
                    <span className="font-semibold">What to check: </span>
                    {buildSimpleCheckSuggestion(
                      selectedNode,
                      selectedEntry,
                      mitigations,
                      selectedNode.id === targetId
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  aria-label="Close details"
                  className="self-start min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
                >
                  <X className="w-4 h-4" />
                  Close
                </button>
              </div>
            );
          })()}

          {/* Permanent Small Legend Below Graph */}
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1222] flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#4F46E5]" />
              Changed
            </span>
            <span
              className="inline-flex items-center gap-1.5"
              title="Official level: High"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
              Will likely break
            </span>
            <span
              className="inline-flex items-center gap-1.5"
              title="Official level: Degraded"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
              May slow down
            </span>
            <span
              className="inline-flex items-center gap-1.5"
              title="Official level: Uncertain"
            >
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-600 text-white font-bold text-[10px]">
                ?
              </span>
              Not sure
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#CBD5E1]" />
              Not affected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-slate-500" />
              Unsure connection
            </span>
          </div>
        </section>

        <button
          type="button"
          onClick={onGoAdvanced}
          className="w-full text-left px-5 py-4 min-h-[56px] rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-base font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors"
        >
          Go to Advanced view for the full breakdown &rarr;
        </button>

        {/* ==================== TWO BIG BUTTONS AT BOTTOM ==================== */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pt-2 pb-4">
          <button
            type="button"
            onClick={onBackToWizard}
            className="min-h-[52px] px-6 py-3 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-base font-semibold shadow-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Try another change
          </button>

          <button
            type="button"
            onClick={onDownloadReport}
            className="min-h-[52px] px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-5 h-5" />
            Save as PDF
          </button>
        </div>
      </div>
    </div>
  );
}
