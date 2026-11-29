/**
 * CONNECTION LAYER. All data access and impact calls go through this one file.
 * It loads the real PS04 graph (public/graph.json) and runs the real engine
 * (src/lib/impact.js, scenario.js, why.js, copied unchanged from the project).
 */
import { blastRadius, mitigations as engineMitigations, LEVEL_NAMES, LEVELS, edgeLevel, firstHopMatches } from './lib/impact';
import { scenarioGraph } from './lib/scenario';
import { whyExposed } from './lib/why';
import { kindLine } from './lib/kinds';

export const SCENARIOS = [
  { id: 'mapped', label: 'As mapped' },
  { id: 'confirmed', label: 'Confirmed links only' },
];

// The graph file names types and tiers in its own words. The screens use fewer
// kinds of icon and four criticality labels, so map them (display only).
const TYPE_MAP = {
  Database: 'database',
  Queue: 'queue',
  Gateway: 'api',
  API: 'api',
  Adapter: 'api',
};
const TIER_MAP = { 'Tier 0': 'Critical', 'Tier 1': 'High', 'Tier 2': 'Medium' };

export async function loadGraph(dataset = 'ps04') {
  const path = dataset === 'sampleapp' ? '/sampleapp.json' : '/graph.json';
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Failed to load dataset "${dataset}" from ${path} (${res.status})`);
  }
  const raw = await res.json();
  return prepareGraph(raw);
}

/** Turns a graph file (built-in or uploaded) into what the screens use. */
export function prepareGraph(raw) {
  // Show names instead of ids in the "not sure" reasons (display copy only).
  const nameById = Object.fromEntries(raw.nodes.map((n) => [n.id, n.name]));
  const pretty = (t) => (t ? t.replace(/\bS\d{3}\b/g, (id) => nameById[id] || id) : t);
  return {
    ...raw,
    links: raw.links.map((l) => ({ ...l, unsureReason: pretty(l.unsureReason) })),
    nodes: raw.nodes.map((n) => ({
      ...n,
      unsureReason: pretty(n.unsureReason),
      type: TYPE_MAP[n.type] || 'service',
      criticality: TIER_MAP[n.criticality] || 'Low',
    })),
    // The engine always runs on the file as loaded.
    _raw: raw,
  };
}

const idOf = (x) => (typeof x === 'object' ? x.id : x);

/**
 * Link check for one affected service: how many links on the engine's chosen path
 * are confirmed (edgeLevel above Uncertain, the engine's own R4 test).
 * Reads the engine result only. It is not a probability and changes no level.
 */
function linkCheck(g, a, changeType) {
  let confirmed = 0;
  let total = 0;
  for (let i = 1; i < a.path.length; i++) {
    const cands = g.links.filter(
      (l) => idOf(l.source) === a.path[i] && idOf(l.target) === a.path[i - 1]
    );
    const ok = i === 1 ? cands.filter((l) => firstHopMatches(l, changeType)) : cands;
    const pool = ok.length ? ok : cands;
    pool.sort((x, y) => edgeLevel(y) - edgeLevel(x));
    if (!pool[0]) continue;
    total += 1;
    if (edgeLevel(pool[0]) > LEVELS.UNCERTAIN) confirmed += 1;
  }
  return { confirmed, total };
}

/** Runs the real impact engine. scenario: "mapped" or "confirmed". */
export function runWhatIf(graph, componentId, changeType, scenario = 'mapped') {
  const g = scenarioGraph(graph._raw, scenario);
  const r = blastRadius(g, componentId, changeType);
  const affected = {};
  for (const [id, a] of Object.entries(r.affected)) {
    affected[id] = {
      level: LEVEL_NAMES[a.level],
      distance: a.distance,
      path: a.path,
      confidence: a.confidence,
      pathCount: a.pathCount,
      linkCheck: linkCheck(g, a, changeType),
    };
  }
  return { componentId, changeType, scenario, affected, _engine: r, _graph: g };
}

export function getSummary(result) {
  const s = { High: 0, Degraded: 0, Uncertain: 0, direct: 0, indirect: 0, total: 0 };
  if (!result || !result.affected) return s;
  for (const e of Object.values(result.affected)) {
    s[e.level] += 1;
    if (e.distance === 1) s.direct += 1;
    else s.indirect += 1;
    s.total += 1;
  }
  return s;
}

/** "Before you ship" items, written by the engine. */
export function getMitigations(graph, result) {
  if (!graph || !result || !result._engine) return [];
  return engineMitigations(result._graph, result._engine, 8).map((text, i) => ({
    id: `mit-${i}`,
    nodeId: '',
    text,
    level: /^Confirm by hand/.test(text) ? 'Uncertain' : /->/.test(text) && !/^Telemetry/.test(text) ? 'High' : null,
  }));
}

/** The rules sentence from the graph file, split into plain lines. */
export function getRules(graph) {
  const t = (graph && graph.rules) || '';
  return t.split(/(?<=\.)\s+/).filter(Boolean);
}

/** Rule-by-rule reasons (R1 to R5) for one exposed component. */
/** Plain label for the link check. */
export function linkCheckLabel(lc) {
  if (!lc || !lc.total) return '';
  return (lc.confirmed === lc.total ? 'Confirmed path' : 'Includes inferred link') + ' · ' + lc.confirmed + ' of ' + lc.total + ' links confirmed';
}

export function getWhy(graph, result, nodeId) {
  if (!graph || !result || !result._engine) return [];
  const names = new Map(graph.nodes.map((n) => [n.id, n.name]));
  return whyExposed(result._graph, result._engine, nodeId, (id) => names.get(id) || id);
}

/** One line: how many affected services are hit through each kind of link. */
export function getKindLine(result) {
  return result && result._graph ? kindLine(result._graph, result) : '';
}
