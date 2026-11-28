import {
  AlertTriangle,
  Expand,
  HelpCircle,
  Info,
  Maximize2,
  Minimize,
  PanelLeftOpen,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  GraphFilters,
  AffectedEntry,
  GraphData,
  GraphLink,
  GraphNode,
  ImpactSummary,
  RiskLevel,
  WhatIfResult,
} from '../types';
import {
  LEVEL_PLAIN_LABELS,
  SCHEMA_NOTE_TEXT,
  buildPlainSummarySentence,
  formatShortDate,
  getCriticalityRing,
  getRiskVisuals,
  isLinkUnsure,
  isMissingLinkTelemetry,
  type VisualRiskState,
} from '../utils/formatters';
import { CountUpNumber } from './CountUpNumber';
import { NodeTypeIcon } from './NodeTypeIcon';

interface DependencyGraphProps {
  graph: GraphData | null;
  result: WhatIfResult | null;
  summary: ImpactSummary;
  currentHop: number;
  maxHop: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStepHop: (delta: number) => void;
  onSetHop: (hop: number) => void;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  focusNodeSignal: { id: string; seq: number } | null;
  filters: GraphFilters;
  onToggleLevelFilter: (level: RiskLevel) => void;
  isDark: boolean;
  onRunChangeFromHere: (nodeId: string) => void;
  isLoadingGraph: boolean;
  isLeftCollapsed?: boolean;
  isRightCollapsed?: boolean;
  onExpandLeft?: () => void;
  onExpandRight?: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  demoHighlight?: boolean;
  simple?: boolean;
}

const NODE_W = 204;
const NODE_H = 72;
const COL_STEP = 296;
const ROW_STEP = 104;
const WORLD_PAD_X = 56;
const WORLD_PAD_Y = 88;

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

interface RoutedLink {
  key: string;
  link: GraphLink;
  fromNode: PositionedNode;
  toNode: PositionedNode;
  pathD: string;
  isOnStrongestPath: boolean;
  isActiveWave: boolean;
}

const COUNT_CARDS: {
  level: RiskLevel;
  title: string;
  official: string;
  tooltip: string;
  activeBg: string;
  idleBg: string;
  dotColor: string;
  textColor: string;
}[] = [
  {
    level: 'High',
    title: LEVEL_PLAIN_LABELS.High.friendly,
    official: 'High',
    tooltip: LEVEL_PLAIN_LABELS.High.tooltip,
    activeBg:
      'border-[#DC2626] bg-red-50 dark:bg-red-950/60 ring-2 ring-red-500/30',
    idleBg:
      'border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/35 hover:border-red-300',
    dotColor: 'bg-[#DC2626]',
    textColor: 'text-red-700 dark:text-red-300',
  },
  {
    level: 'Degraded',
    title: LEVEL_PLAIN_LABELS.Degraded.friendly,
    official: 'Degraded',
    tooltip: LEVEL_PLAIN_LABELS.Degraded.tooltip,
    activeBg:
      'border-[#F59E0B] bg-amber-50 dark:bg-amber-950/60 ring-2 ring-amber-500/30',
    idleBg:
      'border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/35 hover:border-amber-300',
    dotColor: 'bg-[#F59E0B]',
    textColor: 'text-amber-700 dark:text-amber-300',
  },
  {
    level: 'Uncertain',
    title: LEVEL_PLAIN_LABELS.Uncertain.friendly,
    official: 'Uncertain',
    tooltip: LEVEL_PLAIN_LABELS.Uncertain.tooltip,
    activeBg:
      'border-slate-600 bg-slate-100 dark:bg-slate-800 ring-2 ring-slate-400/40 border-dashed',
    idleBg:
      'border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/60 hover:border-slate-400 border-dashed',
    dotColor: 'bg-slate-600',
    textColor: 'text-slate-700 dark:text-slate-200',
  },
];

