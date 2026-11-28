# 20-hour team plan (5 people)

## Roles

1. Parser, backend/index.js: make `npm run parse` produce graph.json from the sample app
2. Graph UI, frontend/: the map, click a file to highlight its ripple
3. Risk + unsure, backend/risk.js: scoring, tested against the planted breakages
4. Sample app, sample-app/: grow it to 15-20 files, keep the 3 planted breakages working. JUNIOR FRIENDLY
5. Demo + slides, docs/demo-script.md: pitch, screenshots, backup video. JUNIOR FRIENDLY

## Hour blocks

- H0-H1: agree docs/data-contract.md together, set up branches, confirm a blank Vercel deploy works, confirm the tool choices (madge, react-force-graph) install
- H1-H6: everyone builds their own part against the contract
- H6-H8: first end-to-end: real parser output visible on the map
- H8-H14: ripple view, risk colors, unsure flag; sample app grows
- H14: fallback check. If the ripple view is not working, cut the side panel, never the ripple
- H14-H17: polish the demo path; fix bugs on the happy path only
- H17-H19: practice the demo twice, record the backup video, finish slides
- H19-H20: final deploy, submit, buffer

## Working agreement

- Each person works on their own branch, merges into main every 2-3 hours, not at the end
- After the first `npm install`, commit the package-lock.json files
- Tool names here are starting points; confirm them in hour 1

## Do not build

No login, no database, no live integrations, one language only, no LLM features.
