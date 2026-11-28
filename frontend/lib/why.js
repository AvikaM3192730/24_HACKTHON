import { edgeLevel, firstHopMatches, LEVEL_NAMES, LEVELS } from "./impact";

const idOf = (x) => (typeof x === "object" ? x.id : x);

// Plain-English reasons (PS04 rules R1-R5) for why one component is exposed.
// Reads the engine's result; it does not change any scoring.
export function whyExposed(graph, impact, id, nameOf) {
  const hit = impact && impact.affected[id];
  if (!hit) return [];
  const type = impact.changeType;
  const hops = [];
  for (let i = 1; i < hit.path.length; i++) {
    const cands = graph.links.filter(
      (l) => idOf(l.source) === hit.path[i] && idOf(l.target) === hit.path[i - 1]
    );
    const ok = i === 1 ? cands.filter((l) => firstHopMatches(l, type)) : cands;
    const pool = ok.length ? ok : cands;
    pool.sort((a, b) => edgeLevel(b) - edgeLevel(a));
    if (pool[0]) hops.push(pool[0]);
  }
  if (!hops.length) return [];

  const first = hops[0];
  const lines = [];
  lines.push({
    rule: "R1",
    text: nameOf(idOf(first.source)) + " relies on " + nameOf(idOf(first.target)) + ", so the change travels from provider to consumer.",
  });
  const typed = /^(\w+) incompatible$/.exec(type || "");
  if (type === "Unavailable") {
    lines.push({ rule: "R2", text: "Unavailable hits every first-hop link, whatever its type." });
  } else if (typed) {
    lines.push({
      rule: "R2",
      text: type + " only hits matching first-hop links; this first link is " + (first.kind || "untyped") + ", so it counts.",
    });
  }
  if (hit.distance > 1) {
    lines.push({
      rule: "R3",
      text: "After the first hop every link type passes the change on, so it reaches here " + hit.distance + " steps away.",
    });
  }
  let weak = hops[0];
  for (const h of hops) if (edgeLevel(h) < edgeLevel(weak)) weak = h;
  const wl = edgeLevel(weak);
  const label = nameOf(idOf(weak.source)) + " -> " + nameOf(idOf(weak.target));
  const strength = weak.strength || "Hard";
  const evidence = weak.evidence || "Confirmed";
  let because;
  if (wl === LEVELS.UNCERTAIN) {
    because = "is only inferred or unknown (" + strength + ", " + evidence + ")";
  } else {
    because = "is " + strength + " and " + evidence;
  }
  lines.push({
    rule: "R4",
    text: (hops.length > 1 ? "Weakest link is " : "The link is ") + label + ", which " + because + ", so the result is " + LEVEL_NAMES[hit.level] + ".",
  });
  lines.push({
    rule: "R5",
    text: hit.pathCount > 1
      ? hit.pathCount + " paths reach it; the strongest one is shown."
      : "Only one path reaches it.",
  });
  return lines;
}
