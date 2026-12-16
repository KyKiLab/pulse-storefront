import { expect, test } from "@playwright/test";

import { listOrders } from "./backend";
import { ADDRESS, PRODUCTS, cartCount, fillCheckout } from "./shop";

test("Full journey: browse, filter, choose a variation, add to cart, check out, confirmation", async ({
  page,
}) => {
  const ordersBefore = listOrders().length;

  // Browse.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "All products" })).toBeVisible();
  await expect(page.getByTestId("product-card")).toHaveCount(12);
  await expect(cartCount(page)).toHaveText("0");

  // Filter.
  await page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: "Merch" }).click();
  await expect(page).toHaveURL(/\?category=merch$/);
  await expect(page.getByRole("heading", { level: 1, name: "Merch" })).toBeVisible();
  await expect(page.getByTestId("product-card")).toHaveCount(4);

  // Choose a variation.
  await page.getByRole("link", { name: PRODUCTS.hoodie.name }).click();
  await expect(page).toHaveURL(`/product/${PRODUCTS.hoodie.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: PRODUCTS.hoodie.name })).toBeVisible();
  await page.getByLabel("Size").selectOption("Large");
  await expect(page.getByTestId("product-price")).toHaveText("$48.00");

  // Add to cart.
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByTestId("cart-confirmation")).toContainText(PRODUCTS.hoodie.name);
  await expect(cartCount(page)).toHaveText("1");
  await page.getByTestId("cart-confirmation").getByRole("link", { name: "View cart" }).click();

  // Cart.
  await expect(page).toHaveURL("/cart");
  await expect(page.getByTestId("cart-line")).toHaveCount(1);
  await expect(page.getByTestId("cart-line")).toContainText(PRODUCTS.hoodie.name);
  await expect(page.getByTestId("cart-line")).toContainText("Large");
  await expect(page.getByTestId("cart-subtotal")).toHaveText("$48.00");
  await page.getByRole("link", { name: "Go to checkout" }).click();

  // Check out.
  await expect(page).toHaveURL("/checkout");
  await fillCheckout(page);
  await page.getByRole("radio", { name: /Flat rate/ }).check();
  await expect(page.getByTestId("checkout-total")).toHaveText("$53.00");
  await page.getByRole("radio", { name: /Bank transfer/ }).check();
  await page.getByRole("button", { name: "Place order" }).click();

  // Confirmation.
  await expect(page).toHaveURL(/\/order\/\d+\?key=/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thank you. Your order has been received.");
  await expect(page.getByTestId("order-total")).toHaveText("$53.00");
  await expect(page.getByTestId("order-line")).toContainText(PRODUCTS.hoodie.name);
  await expect(page.getByTestId("payment-instructions")).toBeVisible();
  await expect(cartCount(page)).toHaveText("0");

  // The order exists in WooCommerce.
  const orders = listOrders();
  expect(orders.length).toBe(ordersBefore + 1);
  const order = orders[0];
  await expect(page.getByTestId("order-number")).toHaveText(String(order.id));
  expect(order.email).toBe(ADDRESS.email);
  expect(order.total).toBe("53.00");
  expect(order.payment_method).toBe("bacs");
  expect(order.shipping_method).toBe("Flat rate");
  expect(order.items).toHaveLength(1);
  expect(order.items[0].name).toContain(PRODUCTS.hoodie.name);
  expect(order.items[0].name).toContain("Large");
  expect(order.items[0].quantity).toBe(1);
});
