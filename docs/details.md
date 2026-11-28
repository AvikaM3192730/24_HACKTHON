# Before It Breaks: full details

This page holds the long version. The short README is in the project root.

**Live demo:** https://24hackthon-frontend.vercel.app/

**Dashboard (second front end, same engine):** https://before-it-breaks-dashboard.vercel.app/ (source in the `dashboard` folder)

Before you change a piece of software, find out what else it could break.

Built for InnoVedam 2026 (28-29 Nov), problem statement PS04.

## The idea in one minute

Software is made of many services. Many of them depend on each other. If you change one, the ones that depend on it can break.

This tool shows that **before** you ship the change. You pick a service and a kind of change. It lights up everything that could be hurt, how badly, and how sure it is.

## How to use it

1. Open the live demo. You see a map. Each dot is a service. Each line is "this one depends on that one".
2. In the "What if..." box, pick a change (or pick a service and a change type) and click **Run what-if**.
3. The map colours the affected services:
   - Red = High risk
   - Orange = Degraded
   - Grey = Uncertain (we are not sure)
4. Click any dot to see its path from the change and how it is exposed.
5. Read the "Before you ship" list for what to test first.

A dotted line means we could not confirm that link. The tool says so instead of guessing.

## What you get

- **A map of the dependencies.** 60 services and 107 links from the official PS04 workbook. Dot size shows how critical a service is.
- **What-if.** All 36 practice changes from the workbook, or any service with any change type.
- **Direct and indirect.** Direct means one step away. Indirect means further down the chain.
- **Risk with honesty.** Each result is High, Degraded or Uncertain. 35 of the 107 links are not confirmed, so many results are Uncertain. The tool says that clearly.
- **Advice.** Short tips on what to test before shipping.
- **Rescans.** If the code changes, scan again. The header shows what changed and keeps a short history.
- **Sample app.** Switch to "Sample app" in the header. It scans a small JavaScript app and finds which file imports which.

## Extras in the What-if box

- **Scenario switch.** See the result "As mapped", with "Confirmed links only" (best case), or if "Inferred links are real" (worst case).
- **Why uncertain.** For each Uncertain result, which link is the unconfirmed one.
- **PS04 rules applied.** The six workbook rules, in the workbook's words, with the numbers from this run.
- **Self-check badge.** In the header. It runs every service with every change type through the engine in your browser (360 runs) and checks the basics.

## The dashboard (second front end)

Live: https://before-it-breaks-dashboard.vercel.app/ . Source: the `dashboard/` folder (Vite + React). It runs the same engine and the same 60-service graph.

- **Simple view:** pick a service and a change, press the button, see a plain-English result and a map. A box on the result page, "Go to Advanced view for the full breakdown", opens the Advanced view.
- **Advanced view:** the 36 workbook changes, the map, "Why is X affected?" and a link check (how many links on the path are confirmed).
- **Use your own data:** the top-bar button "Use your own data" lets you upload a JSON file, or services and links CSV files, in the same structure as the workbook graph. The file is checked with plain-English errors, then the same engine runs on it. It works in the browser only. Nothing is uploaded or saved. A template can be downloaded in the same box.
- **Sample data to try it:** `dashboard/sample-data/` has a small made-up e-commerce system (`sample.json`, or `services.csv` + `links.csv` + `changes.csv`) and the expected counts for each change.

Run it: `cd dashboard`, `npm install`, `npm run dev`.

## The PS04 rules we follow

These come from the Rules sheet in `data/ps04/PS04_Before_It_Breaks.xlsx`. In plain words:

- **R1.** Impact travels from the service that is relied on to the ones that rely on it.
- **R2.** "Unavailable" hits every first link. "Incompatible" hits only links of the matching type (API, Data, Event or Auth).
- **R3.** After the first step, every link type can pass the impact on.
- **R4.** Hard and confirmed = High. Soft and confirmed = Degraded. Inferred or unknown = Uncertain.
- **R5.** A path is only as strong as its weakest link. If there are several paths, the strongest wins. Loops must end.
- **R6.** Results are simulated risk, not a prediction of an outage.

The rules live in one file, `frontend/lib/impact.js`. The website and the tests both use it. The dashboard uses an unchanged copy in `dashboard/src/lib/`.

## Run it yourself

You need Node.js and npm.

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. The maps are already saved in `frontend/public/`, so this is all you need.

To rebuild the maps from the data:

```bash
cd backend
npm install
npm run parse:ps04   # PS04 workbook data -> frontend/public/graph.json
npm run parse        # sample app scan    -> frontend/public/sampleapp.json
```

## Tests

```bash
cd backend
npm install
npm test
```

This runs 8 groups of checks on the engine: direction of impact (R1), weakest link and strongest path (R5), loops end, change-type filtering (R2), the changed service is High, all 36 practice changes, a 360-run drill (every service with every change type), and links without telemetry are flagged unsure.

## Quick demo script

1. Open the map. Point out a dotted line (unsure).
2. Run CH013 (identity-queue, Unavailable). 22 services are exposed: 1 High, 15 Degraded, 6 Uncertain.
3. Click a lit dot to show the path from the change.
4. Show the "Before you ship" list.
5. Run CH002 (billing-worker, API incompatible). Nothing is exposed. That means safe on this map, not risk-free.

More in `demo-script.md`.

## Folder map

```
backend/      scripts: read the workbook, scan the sample app, run the tests
data/ps04/    the official workbook and the data parsed from it
data/scan-history.json   the last 20 scans
frontend/     the website (Next.js). Engine: lib/impact.js
dashboard/    the second front end (Vite + React), with upload and sample-data/
sample-app/   a small JavaScript app with 3 planted breakages
docs/         data format, team plan, demo script
```

![How it works: six steps from data to a checked answer](architecture.png)

## Honest limits

- The workbook rule R2 does not name "Schema incompatible". We treat it as a Data link.
- A path through an unconfirmed link is at most Uncertain. We do not claim more than we can confirm.
- Links with no telemetry in the workbook are treated as unsure.
- Telemetry is sample data from the workbook. It points at hot spots. It does not predict outages.
- The sample-app scanner reads static imports only. Dynamic ones are flagged unsure.
- The live site shows the last saved scan. Scanning (`npm run parse`) runs on your own machine.
- The self-check badge is a quick sanity check in the browser. `npm test` is the full check.
