# Data contract: graph.json

This is the one format the parser writes and the frontend reads. Agree it in hour 0 and do not change it without telling everyone, because all 5 people build against it.

The parser writes it to `frontend/public/graph.json`. The frontend fetches `/graph.json`.

## Shape

```json
{
  "nodes": [
    { "id": "db.js", "affected": 4, "risk": "high", "unsure": false }
  ],
  "links": [
    { "source": "orders.js", "target": "db.js", "kind": "import", "unsure": false }
  ]
}
```

## Meaning of each field

nodes (one per file in the sample app):
- `id`: file name relative to sample-app/src, for example "orders.js"
- `affected`: how many other files this file can break, direct + indirect (filled by risk.js)
- `risk`: "high", "medium" or "low" (filled by risk.js)
- `unsure`: true when the parser cannot see all of this file's links (for example a dynamic require)

links (one per dependency):
- `source`: the file that imports
- `target`: the file being imported
- `kind`: "import" for now; add "api" or "db" only if there is time
- `unsure`: true when this link is a guess the parser is not sure about

## Rules

1. A link means: if `target` changes, `source` can break.
2. Every file in the sample app appears in `nodes`, even with no links.
3. Never invent a link the parser did not find. Mark uncertainty with `unsure: true` instead.
