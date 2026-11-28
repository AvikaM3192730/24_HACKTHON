// User profiles.
// PLANTED BREAKAGE 3: imports formatMoney, but utils.js renamed it to formatCurrency.
const { formatMoney } = require("./utils");
const { getUser } = require("./db");

function displayBalance(userId) {
  const user = getUser(userId);
  return user.name + " balance: " + formatMoney(1250);
}

module.exports = { displayBalance };
