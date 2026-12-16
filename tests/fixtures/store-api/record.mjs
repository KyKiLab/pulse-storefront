// Records real WooCommerce Store API answers for the unit tests.
//
//   npm run backend:start && npm run backend:seed
//   node tests/fixtures/store-api/record.mjs
//
// Each fixture is { status, headers, body } exactly as the store sent it, with
// the product list cut down to two products to keep the files readable.
// `server-error.json` is the only fixture written by hand: it is the answer
// WordPress gives to a REST request when PHP hits a fatal error.
import { writeFile } from "node:fs/promises";

const STORE = process.env.WOOCOMMERCE_STORE_URL ?? "http://localhost:8890";
const API = `${STORE}/wp-json/wc/store/v1`;
const KEPT_HEADERS = ["content-type", "cart-token", "x-wp-total", "x-wp-totalpages"];

async function call(path, { method = "GET", body, cartToken } = {}) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cartToken ? { "Cart-Token": cartToken } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const headers = {};
  for (const name of KEPT_HEADERS) {
    const value = response.headers.get(name);
    if (value !== null) {
      // A cart token is a credential for one cart; fixtures carry a placeholder.
      headers[name] = name === "cart-token" ? "recorded.cart.token" : value;
    }
  }
  return {
    fixture: { status: response.status, headers, body: await response.json() },
    cartToken: response.headers.get("cart-token"),
  };
}

async function save(name, fixture) {
  await writeFile(new URL(`./${name}.json`, import.meta.url), `${JSON.stringify(fixture, null, 2)}\n`);
  console.log(`recorded ${name}.json (HTTP ${fixture.status})`);
}

const products = await call("/products?per_page=2&orderby=date&order=desc");
await save("products", products.fixture);

const hoodie = await call("/products?slug=pulse-hoodie");
await save("product-variable", hoodie.fixture);
const hoodieId = hoodie.fixture.body[0].id;
await save("product-variations", (await call(`/products?type=variation&parent=${hoodieId}&per_page=100`)).fixture);

const emptyCart = await call("/cart");
const cartToken = emptyCart.cartToken;
await save("cart-empty", emptyCart.fixture);

await save("cart-missing-token", (await call("/cart/add-item", { method: "POST", body: { id: 1, quantity: 1 } })).fixture);

const kenya = (await call("/products?slug=kenya-aa-250g")).fixture.body[0];
const filters = (await call("/products?slug=paper-filters-100-pack")).fixture.body[0];

const cart = await call("/cart/add-item", { method: "POST", cartToken, body: { id: kenya.id, quantity: 1 } });
await save("cart-one-item", cart.fixture);

await save(
  "cart-out-of-stock",
  (await call("/cart/add-item", { method: "POST", cartToken, body: { id: filters.id, quantity: 1 } })).fixture,
);
await save(
  "cart-quantity-too-high",
  (
    await call("/cart/update-item", {
      method: "POST",
      cartToken,
      body: { key: cart.fixture.body.items[0].key, quantity: 5 },
    })
  ).fixture,
);
await save(
  "address-invalid-postcode",
  (
    await call("/cart/update-customer", {
      method: "POST",
      cartToken,
      body: { shipping_address: { country: "GB", postcode: "NOT-A-POSTCODE" } },
    })
  ).fixture,
);
await save("order-wrong-key", (await call("/order/1?key=wrong&billing_email=nobody@example.test")).fixture);
