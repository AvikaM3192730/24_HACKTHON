"use client";

import { useMemo, useState } from "react";
import { blastRadius, summarize, mitigations, LEVEL_NAMES } from "../lib/impact";

const PS04_TYPES = [
  "Unavailable",
  "API incompatible",
  "Data incompatible",
  "Event incompatible",
  "Auth incompatible",
  "Schema incompatible",
];
const SAMPLE_TYPES = ["rename", "delete", "behaviour change", "format change"];

// The what-if box: pick a proposed change (or describe a custom one) and see
// its blast radius before anything ships.
export default function WhatIfBox({ graph, impact, onRun, onClear }) {
  const changes = graph.changes || [];
  const isPs04 = graph.dataset === "ps04";
  const types = isPs04 ? PS04_TYPES : SAMPLE_TYPES;

  const [preset, setPreset] = useState("");
  const [component, setComponent] = useState("");
  const [changeType, setChangeType] = useState(types[0]);

  const summary = useMemo(() => (impact ? summarize(impact) : null), [impact]);
  const directCount = useMemo(
    () => (impact ? graph.links.filter((l) => (typeof l.target === "object" ? l.target.id : l.target) === impact.root).length : 0),
    [impact, graph]
  );
  const advice = useMemo(() => (impact ? mitigations(graph, impact, 6) : []), [impact, graph]);
  const nameOf = (id) => {
    const n = graph.nodes.find((x) => x.id === id);
    return n ? n.name || n.id : id;
  };

  const run = () => {
    let comp = component;
    let type = changeType;
    if (preset) {
      const ch = changes.find((c) => c.id === preset);
      if (!ch) return;
      comp = ch.component;
      type = ch.type;
    }
    if (!comp) return;
    onRun(blastRadius(graph, comp, type));
  };

  const box = { border: "1px solid #ddd", borderRadius: 8, padding: 12, marginBottom: 12, background: "#fafafa" };
  const sel = { width: "100%", marginBottom: 8, padding: 4 };

  return (
    <div style={box}>
      <h3 style={{ marginTop: 0 }}>What if...</h3>
      {changes.length > 0 && (
        <select
          style={sel}
          value={preset}
          onChange={(e) => setPreset(e.target.value)}
        >
          <option value="">Custom change (choose below)</option>
          {changes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} — {nameOf(c.component)} · {c.type} · {c.urgency}
            </option>
          ))}
        </select>
      )}
      {!preset && (
        <>
          <select style={sel} value={component} onChange={(e) => setComponent(e.target.value)}>
            <option value="">Pick a component...</option>
            {graph.nodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name || n.id}
              </option>
            ))}
          </select>
          <select style={sel} value={changeType} onChange={(e) => setChangeType(e.target.value)}>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </>
      )}
      <button onClick={run} style={{ marginRight: 8 }}>
        Run what-if
      </button>
      {impact && <button onClick={onClear}>Clear</button>}

      {impact && summary && (
        <div style={{ marginTop: 10, fontSize: 14 }}>
          {summary.total > 0 && summary.High === 0 && summary.Degraded === 0 && (
            <p style={{ margin: "6px 0", padding: 8, background: "#f0f0f2", border: "1px dashed #8e8e93", borderRadius: 6 }}>
              <b>
                {summary.total} {summary.total === 1 ? "component" : "components"} possibly exposed, unconfirmed.
              </b>{" "}
              Every path runs through an inferred link, so this is not low risk. Confirm these links by hand before shipping.
            </p>
          )}
          <p style={{ margin: "6px 0" }}>
            Changing <b>{nameOf(impact.root)}</b> ({impact.changeType}) exposes{" "}
            <b>{summary.total}</b> {summary.total === 1 ? "component" : "components"}:{" "}
            <b style={{ color: "#e5484d" }}>{summary.High} high</b>,{" "}
            <b style={{ color: "#b87700" }}>{summary.Degraded} degraded</b>,{" "}
            <b style={{ color: "#666" }}>{summary.Uncertain} uncertain</b>.{" "}
            {summary.direct} direct, {summary.indirect} indirect.
          </p>
          {summary.lowConfidence > 0 && (
            <p style={{ margin: "6px 0", color: "#666" }}>
              {summary.lowConfidence} result(s) are low confidence because they pass through
              inferred or unknown links. Check those by hand.
            </p>
          )}
          {summary.total === 0 && (
            <p style={{ margin: "6px 0" }}>
              {directCount === 0
                ? `No service depends on ${nameOf(impact.root)}, so this change reaches nobody.`
                : `${nameOf(impact.root)} has ${directCount} direct ${
                    directCount === 1 ? "dependent" : "dependents"
                  }, but no dependents use this contract type (${impact.changeType}), so nothing is exposed.`}{" "}
              That means safe on the current map, not risk-free: inferred links could hide more.
            </p>
          )}
          <p style={{ margin: "6px 0", fontSize: 12, color: "#666" }}>
            Click any dot on the map to see its path, links and how it is exposed.
          </p>
          {advice.some((x) => x.startsWith("Telemetry:")) && (
            <p style={{ margin: "6px 0", fontSize: 12, color: "#666" }}>
              Telemetry figures are sample data from the PS04 workbook, not live monitoring.
            </p>
          )}
          <p style={{ margin: "6px 0", fontSize: 12, color: "#888" }}>
            Simulated risk exposure, not an outage prediction.
          </p>
          {advice.length > 0 && (
            <>
              <b>Before you ship:</b>
              <ul style={{ paddingLeft: 18, margin: "6px 0" }}>
                {advice.map((a, i) => (
                  <li key={i} style={{ marginBottom: 4 }}>
                    {a}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
                  }
