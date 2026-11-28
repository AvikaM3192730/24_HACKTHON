# Data contract: graph.json

The one format the parsers write and the frontend reads. `frontend/public/graph.json` is the PS04 services map; `frontend/public/sampleapp.json` is the code scan of sample-app. Same shape for both.

## Shape

```json
{
  "dataset": "ps04",
  "scannedAt": "2026-11-28T06:44:00.000Z",
  "scanNote": {
    "previousScannedAt": "2026-11-28T05:00:00.000Z",
    "addedNodes": [], "removedNodes": [], "addedLinks": [], "removedLinks": []
  },
  "nodes": [
    {
      "id": "S001", "name": "identity-gateway", "domain": "Identity",
      "type": "Gateway", "criticality": "Tier 1", "version": "v4.3", "owner": "Team B",
      "dependents": 5, "unsure": false, "unsureReason": "..."
    }
  ],
  "links": [
    {
      "source": "S001", "target": "S010", "kind": "Event",
      "strength": "Hard", "evidence": "Inferred",
      "unsure": true, "unsureReason": "...",
      "telemetry": { "calls": 354, "observations": 4, "errorRate": 0.25, "avgLatencyMs": 410, "lastSeen": "..." }
    }
  ],
  "changes": [
    { "id": "CH001", "component": "S036", "type": "Unavailable", "urgency": "Planned", "description": "..." }
  ]
}
```

## Meaning of each field

- `source` consumes / `target` provides. Impact flows `target` -> `source` (rule R1).
- `kind` is the operations tag: API, Data, Event or Auth (`import` in the sample-app scan).
- `strength`: Hard / Soft / Unknown. `evidence`: Confirmed / Observed / Inferred.
- `unsure`: true when evidence is Inferred or strength is Unknown. `unsureReason` says why, in words.
- `dependents`: how many components the node can break, direct + indirect.
- `changes`: the 36 practice scenarios from the workbook (PS04 map only).
- `scanNote`: diff against the previously committed scan (the rescan note in the header).

## Rules

1. A link means: if `target` changes, `source` can break.
2. Every component appears in `nodes`, even with no links.
3. Never invent a link the data does not support. Mark uncertainty with `unsure: true` and a reason instead.
4. Risk levels come only from the impact engine (`frontend/lib/impact.js`), never stored per node for the PS04 map: exposure depends on the proposed change.

Sample-app scan extras: nodes carry `risk` (high/medium/low, from `backend/risk.js`) and `affected`; links carry `kind: "import"`.
