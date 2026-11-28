"use client";

import dynamic from "next/dynamic";

// react-force-graph must stay client-only (it uses the canvas API)
const ForceGraph2D = dynamic(
  () => import("react-force-graph").then((m) => m.ForceGraph2D),
  { ssr: false }
);

const COLORS = { high: "#e5484d", medium: "#f5a524", low: "#46a758" };

export default function Graph({ graph, selected, onSelect }) {
  return (
    <ForceGraph2D
      graphData={graph}
      nodeLabel={(n) => n.id + " | risk: " + n.risk + (n.unsure ? " | unsure" : "")}
      nodeColor={(n) =>
        n.id === selected ? "#4c8dff" : n.unsure ? "#8e8e93" : COLORS[n.risk] || "#999"
      }
      nodeRelSize={7}
      linkDirectionalArrowLength={5}
      linkDirectionalArrowRelPos={1}
      onNodeClick={(node) => onSelect(node.id)}
    />
  );
}
