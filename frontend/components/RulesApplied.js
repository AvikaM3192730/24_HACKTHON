import { firstHopMatches, summarize } from "../lib/impact";

// Wording copied from the Rules sheet of the PS04 workbook (data/ps04/PS04_Before_It_Breaks.xlsx).
const RULES = {
  R1: "Dependency direction: consumer relies on provider; impact traverses provider to consumer.",
  R2: "Unavailable affects all first-hop contract types. Incompatible affects matching type only (API, Data, Event, Auth).",
  R3: "After first hop, all downstream contract types may be exposed.",
  R4: "Hard confirmed/observed = High; Unknown or Inferred = Uncertain; Soft confirmed/observed = Degraded.",
  R5: "Path risk is weakest link; strongest path wins; root High. Cycles must terminate.",
  R6: "Outputs are simulated risk exposure, not real outage predictions.",
};

const idOf = (x) => (typeof x === "object" ? x.id : x);

// Shows which PS04 rules shaped this result, with the numbers from this run.
export default function RulesApplied({ graph, impact, nameOf }) {
  const s = summarize(impact);
  const firstHop = graph.links.filter((l) => idOf(l.target) === impact.root);
  const matching = firstHop.filter((l) => firstHopMatches(l, impact.changeType));
  const multi = Object.values(impact.affected).filter((a) => a.pathCount > 1).length;
  const unavailable = impact.changeType === "Unavailable";
  const typed = /^(\w+) incompatible$/.exec(impact.changeType || "");
  const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

  const here = {
    R1: plural(firstHop.length, "link") + " point at " + nameOf(impact.root) + " as a provider; the walk goes from it to the services that rely on it.",
    R2: unavailable
      ? "Unavailable: all " + plural(firstHop.length, "first-hop link") + " carry the change."
      : typed
      ? impact.changeType + ": " + matching.length + " of " + plural(firstHop.length, "first-hop link") + " match" +
        (typed[1] === "Schema" ? " (the engine treats Schema as Data)" : " the " + typed[1] + " type") +
        "; " + (firstHop.length - matching.length) + " skipped."
      : "No contract type on this change, so all " + plural(firstHop.length, "first-hop link") + " carry it.",
    R3: s.indirect > 0
      ? plural(s.indirect, "service") + " " + (s.indirect === 1 ? "is" : "are") + " reached after the first hop, whatever their contract type."
      : "Nothing is reached after the first hop in this result.",
    R4: s.High + " High (hard, confirmed), " + s.Degraded + " Degraded (soft, confirmed), " + s.Uncertain + " Uncertain (inferred or unknown).",
    R5: "The changed service is High. Each result takes its path's weakest link" +
      (multi > 0 ? "; " + plural(multi, "service") + " can be reached by more than one path, and the strongest path is used." : ".") +
      " A service is never revisited on the same path, so loops end.",
    R6: "Treat this as exposure to review before shipping, not a forecast of an outage.",
  };

  return (
    <details style={{ margin: "6px 0", fontSize: 13 }}>
      <summary style={{ cursor: "pointer" }}>PS04 rules applied (R1 to R6)</summary>
      <ul style={{ paddingLeft: 18, margin: "6px 0" }}>
        {Object.keys(RULES).map((r) => (
          <li key={r} style={{ marginBottom: 6 }}>
            <b>{r}</b> <span style={{ color: "#777", fontStyle: "italic" }}>{RULES[r]}</span>
            <div>Here: {here[r]}</div>
          </li>
        ))}
      </ul>
    </details>
  );
}
