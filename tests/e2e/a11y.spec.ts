import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { PRODUCTS, addToCart, fillCheckout } from "./shop";

/** Runs axe on the page and fails on any critical or serious violation. */
async function expectAccessible(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations
    .filter((violation) => violation.impact === "critical" || violation.impact === "serious")
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      help: violation.help,
      elements: violation.nodes.map((node) => node.target.join(" ")),
    }));
  expect(blocking).toEqual([]);
}

test.describe("Accessibility (axe): no critical or serious violations", () => {
  test("product list", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("product-card")).toHaveCount(12);
    await expectAccessible(page);
  });

  test("product list with no results", async ({ page }) => {
    await page.goto("/?q=zzzz-nothing");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByTestId("product-card")).toHaveCount(0);
    await expectAccessible(page);
  });

  test("product page, also with a variation chosen and after adding to the cart", async ({ page }) => {
    await page.goto(`/product/${PRODUCTS.hoodie.slug}`);
    await expect(page.getByRole("heading", { level: 1, name: PRODUCTS.hoodie.name })).toBeVisible();
    await expectAccessible(page);

    await page.getByLabel("Size").selectOption("Large");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByTestId("cart-confirmation")).toBeVisible();
    await expectAccessible(page);
  });

  test("out-of-stock product page", async ({ page }) => {
    await page.goto(`/product/${PRODUCTS.filters.slug}`);
    await expect(page.getByTestId("product-stock")).toHaveText("Out of stock");
    await expectAccessible(page);
  });

  test("cart, empty and with items", async ({ page }) => {
    await page.goto("/cart");
    await expect(page.getByTestId("empty-cart")).toBeVisible();
    await expectAccessible(page);

    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/cart");
    await expect(page.getByTestId("cart-line")).toHaveCount(1);
    await expectAccessible(page);
  });

  test("checkout, also with validation errors shown", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await expect(page.getByRole("button", { name: "Place order" })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByTestId("error-email")).toBeVisible();
    await expectAccessible(page);

    await fillCheckout(page);
    await page.getByLabel("Postcode").blur();
    await expect(page.locator("form.checkout")).toHaveAttribute("aria-busy", "false");
    await expectAccessible(page);
  });

  test("order confirmation", async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso);
    await page.goto("/checkout");
    await fillCheckout(page);
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByTestId("order-confirmation")).toBeVisible();
    await expectAccessible(page);
  });
});
