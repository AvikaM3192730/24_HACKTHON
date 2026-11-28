# Sample app

The fake company app the parser reads. Small files that import each other on purpose, so the dependency map has something interesting to show.

## Planted breakages (do not fix them, they ARE the demo)

1. `orders.js` imports `getPrice` from db.js, but db.js renamed it to `getProductPrice` (renamed function)
2. `invoices.js` reads the `price` column directly, but db.js renamed it to `unitPrice` (changed column name)
3. `users.js` imports `formatMoney` from utils.js, but utils.js renamed it to `formatCurrency` (deleted export that others still use)

`report.js` loads a module with a dynamic `require("./" + name)`. The parser cannot see which file that is, so report.js must show up as "unsure" on the map.

## Your job (junior friendly)

Grow the app to 15-20 small files: customers.js, shipping.js, discounts.js, notifications.js, and so on. Each file should import 1-3 existing files so the graph gets richer. Keep the 3 planted breakages working exactly as they are.
