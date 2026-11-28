// Report builder. Loads a module chosen at runtime.
// The parser cannot see which file this require() loads,
// so report.js must be flagged "unsure" on the map.
function buildReport(moduleName) {
  const mod = require("./" + moduleName);
  return mod;
}

module.exports = { buildReport };
