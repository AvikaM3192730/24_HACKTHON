// Impact engine for Before It Breaks.
// One implementation, used by the frontend (what-if box) and by backend/test-ps04.mjs.
// Rules R1-R6 from data/ps04 (the official PS04 workbook):
//   R1  consumer relies on provider; impact traverses provider -> consumer.
//   R2  Unavailable hits every first-hop contract type; "X incompatible" hits only
//       first-hop links whose contract type is X. (Schema is the data contract,
//       so "Schema incompatible" matches Data links.)
//   R3  After the first hop, every contract type is exposed downstream.
//   R4  Hard + confirmed/observed = High; unknown strength or inferred evidence =
//       Uncertain; Soft + confirmed/observed = Degraded.
//   R5  Path risk is its weakest link; the strongest path wins; the root is High.
//       Cycles terminate (a node is never revisited on the same path).
//   R6  Results are simulated risk exposure, not outage predictions.

export const LEVELS = { HIGH: 3, DEGRADED: 2, UNCERTAIN: 1 };
export const LEVEL_NAMES = { 3: "High", 2: "Degraded", 1: "Uncertain" };

const CONTRACT_TYPES = ["API", "Data", "Event", "Auth"];

// R4: the exposure a single link passes on.
export function edgeLevel(link) {
  const strength = link.strength || "Hard";
  const evidence = link.evidence || "Confirmed";
  if (link.unsure || strength === "Unknown" || evidence === "Inferred" || evidence === "Unknown") {
    return LEVELS.UNCERTAIN;
  }
  return strength === "Hard" ? LEVELS.HIGH : LEVELS.DEGRADED;
}

// Confidence in a link: confirmed/observed evidence is certain, anything else is not.
export function linkConfidence(link) {
  return edgeLevel(link) === LEVELS.UNCERTAIN ? 0.5 : 1;
}

// R2: does this first-hop link carry the change?
export function firstHopMatches(link, changeType) {
  if (changeType === "Unavailable") return true;
  const m = /^(\w+) incompatible$/.exec(changeType || "");
  if (!m) return true; // change kinds without a contract type (rename, delete, ...) hit every direct dependent
  let t = m[1];
  if (t === "Schema") t = "Data";
  if (!CONTRACT_TYPES.includes(t)) return true;
  return (link.kind || "") === t || !link.kind;
}

function dependentsOf(links) {
  // target (provider) -> links from consumers that rely on it
  const map = new Map();
  for (const l of links) {
    const s = typeof l.source === "object" ? l.source.id : l.source;
    const t = typeof l.target === "object" ? l.target.id : l.target;
    if (!map.has(t)) map.set(t, []);
    map.get(t).push({ ...l, source: s, target: t });
  }
  return map;
}

// Walk the graph from rootId. Returns { root, changeType, affected: {id: {level, confidence, distance, path, pathCount}} }.
// "path" is the strongest chain from the root to the node, root first; pathCount is how many chains reach it.
export function blastRadius(graph, rootId, changeType) {
  const dependents = dependentsOf(graph.links);
  const affected = {};
  const pathCounts = {};

  // stack entries: { nodeId, level (weakest link so far), confidence, distance, path, onPath }
  const first = (dependents.get(rootId) || []).filter((l) => firstHopMatches(l, changeType));
  const stack = first.map((l) => {
    const lvl = edgeLevel(l);
    return {
      nodeId: l.source,
      level: lvl,
      confidence: linkConfidence(l),
      distance: 1,
      path: [rootId, l.source],
      onPath: new Set([rootId, l.source]),
    };
  });

  while (stack.length) {
    const cur = stack.pop();
    pathCounts[cur.nodeId] = (pathCounts[cur.nodeId] || 0) + 1;
    const prev = affected[cur.nodeId];
    // R5: strongest path wins; ties go to the more confident path
    if (
      !prev ||
      cur.level > prev.level ||
      (cur.level === prev.level && cur.confidence > prev.confidence)
    ) {
      affected[cur.nodeId] = {
        level: cur.level,
        confidence: cur.confidence,
        distance: cur.distance,
        path: cur.path,
      };
    }

    for (const link of dependents.get(cur.nodeId) || []) {
      const next = link.source;
      if (cur.onPath.has(next)) continue; // R5: cycles terminate
      const lvl = Math.min(cur.level, edgeLevel(link)); // weakest link
      stack.push({
        nodeId: next,
        level: lvl,
        confidence: cur.confidence * linkConfidence(link), // confidence decays along the path
        distance: cur.distance + 1,
        path: [...cur.path, next],
        onPath: new Set([...cur.onPath, next]),
      });
    }
  }

  for (const id of Object.keys(affected)) affected[id].pathCount = pathCounts[id] || 1;
  return { root: rootId, changeType, affected };
}

