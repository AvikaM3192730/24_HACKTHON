// Small shared helpers.
// NOTE: formatMoney was renamed to formatCurrency, but users.js still imports the old name.
function formatCurrency(n) {
  return "Rs " + n.toFixed(2);
}

module.exports = { formatCurrency };
