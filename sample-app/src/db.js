// Fake database. Every other file reads data through here.
const products = [
  { id: 1, name: "Box", unitPrice: 100 }, // column renamed from price to unitPrice
  { id: 2, name: "Bag", unitPrice: 40 },
];

function getTable(name) {
  if (name === "products") return products;
  return [];
}

function getProductPrice(id) {
  const p = products.find((x) => x.id === id);
  return p ? p.unitPrice : 0;
}

function getUser(id) {
  return { id: id, name: "Test User", email: "test@example.com" };
}

module.exports = { getTable, getProductPrice, getUser };
