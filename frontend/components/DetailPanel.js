// Side panel: shows what breaks if the selected file changes.
export default function DetailPanel({ graph, selected }) {
  const style = {
    width: 320,
    padding: 16,
    borderLeft: "1px solid #ddd",
    overflowY: "auto",
    fontSize: 14,
  };

  if (!selected) {
    return (
      <aside style={style}>
        <h2>Before It Breaks</h2>
        <p>Click a file on the map to see everything it can break.</p>
        <p>Colors: red = high risk, yellow = medium, green = low, grey = unsure.</p>
      </aside>
    );
  }

  // react-force-graph may turn link endpoints into node objects, so handle both
  const idOf = (x) => (typeof x === "object" ? x.id : x);

  // reverse map: file -> files that import it (who breaks if it changes)
  const dependents = new Map();
  for (const link of graph.links) {
    const s = idOf(link.source);
    const t = idOf(link.target);
    if (!dependents.has(t)) dependents.set(t, []);
    dependents.get(t).push(s);
  }

  // walk the whole ripple, direct + indirect
  const affected = [];
  const seen = new Set([selected]);
  const queue = [...(dependents.get(selected) || [])];
  while (queue.length) {
    const next = queue.pop();
    if (seen.has(next)) continue;
    seen.add(next);
    affected.push(next);
    queue.push(...(dependents.get(next) || []));
  }

  const node = graph.nodes.find((n) => n.id === selected) || {};

  return (
    <aside style={style}>
      <h2>{selected}</h2>
      <p>
        Risk: <b>{node.risk || "unknown"}</b>
      </p>
      <p>Can break {affected.length} file(s):</p>
      <ul>
        {affected.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {node.unsure && (
        <p>
          <b>Unsure:</b> this file has links the parser cannot see (a dynamic
          import). Check it by hand before changing it.
        </p>
      )}
    </aside>
  );
}
