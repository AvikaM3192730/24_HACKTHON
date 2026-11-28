# Before It Breaks: dashboard

A second front end for the same PS04 engine. It reads the same 60-service graph and runs the same rules (R1 to R6) through the project's `impact.js`, `scenario.js` and `why.js`. Nothing in the results is hard-coded.

- Simple view: pick a service, pick a change, see what could break.
- Advanced view: the 36 workbook changes (CH001 to CH036), a map, "Why is X affected?" and the link check.
- Scenario choice: "As mapped" or "Confirmed links only".
- Link check: counts how many links on the path to a service are confirmed. It is not a probability.
- Save as PDF opens the print dialog.

Run it:

```
npm install
npm run dev
```

The data is a sample dataset from the PS04 workbook. Results are simulated risk, not outage predictions.
