# Before It Breaks: dashboard

A second front end for the same PS04 engine. It reads the same 60-service graph and runs the same rules (R1 to R6) through the project's `impact.js`, `scenario.js` and `why.js`. Nothing in the results is hard-coded.

- Simple view: pick a service, pick a change, see what could break.
- Advanced view: the 36 workbook changes (CH001 to CH036), a map, "Why is X affected?" and the link check.
- Scenario choice: "As mapped" or "Confirmed links only".
- Link check: counts how many links on the path to a service are confirmed. It is not a probability.
- Save as PDF opens the print dialog.
- Use your own data (top bar): upload a JSON file, or services and links CSV files, check them, and run the same engine on them. Browser only, nothing is sent or saved. The template files can be downloaded in the same box. Ready-made test files with expected results are in `sample-data/`.

Run it:

```
npm install
npm run dev
```

`npm install` uses `.npmrc` (legacy peer deps), so no extra flags are needed.

The data is a sample dataset from the PS04 workbook. Results are simulated risk, not outage predictions.
