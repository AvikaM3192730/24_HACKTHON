# Before It Breaks

Change one file, and the map lights up everything it can break — with a risk level and an honest "unsure" flag for links the tool cannot see.

Built for the InnoVedam 24-hour hackathon (problem statement 2).

## How it works

1. **Parser** (`backend/`) reads the sample app and finds which file imports which.
2. **Risk logic** (`backend/risk.js`) counts how many files each file can break, directly and indirectly, and labels it high / medium / low. Files with hidden (dynamic) imports get `unsure: true`.
3. **Map** (`frontend/`) draws the dependency graph. Click a file to see everything it affects.

## Repo structure

```
backend/           parser + risk logic (Node)
  index.js         reads ../sample-app, writes ../frontend/public/graph.json
  risk.js          risk + unsure scoring
sample-app/        the fake company app the parser reads
  src/             small JS files that import each other, with 3 planted breakages
frontend/          Next.js app, the dependency map
  public/graph.json   parser output (a placeholder is committed so the UI runs first)
docs/              data contract, team plan, demo script
```

## Setup

```bash
# 1. parser (produces frontend/public/graph.json)
cd backend
npm install
npm run parse

# 2. frontend
cd ../frontend
npm install
npm run dev    # open http://localhost:3000
```

## The one rule for working in parallel

Everyone codes against the data format in `docs/data-contract.md`. Agree it in hour 0, then parser, frontend, risk and sample app can all be built at the same time.

## Deploy

Frontend goes on Vercel connected to this repo. Run the parser locally and commit the new `graph.json` whenever the sample app changes.
