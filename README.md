# Before It Breaks

A weather forecast for changes: say "I'm about to change X" and see what else could break, how badly, and how sure we are, before anything ships.

Built for InnoVedam 2026 (28-29 Nov), problem statement PS04 / Before It Breaks.

## What it does

1. **Maps dependencies.** 60 services, 107 typed links (API, Data, Event, Auth) from the official PS04 dataset, plus a code scanner (madge) that maps a real JS codebase.
2. **Runs what-if.** Pick one of the 36 practice change scenarios, or any component + change type (Unavailable, API/Data/Event/Auth/Schema incompatible). The map lights up with everything exposed, direct and indirect.
3. **Scores risk with the official rules.** Hard confirmed link = High, soft confirmed link = Degraded, inferred or unknown link = Uncertain. Path risk is the weakest link; the strongest path wins; cycles terminate (rules R1-R6 in `data/ps04/`). Exposure is split into direct (1 hop) and indirect (2+ hops).
4. **Stays honest about uncertainty.** Inferred links, unknown-strength links and links with no telemetry behind them are dashed on the map and flagged "unsure" with the reason. Confidence decays along a path, and results that pass through unsure links say so. The tool never turns a guess into a fact.
5. **Advises before you ship.** Fix advice is templated per link type and change type: contract tests for API links, migration and backfill tests for Data, dual-publish or replay for Event, token-compat windows for Auth, plus inferred links to confirm by hand and telemetry hot spots.
6. **Validates itself.** `npm run validate` checks the engine against the rules sheet: propagation direction, weakest-link path risk, change-type filtering, cycle termination, all 36 practice changes, and a 360-run unseen-change drill.
7. **Tracks the evolving architecture.** Every rescan (either dataset) is diffed against the previous one: the header note says exactly what moved ("+1 link: shipping.js -> db.js") and the last 20 scans are kept in `data/scan-history.json`. Edit the sample app, re-run `npm run parse`, refresh: the map and the change note update together.

## Datasets

- **Services map (default):** the official PS04 workbook (`data/ps04/PS04_Before_It_Breaks.xlsx`), parsed to JSON. Components carry domain, type, criticality tier, owner and version; links carry contract type, strength, evidence and telemetry (call volume, failure rate, latency).
- **Sample app:** `sample-app/` is a small JS app with 3 planted breakages. The scanner reads its imports and flags dynamic `require()` as unsure. Switch datasets in the header.
- **Manual links:** when automatic discovery cannot see a relationship, add it by hand in `data/ps04/manual-links.json` (one per entry: consumer, provider, kind, strength, reason) and re-run `npm run parse:ps04`. Declared links are marked as such.

## How it works

```
data/ps04/*.json ──> backend/ps04.js ──> frontend/public/graph.json ──> map + what-if
sample-app/src ────> backend/index.js (madge) ──> frontend/public/sampleapp.json
                          backend/risk.js (sample-app risk scores)
frontend/lib/impact.js = the impact engine (rules R1-R6), shared by the UI and the tests
```

Impact flows provider to consumer. "Unavailable" hits every first-hop link; "X incompatible" hits only first-hop links of contract type X (Schema counts as Data). After the first hop every contract type is exposed. Results are simulated exposure, not outage predictions.

## Setup

```bash
# 1. build the maps
cd backend
npm install
npm run parse:ps04   # services map  -> frontend/public/graph.json
npm run parse        # sample app    -> frontend/public/sampleapp.json
npm run validate     # rules checks + all 36 practice changes + 360-run unseen-change drill

# 2. run the UI
cd ../frontend
npm install
npm run dev          # open http://localhost:3000
```

## Demo path

1. Open the services map. Point out the colours (criticality), the link colours (operation type) and one dashed link (unsure).
2. Run what-if CH013 (identity-queue, Unavailable, Emergency): 22 components light up; 6 are uncertain because the path crosses inferred links.
3. Click a lit component: the panel shows its exposure, confidence, and the exact path from the change.
4. Show the "Before you ship" list: contract tests, links to confirm by hand, telemetry hot spots.
5. Contrast with CH002 (API incompatible on a component with no API consumers): nothing lights up, and the tool says that means safe, not risk-free.

## Repo structure

```
backend/    ps04.js (dataset -> graph.json), index.js + risk.js (sample app), scanHistory.js (rescan diff + history), validate.mjs
data/       ps04/ official workbook + parsed JSON; scan-history.json (last 20 scans, both datasets)
frontend/   Next.js: components/ (Graph, WhatIfBox, DetailPanel, ScanNote), lib/impact.js
sample-app/ fake company app with planted breakages (code-scan demo)
docs/       data contract, team plan, demo script
```

## Honest limits

- "Schema incompatible" is matched to Data links; the workbook's rule R2 does not name it.
- Rule R5's "weakest link" uses High > Degraded > Uncertain: a path that crosses an unconfirmed link is at most Uncertain, because we cannot claim a stronger result on a link we cannot confirm.
- Links with no telemetry in the workbook are treated as unsure, even when their evidence says confirmed.
- Telemetry is illustrative; failure rates flag hot spots, they do not predict outages.
- The sample-app scanner sees static imports only; anything dynamic is flagged unsure, never guessed.
