"use client";

import { useEffect, useState } from "react";
import Graph from "../components/Graph";
import DetailPanel from "../components/DetailPanel";
import WhatIfBox from "../components/WhatIfBox";
import ScanNote from "../components/ScanNote";
import SelfCheck from "../components/SelfCheck";

const EMPTY = { nodes: [], links: [] };

function Legend() {
  const item = (color, text, dashed) => (
    <span style={{ marginRight: 12, fontSize: 12, color: "#444" }}>
      <span
        style={{
          display: "inline-block",
          width: 10,
          height: 10,
          borderRadius: dashed ? 0 : "50%",
          background: dashed ? "transparent" : color,
          border: dashed ? "2px dashed #8e8e93" : "none",
          marginRight: 4,
        }}
      />
      {text}
    </span>
  );
  return (
    <span>
      {item("#b0b6c0", "service (bigger = more critical)")}
      {item("#4c8dff", "changed / selected")}
      <span style={{ marginRight: 6, fontSize: 12, color: "#888" }}>after a what-if:</span>
      {item("#e5484d", "high risk")}
      {item("#f5a524", "degraded")}
      {item("#8e8e93", "uncertain")}
      {item(null, "dotted = unsure", true)}
    </span>
  );
}

export default function Home() {
  const [dataset, setDataset] = useState("ps04");
  const [graph, setGraph] = useState(EMPTY);
  const [selected, setSelected] = useState(null);
  const [impact, setImpact] = useState(null);

  useEffect(() => {
    const url = dataset === "ps04" ? "/graph.json" : "/sampleapp.json";
    setSelected(null);
    setImpact(null);
    fetch(url)
      .then((r) => r.json())
      .then(setGraph)
      .catch(() => setGraph(EMPTY));
  }, [dataset]);

  return (
    <main style={{ display: "flex", flexDirection: "column", height: "100vh", fontFamily: "sans-serif" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "8px 16px",
          borderBottom: "1px solid #eee",
          flexWrap: "wrap",
        }}
      >
        <b>Before It Breaks</b>
        <select value={dataset} onChange={(e) => setDataset(e.target.value)}>
          <option value="ps04">Services map (PS04 dataset)</option>
          <option value="sampleapp">Sample app (code scan)</option>
        </select>
        <Legend />
        <SelfCheck graph={graph} />
        <ScanNote graph={graph} />
      </header>
      {graph.dataset === "sampleapp" && (
        <div style={{ padding: "6px 16px", fontSize: 13, color: "#444", borderBottom: "1px solid #eee" }}>
          Scanned from real code: {graph.nodes.length} files
        </div>
      )}
      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Graph graph={graph} selected={selected} impact={impact} onSelect={setSelected} />
        </div>
        <aside
          style={{
            width: 380,
            padding: 16,
            borderLeft: "1px solid #ddd",
            overflowY: "auto",
          }}
        >
          <WhatIfBox graph={graph} impact={impact} onRun={setImpact} onClear={() => setImpact(null)} />
          <DetailPanel graph={graph} selected={selected} impact={impact} />
        </aside>
      </div>
    </main>
  );
}
