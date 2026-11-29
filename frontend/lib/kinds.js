// Counts the affected services by the kind of the last link that reaches them
// (the link into the service, on the path the engine chose). Reads the engine
// result only. It changes no level and no result.
import { edgeLevel, firstHopMatches } from "./impact";

const idOf = (x) => (typeof x === "object" ? x.id : x);
export const KIND_ORDER = ["Auth", "API", "Data", "Event"];

export function kindCounts(graph, result) {
  const counts = { Auth: 0, API: 0, Data: 0, Event: 0, Other: 0 };
  for (const info of Object.values(result.affected)) {
    const p = info.path;
    if (p.length < 2) continue;
    const provider = p[p.length - 2];
    const consumer = p[p.length - 1];
    const cands = graph.links.filter((l) => idOf(l.source) === consumer && idOf(l.target) === provider);
    const ok = p.length === 2 ? cands.filter((l) => firstHopMatches(l, result.changeType)) : cands;
    const pool = (ok.length ? ok : cands).slice().sort((a, b) => edgeLevel(b) - edgeLevel(a));
    const kind = pool[0] && pool[0].kind;
    if (counts[kind] !== undefined && kind !== "Other") counts[kind] += 1;
    else counts.Other += 1;
  }
  return counts;
}

// "Hit through: Auth 3, API 1, Data 0, Event 0"
export function kindLine(graph, result) {
  if (!result || !result.affected || Object.keys(result.affected).length === 0) return "";
  const c = kindCounts(graph, result);
  const parts = KIND_ORDER.map((k) => k + " " + c[k]);
  if (c.Other) parts.push("Other " + c.Other);
  return "Hit through: " + parts.join(", ");
}
