import { LEVEL_NAMES } from "../lib/impact";
import { whyExposed } from "../lib/why";

const idOf = (x) => (typeof x === "object" ? x.id : x);

function Tag({ children, unsure }) {
  return (
    <span
      style={{
        display: "inline-block",
        fontSize: 11,
        padding: "1px 6px",
        marginRight: 4,
        borderRadius: 4,
        background: unsure ? "#f0f0f2" : "#eef4ff",
        border: unsure ? "1px dashed #8e8e93" : "1px solid #d3e1ff",
        color: "#333",
      }}
    >
      {children}
    </span>
  );
}

// Side panel: details of the selected component, what it can break,
// and - when a what-if ran - the path that connects it to the change.
export default function DetailPanel({ graph, selected, impact }) {
  if (!selected) {
    return (
      <div>
        <h3>Details</h3>
        <p style={{ fontSize: 14 }}>
          Click a component on the map to see everything it can break, or run a
          what-if above.
        </p>
        <p style={{ fontSize: 13, color: "#666" }}>
          Links are coloured by operation: blue = API, green = Data, purple = Event,
          yellow = Auth. A dashed link is unsure: the tool could not confirm it.
        </p>
      </div>
    );
  }

  const node = graph.nodes.find((n) => n.id === selected) || {};
  const consumers = graph.links.filter((l) => idOf(l.target) === selected);
  const providers = graph.links.filter((l) => idOf(l.source) === selected);

  // whole ripple behind this component (who breaks if it changes)
  const dependents = new Map();
  for (const l of graph.links) {
    const s = idOf(l.source);
    const t = idOf(l.target);
    if (!dependents.has(t)) dependents.set(t, []);
    dependents.get(t).push(s);
  }
  const ripple = [];
  const seen = new Set([selected]);
  const queue = [...(dependents.get(selected) || [])];
  while (queue.length) {
    const next = queue.pop();
    if (seen.has(next)) continue;
    seen.add(next);
    ripple.push(next);
    queue.push(...(dependents.get(next) || []));
  }

  const hit = impact && impact.affected[selected];
  const nameOf = (id) => {
    const n = graph.nodes.find((x) => x.id === id);
    return n ? n.name || n.id : id;
  };

  const linkLine = (l, other) => (
    <li key={other + l.kind} style={{ marginBottom: 4 }}>
      <b>{nameOf(other)}</b>{" "}
      <Tag unsure={l.unsure}>
        {l.kind || "link"} · {(l.strength || "?").toLowerCase()} · {(l.evidence || "?").toLowerCase()}
      </Tag>
      {l.telemetry && l.telemetry.errorRate >= 0.3 && (
        <Tag unsure>fails {Math.round(l.telemetry.errorRate * 100)}% of calls (sample data)</Tag>
      )}
      {l.unsure && (
        <div style={{ fontSize: 12, color: "#666" }}>Unsure: {l.unsureReason}</div>
      )}
    </li>
  );

  return (
    <div style={{ fontSize: 14 }}>
      <h3 style={{ marginBottom: 4 }}>{node.name || node.id}</h3>
      <div style={{ fontSize: 12, color: "#777", marginBottom: 8 }}>{node.id}</div>
      {node.domain && (
        <p style={{ margin: "4px 0" }}>
          {node.domain} · {node.type} · <b>{node.criticality}</b>
          {node.owner ? " · " + node.owner : ""}
          {node.version ? " · " + node.version : ""}
        </p>
      )}
      {node.risk && (
        <p style={{ margin: "4px 0" }}>
          Risk: <b>{node.risk}</b>
        </p>
      )}
      <p style={{ margin: "4px 0" }}>
        Can break <b>{ripple.length}</b> component(s) in total.
      </p>

      {impact && selected === impact.root && (
        <p>
          <b>This is the component being changed.</b>
        </p>
      )}
      {hit && (
        <div style={{ background: "#fff8e6", border: "1px solid #f5d67b", borderRadius: 6, padding: 8, margin: "8px 0" }}>
          <p style={{ margin: "2px 0" }}>
            Exposure to this change: <b>{LEVEL_NAMES[hit.level]}</b> · confidence{" "}
            {Math.round(hit.confidence * 100)}% · {hit.distance} step(s) away
          </p>
          <p style={{ margin: "2px 0", fontSize: 13 }}>
            Path: {hit.path.map(nameOf).join(" → ")}
            {hit.pathCount > 1 && (
              <span style={{ color: "#888" }}>
                {" "}(strongest of {hit.pathCount} paths)
              </span>
            )}
          </p>
          <div style={{ fontSize: 13, marginTop: 6 }}>
            <b>Why (PS04 rules):</b>
            <ul style={{ paddingLeft: 18, margin: "4px 0" }}>
              {whyExposed(graph, impact, selected, nameOf).map((w) => (
                <li key={w.rule}>
                  <b>{w.rule}</b>: {w.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {consumers.length > 0 && (
        <>
          <b>Relied on by ({consumers.length}):</b>
          <ul style={{ paddingLeft: 18, margin: "6px 0" }}>
            {consumers.map((l) => linkLine(l, idOf(l.source)))}
          </ul>
        </>
      )}
      {providers.length > 0 && (
        <>
          <b>Relies on ({providers.length}):</b>
          <ul style={{ paddingLeft: 18, margin: "6px 0" }}>
            {providers.map((l) => linkLine(l, idOf(l.target)))}
          </ul>
        </>
      )}

      {node.unsure && node.unsureReason && (
        <p style={{ fontSize: 13, color: "#666" }}>
          <b>Unsure:</b> {node.unsureReason}
        </p>
      )}

      {ripple.length > 0 && (
        <>
          <b>Full ripple ({ripple.length}):</b>
          <div style={{ fontSize: 13, color: "#444" }}>{ripple.map(nameOf).join(", ")}</div>
        </>
      )}
    </div>
  );
        }
