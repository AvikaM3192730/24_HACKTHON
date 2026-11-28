// Risk + unsure scoring. Input and output match docs/data-contract.md.
// risk = how many OTHER files a file can break, directly + indirectly.

function addRisk(graph) {
  const { nodes, links } = graph;

  // reverse map: target -> files that import it (who breaks if target changes)
  const dependents = new Map();
  for (const { source, target } of links) {
    if (!dependents.has(target)) dependents.set(target, new Set());
    dependents.get(target).add(source);
  }

  // count the whole ripple behind one file
  function rippleCount(file) {
    const seen = new Set();
    const queue = [...(dependents.get(file) || [])];
    while (queue.length) {
      const next = queue.pop();
      if (seen.has(next)) continue;
      seen.add(next);
      for (const up of dependents.get(next) || []) queue.push(up);
    }
    return seen.size;
  }

  const counts = nodes.map((n) => rippleCount(n.id));
  const max = Math.max(1, ...counts);

  return {
    nodes: nodes.map((n, i) => {
      const ratio = counts[i] / max;
      return {
        ...n,
        affected: counts[i],
        risk: ratio >= 0.66 ? "high" : ratio >= 0.33 ? "medium" : "low",
        unsure:
          Boolean(n.unsure) ||
          links.some((l) => l.unsure && (l.source === n.id || l.target === n.id)),
      };
    }),
    links,
  };
}

module.exports = { addRisk };
