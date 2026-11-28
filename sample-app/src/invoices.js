// Invoice generation.
// PLANTED BREAKAGE 2: reads the price column directly, but db.js renamed it to unitPrice.
const { getTable } = require("./db");

function invoiceTotal(productId, qty) {
  const row = getTable("products").find((p) => p.id === productId);
  return row.price * qty; // row.price no longer exists
}

module.exports = { invoiceTotal };
