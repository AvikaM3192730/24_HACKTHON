"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef } from "react";
import { LEVELS } from "../lib/impact";

// react-force-graph must stay client-only (it uses the canvas API)
const ForceGraph2D = dynamic(
  () => import("react-force-graph-2d"),
  { ssr: false }
);


import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { LEVELS } from "../lib/impact";

// react-force-graph must stay client-only (it uses the canvas API)
const ForceGraph2D = dynamic(
  () => import("react-force-graph-2d"),
  { ssr: false }
);

const RISK_COLORS = { 3: "#e5484d", 2: "#f5a524", 1: "#8e8e93" };
const TIER_COLORS = { "Tier 0": "#e5484d", "Tier 1": "#f5a524", "Tier 2": "#46a758" };
const LEGACY_RISK = { high: "#e5484d", medium: "#f5a524", low: "#46a758" };
const KIND_COLORS = { API: "#4c8dff", Data: "#46a758", Event: "#b16cf0", Auth: "#f5a524", import: "#999999" };
const DIM = "#e3e3e6";

export default function Graph({ graph, selected, impact, onSelect }) {
  const fgRef = useRef();
  const wrapRef = useRef();
  // Size the canvas explicitly. Without width/height props the graph library
  // can measure the window instead of its container, and the canvas then
  // overflows onto the side panel and swallows every click there.
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!wrapRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ width: Math.floor(r.width), height: Math.floor(r.height) });
    });
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);
  const idOf = (x) => (typeof x === "object" ? x.id : x);

  const nodeFill = (n) => {
    if (impact) {
      if (n.id === impact.root) return "#4c8dff";
      const hit = impact.affected[n.id];
      return hit ? RISK_COLORS[hit.level] : DIM;
    }
    return TIER_COLORS[n.criticality] || LEGACY_RISK[n.risk] || "#999";
  };

  const linkIsActive = (l) => {
    if (!impact) return true;
    const s = idOf(l.source);
    const t = idOf(l.target);
    if (t === impact.root && impact.affected[s]) return true;
    return Boolean(impact.affected[s] && impact.affected[t]);
  };

  const paintNode = useCallback(
    (n, ctx, globalScale) => {
      const r = n.id === selected ? 8 : 6;
      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, 2 * Math.PI);
      ctx.fillStyle = nodeFill(n);
      ctx.fill();
      if (n.id === selected) {
        ctx.lineWidth = 2 / globalScale;
        ctx.strokeStyle = "#1f3b63";
        ctx.stroke();
      }
      if (n.unsure && !impact) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, r + 2.5, 0, 2 * Math.PI);
        ctx.setLineDash([3 / globalScale, 3 / globalScale]);
        ctx.lineWidth = 1.5 / globalScale;
        ctx.strokeStyle = "#8e8e93";
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const label = n.name || n.id;
      const fontSize = Math.max(11 / globalScale, 2.5);
      ctx.font = fontSize + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#333";
      ctx.fillText(label, n.x, n.y + r + fontSize);
    },
    [selected, impact, graph]
  );

  return (
    <div ref={wrapRef} style={{ width: "100%", height: "100%", overflow: "hidden" }}>
      {size.width > 0 && size.height > 0 && (
    <ForceGraph2D
      ref={fgRef}
      width={size.width}
      height={size.height}
      graphData={graph}
      onEngineStop={() => fgRef.current && fgRef.current.zoomToFit(400, 60)}
      nodeCanvasObject={paintNode}
      nodeCanvasObjectMode={() => "replace"}
      nodeLabel={(n) => {
        const bits = [n.name || n.id];
        if (n.domain) bits.push(n.domain + " · " + n.type + " · " + n.criticality);
        if (n.risk) bits.push("risk: " + n.risk);
        if (n.unsure) bits.push("unsure");
        return bits.join(" | ");
      }}
      linkColor={(l) => {
        const base = KIND_COLORS[l.kind] || "#999";
        return linkIsActive(l) ? base : "#e9e9ec";
      }}
      linkLineDash={(l) => (l.unsure ? [5, 4] : null)}
      linkLabel={(l) => {
        const bits = [(l.kind || "link") + " · " + (l.strength || "") + " · " + (l.evidence || "")];
        if (l.unsure) bits.push("unsure: " + (l.unsureReason || "not confirmed"));
        if (l.telemetry) bits.push("telemetry: " + Math.round(l.telemetry.errorRate * 100) + "% failed calls");
        return bits.filter(Boolean).join(" | ");
      }}
      linkWidth={(l) => (linkIsActive(l) ? 1.6 : 0.7)}
      linkDirectionalArrowLength={5}
      linkDirectionalArrowRelPos={1}
      onNodeClick={(node) => onSelect(node.id)}
    />
      )}
    </div>
  );
}
