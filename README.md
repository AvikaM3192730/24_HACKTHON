# Before It Breaks

Before you change a piece of software, find out what else it could break.

Built for InnoVedam 2026, problem statement PS04.

**Live site:** https://24hackthon-frontend.vercel.app/
**Dashboard (second front end, same engine):** https://before-it-breaks-dashboard.vercel.app/

## What it does

- Shows 60 services and 107 links from the official PS04 workbook as a dependency map.
- Pick a service and a change (or one of the 36 workbook changes) to see what could break, how badly, and who owns it.
- Rates each result High, Degraded or Uncertain, and says so when a link is not confirmed.
- Suggests what to test before you ship. The dashboard can also run on your own uploaded data.

![How it works: six steps from data to a checked answer](docs/architecture.png)

## Run it

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. For the dashboard, do the same in the `dashboard` folder.

## Try your own data

On the dashboard, use "Use your own data". Ready-made test files and the expected results are in `dashboard/sample-data/`.

## Honest limits

35 of the 107 links are not confirmed, so many results are Uncertain. This shows simulated risk, not a prediction of an outage.

## More

Full details, the rules we follow, tests and the folder map: `docs/details.md`. Demo script: `docs/demo-script.md`.
