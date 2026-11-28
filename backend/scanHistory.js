// Shared scan diff + history, used by index.js (sample app) and ps04.js (services map).
// This is how the tool answers the "evolving architectures" line of PS04:
// every rescan is compared with the previous scan, and recent scans are kept
// in data/scan-history.json so you can see how the architecture moved.
const fs = require("fs");
const path = require("path");

const HISTORY_FILE = path.join(__dirname, "..", "data", "scan-history.json");
const MAX_HISTORY = 20;

const linkKey = (l) => l.source + "->" + l.target + ":" + (l.kind || "");

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return fallback;
  }
}

// What moved between the previous scan (a graph json) and this one.
// Returns null when there is no usable previous scan.
function diffScan(prev, nodes, links) {
  if (!prev || !Array.isArray(prev.nodes) || !Array.isArray(prev.links)) return null;
  const prevNodes = new Set(prev.nodes.map((n) => n.id));
  const prevLinks = new Set(prev.links.map(linkKey));
  const nowNodes = new Set(nodes.map((n) => n.id));
  const nowLinks = new Set(links.map(linkKey));
  return {
    previousScannedAt: prev.scannedAt || null,
    addedNodes: [...nowNodes].filter((x) => !prevNodes.has(x)),
    removedNodes: [...prevNodes].filter((x) => !nowNodes.has(x)),
    addedLinks: [...nowLinks].filter((x) => !prevLinks.has(x)),
    removedLinks: [...prevLinks].filter((x) => !nowLinks.has(x)),
  };
}

// Append one scan to data/scan-history.json and keep the last MAX_HISTORY.
// Entry: { at, dataset, nodes, links, addedNodes, removedNodes, addedLinks, removedLinks }
// where nodes/links are counts and the rest are name lists (empty on the first scan).
function recordScan(entry) {
  const history = readJson(HISTORY_FILE, []);
  history.push(entry);
  const trimmed = history.slice(-MAX_HISTORY);
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(trimmed, null, 2));
  return trimmed;
}

// Build the scanNote + history fields for a graph json about to be written.
// dataset: "ps04" or "sampleapp". outFile: the previous graph json to diff against.
function scanFields(dataset, outFile, nodes, links) {
  const scannedAt = new Date().toISOString();
  const prev = fs.existsSync(outFile) ? readJson(outFile, null) : null;
  const scanNote = prev && prev.dataset === dataset ? diffScan(prev, nodes, links) : null;
  const history = recordScan({
    at: scannedAt,
    dataset,
    nodes: nodes.length,
    links: links.length,
    addedNodes: scanNote ? scanNote.addedNodes : [],
    removedNodes: scanNote ? scanNote.removedNodes : [],
    addedLinks: scanNote ? scanNote.addedLinks : [],
    removedLinks: scanNote ? scanNote.removedLinks : [],
  });
  return { scannedAt, scanNote, history: history.slice(-5) };
}

module.exports = { HISTORY_FILE, MAX_HISTORY, linkKey, diffScan, recordScan, scanFields };
