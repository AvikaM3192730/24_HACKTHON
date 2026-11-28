"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { LEVELS } from "../lib/impact";

// react-force-graph must stay client-only (it uses the canvas API)
const ForceGraph2D = dynamic(
  () => import("react-force-graph-2d"),
  { ssr: false }
);

// Risk colours only appear after a what-if run (or on the node you click).
// At rest every service is neutral grey, so nothing reads as "affected".
const RISK_COLORS = { 3: "#e5484d", 2: "#f5a524", 1: "#8e8e93" };
const LEGACY_RISK = { high: "#e5484d", medium: "#f5a524", low: "#46a758" };
const KIND_COLORS = { API: "#4c8dff", Data: "#46a758", Event: "#b16cf0", Auth: "#f5a524", import: "#999999" };
const NEUTRAL = "#b0b6c0";
const SELECT_BLUE = "#4c8dff";
const DIM = "#e3e3e6";

// Importance (criticality tier) is shown as dot size, never as colour.
const TIER_SIZE = { "Tier 0": 8, "Tier 1": 6, "Tier 2": 4.5 };
const baseRadius = (n) => TIER_SIZE[n.criticality] || 6;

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
  // Spread the layout out a little more than the default so nodes separate.
  useEffect(() => {
    if (fgRef.current) {
      const charge = fgRef.current.d3Force("charge");
      if (charge) {
        // The sample app is tiny, so keep unlinked files (like report.js) near the rest.
        const small = graph.dataset === "sampleapp";
        charge.strength(small ? -25 : -80);
        if (small && charge.distanceMax) charge.distanceMax(120);
      }
    }
  }, [graph]);
  // Keep the whole map in frame when a what-if result changes the picture.
  useEffect(() => {
    if (!fgRef.current) return;
    const t = setTimeout(() => fgRef.current && fgRef.current.zoomToFit(500, 60), 500);
    return () => clearTimeout(t);
  }, [impact]);
  const idOf = (x) => (typeof x === "object" ? x.id : x);

  const nodeFill = (n) => {
    if (impact) {
      if (n.id === impact.root) return SELECT_BLUE;
      const hit = impact.affected[n.id];
      return hit ? RISK_COLORS[hit.level] : DIM;
    }
    if (n.id === selected) return LEGACY_RISK[n.risk] || SELECT_BLUE;
    return NEUTRAL;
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
      const r = baseRadius(n) + (n.id === selected ? 2 : 0);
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
      // Labels only for the selected service and the ones a what-if flagged;
      // everything else stays unlabelled so the map stays readable.
      // The sample app is small, so its file names are always shown.
      const inImpact = Boolean(impact) && (n.id === impact.root || Boolean(impact.affected[n.id]));
      const small = graph.dataset === "sampleapp";
      if (n.id !== selected && !inImpact && !small) return;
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
        if (l.telemetry) bits.push("telemetry: " + Math.round(l.telemetry.errorRate * 100) + "% failed calls (sample data)");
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
