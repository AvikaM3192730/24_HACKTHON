// Parser entry: reads ../sample-app and writes ../frontend/public/sampleapp.json
// (the PS04 services dataset has its own parser: ps04.js, run with npm run parse:ps04)
// Run from this folder:  npm install  then  npm run parse
const path = require("path");
const fs = require("fs");
const madge = require("madge");
const { addRisk } = require("./risk");
const { scanFields } = require("./scanHistory");

const SAMPLE_APP = path.join(__dirname, "..", "sample-app", "src");
const OUT_FILE = path.join(__dirname, "..", "frontend", "public", "sampleapp.json");

async function main() {
  // madge finds every static import/require between the sample-app files
  const result = await madge(SAMPLE_APP, { fileExtensions: ["js"] });
  const deps = result.obj(); // { "orders.js": ["db.js", "utils.js"], ... }

  const nodes = [];
  const links = [];

  for (const [file, imports] of Object.entries(deps)) {
    nodes.push({ id: file });
    for (const target of imports) {
      links.push({ source: file, target: target, kind: "import", unsure: false });
    }
  }

  // Honest "unsure": a dynamic require/import cannot be mapped to one file,
  // so flag the file instead of guessing.
  for (const node of nodes) {
    const code = fs.readFileSync(path.join(SAMPLE_APP, node.id), "utf8");
    if (/require\s*\(\s*[^'"`)]/.test(code) || /import\s*\(\s*[^'"`)]/.test(code)) {
      node.unsure = true;
    }
  }

  const scored = addRisk({ nodes, links });
  // evolving architecture: diff against the previous scan and keep scan history
  const scan = scanFields("sampleapp", OUT_FILE, scored.nodes, scored.links);
  const graph = { dataset: "sampleapp", ...scan, ...scored };
  fs.writeFileSync(OUT_FILE, JSON.stringify(graph, null, 2));
  console.log("Wrote " + graph.nodes.length + " files and " + graph.links.length + " links to sampleapp.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
