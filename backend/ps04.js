// Assembles frontend/public/graph.json from the official PS04 dataset in data/ps04/.
// Run from this folder: npm run parse:ps04
const path = require("path");
const fs = require("fs");

const DATA = path.join(__dirname, "..", "data", "ps04");
const OUT_FILE = path.join(__dirname, "..", "frontend", "public", "graph.json");

const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));

function unsureReasonFor(link, hasTelemetry) {
  const reasons = [];
  if (link.evidence === "Inferred") reasons.push("this link is inferred from indirect evidence, not confirmed");
  if (link.strength === "Unknown") reasons.push("the strength of this link is unknown");
  if (!hasTelemetry) reasons.push("the workbook has no telemetry for this link, so there is no call evidence behind it");
  return reasons.join("; ");
}

function main() {
  const components = read("components.json");
  const dependencies = read("dependencies.json");
  const changes = read("changes.json");
  const telemetry = read("telemetry.json");

  const telByPair = new Map(telemetry.map((t) => [t.consumer + "->" + t.provider, t]));

  // manual/declared links: added by hand when automatic discovery cannot see a
  // relationship. One per line in data/ps04/manual-links.json.
  let manual = [];
  try {
    manual = read("manual-links.json").map((m) => ({
      consumer_id: m.consumer,
      provider_id: m.provider,
      contract_type: m.kind || "API",
      strength: m.strength || "Soft",
      evidence: "Declared",
      declaredReason: m.reason || null,
    }));
  } catch (e) {
    manual = [];
  }

  const links = dependencies.concat(manual).map((d) => {
    const tel = telByPair.get(d.consumer_id + "->" + d.provider_id);
    const unsure = d.evidence === "Inferred" || d.strength === "Unknown" || !tel;
    const link = {
      source: d.consumer_id, // consumer relies on provider; impact flows provider -> consumer
      target: d.provider_id,
      kind: d.contract_type, // operations tag: API, Data, Event or Auth
      strength: d.strength,
      evidence: d.evidence,
      unsure,
    };
    if (d.declaredReason) link.declaredReason = d.declaredReason;
    if (unsure) link.unsureReason = unsureReasonFor(d, Boolean(tel));
    if (tel) {
      link.telemetry = {
        calls: tel.calls,
        observations: tel.observations,
        errorRate: tel.errorRate,
        avgLatencyMs: tel.avgLatencyMs,
        lastSeen: tel.lastSeen,
      };
    }
    return link;
  });

  // how many services rely on each one (ripple size, direct + indirect)
  const dependents = new Map();
  for (const l of links) {
    if (!dependents.has(l.target)) dependents.set(l.target, new Set());
    dependents.get(l.target).add(l.source);
  }
  function ripple(id) {
    const seen = new Set();
    const q = [...(dependents.get(id) || [])];
    while (q.length) {
      const n = q.pop();
      if (seen.has(n)) continue;
      seen.add(n);
      q.push(...(dependents.get(n) || []));
    }
    return seen.size;
  }

  const nodes = components.map((c) => {
    const unsureLinks = links.filter((l) => l.unsure && (l.source === c.component_id || l.target === c.component_id));
    const node = {
      id: c.component_id,
      name: c.name,
      domain: c.domain,
      type: c.type,
      criticality: c.criticality,
      version: c.version,
      owner: c.owner,
      dependents: ripple(c.component_id),
      unsure: unsureLinks.length > 0,
    };
    if (unsureLinks.length) {
      node.unsureReason =
        unsureLinks.length +
        " link(s) on this service are not confirmed: " +
        unsureLinks.map((l) => l.source + " -> " + l.target + " (" + l.unsureReason + ")").join("; ");
    }
    return node;
  });

  // rescan / change note: what moved since the last committed scan
  let scanNote = null;
  if (fs.existsSync(OUT_FILE)) {
    try {
      const prev = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
      if (prev.dataset === "ps04") {
        const prevNodes = new Set(prev.nodes.map((n) => n.id));
        const prevLinks = new Set(prev.links.map((l) => l.source + "->" + l.target + ":" + l.kind));
        const nowNodes = new Set(nodes.map((n) => n.id));
        const nowLinks = new Set(links.map((l) => l.source + "->" + l.target + ":" + l.kind));
        scanNote = {
          previousScannedAt: prev.scannedAt || null,
          addedNodes: [...nowNodes].filter((x) => !prevNodes.has(x)),
          removedNodes: [...prevNodes].filter((x) => !nowNodes.has(x)),
          addedLinks: [...nowLinks].filter((x) => !prevLinks.has(x)),
          removedLinks: [...prevLinks].filter((x) => !nowLinks.has(x)),
        };
      }
    } catch (e) {
      scanNote = null;
    }
  }

  const graph = {
    dataset: "ps04",
    scannedAt: new Date().toISOString(),
    scanNote,
    rules: "Impact flows provider -> consumer. High = hard confirmed link, Degraded = soft confirmed link, Uncertain = inferred or unknown. Path risk is the weakest link, strongest path wins. Simulated exposure, not an outage prediction.",
    nodes,
    links,
    changes: changes.map((c) => ({
      id: c.change_id,
      component: c.component_id,
      type: c.change_type,
      urgency: c.urgency,
      description: c.description,
    })),
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(graph, null, 2));
  console.log(
    "Wrote " + nodes.length + " services and " + links.length + " links (" +
    links.filter((l) => l.unsure).length + " unsure) to graph.json"
  );
}

main();
