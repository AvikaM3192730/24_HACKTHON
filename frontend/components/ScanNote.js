// Rescan / change note: when the map was built, exactly what moved since the
// last scan, and a short scan history. This is the visible answer to the PS04
// requirement to account for evolving architectures.
export default function ScanNote({ graph }) {
  if (!graph.scannedAt) return null;
  const when = new Date(graph.scannedAt).toLocaleString();
  const n = graph.scanNote;

  const nameOf = (id) => {
    const node = (graph.nodes || []).find((x) => x.id === id);
    return node && node.name ? node.name : id;
  };
  const prettyLink = (key) => {
    const [pair, kind] = key.split(":");
    const [s, t] = pair.split("->");
    return nameOf(s) + " -> " + nameOf(t) + (kind ? " (" + kind + ")" : "");
  };
  // "+name" for the first 3 items, then "and N more"
  const named = (label, items, pretty) =>
    items
      .slice(0, 3)
      .map((x) => label + pretty(x))
      .concat(items.length > 3 ? ["and " + (items.length - 3) + " more"] : []);

  let diff = "first scan, nothing to compare against";
  let changed = [];
  if (n) {
    const count =
      n.addedNodes.length + n.removedNodes.length + n.addedLinks.length + n.removedLinks.length;
    if (count === 0) {
      diff = "no change since last scan";
    } else {
      changed = [
        ...named("+", n.addedNodes, nameOf),
        ...named("-", n.removedNodes, nameOf),
        ...named("+", n.addedLinks, prettyLink),
        ...named("-", n.removedLinks, prettyLink),
      ];
      diff =
        count +
        " change(s) since " +
        (n.previousScannedAt ? new Date(n.previousScannedAt).toLocaleString() : "last scan");
    }
  }

  const history = Array.isArray(graph.history) ? graph.history : [];
  const moved = (h) =>
    h.addedNodes.length + h.removedNodes.length + h.addedLinks.length + h.removedLinks.length;

  return (
    <span style={{ fontSize: 12, color: "#666" }}>
      Scanned {when} · {diff}
      {graph.dataset !== "ps04" && " · demo-sized: reads JavaScript import statements of the sample app only"}
      {changed.length > 0 && <span>: {changed.join(", ")}</span>}
      {history.length > 1 && (
        <details style={{ display: "inline", position: "relative" }}>
          <summary style={{ display: "inline", cursor: "pointer", textDecoration: "underline" }}>
            {" "}
            · history ({history.length})
          </summary>
          <ul
            style={{
              position: "absolute",
              right: 0,
              minWidth: 320,
              margin: "4px 0",
              padding: 8,
              listStyle: "none",
              background: "#fff",
              border: "1px solid #ddd",
              borderRadius: 6,
              boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
              zIndex: 20,
            }}
          >
            {[...history].reverse().map((h) => (
              <li key={h.at} style={{ marginBottom: 4 }}>
                {new Date(h.at).toLocaleString()}: {h.nodes} components, {h.links} links
                {moved(h) > 0
                  ? " · +" +
                    (h.addedNodes.length + h.addedLinks.length) +
                    " / -" +
                    (h.removedNodes.length + h.removedLinks.length) +
                    " vs previous scan"
                  : " · no change vs previous scan"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </span>
  );
}