export function DependencyGraph({
  graph,
  result,
  summary,
  currentHop,
  maxHop,
  isPlaying,
  onTogglePlay,
  onStepHop,
  onSetHop,
  selectedNodeId,
  onSelectNode,
  focusNodeSignal,
  filters,
  onToggleLevelFilter,
  isDark,
  onRunChangeFromHere,
  isLoadingGraph,
  isLeftCollapsed = false,
  isRightCollapsed = false,
  onExpandLeft,
  onExpandRight,
  isFullscreen,
  onToggleFullscreen,
  demoHighlight = false,
  simple = false,
}: DependencyGraphProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fitFlash, setFitFlash] = useState(false);
  const flashFit = () => {
    setFitFlash(true);
    window.setTimeout(() => setFitFlash(false), 1100);
  };
  const [viewportSize, setViewportSize] = useState({ width: 800, height: 540 });
  const [transform, setTransform] = useState({ x: 24, y: 24, scale: 0.92 });
  const [nodeOffsets, setNodeOffsets] = useState<
    Record<string, { dx: number; dy: number }>
  >({});

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredLinkKey, setHoveredLinkKey] = useState<string | null>(null);
  const [pointerPos, setPointerPos] = useState({ x: 0, y: 0 });
  const [contextMenu, setContextMenu] = useState<{
    node: GraphNode;
    x: number;
    y: number;
  } | null>(null);

  const panDragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const nodeDragRef = useRef<{
    nodeId: string | null;
    startX: number;
    startY: number;
    origDx: number;
    origDy: number;
    moved: boolean;
  }>({ nodeId: null, startX: 0, startY: 0, origDx: 0, origDy: 0, moved: false });

  useEffect(() => {
    const el = containerRef.current;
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

  // ============================================================================
  // LAYERED LEFT-TO-RIGHT LAYOUT
  // Columns: Changed (0), 1 step away (1), 2 steps away (2), 3+ steps (>=3), Not affected
  // ============================================================================
  const layout = useMemo(() => {
    if (nodes.length === 0) {
      return {
        positionedNodes: [] as PositionedNode[],
        positionedMap: new Map<string, PositionedNode>(),
        columns: [] as ColumnMeta[],
        worldWidth: 600,
        worldHeight: 400,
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
        const da = affected[a.id]?.distance ?? 0;
        const db = affected[b.id]?.distance ?? 0;
        if (da !== db) return da - db;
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

    if (!filters.hideUnaffected && unaffectedNodes.length > 0) {
      unaffectedNodes.sort((a, b) => a.name.localeCompare(b.name));
      colArrays.push({
        colIndex: colArrays.length,
        hopValue: null,
        nodes: unaffectedNodes,
      });
    }

    const maxRows = Math.max(1, ...colArrays.map((c) => c.nodes.length));
    const maxColHeight = maxRows * NODE_H + (maxRows - 1) * (ROW_STEP - NODE_H);

    const positionedNodes: PositionedNode[] = [];
    const positionedMap = new Map<string, PositionedNode>();
    const columns: ColumnMeta[] = [];

    const columnTitleForHop = (hopVal: number | null) => {
      if (hopVal === null) return 'Not affected';
      if (hopVal === 0) return 'Changed';
      if (hopVal === 1) return '1 step away';
      if (hopVal === 2) return '2 steps away';
      return '3+ steps';
    };

    colArrays.forEach((col, visualColIdx) => {
      const extraGap = col.hopValue === null && visualColIdx > 0 ? 40 : 0;
      const colX = WORLD_PAD_X + visualColIdx * COL_STEP + extraGap;

      const count = col.nodes.length;
      const colHeight =
        count * NODE_H + Math.max(0, count - 1) * (ROW_STEP - NODE_H);
      const startY = WORLD_PAD_Y + (maxColHeight - colHeight) / 2;

      columns.push({
        colIndex: visualColIdx,
        title: columnTitleForHop(col.hopValue),
        count,
        hopValue: col.hopValue,
        x: colX,
      });

      col.nodes.forEach((node, rowIdx) => {
        const offset = nodeOffsets[node.id] ?? { dx: 0, dy: 0 };
        const x = colX + offset.dx;
        const y = startY + rowIdx * ROW_STEP + offset.dy;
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

    const hiddenCount = filters.hideUnaffected ? unaffectedNodes.length : 0;
    const hiddenX = (columns[columns.length - 1]?.x ?? WORLD_PAD_X) + COL_STEP;
    const lastColX = hiddenCount > 0 ? hiddenX : columns[columns.length - 1]?.x ?? WORLD_PAD_X;
    const worldWidth = lastColX + NODE_W + WORLD_PAD_X;
    const worldHeight = WORLD_PAD_Y + maxColHeight + 96;

    return {
      positionedNodes,
      positionedMap,
      columns,
      worldWidth,
      worldHeight,
      hiddenCount,
      hiddenX,
    };
  }, [nodes, links, result, targetId, filters.hideUnaffected, nodeOffsets]);

  const handleFitToScreen = useCallback(() => {
    const { worldWidth, worldHeight } = layout;
    if (worldWidth <= 0 || worldHeight <= 0) return;
    const padW = Math.max(180, viewportSize.width - 48);
    const padH = Math.max(180, viewportSize.height - 110);
    const scale = Math.min(
      1.05,
      Math.max(0.1, Math.min(padW / worldWidth, padH / worldHeight))
    );
    const x = (viewportSize.width - worldWidth * scale) / 2;
    const y = Math.max(
      28,
      (viewportSize.height - 64 - worldHeight * scale) / 2 + 12
    );
    setTransform({ x, y, scale });
  }, [layout, viewportSize]);

  const handleResetView = useCallback(() => {
    setNodeOffsets({});
    handleFitToScreen();
  }, [handleFitToScreen]);

  const autoFitSigRef = useRef('');
  useEffect(() => {
    const sig = `${nodes.length}-${layout.columns.length}-${targetId}-${filters.hideUnaffected}-${isFullscreen}-${isLeftCollapsed}-${isRightCollapsed}`;
    if (viewportSize.width > 100 && autoFitSigRef.current !== sig) {
      autoFitSigRef.current = sig;
      handleFitToScreen();
    }
  }, [
    nodes.length,
    layout.columns.length,
    targetId,
    filters.hideUnaffected,
    isFullscreen,
    isLeftCollapsed,
    isRightCollapsed,
    viewportSize.width,
    handleFitToScreen,
  ]);

  useEffect(() => {
    if (!focusNodeSignal) return;
    const pNode = layout.positionedMap.get(focusNodeSignal.id);
    if (!pNode) return;
    const targetScale = Math.max(0.9, Math.min(1.15, transform.scale));
    const cx = pNode.x + NODE_W / 2;
    const cy = pNode.y + NODE_H / 2;
    setTransform({
      scale: targetScale,
      x: viewportSize.width / 2 - cx * targetScale,
      y: viewportSize.height / 2 - cy * targetScale - 14,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNodeSignal]);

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
    const affected = result?.affected ?? {};
    const out: RoutedLink[] = [];

    for (const l of links) {
      const providerPos = layout.positionedMap.get(l.target);
      const consumerPos = layout.positionedMap.get(l.source);
      if (!providerPos || !consumerPos) continue;

      const fromNode = providerPos;
      const toNode = consumerPos;

      const x1 = fromNode.x + NODE_W;
      const y1 = fromNode.y + NODE_H / 2;
      const x2 = toNode.x;
      const y2 = toNode.y + NODE_H / 2;
      const colDelta = toNode.colIndex - fromNode.colIndex;

      let pathD = '';
      if (colDelta === 1) {
        const cOffset = Math.max(44, Math.abs(x2 - x1) * 0.48);
        pathD = `M ${x1} ${y1} C ${x1 + cOffset} ${y1}, ${x2 - cOffset} ${y2}, ${x2} ${y2}`;
      } else if (colDelta > 1) {
        const goAbove = (y1 + y2) / 2 < layout.worldHeight / 2;
        const arch = (goAbove ? -1 : 1) * (54 + (colDelta - 2) * 26);
        const cy = (y1 + y2) / 2 + arch;
        pathD = `M ${x1} ${y1} C ${x1 + (x2 - x1) * 0.32} ${cy}, ${x1 + (x2 - x1) * 0.68} ${cy}, ${x2} ${y2}`;
      } else {
        const sx = fromNode.x + NODE_W / 2;
        const sy = fromNode.y;
        const dx = toNode.x + NODE_W / 2;
        const dy = toNode.y;
        const archTop = Math.min(sy, dy) - 52;
        pathD = `M ${sx} ${sy} C ${sx} ${archTop}, ${dx} ${archTop}, ${dx} ${dy}`;
      }

      const fromHop =
        l.target === targetId ? 0 : affected[l.target]?.distance ?? 999;
      const toHop =
        l.source === targetId ? 0 : affected[l.source]?.distance ?? 999;

      const isActiveWave =
        fromHop < 999 &&
        toHop < 999 &&
        fromHop < currentHop &&
        toHop <= currentHop;

      const isOnStrongestPath = Boolean(
        selectedPathSet?.pairKeys.has(`${l.target}::${l.source}`)
      );

      out.push({
        key: `${l.source}::${l.target}`,
        link: l,
        fromNode,
        toNode,
        pathD,
        isOnStrongestPath,
        isActiveWave,
      });
    }

    return out;
  }, [links, layout, result, targetId, currentHop, selectedPathSet]);

  const matchesFilter = useCallback(
    (node: GraphNode) => {
      const entry: AffectedEntry | undefined = result?.affected[node.id];
      if (filters.search) {
        const q = filters.search.toLowerCase();
        if (
          !node.name.toLowerCase().includes(q) &&
          !node.owner.toLowerCase().includes(q) &&
          !node.id.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (filters.level !== 'all' && entry?.level !== filters.level) {
        return false;
      }
      if (filters.owner !== 'all' && node.owner !== filters.owner) {
        return false;
      }
      if (
        filters.onlyUnsure &&
        entry?.level !== 'Uncertain' &&
        !node.unsure
      ) {
        return false;
      }
      return true;
    },
    [filters, result]
  );

  const reachedAtHopCount = useMemo(() => {
    if (!result?.affected) return 0;
    return Object.values(result.affected).filter(
      (e) => e.distance <= currentHop
    ).length;
  }, [result, currentHop]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-graph-ui="true"]')) return;
    setContextMenu(null);
    panDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: transform.x,
      origY: transform.y,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      setPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }

    if (nodeDragRef.current.nodeId) {
      const dxScreen = e.clientX - nodeDragRef.current.startX;
      const dyScreen = e.clientY - nodeDragRef.current.startY;
      if (Math.hypot(dxScreen, dyScreen) > 3) nodeDragRef.current.moved = true;
      const dragId = nodeDragRef.current.nodeId;
      setNodeOffsets((prev) => ({
        ...prev,
        [dragId]: {
          dx: nodeDragRef.current.origDx + dxScreen / transform.scale,
          dy: nodeDragRef.current.origDy + dyScreen / transform.scale,
        },
      }));
      return;
    }

    if (panDragRef.current.active) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) panDragRef.current.moved = true;
      setTransform((t) => ({
        ...t,
        x: panDragRef.current.origX + dx,
        y: panDragRef.current.origY + dy,
      }));
    }
  };

  const handleMouseUp = () => {
    if (
      panDragRef.current.active &&
      !panDragRef.current.moved &&
      !nodeDragRef.current.nodeId
    ) {
      onSelectNode(null);
    }
    panDragRef.current.active = false;
    nodeDragRef.current.nodeId = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setTransform((t) => {
      const nextScale = Math.min(2.2, Math.max(0.3, t.scale * factor));
      const ratio = nextScale / t.scale;
      return {
        scale: nextScale,
        x: mx - (mx - t.x) * ratio,
        y: my - (my - t.y) * ratio,
      };
    });
  };

  const nodeMap = useMemo(
    () => new Map(nodes.map((n) => [n.id, n])),
    [nodes]
  );
  const hoveredNode = hoveredNodeId
    ? nodeMap.get(hoveredNodeId) ?? null
    : null;
  const hoveredLink = hoveredLinkKey
    ? routedLinks.find((l) => l.key === hoveredLinkKey) ?? null
    : null;

  const targetNodeName = nodeMap.get(targetId)?.name ?? targetId;

  return (
    <div
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-50 bg-white dark:bg-[#080E1A]'
          : 'relative flex-1 w-full h-full min-h-0'
      } flex flex-col overflow-hidden ${
        demoHighlight ? 'ring-2 ring-[#4F46E5] ring-inset' : ''
      }`}
    >
      {!simple && (
      <>
      {/* ==================== READ-AT-A-GLANCE RESULT BAR ABOVE GRAPH ==================== */}
      <div className="shrink-0 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {!isFullscreen && isLeftCollapsed && onExpandLeft && (
              <button
                type="button"
                onClick={onExpandLeft}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <PanelLeftOpen className="w-4 h-4" />
                Controls
              </button>
            )}
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
              {result ? (
                <>
                  <span className="text-[#4F46E5] dark:text-indigo-400 font-semibold">
                    {targetNodeName}
                  </span>{' '}
                  ({result.changeType}) — {buildPlainSummarySentence(summary)}
                </>
              ) : (
                'Pick a change, then press Analyze to see what could break.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {filters.level !== 'all' && (
              <button
                type="button"
                onClick={() => onToggleLevelFilter(filters.level as RiskLevel)}
                className="text-sm font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline whitespace-nowrap"
              >
                Show all levels
              </button>
            )}
            {!isFullscreen && isRightCollapsed && onExpandRight && (
              <button
                type="button"
                onClick={onExpandRight}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <PanelRightOpen className="w-4 h-4" />
                Results
              </button>
            )}
          </div>
        </div>

        {/* 3 Large Colored Count Cards (Clickable Filters) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {COUNT_CARDS.map((card) => {
            const count = summary[card.level];
            const isActive = filters.level === card.level;

            return (
              <button
                key={card.level}
                type="button"
                onClick={() => onToggleLevelFilter(card.level)}
                aria-pressed={isActive}
                className={`text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  isActive ? card.activeBg : card.idleBg
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${card.dotColor}`}
                    />
                    <span
                      className={`text-sm font-semibold truncate ${card.textColor}`}
                    >
                      {card.title}
                    </span>
                    <span
                      title={card.tooltip}
                      aria-label={card.tooltip}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 pl-4.5">
                    {isActive ? 'Filtering graph · Click to clear' : `Click to filter (${card.official})`}
                  </div>
                </div>
                <CountUpNumber
                  value={count}
                  className={`font-mono text-2xl font-bold shrink-0 ${card.textColor}`}
                />
              </button>
            );
          })}
        </div>

        {result?.changeType === 'Schema incompatible' && (
          <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2 leading-relaxed">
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
      </div>

      </>
      )}

      {/* ==================== GRAPH CANVAS ==================== */}
      <div
        ref={containerRef}
        data-demo-target="graph"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest('[data-graph-node="true"]')) {
            handleFitToScreen();
          }
        }}
        className={`relative flex-1 min-h-[260px] overflow-hidden select-none cursor-grab active:cursor-grabbing ${
          isDark ? 'saas-canvas-dark' : 'saas-canvas-light'
        }`}
      >
        {fitFlash && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-indigo-600 text-white text-sm font-medium shadow pointer-events-none">
            View reset to fit
          </div>
        )}
        {simple && (
          <div
            data-graph-ui="true"
            className="absolute top-3 right-3 z-20"
          >
            <button
              type="button"
              onClick={() => { flashFit(); handleFitToScreen(); }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 border border-indigo-100 shadow-sm text-sm font-medium text-slate-700 hover:bg-indigo-50 transition-colors whitespace-nowrap"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Fit to screen</span>
            </button>
          </div>
        )}
        {!simple && (
        <>
        {/* Top-Right Graph Toolbar */}
        <div
          data-graph-ui="true"
          className="absolute top-3 right-3 z-20 flex items-center gap-1 p-1 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-sm"
        >
          <button
            type="button"
            onClick={() =>
              setTransform((t) => ({
                ...t,
                scale: Math.min(2.2, t.scale * 1.18),
              }))
            }
            title="Zoom in"
            aria-label="Zoom in"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setTransform((t) => ({
                ...t,
                scale: Math.max(0.3, t.scale * 0.84),
              }))
            }
            title="Zoom out"
            aria-label="Zoom out"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { flashFit(); handleFitToScreen(); }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Maximize2 className="w-4 h-4" />
            <span>Fit to screen</span>
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset view</span>
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit full-screen' : 'Full-screen graph'}
            aria-label={isFullscreen ? 'Exit full-screen' : 'Full-screen graph'}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isFullscreen ? (
              <Minimize className="w-4 h-4 text-[#4F46E5]" />
            ) : (
              <Expand className="w-4 h-4" />
            )}
          </button>
        </div>

        </>
        )}

        {/* Empty Result Notice when summary.total === 0 */}
        {!isLoadingGraph && result && summary.total === 0 && (
          <div
            data-graph-ui="true"
            className="absolute top-3 left-3 z-20 max-w-lg px-4 py-3 rounded-xl bg-green-50/95 dark:bg-green-950/70 border border-green-200 dark:border-green-800 shadow-sm flex items-start gap-3 text-sm text-green-900 dark:text-green-200"
          >
            <ShieldCheck className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-semibold text-green-950 dark:text-green-100">
                No exposed components
              </div>
              <p className="leading-snug">
                Nothing is exposed by this change. That means safe for this type of change, not risk-free.
              </p>
            </div>
          </div>
        )}

        {/* Loading / Empty Graph */}
        {isLoadingGraph ? (
          <div className="absolute inset-0 flex items-center justify-center z-20 bg-white/60 dark:bg-slate-950/40 backdrop-blur-xs">
            <div className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm text-sm font-medium text-slate-700 dark:text-slate-200">
              Loading components...
            </div>
          </div>
        ) : nodes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No components loaded yet.
            </p>
          </div>
        ) : (
          /* ==================== LAYERED GRAPH WORLD ==================== */
          <div
            style={{
              transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
              transformOrigin: '0 0',
              width: layout.worldWidth,
              height: layout.worldHeight,
            }}
            className={`relative transition-transform ease-out ${fitFlash ? 'duration-500' : 'duration-75'}`}
          >
            {/* Hop Columns & Headers */}
            {layout.columns.map((col) => {
              const isUnaffected = col.hopValue === null;
              const isColumnActive =
                col.hopValue !== null && col.hopValue <= currentHop;

              return (
                <div
                  key={`col-${col.colIndex}`}
                  style={{
                    left: col.x - 14,
                    top: 20,
                    width: NODE_W + 28,
                    height: layout.worldHeight - 36,
                  }}
                  className={`absolute rounded-2xl border transition-opacity duration-300 pointer-events-none ${
                    isUnaffected
                      ? 'bg-slate-100/65 dark:bg-slate-900/30 border-dashed border-slate-300 dark:border-slate-700/70 opacity-75'
                      : isColumnActive
                      ? 'bg-slate-50/75 dark:bg-slate-900/45 border-slate-200 dark:border-slate-800'
                      : 'bg-slate-50/30 dark:bg-slate-900/20 border-slate-200/40 dark:border-slate-800/40 opacity-50'
                  }`}
                >
                  <div className="px-3.5 pt-3 pb-2 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        col.hopValue === 0
                          ? 'text-[#4F46E5] dark:text-indigo-400'
                          : isUnaffected
                          ? 'text-slate-500 dark:text-slate-400'
                          : isColumnActive
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 dark:text-slate-500'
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

            {/* SVG Curved Edges */}
            <svg
              width={layout.worldWidth}
              height={layout.worldHeight}
              className="absolute inset-0 overflow-visible pointer-events-none"
            >
              <defs>
                {[
                  { id: 'arrow-blue', color: '#4F46E5' },
                  { id: 'arrow-red', color: '#DC2626' },
                  { id: 'arrow-amber', color: '#F59E0B' },
                  { id: 'arrow-uncertain', color: '#64748B' },
                  { id: 'arrow-slate', color: '#94A3B8' },
                ].map((m) => (
                  <marker
                    key={m.id}
                    id={m.id}
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="6.5"
                    markerHeight="6.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={m.color} />
                  </marker>
                ))}
              </defs>

              {routedLinks.map((rl) => {
                const { link } = rl;
                const unsure = isLinkUnsure(link);
                const dstEntry = result?.affected[link.source];
                const isHovered = hoveredLinkKey === rl.key;

                let strokeColor = isDark ? '#475569' : '#94A3B8';
                let markerId = 'arrow-slate';

                if (rl.isOnStrongestPath) {
                  strokeColor = '#4F46E5';
                  markerId = 'arrow-blue';
                } else if (rl.isActiveWave && dstEntry) {
                  if (dstEntry.level === 'High') {
                    strokeColor = '#DC2626';
                    markerId = 'arrow-red';
                  } else if (dstEntry.level === 'Degraded') {
                    strokeColor = '#F59E0B';
                    markerId = 'arrow-amber';
                  } else {
                    strokeColor = '#64748B';
                    markerId = 'arrow-uncertain';
                  }
                } else if (unsure) {
                  strokeColor = '#64748B';
                  markerId = 'arrow-uncertain';
                }

                let opacity = link.strength === 'Hard' ? 0.72 : 0.48;
                if (selectedPathSet && !rl.isOnStrongestPath) {
                  opacity = 0.12;
                } else if (
                  rl.isOnStrongestPath ||
                  rl.isActiveWave ||
                  isHovered
                ) {
                  opacity = 0.96;
                }

                const strokeWidth =
                  rl.isOnStrongestPath || isHovered
                    ? 2.8
                    : link.strength === 'Hard'
                    ? 2.2
                    : 1.5;

                const showParticle = rl.isOnStrongestPath || rl.isActiveWave;

                return (
                  <g key={rl.key}>
                    <path
                      d={rl.pathD}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      className="pointer-events-auto cursor-pointer"
                      onMouseEnter={() => setHoveredLinkKey(rl.key)}
                      onMouseLeave={() => setHoveredLinkKey(null)}
                    />
                    <path
                      d={rl.pathD}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      strokeDasharray={unsure ? '6 4' : undefined}
                      strokeOpacity={opacity}
                      markerEnd={`url(#${markerId})`}
                      className="transition-all duration-300"
                    />
                    {showParticle && (
                      <circle r="3.4" fill={strokeColor}>
                        <animateMotion
                          dur={rl.isOnStrongestPath ? '1.35s' : '1.9s'}
                          repeatCount="indefinite"
                          path={rl.pathD}
                        />
                      </circle>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Node Cards */}
            {layout.positionedNodes.map((pNode) => {
              const { node } = pNode;
              const entry = result?.affected[node.id];
              const isTarget = node.id === targetId;
              const isReached = Boolean(entry && entry.distance <= currentHop);

              const visualState: VisualRiskState = isTarget
                ? 'Changed'
                : isReached && entry
                ? entry.level
                : 'Unaffected';

              const visuals = getRiskVisuals(visualState);
              const crit = getCriticalityRing(node.criticality);
              const isSelected = selectedNodeId === node.id;

              const isDimmed =
                (selectedPathSet && !selectedPathSet.nodeIds.has(node.id)) ||
                !matchesFilter(node);

              const shortStatus = isTarget
                ? 'Changed'
                : isReached && entry
                ? LEVEL_PLAIN_LABELS[entry.level].short
                : 'Not affected';

              return (
                <motion.div
                  key={node.id}
                  data-graph-node="true"
                  initial={false}
                  animate={{
                    opacity: isDimmed
                      ? 0.22
                      : pNode.isUnaffectedBucket
                      ? 0.72
                      : 1,
                    scale: isTarget || isSelected ? 1.04 : crit.scale,
                  }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    left: pNode.x,
                    top: pNode.y,
                    width: NODE_W,
                    height: NODE_H,
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    if (e.button !== 0) return;
                    const curr = nodeOffsets[node.id] ?? { dx: 0, dy: 0 };
                    nodeDragRef.current = {
                      nodeId: node.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origDx: curr.dx,
                      origDy: curr.dy,
                      moved: false,
                    };
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!nodeDragRef.current.moved) {
                      setContextMenu(null);
                      onSelectNode(node.id);
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const rect = containerRef.current?.getBoundingClientRect();
                    setContextMenu({
                      node,
                      x: rect ? e.clientX - rect.left : 100,
                      y: rect ? e.clientY - rect.top : 100,
                    });
                  }}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  className="absolute cursor-pointer"
                >
                  <div
                    className={`relative w-full h-full rounded-xl px-3 py-2 flex items-center gap-2.5 border shadow-xs transition-colors duration-300 ${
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
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-white/90 dark:bg-slate-900/80 border ${visuals.borderClass}`}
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
                      <div className="flex items-center justify-between gap-1.5 mt-0.5 text-xs">
                        <span
                          title={visuals.tooltip}
                          className={`font-semibold truncate ${visuals.textClass}`}
                        >
                          {shortStatus}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          {node.owner}
                        </span>
                      </div>
                    </div>

                    {visualState === 'Uncertain' && (
                      <span
                        title={
                          node.unsureReason ||
                          LEVEL_PLAIN_LABELS.Uncertain.tooltip
                        }
                        className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-slate-600 text-white border-2 border-white dark:border-slate-950 flex items-center justify-center text-xs font-bold shadow-xs"
                      >
                        ?
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {!simple && (
        <>
        {/* Hop-by-Hop Playback Controls (Bottom-Center) */}
        <div
          data-graph-ui="true"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-24px)] max-w-xl"
        >
          <div className="px-3.5 py-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-md flex flex-wrap sm:flex-nowrap items-center gap-3">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onTogglePlay}
                disabled={maxHop === 0}
                aria-label={isPlaying ? 'Pause steps' : 'Play steps'}
                className="p-2 rounded-lg bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-40 text-white transition-colors"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onStepHop(-1)}
                disabled={currentHop <= 0}
                title="Previous step"
                aria-label="Previous step"
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onStepHop(1)}
                disabled={currentHop >= maxHop}
                title="Next step"
                aria-label="Next step"
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-w-[130px] flex items-center gap-2.5">
              <input
                type="range"
                min={0}
                max={Math.max(0, maxHop)}
                step={1}
                value={currentHop}
                disabled={maxHop === 0}
                onChange={(e) => onSetHop(Number(e.target.value))}
                aria-label="Step playback scrubber"
                className="w-full accent-[#4F46E5] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2 text-sm shrink-0 whitespace-nowrap">
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                Step {currentHop}/{maxHop}
              </span>
              <span
                aria-hidden="true"
                className="text-slate-300 dark:text-slate-600"
              >
                ·
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                Shown:{' '}
                <CountUpNumber
                  value={reachedAtHopCount}
                  durationMs={220}
                  className="font-semibold text-[#4F46E5] dark:text-indigo-400"
                />
              </span>
            </div>
          </div>
        </div>

        </>
        )}

        {/* Hover Tooltip: Node */}
        {hoveredNode && !contextMenu && (
          <div
            style={{
              left: Math.min(
                viewportSize.width - 275,
                Math.max(12, pointerPos.x + 14)
              ),
              top: Math.min(
                viewportSize.height - 185,
                Math.max(12, pointerPos.y + 14)
              ),
            }}
            className="pointer-events-none absolute z-30 w-68 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg text-sm space-y-1.5"
          >
            {(() => {
              const n = hoveredNode;
              const entry = result?.affected[n.id];
              const state: VisualRiskState =
                n.id === targetId
                  ? 'Changed'
                  : entry
                  ? entry.level
                  : 'Unaffected';
              const visuals = getRiskVisuals(state);

              return (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {n.name}
                    </span>
                    <span
                      className={`text-xs font-semibold ${visuals.textClass}`}
                    >
                      {visuals.label}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
                    <span>
                      {n.domain} · {n.owner}
                    </span>
                    <span className="font-mono">{n.criticality}</span>
                  </div>
                  {entry && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between pt-1.5 border-t border-slate-200 dark:border-slate-800">
                      <span>
                        {entry.distance}{' '}
                        {entry.distance === 1 ? 'step' : 'steps'} away ·{' '}
                        {entry.pathCount}{' '}
                        {entry.pathCount === 1 ? 'path' : 'paths'}
                      </span>
                    </div>
                  )}
                  {(n.unsure || entry?.level === 'Uncertain') && (
                    <div className="mt-1 p-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                      <span>
                        {n.unsureReason ||
                          'Not enough telemetry; check by hand before shipping.'}
                      </span>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* Hover Tooltip: Link */}
        {hoveredLink && !hoveredNode && !contextMenu && (
          <div
            style={{
              left: Math.min(
                viewportSize.width - 275,
                Math.max(12, pointerPos.x + 14)
              ),
              top: Math.min(
                viewportSize.height - 175,
                Math.max(12, pointerPos.y + 14)
              ),
            }}
            className="pointer-events-none absolute z-30 w-68 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg text-sm space-y-1.5"
          >
            {(() => {
              const l = hoveredLink.link;
              const srcName = nodeMap.get(l.source)?.name ?? l.source;
              const dstName = nodeMap.get(l.target)?.name ?? l.target;
              const missingTelemetry = isMissingLinkTelemetry(l);
              return (
                <>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {srcName} → {dstName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
                    <span className="font-mono text-[#4F46E5] dark:text-indigo-400">
                      {l.kind} · {l.strength}
                    </span>
                    <span>Evidence: {l.evidence}</span>
                  </div>
                  {missingTelemetry ? (
                    <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300">
                        no call data
                      </span>
                    </div>
                  ) : (
                    l.telemetry && (
                      <div className="grid grid-cols-2 gap-1 text-xs text-slate-600 dark:text-slate-300 pt-1.5 border-t border-slate-200 dark:border-slate-800 font-mono">
                        <span>Calls: {l.telemetry.calls.toLocaleString()}</span>
                        <span>Lat: {l.telemetry.avgLatencyMs}ms</span>
                        <span>Obs: {l.telemetry.observations}</span>
                        <span>Seen: {formatShortDate(l.telemetry.lastSeen)}</span>
                      </div>
                    )
                  )}
                  {l.unsure && l.unsureReason && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200 dark:border-slate-800">
                      {l.unsureReason}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* Right-Click Context Menu */}
        {contextMenu && (
          <div
            data-graph-ui="true"
            style={{
              left: Math.min(viewportSize.width - 215, Math.max(8, contextMenu.x)),
              top: Math.min(viewportSize.height - 135, Math.max(8, contextMenu.y)),
            }}
            className="absolute z-40 w-52 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl text-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 truncate">
              {contextMenu.node.name}
            </div>
            <button
              type="button"
              onClick={() => {
                const id = contextMenu.node.id;
                setContextMenu(null);
                onRunChangeFromHere(id);
              }}
              className="w-full px-3 py-2 text-left text-slate-800 dark:text-slate-100 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-[#4F46E5] font-medium transition-colors"
            >
              Analyze from this component
            </button>
            <button
              type="button"
              onClick={() => {
                const id = contextMenu.node.id;
                setContextMenu(null);
                onSelectNode(id);
              }}
              className="w-full px-3 py-2 text-left text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              See why it is affected
            </button>
          </div>
        )}
      </div>

      {/* ==================== PERMANENT LEGEND STRIP UNDER GRAPH ==================== */}
      <div className="shrink-0 px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1222] flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-sm text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4F46E5] shrink-0" />
            Changed
          </span>
          <span
            className="inline-flex items-center gap-1.5"
            title={LEVEL_PLAIN_LABELS.High.tooltip}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] shrink-0" />
            Likely to break
          </span>
          <span
            className="inline-flex items-center gap-1.5"
            title={LEVEL_PLAIN_LABELS.Degraded.tooltip}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] shrink-0" />
            May degrade
          </span>
          <span
            className="inline-flex items-center gap-1.5"
            title={LEVEL_PLAIN_LABELS.Uncertain.tooltip}
          >
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-600 text-white font-bold text-[10px] shrink-0">
              ?
            </span>
            Uncertain (dashed)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#CBD5E1] shrink-0" />
            Not affected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-slate-500 shrink-0" />
            Unsure link
          </span>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Ring &amp; size = criticality · Columns = steps away
        </span>
      </div>
    </div>
  );
}
