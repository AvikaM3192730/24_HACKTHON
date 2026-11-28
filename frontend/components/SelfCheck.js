"use client";

import { useEffect, useState } from "react";
import { blastRadius, summarize } from "../lib/impact";
import { scenarioGraph } from "../lib/scenario";

const PS04_TYPES = [
  "Unavailable",
  "API incompatible",
  "Data incompatible",
  "Event incompatible",
  "Auth incompatible",
  "Schema incompatible",
];
const SAMPLE_TYPES = ["rename", "delete", "behaviour change", "format change"];

// Live self-check: runs every service x every change type through the engine
// in this browser and checks basic invariants. Nothing here is hard-coded.
export default function SelfCheck({ graph }) {
  const [res, setRes] = useState(null);

  useEffect(() => {
    setRes(null);
    if (!graph.nodes || graph.nodes.length === 0) return;
    const t = setTimeout(() => {
      const types = graph.dataset === "ps04" ? PS04_TYPES : SAMPLE_TYPES;
      const best = scenarioGraph(graph, "confirmed");
      let runs = 0;
      let passed = 0;
      for (const n of graph.nodes) {
        for (const type of types) {
          runs += 1;
          try {
            const r = blastRadius(graph, n.id, type);
            const b = blastRadius(best, n.id, type);
            const ids = Object.keys(r.affected);
            const ok =
              !r.affected[n.id] &&
              ids.every((id) => [1, 2, 3].includes(r.affected[id].level)) &&
              summarize(b).total <= summarize(r).total;
            if (ok) passed += 1;
          } catch (e) {
            // counts as a failed run
          }
        }
      }
      setRes({ runs, passed });
    }, 50);
    return () => clearTimeout(t);
  }, [graph]);

  if (!res) return <span style={{ fontSize: 12, color: "#888" }}>Self-check running...</span>;
  const ok = res.passed === res.runs;
  return (
    <span
      title={
        "Runs every service x every change type through the impact engine in your browser. " +
        "Checks: it finishes, a service never affects itself, risk levels are valid, and " +
        "'confirmed links only' never exposes more than the full map. The full rule suite is `npm test` in backend/."
      }
      style={{
        fontSize: 12,
        padding: "2px 8px",
        borderRadius: 10,
        border: "1px solid " + (ok ? "#46a758" : "#e5484d"),
        color: ok ? "#1d6b34" : "#b3262b",
        background: ok ? "#eaf7ee" : "#fdecec",
        cursor: "help",
      }}
    >
      {ok ? "Self-check passed" : "Self-check FAILED"}: {res.passed}/{res.runs} runs
    </span>
  );
}