export function summarize(result) {
  const counts = { High: 0, Degraded: 0, Uncertain: 0, lowConfidence: 0, direct: 0, indirect: 0 };
  for (const id of Object.keys(result.affected)) {
    const info = result.affected[id];
    counts[LEVEL_NAMES[info.level]] += 1;
    if (info.confidence < 1) counts.lowConfidence += 1;
    if (info.distance === 1) counts.direct += 1;
    else counts.indirect += 1;
  }
  counts.total = Object.keys(result.affected).length;
  return counts;
}

// Advice templates per link type (the operation on the link into an exposed service).
const KIND_ADVICE = {
  API: "pin the old API version and run consumer contract tests",
  Data: "test the schema migration and backfill on a copy first",
  Event: "plan a dual-publish window or consumer replay",
  Auth: "keep a token-compat window and test consumer re-auth",
};

// Ranked mitigation / testing suggestions for a proposed change.
export function mitigations(graph, result, limit = 8) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const name = (id) => (byId.get(id) ? byId.get(id).name || id : id);
  const out = [];
  const entries = Object.entries(result.affected).sort(
    (a, b) => b[1].level - a[1].level || a[1].distance - b[1].distance
  );

  for (const [id, info] of entries) {
    if (info.level !== LEVELS.HIGH) continue;
    const provider = info.path[info.path.length - 2];
    const link = graph.links.find((l) => {
      const s = typeof l.source === "object" ? l.source.id : l.source;
      const t = typeof l.target === "object" ? l.target.id : l.target;
      return s === id && t === provider;
    });
    const kind = link && link.kind ? link.kind : null;
    const advice = KIND_ADVICE[kind] || "contract-test this link";
    const owner = byId.get(id) && byId.get(id).owner ? ` (${byId.get(id).owner})` : "";
    out.push(`${name(id)} -> ${name(provider)}${owner}: ${advice}.`);
  }

  for (const [id, info] of entries) {
    if (info.level !== LEVELS.UNCERTAIN) continue;
    const provider = info.path[info.path.length - 2];
    out.push(
      `Confirm by hand: ${name(id)} -> ${name(provider)} is only inferred, so the map is not sure about it.`
    );
  }

  for (const link of graph.links) {
    const s = typeof link.source === "object" ? link.source.id : link.source;
    const t = typeof link.target === "object" ? link.target.id : link.target;
    if (!result.affected[s] || !link.telemetry) continue;
    if (link.telemetry.errorRate >= 0.3) {
      out.push(
        `Telemetry: ${name(s)} -> ${name(t)} already fails ${Math.round(
          link.telemetry.errorRate * 100
        )}% of observed calls. Check its health first.`
      );
    }
  }

  const high = entries.filter(([, i]) => i.level === LEVELS.HIGH).length;
  if (high >= 5) out.push("Many services are high risk. Split the change or stage the rollout.");
  if (result.changeType === "Unavailable") {
    out.push(`Plan a fallback for ${name(result.root)} before taking it unavailable.`);
  } else if (/incompatible$/.test(result.changeType || "")) {
    out.push(`Upgrade the consumers of ${name(result.root)} before shipping the incompatible change.`);
  }

  return [...new Set(out)].slice(0, limit);
}
