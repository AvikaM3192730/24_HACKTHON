// Order creation.
// PLANTED BREAKAGE 1: imports getPrice, but db.js renamed it to getProductPrice.
const { getPrice } = require("./db");

function createOrder(productId, qty) {
  return { productId: productId, qty: qty, total: getPrice(productId) * qty };
}

module.exports = { createOrder };
