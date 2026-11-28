# Demo script

Pitch line: "A weather forecast for changes: what could break, how badly, and how confident we are, before you ship."

## Services map (main demo, PS04 dataset)

1. Open the map. "60 services, 107 dependencies, from the official dataset. Dot colour is criticality, link colour is the operation type: API, Data, Event, Auth."
2. Point at a dashed link: "this one is only inferred. The tool never hides that; it flags it and gives the reason."
3. What-if: run CH013 (identity-queue, Unavailable, Emergency). "22 components exposed: 1 high, 15 degraded, 6 uncertain. Six results are low confidence because the path crosses inferred links; it says so instead of guessing."
4. Click a lit component: the panel shows exposure, confidence, distance and the exact path from the change.
5. "Before you ship": contract tests first, inferred links to confirm by hand, and one link whose telemetry already shows failing calls.
6. Contrast: CH002 affects nothing. "Safe, not risk-free, because inferred links could hide more."
7. Jury drill: ask for any component + change type, run it as a custom what-if. Cycles terminate; the engine handles all 360 combinations (npm test).

## Sample app (code-scan demo)

1. Switch to "Sample app (code scan)". "The scanner reads real imports with madge. db.js is red: everything depends on it."
2. "report.js is unsure: it loads a module at runtime with a dynamic require, so the scanner flags it instead of guessing."
3. Point at the planted breakages in sample-app/README.md: renamed function, renamed column, deleted export.
4. Evolving architecture, live: add a small file to `sample-app/src` (for example `shipping.js` that imports `db.js`), run `npm run parse`, refresh. "The header note names what changed: +1 component, +1 link, shipping.js -> db.js. The history dropdown lists the recent scans. The architecture evolves; the tool tracks it."

## Backup

Record the main demo as a video in case the live run fails. `npm test` output is the fallback evidence that traversal and risk rules work.
