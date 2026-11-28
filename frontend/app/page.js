"use client";

import { useEffect, useState } from "react";
import Graph from "../components/Graph";
import DetailPanel from "../components/DetailPanel";

export default function Home() {
  const [graph, setGraph] = useState({ nodes: [], links: [] });
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    fetch("/graph.json")
      .then((r) => r.json())
      .then(setGraph)
      .catch(() => setGraph({ nodes: [], links: [] }));
  }, []);

  return (
    <main style={{ display: "flex", height: "100vh", fontFamily: "sans-serif" }}>
      <div style={{ flex: 1 }}>
        <Graph graph={graph} selected={selected} onSelect={setSelected} />
      </div>
      <DetailPanel graph={graph} selected={selected} />
    </main>
  );
}
