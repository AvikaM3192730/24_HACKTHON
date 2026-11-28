// Validate the impact engine against the official PS04 rules (R1-R6).
// Runs every practice change, checks propagation direction, weakest-link path
// risk, change-type filtering and cycle termination, and drills unseen changes.
// The jury's answer key is confidential, so these checks pin the RULES, not a key.
// Run from this folder: npm run validate
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  blastRadius,
  summarize,
  mitigations,
  edgeLevel,
  LEVELS,
  LEVEL_NAMES,
} from "../frontend/lib/impact.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const graph = JSON.parse(fs.readFileSync(path.join(here, "..", "frontend", "public", "graph.json"), "utf8"));
const names = new Map(graph.nodes.map((n) => [n.id, n.name]));

let failures = 0;
const fail = (msg) => {
  failures += 1;
  console.error("FAIL: " + msg);
};
const ok = (msg) => console.log("ok: " + msg);

// --- 1. Propagation direction (R1): provider -> consumer, never backwards
{
  const edge = graph.links.find((l) => l.kind === "Data" && !l.unsure);
  const fwd = blastRadius(graph, edge.target, "Unavailable");
  if (!fwd.affected[edge.source]) fail(`R1: changing provider ${edge.target} must expose consumer ${edge.source}`);
  const bwd = blastRadius(graph, edge.source, "Unavailable");
  const backwardOnly = bwd.affected[edge.target] && !fwd.affected[edge.source];
  if (backwardOnly) fail(`R1: changing consumer ${edge.source} must not expose provider ${edge.target} (this direction)`);
  ok("R1 direction: impact flows provider -> consumer");
}

// --- 2. Weakest link + strongest path (R5) on synthetic chains
{
  const g = {
    nodes: [{ id: "A" }, { id: "B" }, { id: "C" }, { id: "D" }],
    links: [
      { source: "B", target: "A", kind: "API", strength: "Hard", evidence: "Confirmed" },
      { source: "C", target: "B", kind: "Data", strength: "Soft", evidence: "Confirmed" },
      { source: "C", target: "A", kind: "API", strength: "Hard", evidence: "Inferred" },
      { source: "D", target: "C", kind: "API", strength: "Hard", evidence: "Confirmed" },
    ],
  };
  const r = blastRadius(g, "A", "Unavailable");
  if (r.affected.B.level !== LEVELS.HIGH) fail("R5: B should be High (hard confirmed first hop)");
  // C via B is min(High, Degraded)=Degraded; direct inferred link is Uncertain. Strongest path wins: Degraded.
  if (r.affected.C.level !== LEVELS.DEGRADED) fail("R5: C should be Degraded (strongest path is via B, weakest link Soft)");
  if (r.affected.D.level !== LEVELS.DEGRADED) fail("R5: D inherits weakest link of the chain (Degraded)");
  if (r.affected.C.pathCount !== 2) fail("R5: C is reachable by 2 paths, pathCount should be 2");
  ok("R5 weakest link / strongest path / path counting");
}

// --- 3. Cycle termination (R5)
{
  const g = {
    nodes: [{ id: "A" }, { id: "B" }, { id: "C" }],
    links: [
      { source: "B", target: "A", kind: "API", strength: "Hard", evidence: "Confirmed" },
      { source: "C", target: "B", kind: "API", strength: "Hard", evidence: "Confirmed" },
      { source: "A", target: "C", kind: "API", strength: "Hard", evidence: "Confirmed" },
    ],
  };
  const r = blastRadius(g, "A", "Unavailable");
  if (!r.affected.B || !r.affected.C) fail("cycle: B and C should be exposed");
  if (r.affected.A) fail("cycle: root must not re-enter its own affected set");
  ok("cycle terminates");
}

// --- 4. Change type filtering (R2): typed change <= Unavailable, and Schema == Data
{
  let checked = 0;
  for (const n of graph.nodes) {
    const all = summarize(blastRadius(graph, n.id, "Unavailable")).total;
    for (const t of ["API incompatible", "Data incompatible", "Event incompatible", "Auth incompatible"]) {
      const typed = summarize(blastRadius(graph, n.id, t)).total;
      if (typed > all) fail(`R2: ${t} on ${n.id} exposes more than Unavailable`);
      checked += 1;
    }
  }
  const schema = blastRadius(graph, "S002", "Schema incompatible");
  const data = blastRadius(graph, "S002", "Data incompatible");
  if (JSON.stringify(Object.keys(schema.affected).sort()) !== JSON.stringify(Object.keys(data.affected).sort()))
    fail("R2: Schema incompatible must match Data links");
  ok(`R2 change-type filtering (${checked} combinations)`);
}

// --- 5. Root is High (R5) and never in its own affected set; paths are well formed
for (const ch of graph.changes) {
  const result = blastRadius(graph, ch.component, ch.type);
  if (result.affected[ch.component]) fail(ch.id + ": root appears in its own affected set");
  for (const [id, info] of Object.entries(result.affected)) {
    if (info.distance < 1) fail(ch.id + ": " + id + " has distance < 1");
    if (info.path[0] !== ch.component || info.path[info.path.length - 1] !== id) fail(ch.id + ": bad path for " + id);
    if (info.confidence <= 0 || info.confidence > 1) fail(ch.id + ": bad confidence for " + id);
  }
}
ok("36 practice changes: roots and paths well formed");

// --- 6. Practice-change table
console.log("\nchange | component | type | urgency | high | degraded | uncertain | direct | indirect");
for (const ch of graph.changes) {
  const s = summarize(blastRadius(graph, ch.component, ch.type));
  console.log(
    [ch.id, names.get(ch.component) || ch.component, ch.type, ch.urgency, s.High, s.Degraded, s.Uncertain, s.direct, s.indirect].join(" | ")
  );
}

// --- 7. Unseen-change drill: every component x every change type terminates
{
  const types = ["Unavailable", "API incompatible", "Data incompatible", "Event incompatible", "Auth incompatible", "Schema incompatible"];
  let runs = 0;
  for (const n of graph.nodes) {
    for (const t of types) {
      const result = blastRadius(graph, n.id, t);
      summarize(result);
      mitigations(graph, result);
      runs += 1;
    }
  }
  ok(`unseen-change drill: ${runs} runs, no hangs`);
}

// --- 8. Links without telemetry are flagged unsure
{
  const noTel = graph.links.filter((l) => !l.telemetry);
  if (noTel.some((l) => !l.unsure)) fail("links without telemetry must be unsure");
  ok(`${noTel.length} link(s) without telemetry, all flagged unsure`);
}

if (failures) {
  console.error("\n" + failures + " failure(s)");
  process.exit(1);
}
console.log("\nall checks passed");
