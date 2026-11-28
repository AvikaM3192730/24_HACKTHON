// Login checks. Depends on db.js for user lookup.
const { getUser } = require("./db");

function canLogin(userId) {
  return Boolean(getUser(userId));
}

module.exports = { canLogin };
