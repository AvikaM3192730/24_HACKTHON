# Demo script (6 steps)

1. Show the sample app: "a small company app, about 20 files. Orders, invoices, users, reports."
2. "We want to rename the price column in db.js." Make the change live in front of the judges.
3. Run `npm run parse` in backend/. Refresh the map. db.js lights up red.
4. Click db.js. The side panel lists every file it can break, direct and indirect: orders.js, invoices.js, users.js, and everything behind them.
5. Point at report.js: it is grey and marked "unsure", because it loads a module at runtime and the tool cannot see which one. It says so instead of guessing.
6. Close with: "a weather forecast for code changes."

Backup: record this exact run as a video in H17-H19, in case the live demo fails.
