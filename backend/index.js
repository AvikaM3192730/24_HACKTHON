// Parser entry: reads ../sample-app and writes ../frontend/public/graph.json
// Run from this folder:  npm install  then  npm run parse
const path = require("path");
const fs = require("fs");
const madge = require("madge");
const { addRisk } = require("./risk");

const SAMPLE_APP = path.join(__dirname, "..", "sample-app", "src");
const OUT_FILE = path.join(__dirname, "..", "frontend", "public", "graph.json");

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

  const graph = addRisk({ nodes, links });
  fs.writeFileSync(OUT_FILE, JSON.stringify(graph, null, 2));
  console.log("Wrote " + graph.nodes.length + " files and " + graph.links.length + " links to graph.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
