// Rescan / change note: when the map was built and what moved since the last scan.
export default function ScanNote({ graph }) {
  if (!graph.scannedAt) return null;
  const when = new Date(graph.scannedAt).toLocaleString();
  const n = graph.scanNote;
  let diff = "first scan, nothing to compare against";
  if (n) {
    const parts = [];
    if (n.addedNodes.length) parts.push("+" + n.addedNodes.length + " component(s)");
    if (n.removedNodes.length) parts.push("-" + n.removedNodes.length + " component(s)");
    if (n.addedLinks.length) parts.push("+" + n.addedLinks.length + " link(s)");
    if (n.removedLinks.length) parts.push("-" + n.removedLinks.length + " link(s)");
    diff = parts.length
      ? parts.join(", ") + " since " + (n.previousScannedAt ? new Date(n.previousScannedAt).toLocaleString() : "last scan")
      : "no change since last scan";
  }
  return (
    <span style={{ fontSize: 12, color: "#666" }}>
      Scanned {when} · {diff}
    </span>
  );
}
