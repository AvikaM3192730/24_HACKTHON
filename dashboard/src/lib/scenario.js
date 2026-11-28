import { edgeLevel, LEVELS } from "./impact";

export const SCENARIOS = [
  { id: "mapped", label: "As mapped" },
  { id: "confirmed", label: "Confirmed links only (best case)" },
  { id: "worst", label: "Inferred links are real (worst case)" },
];

// A view of the map for a what-if scenario. The impact engine is not changed;
// it just runs on a different set of links.
//  mapped:    the map as scanned
//  confirmed: drop every inferred or unsure link
//  worst:     treat every inferred or unsure link as a confirmed hard link
export function scenarioGraph(graph, scenario) {
  if (scenario === "confirmed") {
    return { ...graph, links: graph.links.filter((l) => edgeLevel(l) !== LEVELS.UNCERTAIN) };
  }
  if (scenario === "worst") {
    return {
      ...graph,
      links: graph.links.map((l) =>
        edgeLevel(l) === LEVELS.UNCERTAIN
          ? { ...l, strength: "Hard", evidence: "Confirmed", unsure: false }
          : l
      ),
    };
  }
  return graph;
}
